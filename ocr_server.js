/* Local OCR backend for the WW Gear Scanner.
   Listens on 127.0.0.1 only. The Python overlay captures the game screen, preprocesses the
   tooltip into 3 variants and POSTs them to /scan. Each variant is read with Tesseract, parsed
   with the dashboard's own parser, scored, and evaluated against the Maxroll Stat Priorities. */
'use strict';

const http = require('http');
const path = require('path');
const Module = require('module');

const ROOT = __dirname;
const PORT = Math.max(1, parseInt(process.argv[2] || '8477', 10) || 8477);
const HOST = '127.0.0.1';
const MAX_BODY = 32 * 1024 * 1024;

const Parser = require(path.join(ROOT, 'ws_parser.js'));
const Eval = require('./ww_eval.js');

let createWorker;
try {
  ({ createWorker } = require('tesseract.js'));
} catch (err) {
  console.error('tesseract.js is not installed. Run "npm install" in the scanner folder.');
  process.exit(2);
}

const TESS = {
  langPath: path.join(ROOT, 'assets', 'lang'),
  cachePath: path.join(require('os').tmpdir(), 'd4-ww-scanner-tessdata'),
  gzip: true,
  logger: () => {},
  errorHandler: e => console.error('[tesseract]', e && e.message ? e.message : e),
};

