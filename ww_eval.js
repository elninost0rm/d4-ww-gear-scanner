/* Turns a parsed Diablo IV tooltip into a "how does this fit the Whirlwind guide?" report.
   Pure functions, dependency-free, used by the local scanner's OCR server and regression tests.

   The fit blends:
     - the nine global Stat Priorities (any gear affix, with the author's off-slot multiplier
       and other-skill-rank rules),
     - the numbered Stat Priority list for the hovered slot (numbered 1-4 = needed top-four
       rolls; 5+ = secondary; hammer row = recommended temper, never on a fresh drop), and
     - the Equipment-tab tooltip stats captured in ww_profile.js.
   Only non-tempered top-four / global hits drive the fit verdict. A tempered 5th roll is
   recognised and explained, but never counted as if a fresh drop had it. */
(function (root, factory) {
  const PROF = root.WW_PROFILE || (typeof require !== 'undefined' ? require('./ww_profile.js') : null);
  const api = factory(PROF);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WWEval = api;
})(typeof window !== 'undefined' ? window : globalThis, function (WW) {
  'use strict';

  const PROFILE = WW.PROFILE;
  const BY_ID = WW.BY_ID;
  const GUIDE_STATS = PROFILE.guideStats || {};
  const SLOT_GUIDES = PROFILE.slotGuides || {};

  const SLOT_NAMES = {
    helm: 'Helm', chest: 'Chest', gloves: 'Gloves', pants: 'Pants', boots: 'Boots',
    amulet: 'Amulet', ring1: 'Ring 1', ring2: 'Ring 2',
    mainhand: 'Main Hand', offhand: 'Off-Hand', ranged: 'Ranged'
  };
  const WEAPON_SLOTS = new Set(['mainhand', 'offhand', 'ranged']);
  const JEWELRY_SLOTS = new Set(['amulet', 'ring1', 'ring2']);

  const SHORT_NAMES = {
    cdr: 'Cooldown Reduction', critChance: 'Crit Chance', attackSpeed: 'Attack Speed',
    maxResource: 'Max Resource (Fury)', skillRanks: 'Whirlwind Ranks',
    critDamageMult: 'Crit Damage Mult.', vulnerableMult: 'Vulnerable Damage Mult.',
    physAllMult: 'Phys / All Damage Mult.', strength: 'Strength',
    life: 'Maximum Life', armor: 'Armor', furyRegen: 'Fury Regen', moveSpeed: 'Move Speed',
    weaponDamage: 'Weapon Damage', physRes: 'Physical Res.', critDamage: 'Crit Damage (additive)'
  };

  const OTHER_LABELS = {
    str: 'Strength', dex: 'Dexterity', int: 'Intelligence', will: 'Willpower', allStats: 'All Stats',
    life: 'Maximum Life', lifePct: 'Maximum Life %', armor: 'Armor', dr: 'Damage Reduction',
    dodge: 'Dodge Chance', resAll: 'All Resistances',
    resPhysical: 'Physical Resistance', resFire: 'Fire Resistance', resCold: 'Cold Resistance',
    resLightning: 'Lightning Resistance', resPoison: 'Poison Resistance', resShadow: 'Shadow Resistance',
    cdr: 'Cooldown Reduction', critChance: 'Critical Strike Chance', critDamage: 'Critical Strike Damage',
    vulnerableDamage: 'Vulnerable Damage', overpowerChance: 'Overpower Chance', overpowerDamage: 'Overpower Damage',
    attackSpeed: 'Attack Speed', allDamage: 'All Damage', dmgPhysical: 'Physical Damage',
    dmgFire: 'Fire Damage', dmgCold: 'Cold Damage', dmgLightning: 'Lightning Damage', dmgPoison: 'Poison Damage',
    dmgShadow: 'Shadow Damage', dmgHoly: 'Holy Damage', resourceCostReduction: 'Resource Cost Reduction',
    luckyHit: 'Lucky Hit Chance', weaponDps: 'Weapon DPS'
  };

  // Skills that can legally appear on a "+N to <skill>" gear affix. Only Whirlwind and
  // All Skills get full credit; other skills count toward the 35+ rank target but are a
  // partial hit here.
  const BARB_SKILLS = [
    'whirlwind', 'bash', 'flay', 'frenzy', 'lunging strike', 'rend', 'hammer of the ancients',
    'upheaval', 'double swing', 'rupture', 'steel grasp', 'hotA', 'death blow', 'mighty throw',
    'war cry', 'rallying cry', 'challenging shout', 'ground stomp', 'leap', 'kick', 'charge',
    'iron skin', 'wrath of the berserker', 'call of the ancients', 'berserker', 'ancestral call',
    'earthquake', 'dust devil', 'war cry', 'battle cry', 'iron skin', 'prime wrath of the berserker'
  ];

  function str(v) { return String(v == null ? '' : v); }
  function trimmed(v) { return str(v).replace(/\s+/g, ' ').trim(); }
  function norm(v) { return str(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function titleCase(v) {
    return trimmed(v).replace(/\b\w/g, ch => ch.toUpperCase());
  }
  function cleanRaw(raw) {
    return trimmed(raw)
      .replace(/^[^A-Za-z0-9+]+/, '')
      .replace(/[|_~`^{}\\]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function stripRanges(raw) {
    return cleanRaw(raw)
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function rawNumber(raw) {
    const m = stripRanges(raw).match(/([+-]?)\s*(\d[\d,]*(?:\.\d+)?)/);
    if (!m) return null;
    const n = parseFloat(m[2].replace(/,/g, ''));
    return isFinite(n) ? n : null;
  }
  function rawIsMultiplier(raw) {
    const t = cleanRaw(raw);
    if (/^[xX]\s*[\d.,%]/.test(t)) return true;
    if (/\[x\]/i.test(raw)) return true;
    if (/\bmultiplier\b/i.test(t)) return true;
    return false;
  }
  function fmtNum(n) {
    const v = Number(n);
    if (!isFinite(v)) return '';
    return (Math.round(v * 10) / 10).toLocaleString('en-US');
  }
  /* Display the actual roll, never the bracketed range: "+1,550 Maximum Life [1,000 - 1,500]"
     becomes "+1,550". Multipliers read as "x48%". */
  function valueText(raw, opts) {
    opts = opts || {};
    const stripped = stripRanges(raw);
    if (opts.value != null && isFinite(Number(opts.value))) {
      // Use the parser's value: OCR junk before the marker ("| 2 x29% …") must not become the roll.
      // Re-use the raw token when it matches so formatting ("6.0%", "1,550") is preserved.
      const want = Number(opts.value);
      const tokens = stripped.match(/[+-]?\d[\d,]*(?:\.\d+)?%?/g) || [];
      let token = null;
      for (const tok of tokens) {
        const n = parseFloat(tok.replace(/[,%]/g, ''));
        if (isFinite(n) && Math.abs(n - want) < 1e-6) { token = tok; break; }
      }
      if (token) {
        const pctTok = /%$/.test(token);
        const n = token.replace(/%$/, '').replace(/^[+-]\s*/, '');
        if (opts.multiplier) return 'x' + n + '%';
        if (opts.addPlus === false) return n + (pctTok ? '%' : '');
        return '+' + n + (pctTok ? '%' : '');
      }
      const n = fmtNum(opts.value);
      const pct = /%/.test(stripped);
      if (opts.multiplier) return 'x' + n + '%';
      if (opts.addPlus === false) return n + (pct ? '%' : '');
      return '+' + n + (pct ? '%' : '');
    }
    const m = stripped.match(/([+-]?)\s*(\d[\d,]*(?:\.\d+)?)\s*(%?)/);
    if (!m) return '';
    const n = m[2], pct = m[3] === '%';
    if (opts.multiplier) return 'x' + n + '%';
    if (opts.addPlus === false) return n + (pct ? '%' : '');
    return '+' + n + (pct ? '%' : '');
  }

  function slotGroup(slot) {
    if (WEAPON_SLOTS.has(slot)) return 'weapons';
    if (JEWELRY_SLOTS.has(slot)) return 'jewelry';
    if (slot === 'gloves') return 'gloves';
    return SLOT_NAMES[slot] ? slot : 'helm';
  }

  /* Exact guide group to use for the slot. Amulet and rings get separate merged lists because
     the guide's amulet lists Crit Chance while its rings list Attack Speed (and Right Ring adds
     Strength at #5). Weapons share one union of all four guide weapons. */
  function guideKeyFor(slot) {
    if (WEAPON_SLOTS.has(slot)) return 'weapons';
    if (slot === 'amulet') return 'amulet';
    if (slot === 'ring1' || slot === 'ring2' || slot === 'ring') return 'rings';
    if (SLOT_GUIDES[slot]) return slot;
    return 'helm';
  }
  function guideFor(slot) {
    return SLOT_GUIDES[guideKeyFor(slot)] || SLOT_GUIDES.helm;
  }

  /* Find the exact Equipment-tab guide item by name or aspect (e.g. The Grandfather,
     Ramaladni's Magnum Opus, Earthstriker's boots). Only used when the item's group is
     compatible with the detected/overridden slot, so a manual slot change still wins. */
  function detectGuideItem(name, aspectName, aspectText) {
    const hay = norm((name || '') + ' ' + (aspectName || '') + ' ' + (aspectText || ''));
    if (!hay) return null;
    const keys = PROFILE.guideItemKeys || {};
    const aspects = PROFILE.guideItemAspects || {};
    for (const item of PROFILE.guideItems || []) {
      const needles = keys[item.id] || [];
      const patterns = aspects[item.id] || [];
      const byName = needles.some(k => hay.includes(norm(k)));
      const byAspect = patterns.some(p => new RegExp(p, 'i').test(hay));
      if (byName || byAspect) {
        const guide = (PROFILE.itemGuides || {})[item.id] || null;
        if (guide) return { item, guide, matchedBy: byName ? 'name' : 'aspect' };
      }
    }
    return null;
  }
  function guideItemFitsSlot(item, slot) {
    if (!item) return false;
    if (item.group === 'weapons') return WEAPON_SLOTS.has(slot);
    if (item.group === 'rings') return slot === 'ring1' || slot === 'ring2' || slot === 'ring';
    return item.group === slot;
  }

  function detectMythic(name) {
    const n = norm(name);
    if (!n) return null;
    for (const m of PROFILE.mythics) {
      if (m.keys.every(k => n.includes(k))) {
        return { order: m.order, name: m.name, slot: m.slot, note: m.note, seenAs: trimmed(name) };
      }
    }
    return null;
  }

  function skillRankFor(rec) {
    const core = norm(rec && rec.c && rec.c.core);
    if (!core) return null;
    const cleaned = core.replace(/^to\s+/, '').trim();
    if (/^(all skills?|skills?|skill ranks?|all skill ranks?)$/.test(cleaned) || /\bskill ranks?\b/.test(cleaned)) {
      return { key: 'all', name: 'All Skills', onBuild: true };
    }
    let best = null;
    for (const s of BARB_SKILLS) {
      if (cleaned === s || new RegExp('(^|\\s)' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|\\s)').test(cleaned)) {
        if (!best || s.length > best.length) best = s;
      }
    }
    if (best) return {
      key: best,
      name: /^[a-z]+$/.test(best) ? titleCase(best) : best.replace(/\b\w/g, ch => ch.toUpperCase()),
      onBuild: best === 'whirlwind'
    };
    return null;
  }

  /* Identify a parser affix row as one of the tracked stats (global priority and/or guide stat).
     Returns null for untracked stats and for additive damage lines that the guide does not count.
     { key, globalId|null, kind, onBuild?, labelOverride?, note? } */
  function identifyAffix(rec, raw) {
    const c = rec && rec.c;
    if (!c) return null;
    const core = norm(c.core);
    const make = (key, opts) => Object.assign({ key, globalId: null, kind: 'stat' }, opts || {});

    if (c.ok && c.type === 'stat') {
      if (c.key === 'cdr') return make('cdr', { globalId: 'cdr' });
      if (c.key === 'critChance') return make('critChance', { globalId: 'critChance' });
      if (c.key === 'attackSpeed') return make('attackSpeed', { globalId: 'attackSpeed' });
      if (c.key === 'str') return make('strength', { globalId: 'strength' });
      if (c.key === 'allStats') {
        return make('strength', {
          globalId: 'strength', labelOverride: 'All Stats (adds Strength)',
          note: 'All Stats also adds Strength, so it counts toward the Strength target'
        });
      }
      if (c.key === 'life') return make('life');
      if (c.key === 'armor') return make('armor');
      if (c.key === 'resPhysical') return make('physRes');
      if (c.key === 'critDamage') {
        // Parser keeps additive crit damage here; only [x]/Multiplier or leading xN% is the multiplier.
        if (rawIsMultiplier(raw)) return make('critDamageMult', { globalId: 'critDamageMult', kind: 'multiplier' });
        return make('critDamage', { labelOverride: 'Critical Strike Damage' });
      }
      if (c.key === 'vulnerableDamage') {
        if (rawIsMultiplier(raw)) return make('vulnerableMult', { globalId: 'vulnerableMult', kind: 'multiplier' });
        return null; // additive Vulnerable Damage is not the [x] multiplier
      }
      if (c.key === 'allDamage' || c.key === 'dmgPhysical') {
        if (rawIsMultiplier(raw)) return make('physAllMult', { globalId: 'physAllMult', kind: 'multiplier' });
        return null; // additive damage is not the multiplier priority
      }
      return null;
    }

    if (c.ok && c.type === 'mult') {
      if (c.bucket === 'crit') return make('critDamageMult', { globalId: 'critDamageMult', kind: 'multiplier' });
      if (c.bucket === 'vuln') return make('vulnerableMult', { globalId: 'vulnerableMult', kind: 'multiplier' });
      if (c.bucket === 'global') {
        const text = norm(c.label + ' ' + c.core);
        if (/\b(all|physical)\s+damage\b/.test(text) || /^damage( multiplier)?$/.test(norm(c.core))) {
          return make('physAllMult', { globalId: 'physAllMult', kind: 'multiplier' });
        }
      }
      return null;
    }

    // Not modeled as parsed stats by the dashboard parser, but explicitly part of the guide.
    if (/^max(imum)?\s+(fury|resource|spirit|mana|essence|energy|resolve|wrath)$/.test(core)) {
      return make('maxResource', {
        globalId: 'maxResource',
        labelOverride: /\bfury\b/.test(core) ? 'Maximum Fury' : 'Maximum Resource'
      });
    }
    if (/^max(imum)?\s+life$/.test(core)) return make('life');
    if (/^armor$/.test(core)) return make('armor');
    if (/^(fury|primary resource) regeneration$/.test(core)) return make('furyRegen');
    if (/^movement speed$/.test(core)) return make('moveSpeed');
    if (/^weapon damage$/.test(core)) return make('weaponDamage');
    if (/^physical resistance$/.test(core)) return make('physRes');
    if (/^critical strike damage$/.test(core)) return make('critDamage', { labelOverride: 'Critical Strike Damage' });

    const skill = skillRankFor(rec);
    if (skill) {
      return make('skillRanks', {
        globalId: 'skillRanks', onBuild: skill.onBuild,
        labelOverride: 'Skill Ranks: ' + skill.name
      });
    }
    return null;
  }

  /* Legacy helper: only returns the global-priority part of identifyAffix. */
  function priorityFor(rec, raw) {
    const hit = identifyAffix(rec, raw);
    if (!hit || !hit.globalId) return null;
    return {
      id: hit.globalId, kind: hit.kind, onBuild: hit.onBuild,
      labelOverride: hit.labelOverride, note: hit.note
    };
  }

  function otherLabel(rec) {
    const c = rec && rec.c;
    if (!c) return cleanRaw(rec && rec.raw);
    if (c.ok && c.type === 'stat') return OTHER_LABELS[c.key] || titleCase(c.label || c.key);
    if (c.ok && c.type === 'mult') return trimmed(c.label || 'Damage Multiplier');
    const core = trimmed(c.core || '');
    return core ? titleCase(core) : cleanRaw(rec.raw);
  }

  function sourceSummary(guide, entry, mode) {
    if (!entry) return '';
    let sources = [];
    if (mode === 'core') sources = entry.coreSources || [];
    else if (mode === 'secondary') sources = entry.secondarySources || [];
    else if (mode === 'tempered') sources = entry.temperedSources || [];
    if (!sources.length) {
      const all = (entry.sources || []).filter(s => !s.tempered && typeof s.rank === 'number');
      sources = mode === 'core' ? all.filter(s => s.rank <= 4)
        : mode === 'secondary' ? all.filter(s => s.rank > 4)
        : (entry.sources || []).filter(s => s.tempered);
    }
    if (!sources.length) return '';
    if (mode === 'core' && guide.items.length > 1) {
      const unique = new Set(sources.map(s => s.itemId));
      if (unique.size === guide.items.length) {
        return `top-four on all ${unique.size} guide pieces (best #${entry.coreRank})`;
      }
    }
    const bits = sources.map(s => {
      if (mode === 'tempered') return `${s.itemShort}: ${s.label || 'temper'}`;
      const label = s.guideSlot || s.itemShort;
      return `${label} #${s.rank}${s.mw ? ' (masterwork)' : ''}`;
    });
    return bits.join(', ');
  }

  function combineGuideDetails(guide, info, status) {
    const out = [];
    if (!info) return out;
    if (status === 'top' || status === 'global' || status === 'temper' || status === 'listed') {
      const coreSum = info.core ? sourceSummary(guide, info, 'core') : '';
      const secSum = info.secondary ? sourceSummary(guide, info, 'secondary') : '';
      const tmpSum = info.tempered ? sourceSummary(guide, info, 'tempered') : '';
      if (coreSum) out.push(`Top 4: ${coreSum}`);
      if (secSum) out.push(`Listed: ${secSum}`);
      if (tmpSum) out.push(`Temper: ${tmpSum}`);
    }
    return out;
  }

  function otherNoteFor(ident, rec, guide) {
    if (ident) {
      const gs = GUIDE_STATS[ident.key];
      if (gs) {
        const blurb = gs.blurb.replace(/^Top-four on /, 'top-four on ');
        return `Not in the guide's listed ${guide.title} stats. Guide note — ${gs.name}: ${blurb}`;
      }
      if (ident.key === 'life') return `Not in the guide's listed ${guide.title} stats.`;
    }
    const core = norm(rec && rec.c && rec.c.core);
    if (/vulnerable damage|critical strike damage|all damage|physical damage/.test(core)) {
      return 'Additive damage — the guide only counts the [x] multiplier versions. Additive Critical Strike Damage is only listed as the Gloves temper.';
    }
    return `Not one of the guide's listed ${guide.title} stats.`;
  }

  /* Main entry point. parsedResult = { item, parsed, warnings, lines, confidence } from
     D4Parser.parseGear, plus optional opts: { slotOverride }. */
  function evaluate(parsedResult, opts) {
    opts = opts || {};
    const item = (parsedResult && parsedResult.item) || {};
    const parsed = (parsedResult && parsedResult.parsed) || {};
    const slot = opts.slotOverride || item.slot || 'helm';
    const exact = detectGuideItem(item.name, item.aspectName, item.aspectText);
    const exactMatch = exact && guideItemFitsSlot(exact.item, slot) ? exact : null;
    const guide = exactMatch ? exactMatch.guide : guideFor(slot);
    const log = Array.isArray(parsed.affixLog) ? parsed.affixLog : [];
    const affixes = [];
    const presentKeys = new Set();
    const nonTemperedKeys = new Set();
    const temperedKeys = new Set();
    const totalsMap = new Map();
    const multipliers = [];

    const temperedTargetsText = (guide.temperedTargets || []).map(t => t.label || t.name).join(', ');

    for (let i = 0; i < log.length; i++) {
      const rec = log[i];
      const raw = rec.raw || '';
      const tempered = i === 4;
      const ident = identifyAffix(rec, raw);

      if (!ident) {
        const c = rec.c;
        const mult = c && c.ok && c.type === 'mult';
        const label = otherLabel(rec);
        const vt = valueText(raw, { multiplier: mult });
        affixes.push({
          kind: 'other', raw: cleanRaw(raw), label, value: rawNumber(raw), valueText: vt, multiplier: !!mult,
          key: null, globalId: null, priorityId: null, priorityRank: null, target: '',
          guideRank: null, guideTop4: false, guideListed: false, inGuide: false, guideSources: [],
          status: 'other', statusLabel: 'Other', weight: 0, countsForFit: false, countsForList: false,
          tempered, isTemperedTarget: false,
          note: otherNoteFor(null, rec, guide)
        });
        continue;
      }

      const key = ident.key;
      const globalId = ident.globalId || null;
      const p = globalId ? BY_ID[globalId] : null;
      const info = (guide.lookup && guide.lookup[key]) || null;
      const gs = GUIDE_STATS[key];
      const restrictedMult = (globalId === 'critDamageMult' || globalId === 'vulnerableMult');
      const offSkill = globalId === 'skillRanks' && ident.onBuild === false;
      const isTemperedTarget = !!(info && info.tempered);

      let status;
      if (key === 'physAllMult') {
        if (info && info.core) status = 'top';
        else if (info && (info.secondary || info.tempered)) status = 'listed';
        else status = 'low';
      } else if (info && info.core) {
        status = offSkill ? 'partial' : 'top';
      } else if (restrictedMult) {
        status = (info && info.secondary) ? 'listed' : 'partial';
      } else if (p) {
        // CDR, Crit Chance, Attack Speed, Max Resource, Strength and on-build Skill Ranks are
        // global gear priorities anywhere. If the guide also lists them at #5+ for this slot
        // (e.g. Strength on the Right Ring), they stay full hits and the note explains the listing.
        status = offSkill ? 'partial' : 'global';
      } else if (info && (info.secondary || info.tempered)) {
        status = 'listed';
      } else {
        status = 'other';
      }

      // The guide's recommended temper for this slot is never counted, whether it shows up as the
      // tempered 5th roll or as an ordinary roll on the drop (e.g. additive Critical Strike Damage
      // on Gloves, which is the gloves temper but not the [x] multiplier priority).
      if (isTemperedTarget && !(info && info.core)) {
        status = 'temper';
      }

      const parsedValue = rec.c && rec.c.ok && rec.c.value != null ? rec.c.value : null;
      const value = parsedValue != null ? parsedValue : rawNumber(raw);
      const multiplier = (p && (globalId === 'critDamageMult' || globalId === 'vulnerableMult' || globalId === 'physAllMult')) ||
        (ident.kind === 'multiplier' && key === 'physAllMult');
      const vt = valueText(raw, { multiplier, value: parsedValue });
      let label;
      if (p) label = ident.labelOverride || p.name;
      else if (key === 'critDamage') label = 'Critical Strike Damage';
      else if (key === 'skillRanks' && ident.labelOverride) label = ident.labelOverride;
      else label = (gs && gs.name) || ident.labelOverride || titleCase(key);

      const guideRank = info ? (info.core ? info.coreRank : (info.secondary ? info.secondaryRank : info.guideRank)) : null;
      const guideTop4 = !!(info && info.core);
      const guideListed = !!(info && (info.core || info.secondary));
      const inGuide = !!(info && (info.core || info.secondary || info.tempered));

      let weight = 0;
      if (status === 'top') {
        if (p) weight = globalId === 'physAllMult' ? (p.topWeight || 0.8) : p.weight;
        else weight = (gs && gs.weight) || 1.0;
      } else if (status === 'global') {
        weight = p.weight;
      } else if (status === 'listed') {
        if (p) weight = globalId === 'physAllMult' ? (p.listedWeight || 0.25) : Math.max(0.6, p.weight * 0.55);
        else weight = (gs && gs.weight) || 0.5;
      } else if (status === 'partial') {
        weight = (p && p.offslotWeight) || 0.8;
      } else if (status === 'low') {
        weight = (p && p.weight) || 0.25;
      }

      const countsForFit = !tempered && (status === 'top' || status === 'global');
      const countsForList = !tempered && (status === 'top' || status === 'global' || status === 'listed');

      // Human-readable label and note.
      const coreSum = info ? sourceSummary(guide, info, 'core') : '';
      const secSum = info ? sourceSummary(guide, info, 'secondary') : '';
      const tmpSum = info ? sourceSummary(guide, info, 'tempered') : '';
      const targetBit = p && p.target ? `, target ${p.target}` : '';
      let statusLabel = '';
      let note = '';

      if (status === 'top') {
        statusLabel = `TOP 4 · ${guide.title} #${guideRank}${p ? ' · P#' + p.rank : ''}`;
        note = `In the guide's top four for ${guide.title}: ${coreSum}.`;
        if (p) note += ` Global P#${p.rank}${targetBit}.`;
        else note += ' Not one of the nine global targets.';
        if (ident.note) note += ` ${ident.note}.`;
        if (globalId === 'physAllMult') note += ' The author still calls this the least important of the three multipliers; most of it comes from Skull jewels.';
        if (key === 'maxResource') note += ' Named gear sources: chest, helmet and Ramaladni\'s Magnum Opus.';
        if (key === 'skillRanks') note += ' Ranks to Whirlwind / All Skills are the ones that matter for the 35+ target.';
        if (key === 'attackSpeed') note += ' Do not count on One-Handed Axe Expertise for the target; it is currently bugged for Whirlwind.';
      } else if (status === 'global') {
        const listed = (info && info.secondary) ? ` Listed at ${secSum}; it is still a full global priority.` : '';
        statusLabel = `GLOBAL P#${p.rank}${info && info.secondary ? ' · listed #' + guideRank : ''}`;
        note = `Global P#${p.rank}${targetBit}; not in the guide's top four for ${guide.title}.${listed}`;
        if (ident.note) note += ` ${ident.note}.`;
        if (key === 'maxResource') note += ' Named gear sources: chest, helmet and Ramaladni\'s Magnum Opus.';
        if (key === 'skillRanks') note += ' Ranks to Whirlwind / All Skills are the ones that matter for the 35+ target.';
        if (key === 'attackSpeed') note += ' Do not count on One-Handed Axe Expertise for the target; it is currently bugged for Whirlwind.';
      } else if (status === 'listed') {
        const sumText = secSum ? secSum : (tmpSum ? `temper target — ${tmpSum}` : '');
        statusLabel = `LISTED · ${guide.title}${guideRank ? ' #' + guideRank : ''}${p ? ' · P#' + p.rank : ''}`;
        note = `Listed in the guide for ${guide.title}: ${sumText}.`;
        if (p) note += ` Global P#${p.rank}${targetBit}; not in this slot's top four.`;
        else note += ' Not one of the nine global targets.';
        if (key === 'physRes') note += ' Lower priority here; the author stacks Physical Resistance on Charms and Jewels when using Stone of Jordan.';
        if (key === 'critDamage') note += ' This is the guide\'s gloves temper target and is additive; the regular priority is the [x] Critical Strike Damage Multiplier.';
      } else if (status === 'temper') {
        statusLabel = `TEMPER TARGET · ${guide.title}`;
        note = `The guide's recommended ${guide.title} temper${tmpSum ? ' — ' + tmpSum : ''}.`;
        if (p) note += ` Global P#${p.rank}${targetBit}.`;
        note += tempered
          ? ' This is the tempered 5th roll, so it is not counted in the fit verdict or fresh-drop totals.'
          : ' The guide tempers this stat on; it is not one of the top-four rolls, so it is not counted in the fit verdict.';
        if (key === 'critDamage') note += ' Additive Critical Strike Damage is the gloves temper; the regular priority is the [x] multiplier.';
      } else if (status === 'partial') {
        statusLabel = `PARTIAL · P#${p.rank}${globalId === 'skillRanks' ? ' · other skill' : ' · off-slot'}`;
        if (globalId === 'skillRanks') {
          note = 'Other skill ranks still count toward the 35+ Skill Ranks target, but they are not Whirlwind / All Skills.';
        } else {
          note = (p.offslotNote || `Not in the guide's listed ${guide.title} stats.`);
          if (p.target) note += ` Character target ${p.target}.`;
          note += ` The guide lists this for ${guide.title} elsewhere; it is not one of the top four here.`;
        }
      } else if (status === 'low') {
        statusLabel = 'LOW · P#8 · least important';
        note = `P#8 least-important multiplier: most of it already comes from Skull jewels, and the guide does not list it for ${guide.title}.`;
      } else {
        statusLabel = 'OTHER';
        note = otherNoteFor(ident, rec, guide);
      }

      if (tempered && status !== 'temper') {
        note = `Tempered 5th roll — not counted in the fit verdict or fresh-drop contributions. ${note}`;
        if (!isTemperedTarget && temperedTargetsText) {
          note += ` The guide's recommended ${guide.title} temper is ${temperedTargetsText}.`;
        }
      }

      const row = {
        kind: 'guide', raw: cleanRaw(raw), label, value, valueText: vt, multiplier,
        key, globalId, priorityId: globalId, priorityRank: p ? p.rank : null,
        priorityName: p ? p.name : '', target: p ? p.target : '',
        guideRank, guideTop4, guideListed, inGuide, guideSources: combineGuideDetails(guide, info, status),
        status, statusLabel, weight, countsForFit, countsForList,
        tempered, isTemperedTarget, note,
        source: p ? p.source : '', advice: p ? p.advice : '',
        slotNote: note
      };
      affixes.push(row);

      if (ident.key) {
        if (tempered) temperedKeys.add(key);
        else {
          nonTemperedKeys.add(key);
          // A stat only satisfies a slot target when it actually counts (full, global or
          // listed). An off-skill partial (e.g. Ranks to Leap on Gloves) does not replace
          // the guide's Ranks to Whirlwind target.
          if (status === 'top' || status === 'global' || status === 'listed') presentKeys.add(key);
        }
      }

      // Totals / multipliers / contributions: fresh-drop (non-tempered) guide-relevant hits only.
      if ((status === 'top' || status === 'global' || status === 'listed') && !tempered) {
        if (multiplier) {
          multipliers.push({
            id: key, key, globalId, rank: p ? p.rank : 99, globalRank: p ? p.rank : null,
            name: label, valueText: vt, status, weight, tempered: false,
            guideRank, top4: guideTop4, listed: status === 'listed', isTemperedTarget
          });
        } else if (value != null) {
          const agg = totalsMap.get(key) || {
            id: key, key, globalId, name: label, value: 0, valueText: '', unit: (p && p.unit) || '',
            count: 0, top4: false, listed: false,
            globalRank: p ? p.rank : null, guideRank: null, status, weight: 0
          };
          agg.value += value; agg.count++;
          agg.top4 = agg.top4 || guideTop4;
          agg.listed = agg.listed || status === 'listed';
          if (agg.name !== label && !globalId) agg.name = label;
          if (guideRank != null && (agg.guideRank == null || guideRank < agg.guideRank)) agg.guideRank = guideRank;
          if (status === 'top' || status === 'global' || (agg.status === 'listed' && status !== 'listed')) agg.status = status;
          agg.weight = Math.max(agg.weight, weight);
          totalsMap.set(key, agg);
        }
      } else if (multiplier) {
        // Off-slot / low / tempered multiplier rows stay visible in the multipliers list for
        // reference, but are never part of fresh contributions.
        multipliers.push({
          id: key, key, globalId, rank: p ? p.rank : 99, globalRank: p ? p.rank : null,
          name: label, valueText: vt, status, weight, tempered,
          guideRank, top4: guideTop4, listed: status === 'listed', isTemperedTarget
        });
      }
    }

    const totals = [...totalsMap.values()].sort((a, b) =>
      ((a.globalRank || 99) - (b.globalRank || 99)) ||
      ((a.top4 ? 0 : 1) - (b.top4 ? 0 : 1)) ||
      ((a.guideRank || 99) - (b.guideRank || 99)) ||
      a.name.localeCompare(b.name)
    ).map(t => ({
      ...t,
      valueText: '+' + fmtNum(t.value) + (t.unit || '')
    }));

    multipliers.sort((a, b) =>
      ((a.top4 ? 0 : 1) - (b.top4 ? 0 : 1)) ||
      ((a.rank || 99) - (b.rank || 99)) ||
      a.name.localeCompare(b.name)
    );

    const contributions = [];
    for (const t of totals) {
      contributions.push({
        key: t.key, id: t.key, name: t.name, valueText: t.valueText, kind: 'stat',
        globalId: t.globalId, globalRank: t.globalRank, guideRank: t.guideRank,
        top4: !!t.top4, listed: !!t.listed, status: t.status,
        target: t.globalId && BY_ID[t.globalId] ? BY_ID[t.globalId].target : '',
        tag: t.top4 ? `Top 4 ${guide.title} #${t.guideRank}` : (t.listed ? `Listed ${guide.title} #${t.guideRank}` : `Global P#${t.globalRank}`),
        count: t.count
      });
    }
    for (const m of multipliers) {
      if (m.tempered) continue;
      if (!(m.status === 'top' || m.status === 'global' || m.status === 'listed')) continue;
      contributions.push({
        key: m.key, id: m.key, name: m.name, valueText: m.valueText, kind: 'mult',
        globalId: m.globalId, globalRank: m.globalRank, guideRank: m.guideRank,
        top4: !!m.top4, listed: !!m.listed, status: m.status,
        target: m.globalId && BY_ID[m.globalId] ? BY_ID[m.globalId].target : '',
        tag: m.top4 ? `Top 4 ${guide.title} #${m.guideRank}` : (m.listed ? `Listed ${guide.title} #${m.guideRank}` : `Global P#${m.globalRank}`),
        count: 1
      });
    }
    const statusOrder = { top: 0, global: 1, listed: 2 };
    contributions.sort((a, b) =>
      ((a.top4 ? 0 : 1) - (b.top4 ? 0 : 1)) ||
      ((a.globalRank || 99) - (b.globalRank || 99)) ||
      ((statusOrder[a.status] || 9) - (statusOrder[b.status] || 9)) ||
      ((a.guideRank || 99) - (b.guideRank || 99)) ||
      a.name.localeCompare(b.name)
    );

    // Missing = the guide's top four for this slot that are not present on a fresh (non-tempered) item.
    const missing = (guide.coreTargets || []).filter(t => !presentKeys.has(t.key)).map(t => {
      const p = BY_ID[t.key] || null;
      const e = guide.lookup[t.key];
      return {
        id: t.key, key: t.key,
        rank: p ? p.rank : t.guideRank,
        badge: p ? `P#${p.rank}` : 'TOP 4',
        guideRank: t.guideRank,
        globalRank: p ? p.rank : null,
        isGlobal: !!p,
        name: SHORT_NAMES[t.key] || t.name,
        fullName: t.name,
        characterTarget: p ? p.target : '',
        sourcesText: sourceSummary(guide, e, 'core'),
        temperedOnly: temperedKeys.has(t.key) && !nonTemperedKeys.has(t.key)
      };
    });
    // Missing is based on presentKeys: only non-tempered rows that actually count (top, global
    // or listed). A stat printed only as the tempered 5th roll is still missing on a fresh drop.

    const topHits = affixes.filter(a => !a.tempered && (a.status === 'top' || a.status === 'global'));
    const slotTopHits = topHits.filter(a => a.guideTop4);
    const globalOnlyHits = topHits.filter(a => !a.guideTop4);
    const listedHits = affixes.filter(a => !a.tempered && a.status === 'listed');
    const partial = affixes.filter(a => a.status === 'partial');
    const low = affixes.filter(a => a.status === 'low');
    let mythic = detectMythic(item.name);
    if (!mythic && exactMatch) {
      // The stylized unique name often survives OCR badly; the guide item match is proof enough.
      const m = (PROFILE.mythics || []).find(mm => norm(mm.name) === norm(exactMatch.item.name));
      if (m) mythic = { order: m.order, name: m.name, slot: m.slot, note: m.note, seenAs: trimmed(item.name) };
    }

    function hitSub(n) {
      const g = globalOnlyHits.length;
      const coreTargets = guide.coreTargets || [];
      const coreGot = coreTargets.filter(t => presentKeys.has(t.key)).length;
      const bits = [`${coreGot} of ${coreTargets.length} ${guide.title} top-four target${coreTargets.length === 1 ? '' : 's'} matched`];
      if (g) bits.push(`${g} extra global priorit${g === 1 ? 'y' : 'ies'}`);
      return bits.join('  ·  ');
    }

    let verdict;
    if (topHits.length >= 3) {
      verdict = { grade: 'strong', tone: 'good', title: 'Strong fit', sub: hitSub(topHits.length) };
    } else if (topHits.length === 2) {
      verdict = { grade: 'good', tone: 'good', title: 'Good fit', sub: hitSub(topHits.length) };
    } else if (topHits.length === 1) {
      verdict = { grade: 'some', tone: 'ok', title: 'Some fit', sub: hitSub(topHits.length) };
    } else if (mythic) {
      verdict = {
        grade: 'mythic', tone: 'mythic', title: 'Mythic target #' + mythic.order,
        sub: `${mythic.name} is Mythic priority #${mythic.order} for this build, but no fresh top-four/global stat was read`
      };
    } else if (listedHits.length || partial.length) {
      const bits = [];
      if (listedHits.length) bits.push(`${listedHits.length} lower-listed slot stat${listedHits.length > 1 ? 's' : ''}`);
      if (partial.length) bits.push(`${partial.length} off-slot/other-skill partial${partial.length > 1 ? 's' : ''}`);
      verdict = {
        grade: 'weak', tone: 'warn', title: 'Weak fit',
        sub: `No top-four/global hits for ${guide.title} — only ${bits.join(' and ')}`
      };
    } else if (low.length) {
      verdict = {
        grade: 'low', tone: 'low', title: 'Low priority',
        sub: 'Only the least-important Physical / All Damage Multiplier was detected, and the guide does not list it for this slot'
      };
    } else if (!affixes.length) {
      verdict = { grade: 'none', tone: 'low', title: 'Could not read affixes', sub: 'Check the captured tooltip or try another OCR read' };
    } else {
      verdict = {
        grade: 'none', tone: 'low', title: 'Not a priority item',
        sub: `No top-four ${guide.title}, listed-slot or global Whirlwind stat was detected`
      };
    }

    const otherStats = (Array.isArray(item.otherStats) ? item.otherStats : []).map(o => typeof o === 'string' ? o : (o && o.text) || '').filter(Boolean);
    const gems = otherStats.filter(t => /^Socketed gem:/i.test(t));
    const temperedCount = affixes.filter(a => a.tempered).length;

    return {
      profile: {
        id: PROFILE.id, name: PROFILE.name, variant: PROFILE.variant, sourceUrl: PROFILE.sourceUrl,
        updated: PROFILE.updated, section: PROFILE.section, guideMethod: PROFILE.guideMethod
      },
      item: {
        name: trimmed(item.name || 'Imported Item'), rarity: item.rarity || '', slot, slotName: SLOT_NAMES[slot] || titleCase(slot),
        slotSource: opts.slotOverride ? 'manual' : (item.slotSource || 'type'),
        itemPower: item.itemPower || 0, armor: item.armor || 0, weaponDps: (item.stats && item.stats.weaponDps) || 0,
        aspectName: item.aspectName || '', aspectText: item.aspectText || ''
      },
      guide: {
        key: guide.key, title: guide.title, summary: guide.summary,
        itemSpecific: !!exactMatch,
        itemId: exactMatch ? exactMatch.item.id : null,
        itemNames: (guide.items || []).map(i => i.name),
        topFourTotal: PROFILE.topFourTotal,
        coreTargets: (guide.coreTargets || []).map(t => ({
          key: t.key, name: t.name, shortName: t.shortName, guideRank: t.guideRank,
          sourcesText: sourceSummary(guide, guide.lookup[t.key], 'core'),
          globalRank: BY_ID[t.key] ? BY_ID[t.key].rank : null,
          target: BY_ID[t.key] ? BY_ID[t.key].target : ''
        })),
        secondaryTargets: (guide.secondaryTargets || []).map(t => ({
          key: t.key, name: t.name, shortName: t.shortName, guideRank: t.guideRank,
          sourcesText: sourceSummary(guide, guide.lookup[t.key], 'secondary')
        })),
        temperedTargets: (guide.temperedTargets || []).map(t => ({
          key: t.key, name: t.label || t.name, label: t.label || t.name
        }))
      },
      affixes, totals, multipliers, contributions, missing, mythic, verdict,
      guideItem: exactMatch ? {
        id: exactMatch.item.id, name: exactMatch.item.name, shortName: exactMatch.item.shortName,
        type: exactMatch.item.type, guideSlot: exactMatch.item.guideSlot,
        rows: exactMatch.item.rows, tempered: exactMatch.item.tempered,
        tooltipStats: exactMatch.item.tooltipStats, tip: exactMatch.item.tip
      } : null,
      slotTips: (PROFILE.slotTips && PROFILE.slotTips[slot]) || [],
      gems, otherStats, temperedCount,
      warnings: Array.isArray(parsedResult && parsedResult.warnings) ? parsedResult.warnings.slice() : []
    };
  }

  return {
    evaluate, identifyAffix, priorityFor, slotGroup, guideKeyFor, guideFor, detectGuideItem, detectMythic,
    valueText, rawNumber, cleanRaw, OTHER_LABELS, SLOT_NAMES, SHORT_NAMES, BARB_SKILLS
  };
});
