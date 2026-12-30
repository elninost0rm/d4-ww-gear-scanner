/* Turns a parsed Diablo IV tooltip into a "how does this fit the Whirlwind Stat
   Priorities?" report. Pure functions, dependency-free, used by the local scanner's OCR
   server and by the regression tests. */
(function (root, factory) {
  const PROF = root.WW_PROFILE || (typeof require !== 'undefined' ? require('./ww_profile.js') : null);
  const api = factory(PROF);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WWEval = api;
})(typeof window !== 'undefined' ? window : globalThis, function (WW) {
  'use strict';

  const PROFILE = WW.PROFILE;
  const BY_ID = WW.BY_ID;

  const SLOT_NAMES = {
    helm: 'Helm', chest: 'Chest', gloves: 'Gloves', pants: 'Pants', boots: 'Boots',
    amulet: 'Amulet', ring1: 'Ring 1', ring2: 'Ring 2',
    mainhand: 'Main Hand', offhand: 'Off-Hand', ranged: 'Ranged'
  };
  const WEAPON_SLOTS = new Set(['mainhand', 'offhand', 'ranged']);
  const JEWELRY_SLOTS = new Set(['amulet', 'ring1', 'ring2']);

  const SHORT_NAMES = {
    cdr: 'Cooldown Reduction', critChance: 'Crit Chance', attackSpeed: 'Attack Speed',
    maxResource: 'Max Resource (Fury)', skillRanks: 'Skill Ranks',
    critDamageMult: 'Crit Damage Mult.', vulnerableMult: 'Vulnerable Damage Mult.',
    physAllMult: 'Phys / All Damage Mult.', strength: 'Strength'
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
  // All Skills get full priority credit; other skills still count toward the 35+ rank target
  // but earn a smaller weight and an "other skill" note.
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
  function rawHasPct(raw) { return /%/.test(stripRanges(raw)); }
  function rawIsMultiplier(raw) {
    const t = cleanRaw(raw);
    if (/^[xX]\s*[\d.,%]/.test(t)) return true;
    if (/\[x\]/i.test(raw)) return true;
    if (/\bmultiplier\b/i.test(raw)) return true;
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
    const core = norm(rec.c && rec.c.core);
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
    if (best) return { key: best, name: /^[a-z]+$/.test(best) ? titleCase(best) : best.replace(/\b\w/g, ch => ch.toUpperCase()), onBuild: best === 'whirlwind' };
    return null;
  }

  /* Returns { id, labelOverride?, valueNote?, kind?, onBuild? } when the affix maps to one of the
     nine Maxroll Stat Priorities, otherwise null. */
  function priorityFor(rec, raw) {
    const c = rec && rec.c;
    if (!c) return null;
    const core = norm(c.core);

    if (c.ok && c.type === 'stat') {
      if (c.key === 'cdr') return { id: 'cdr', kind: 'stat' };
      if (c.key === 'critChance') return { id: 'critChance', kind: 'stat' };
      if (c.key === 'attackSpeed') return { id: 'attackSpeed', kind: 'stat' };
      if (c.key === 'str') return { id: 'strength', kind: 'stat' };
      if (c.key === 'allStats') return { id: 'strength', kind: 'stat', labelOverride: 'All Stats (adds Strength)', note: 'via All Stats' };
      // Parser keeps some damage lines as stats even when the tooltip marks them as multipliers
      // (e.g. a trailing "[x]" or a leading "x28%"). Promote those to the matching multiplier.
      if ((c.key === 'allDamage' || c.key === 'dmgPhysical') && rawIsMultiplier(raw)) return { id: 'physAllMult', kind: 'multiplier' };
      if (c.key === 'critDamage' && rawIsMultiplier(raw)) return { id: 'critDamageMult', kind: 'multiplier' };
      if (c.key === 'vulnerableDamage' && rawIsMultiplier(raw)) return { id: 'vulnerableMult', kind: 'multiplier' };
      if (/^max(imum)?\s+(fury|resource|spirit|mana|essence|energy|resolve|wrath)$/.test(core)) {
        return { id: 'maxResource', kind: 'stat', labelOverride: /\bfury\b/.test(core) ? 'Maximum Fury' : undefined };
      }
      return null;
    }

    if (c.ok && c.type === 'mult') {
      if (c.bucket === 'crit') return { id: 'critDamageMult', kind: 'multiplier' };
      if (c.bucket === 'vuln') return { id: 'vulnerableMult', kind: 'multiplier' };
      if (c.bucket === 'global') {
        const text = norm(c.label + ' ' + c.core);
        if (/\b(all|physical)\s+damage\b/.test(text) || /^damage( multiplier)?$/.test(norm(c.core))) {
          return { id: 'physAllMult', kind: 'multiplier' };
        }
      }
      return null;
    }

    // Not modeled by the dashboard parser, but these two are explicitly in the Stat Priorities.
    if (/^max(imum)?\s+(fury|resource|spirit|mana|essence|energy|resolve|wrath)$/.test(core)) {
      return { id: 'maxResource', kind: 'stat', labelOverride: /\bfury\b/.test(core) ? 'Maximum Fury' : undefined };
    }
    const skill = skillRankFor(rec);
    if (skill) {
      return {
        id: 'skillRanks', kind: 'stat', onBuild: skill.onBuild,
        labelOverride: 'Skill Ranks: ' + skill.name
      };
    }
    return null;
  }

  function priorityStatus(pid, group, meta) {
    const p = BY_ID[pid];
    if (pid === 'physAllMult') {
      return { status: 'low', statusLabel: 'P#' + p.rank + ' - least important', weight: p.weight, slotNote: p.slotNote };
    }
    if (pid === 'critDamageMult') {
      if (group === 'weapons') return { status: 'top', statusLabel: 'P#' + p.rank + ' priority', weight: p.weight, slotNote: p.slotNote };
      return { status: 'partial', statusLabel: 'P#' + p.rank + ' - off-slot', weight: p.offslotWeight, slotNote: p.offslotNote };
    }
    if (pid === 'vulnerableMult') {
      if (group === 'jewelry' || group === 'gloves') return { status: 'top', statusLabel: 'P#' + p.rank + ' priority', weight: p.weight, slotNote: p.slotNote };
      return { status: 'partial', statusLabel: 'P#' + p.rank + ' - off-slot', weight: p.offslotWeight, slotNote: p.offslotNote };
    }
    if (pid === 'skillRanks' && meta && meta.onBuild === false) {
      return { status: 'partial', statusLabel: 'P#' + p.rank + ' - other skill', weight: 0.8, slotNote: 'Counts toward the 35+ Skill Ranks target, but it is not Whirlwind / All Skills' };
    }
    if (pid === 'maxResource') {
      const named = (group === 'helm' || group === 'chest' || group === 'weapons');
      return { status: 'top', statusLabel: 'P#' + p.rank + ' priority', weight: p.weight, slotNote: named ? p.slotNote : 'Counts toward 200+; chest, helmet and Ramaladni\'s Magnum Opus are the named gear sources' };
    }
    if (pid === 'skillRanks') {
      return { status: 'top', statusLabel: 'P#' + p.rank + ' priority', weight: p.weight, slotNote: group === 'gloves' ? 'Gohr\'s Devastating Grips is the listed gear source' : 'Counts toward the 35+ Skill Ranks target' };
    }
    return { status: 'top', statusLabel: 'P#' + p.rank + ' priority', weight: p.weight, slotNote: p.slotNote };
  }

  function otherLabel(rec) {
    const c = rec && rec.c;
    if (!c) return cleanRaw(rec && rec.raw);
    if (c.ok && c.type === 'stat') return OTHER_LABELS[c.key] || titleCase(c.label || c.key);
    if (c.ok && c.type === 'mult') return trimmed(c.label || 'Damage Multiplier');
    const core = trimmed(c.core || '');
    return core ? titleCase(core) : cleanRaw(rec.raw);
  }
  function otherNote(rec) {
    const core = norm(rec && rec.c && rec.c.core);
    if (/fury regeneration|resource generation|fury per second/.test(core)) return 'Sustain stat - not one of the nine listed priorities (still useful for Fury)';
    if (/life|armor|resistance|damage reduction|dodge/.test(core)) return 'Survivability stat - not in the guide\'s Stat Priorities';
    if (/vulnerable damage|critical strike damage/.test(core)) return 'Additive damage - the guide prioritizes the [x] multiplier versions';
    return '';
  }

  /* Main entry point. parsedResult = { item, parsed, warnings, lines, confidence } from
     D4Parser.parseGear, plus optional opts: {slotOverride}. */
  function evaluate(parsedResult, opts) {
    opts = opts || {};
    const item = (parsedResult && parsedResult.item) || {};
    const parsed = (parsedResult && parsedResult.parsed) || {};
    const slot = opts.slotOverride || item.slot || 'helm';
    const group = slotGroup(slot);
    const log = Array.isArray(parsed.affixLog) ? parsed.affixLog : [];
    const affixes = [];
    const present = new Set();
    const totalsMap = new Map();
    const multipliers = [];

    for (let i = 0; i < log.length; i++) {
      const rec = log[i];
      const raw = rec.raw || '';
      const tempered = i === 4;
      const hit = priorityFor(rec, raw);
      if (hit) {
        const p = BY_ID[hit.id];
        const meta = priorityStatus(hit.id, group, hit);
        const value = rawNumber(raw);
        const multiplier = meta.status !== 'other' && (hit.id === 'critDamageMult' || hit.id === 'vulnerableMult' || hit.id === 'physAllMult');
        const label = hit.labelOverride || p.name;
        const vt = valueText(raw, { multiplier });
        const row = {
          kind: 'priority', raw: cleanRaw(raw), label, value, valueText: vt, multiplier,
          priorityId: p.id, priorityRank: p.rank, priorityName: p.name, target: p.target,
          status: meta.status, statusLabel: meta.statusLabel, weight: meta.weight,
          slotNote: meta.slotNote, tempered, note: hit.note || '', source: p.source, advice: p.advice
        };
        affixes.push(row);
        present.add(p.id);
        if (meta.status !== 'low' || p.id === 'physAllMult') {
          if (p.kind === 'multiplier' || multiplier) {
            multipliers.push({ id: p.id, rank: p.rank, name: label, valueText: vt, status: meta.status, tempered });
          } else if (value != null) {
            const agg = totalsMap.get(p.id) || { id: p.id, rank: p.rank, name: label, value: 0, valueText: '', unit: p.unit || '', tempered: false, count: 0 };
            agg.value += value; agg.count++; agg.tempered = agg.tempered || tempered;
            if (agg.name !== label) agg.name = p.name;
            totalsMap.set(p.id, agg);
          }
        }
      } else {
        const c = rec.c;
        const mult = c && c.ok && c.type === 'mult';
        const label = otherLabel(rec);
        const vt = valueText(raw, { multiplier: mult });
        affixes.push({
          kind: 'other', raw: cleanRaw(raw), label, value: rawNumber(raw), valueText: vt, multiplier: !!mult,
          status: 'other', statusLabel: 'Other', weight: 0, slotNote: '', tempered, note: otherNote(rec)
        });
      }
    }

    const totals = [...totalsMap.values()].sort((a, b) => a.rank - b.rank).map(t => ({
      ...t, valueText: '+' + fmtNum(t.value) + (t.unit || '')
    }));
    multipliers.sort((a, b) => a.rank - b.rank);

    const topHits = affixes.filter(a => a.status === 'top');
    const partial = affixes.filter(a => a.status === 'partial');
    const low = affixes.filter(a => a.status === 'low');
    const mythic = detectMythic(item.name);

    let verdict;
    if (topHits.length >= 3) {
      verdict = { grade: 'strong', tone: 'good', title: 'Strong fit', sub: topHits.length + ' on-slot Whirlwind priorities on this item' };
    } else if (topHits.length === 2) {
      verdict = { grade: 'good', tone: 'good', title: 'Good fit', sub: '2 on-slot Whirlwind priorities on this item' };
    } else if (topHits.length === 1) {
      verdict = { grade: 'some', tone: 'ok', title: 'Some fit', sub: '1 on-slot Whirlwind priority on this item' };
    } else if (mythic) {
      verdict = { grade: 'mythic', tone: 'mythic', title: 'Mythic target #' + mythic.order, sub: mythic.name + ' is Mythic priority #' + mythic.order + ' for this build' };
    } else if (partial.length) {
      verdict = { grade: 'weak', tone: 'warn', title: 'Weak fit', sub: 'No on-slot priorities - the listed stat' + (partial.length > 1 ? 's are' : ' is') + ' off-slot or for another skill' };
    } else if (low.length) {
      verdict = { grade: 'low', tone: 'low', title: 'Low priority', sub: 'Only the least-important damage multiplier was detected' };
    } else if (!affixes.length) {
      verdict = { grade: 'none', tone: 'low', title: 'Could not read affixes', sub: 'Check the captured tooltip or try another OCR read' };
    } else {
      verdict = { grade: 'none', tone: 'low', title: 'Not a priority item', sub: 'No Whirlwind Stat Priority affixes detected' };
    }

    const slotList = PROFILE.slotPriorities[group] || [];
    const missing = slotList.filter(id => !present.has(id)).map(id => {
      const p = BY_ID[id];
      return { id, rank: p.rank, name: SHORT_NAMES[id] || p.name, fullName: p.name };
    });

    const otherStats = (Array.isArray(item.otherStats) ? item.otherStats : []).map(o => typeof o === 'string' ? o : (o && o.text) || '').filter(Boolean);
    const gems = otherStats.filter(t => /^Socketed gem:/i.test(t));
    const temperedCount = affixes.filter(a => a.tempered).length;

    return {
      profile: { id: PROFILE.id, name: PROFILE.name, variant: PROFILE.variant, sourceUrl: PROFILE.sourceUrl, updated: PROFILE.updated, section: PROFILE.section },
      item: {
        name: trimmed(item.name || 'Imported Item'), rarity: item.rarity || '', slot, slotName: SLOT_NAMES[slot] || titleCase(slot),
        itemPower: item.itemPower || 0, armor: item.armor || 0, weaponDps: (item.stats && item.stats.weaponDps) || 0,
        aspectName: item.aspectName || '', aspectText: item.aspectText || ''
      },
      affixes, totals, multipliers, mythic, verdict, missing,
      slotTips: (PROFILE.slotTips && PROFILE.slotTips[slot]) || [],
      gems, otherStats, temperedCount,
      warnings: Array.isArray(parsedResult && parsedResult.warnings) ? parsedResult.warnings.slice() : []
    };
  }

  return {
    evaluate, priorityFor, priorityStatus, slotGroup, detectMythic, valueText, rawNumber,
    cleanRaw, OTHER_LABELS, SLOT_NAMES, BARB_SKILLS
  };
});