let workerPromise = null;
let worker = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, TESS).then(async w => {
      await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      worker = w;
      return w;
    }).catch(err => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/* Prefer the read that parses into the most usable item, weighted toward on-slot priority hits.
   Mirrors the dashboard's scoreGearRead(), with a small bonus for recognized WW priorities. */
function scoreRead(parsedResult, evaluation, read) {
  const affixes = (parsedResult.parsed && parsedResult.parsed.affixes) || [];
  const ok = affixes.filter(a => a.ok).length;
  const unmodeled = ((parsedResult.parsed && parsedResult.parsed.unmodeled) || []).length;
  let s = ok * 14 - unmodeled * 4;
  if (parsedResult.item.itemPower) s += 5;
  if (parsedResult.item.armor) s += 3;
  if (parsedResult.item.rarity) s += 4;
  if (parsedResult.item.slot) s += 4;
  if (parsedResult.item.name) s += 5;
  // Icon glyphs and decorative fonts in the title read as punctuation; prefer cleaner titles.
  s -= ((parsedResult.item.name || '').match(/[^A-Za-z' \-]/g) || []).length * 2;
  s += Math.min(6, (read.confidence || 0) / 15);
  const top = evaluation.affixes.filter(a => a.status === 'top' || a.status === 'global').length;
  const listed = evaluation.affixes.filter(a => a.status === 'listed').length;
  const partial = evaluation.affixes.filter(a => a.status === 'partial').length;
  const totalPriorities = evaluation.totals.length +
    evaluation.multipliers.filter(m => m.status === 'top' || m.status === 'global').length;
  s += top * 4 + listed * 1 + partial * 1.5 + totalPriorities * 1.5;
  return Math.round(s * 10) / 10;
}

const VALID_SLOTS = new Set(['helm', 'chest', 'gloves', 'pants', 'boots', 'amulet', 'ring1', 'ring2', 'mainhand', 'offhand', 'ranged']);

/* Parse + evaluate. When the user picks a slot in the overlay, force it after parsing so a
   misread or missing item-type line cannot silently evaluate the item against the wrong slot. */
function parseAndEvaluate(rawText, slotOverride) {
  const slot = VALID_SLOTS.has(slotOverride) ? slotOverride : null;
  const parsedResult = Parser.parseGear(rawText, { defaultSlot: slot || 'helm' });
  if (slot) {
    parsedResult.item.slot = slot;
    parsedResult.item.slotSource = 'manual';
    parsedResult.item.naturalSlot = slot;
    parsedResult.item.compareSlot = slot;
  }
  return { parsedResult, evaluation: Eval.evaluate(parsedResult) };
}

function buildRead(rawText, meta, slotOverride) {
  const { parsedResult, evaluation } = parseAndEvaluate(rawText, slotOverride);
  const read = {
    label: meta.label || 'Read',
    variant: meta.variant || 'soft',
    psm: meta.psm || '6',
    text: rawText,
    confidence: Number(meta.confidence) || 0,
    elapsedMs: Number(meta.elapsedMs) || 0,
    width: Number(meta.width) || 0,
    height: Number(meta.height) || 0,
  };
  read.score = scoreRead(parsedResult, evaluation, read);
  read.evaluation = evaluation;
  return read;
}

async function scan(body) {
  const started = Date.now();
  const rawText = typeof body.text === 'string' ? body.text : null;
  const slotOverride = VALID_SLOTS.has(body.slot) ? body.slot : null;
  if (rawText != null) {
    if (!rawText.trim()) throw Object.assign(new Error('No text to parse.'), { status: 400 });
    const read = buildRead(rawText, { label: 'Pasted text' }, slotOverride);
    return { ok: true, elapsedMs: Date.now() - started, reads: [read], best: 0, source: 'text' };
  }

  const passes = Array.isArray(body.passes) ? body.passes : [];
  if (!passes.length) throw Object.assign(new Error('No image passes received.'), { status: 400 });
  const w = await getWorker();
  const reads = [];

  for (const pass of passes) {
    const label = pass.label || 'Read';
    const psm = String(pass.psm || '6');
    try {
      const buf = Buffer.from(String(pass.png || ''), 'base64');
      if (!buf.length) throw new Error('Empty image.');
      await w.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1' });
      const t0 = Date.now();
      const { data } = await w.recognize(buf);
      const text = String(data.text || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      const read = buildRead(text, {
        label, variant: pass.variant, psm, confidence: data.confidence || 0,
        elapsedMs: Date.now() - t0, width: pass.width, height: pass.height,
      }, slotOverride);
      reads.push(read);
    } catch (err) {
      reads.push({
        label, variant: pass.variant, psm, text: '', confidence: 0, elapsedMs: 0,
        width: pass.width, height: pass.height, score: -999, error: err && err.message ? err.message : String(err),
      });
    }
  }

  let best = 0;
  for (let i = 1; i < reads.length; i++) if ((reads[i].score || 0) > (reads[best].score || 0)) best = i;
  return { ok: true, elapsedMs: Date.now() - started, reads, best, source: 'ocr' };
}

function sendJson(res, status, payload) {
  const data = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(data);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { ok: true, service: 'ww-gear-scanner', engine: worker ? 'ready' : (workerPromise ? 'starting' : 'idle') });
    return;
  }
  if (req.method === 'GET' && req.url === '/profile') {
    sendJson(res, 200, { ok: true, profile: require('./ww_profile.js').PROFILE });
    return;
  }
  if (req.method === 'POST' && req.url === '/reslot') {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
        catch (e) { throw Object.assign(new Error('Invalid JSON body.'), { status: 400 }); }
        if (typeof body.text !== 'string' || !body.text.trim()) throw Object.assign(new Error('No text to re-evaluate.'), { status: 400 });
        if (!VALID_SLOTS.has(body.slot)) throw Object.assign(new Error('Unknown slot.'), { status: 400 });
        const { evaluation } = parseAndEvaluate(body.text, body.slot);
        sendJson(res, 200, { ok: true, slot: body.slot, evaluation });
      } catch (err) {
        sendJson(res, err && err.status ? err.status : 500, { ok: false, error: err && err.message ? err.message : String(err) });
      }
    });
    req.on('error', () => {});
    return;
  }
  if (req.method === 'POST' && req.url === '/scan') {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', async () => {
      try {
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
        catch (e) { throw Object.assign(new Error('Invalid JSON body.'), { status: 400 }); }
        const out = await scan(body);
        sendJson(res, 200, out);
      } catch (err) {
        const status = err && err.status ? err.status : 500;
        console.error('[scan error]', err && err.stack ? err.stack : err);
        sendJson(res, status, { ok: false, error: err && err.message ? err.message : String(err) });
      }
    });
    req.on('error', () => {});
    return;
  }
  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.on('error', err => {
  console.error('Server error:', err && err.message ? err.message : err);
  process.exit(3);
});

server.listen(PORT, HOST, () => {
  // Python watches its log file and polls /health; this line is also useful when run by hand.
  console.log('WW_OCR_SERVER_READY http://' + HOST + ':' + PORT);
  // Warm up Tesseract now so the first hotkey press does not pay the model-load cost.
  getWorker().then(() => console.log('WW_OCR_ENGINE_READY')).catch(err => console.error('OCR engine warmup failed:', err));
});

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  server.close();
  const finish = () => process.exit(0);
  setTimeout(finish, 800).unref();
  if (worker) {
    Promise.resolve(worker.terminate()).then(finish).catch(finish);
  } else if (workerPromise) {
    workerPromise.then(w => w && w.terminate()).then(finish).catch(finish);
  } else {
    finish();
  }
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('message', msg => { if (msg === 'shutdown') shutdown(); });
