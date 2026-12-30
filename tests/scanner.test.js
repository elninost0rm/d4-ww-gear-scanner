/* Dependency-free regression checks for the WW Gear Scanner evaluator.
   Run from the project folder with:  node tests/scanner.test.js  */
'use strict';
const assert = require('assert');
const path = require('path');

global.window = global;
const ROOT = path.join(__dirname, '..');
const P = require(path.join(ROOT, 'ws_parser.js'));
const PROF = require(path.join(ROOT, 'ww_profile.js'));
const E = require(path.join(ROOT, 'ww_eval.js'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (err) {
    console.error('FAIL  ' + name + '\n      ' + err.message);
    process.exitCode = 1;
  }
}
function report(text) {
  return E.evaluate(P.parseGear(text));
}
function byLabel(report, label) {
  return report.affixes.find(a => a.label === label);
}

const TUSKHELM = `TUSKHELM OF JORITZ THE MIGHTY
Ancestral Unique Helm
900 Item Power
25 (+25) Quality
2,004 Armor
+139 Strength [100 - 121]
+1,680 Maximum Life [1,226 - 1,450]
+5 Fury Regeneration [3 - 4]
13.1% Cooldown Reduction [5.0 - 8.0]%
+1,550 Maximum Life [1,000 - 1,500]
When you gain Berserking while already Berserk, you become more enraged granting 48%[x] [40 - 50]% increased damage, 6 Fury per second, and 10% Cooldown Reduction.
+90 Strength
+90 Strength`;

const WEAPON = `Obsidian Warcleaver
Ancestral Legendary Two-Hand Sword
900 Item Power
5,610 DPS
+225 Strength [180 - 225]
x28% Critical Strike Damage Multiplier [24 - 32]%
x10% Vulnerable Damage Multiplier [8 - 12]%
+90% Critical Strike Damage [75 - 100]%
+30% All Damage [24 - 36]%
Whirlwind's Critical Strike Chance is increased by 10%[+] and it deals 25%[x] increased damage.`;

const RING = `Loop of Power
Ancestral Legendary Ring
900 Item Power
+6.5% Critical Strike Chance [5.0 - 8.0]%
+7% Vulnerable Damage Multiplier [5 - 10]%
+5 Maximum Fury [3 - 5]
+120 Strength [90 - 120]
+3 to Whirlwind [2 - 3]
Aspect of Anger Management:
After spending 50 Fury, gain Berserking for 5 seconds.
+90 Strength
+90 Strength`;

console.log('Whirlwind profile');
test('Stat Priorities profile mirrors the Endgame guide: 9 ordered priorities with targets', () => {
  const ps = PROF.PROFILE.priorities;
  assert.strictEqual(ps.length, 9);
  assert.deepStrictEqual(ps.map(p => p.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepStrictEqual(ps.map(p => p.name), [
    'Cooldown Reduction', 'Critical Strike Chance', 'Attack Speed', 'Maximum Resource',
    'Skill Ranks', 'Critical Strike Damage Multiplier', 'Vulnerable Damage Multiplier',
    'Physical / All Damage Multiplier', 'Strength'
  ]);
  assert.strictEqual(ps[0].target, '60%');
  assert.strictEqual(ps[1].target, '100%');
  assert.strictEqual(ps[2].target, '67.2%+');
  assert.strictEqual(ps[3].target, '200+');
  assert.strictEqual(ps[4].target, '35+');
  assert.strictEqual(ps[8].target, '2500+');
  assert.ok(/Berú of the Crucible/.test(ps[2].source));
  assert.ok(/Ramaladni/.test(ps[3].source));
  assert.ok(/Gohr/.test(ps[4].source));
  assert.ok(/Skull jewels/.test(ps[7].source));
  assert.ok(/maxroll\.gg\/d4\/build-guides\/whirlwind-barbarian-guide/.test(PROF.PROFILE.sourceUrl));
  assert.strictEqual(PROF.PROFILE.variant, 'Endgame');
  assert.deepStrictEqual(PROF.PROFILE.mythics.map(m => m.order), [1, 2, 3, 4]);
});

test('extra guide notes are captured for the no-alt-tab panel', () => {
  const p = PROF.PROFILE;
  assert.strictEqual(p.runes.length, 2);
  assert.ok(/Bac \+ Gar/.test(p.runes[0].name));
  assert.ok(/Critical Strike Chance/.test(p.runes[0].effect));
  assert.ok(/Igni \+ Jah/.test(p.runes[1].name));
  assert.ok(/Teleport/.test(p.runes[1].effect));
  assert.strictEqual(p.transfiguration.steps[0], '% All / Physical Damage');
  assert.strictEqual(p.transfiguration.steps[p.transfiguration.steps.length - 1], 'All Stats');
  assert.ok(p.equipmentNotes.some(n => /Aspect of Anger Management/.test(n)));
  assert.ok(p.equipmentNotes.some(n => /Kullean Tuning Prism/.test(n)));
  assert.ok(p.equipmentNotes.some(n => /Earthstriker/.test(n)));
  assert.ok(p.talismanNotes.some(n => /Seal of the Diamond Mind/.test(n)));
  assert.ok(p.talismanNotes.some(n => /Stone of Jordan/.test(n) && /Physical Resistance/.test(n)));
  assert.ok(p.bugs.some(b => /One-Handed Axe Expertise/.test(b.title) && /Dust Devil/.test(b.detail)));
  assert.ok(p.slotTips.gloves.some(t => /Gohr/.test(t)));
  assert.ok(p.slotTips.amulet.some(t => /Kullean Tuning Prism/.test(t)));
  assert.ok(p.slotTips.mainhand.some(t => /The Grandfather/.test(t)));
});

console.log('Evaluator');
test('Tuskhelm: Strength + CDR count, gems are ignored, 5th affix is tempered, mythic #3 detected', () => {
  const r = report(TUSKHELM);
  assert.strictEqual(r.item.name, 'Tuskhelm of Joritz the Mighty');
  assert.strictEqual(r.item.slot, 'helm');
  assert.strictEqual(r.affixes.length, 5);
  assert.strictEqual(r.affixes[0].status, 'top');
  assert.strictEqual(r.affixes[0].priorityId, 'strength');
  assert.strictEqual(r.affixes[0].valueText, '+139');
  assert.strictEqual(r.affixes[3].status, 'top');
  assert.strictEqual(r.affixes[3].priorityId, 'cdr');
  assert.strictEqual(r.affixes[3].valueText, '+13.1%');
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].status, 'other');
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText), ['cdr:+13.1%', 'strength:+139']);
  assert.strictEqual(r.gems.length, 1);
  assert.ok(/\+90 Strength/.test(r.gems[0]));
  assert.strictEqual(r.temperedCount, 1);
  assert.strictEqual(r.mythic.order, 3);
  assert.strictEqual(r.verdict.title, 'Good fit');
  assert.deepStrictEqual(r.missing.map(m => m.id), ['maxResource', 'critChance', 'attackSpeed']);
});

test('Weapon: Crit Damage Multiplier is top on weapons; Vulnerable is off-slot; additive lines do not count', () => {
  const r = report(WEAPON);
  assert.strictEqual(r.item.slot, 'mainhand');
  assert.strictEqual(r.item.weaponDps, 5610);
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').status, 'top');
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').valueText, 'x28%');
  assert.strictEqual(byLabel(r, 'Vulnerable Damage Multiplier').status, 'partial');
  assert.ok(/off-slot/.test(byLabel(r, 'Vulnerable Damage Multiplier').statusLabel));
  assert.strictEqual(byLabel(r, 'Critical Strike Damage').status, 'other');
  assert.strictEqual(byLabel(r, 'All Damage').status, 'other');
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText), ['strength:+225']);
  assert.deepStrictEqual(r.multipliers.map(m => m.id + ':' + m.status), ['critDamageMult:top', 'vulnerableMult:partial']);
  assert.deepStrictEqual(r.missing.map(m => m.id), ['critChance', 'cdr', 'attackSpeed']);
  assert.strictEqual(r.verdict.title, 'Good fit');
});

test('Ring: Vulnerable + Crit Chance + Max Fury + Strength + Whirlwind ranks are on-slot; gems do not inflate Strength', () => {
  const r = report(RING);
  assert.strictEqual(r.item.slot, 'ring1');
  const vuln = byLabel(r, 'Vulnerable Damage Multiplier');
  assert.strictEqual(vuln.status, 'top');
  assert.ok(/jewelry and gloves/.test(vuln.slotNote));
  const ranks = byLabel(r, 'Skill Ranks: Whirlwind');
  assert.strictEqual(ranks.status, 'top');
  assert.strictEqual(ranks.tempered, true);
  const maxFury = byLabel(r, 'Maximum Fury');
  assert.strictEqual(maxFury.status, 'top');
  assert.strictEqual(maxFury.priorityId, 'maxResource');
  const str = r.totals.find(t => t.id === 'strength');
  assert.strictEqual(str.value, 120, 'two +90 Strength gems must not be counted');
  assert.strictEqual(str.valueText, '+120');
  assert.deepStrictEqual(r.totals.map(t => t.id), ['critChance', 'maxResource', 'skillRanks', 'strength']);
  assert.deepStrictEqual(r.missing.map(m => m.id), ['cdr', 'attackSpeed']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.strictEqual(r.gems.length, 1);
});

test('trailing [x] turns a Vulnerable Damage line into the multiplier priority', () => {
  const r = report(`Band of Testing
Ancestral Legendary Ring
900 Item Power
+6.0% Vulnerable Damage [x]
+5.0% Critical Strike Chance
+100 Strength
+5% Attack Speed
+500 Maximum Life
An Aspect:
Some power text.
+90 Strength`);
  const vuln = byLabel(r, 'Vulnerable Damage Multiplier');
  assert.ok(vuln, 'expected a Vulnerable Damage Multiplier row');
  assert.strictEqual(vuln.status, 'top');
  assert.strictEqual(vuln.valueText, 'x6.0%');
  assert.ok(!r.totals.some(t => t.id === 'strength' && t.value === 190), 'gem must not be added to Strength');
  assert.strictEqual(r.totals.find(t => t.id === 'strength').value, 100);
});

test('non-Whirlwind skill ranks count as "other skill" partial, not a full priority hit', () => {
  const r = report(`Helm of Leaping
Ancestral Legendary Helm
900 Item Power
+2 to Leap [1 - 2]
+200 Strength [150 - 200]
+500 Maximum Life [400 - 500]
+6.0% Critical Strike Chance [5.0 - 8.0]%
+8.0% Cooldown Reduction [5.0 - 8.0]%
An Aspect:
Some power text.`);
  const leap = byLabel(r, 'Skill Ranks: Leap');
  assert.ok(leap);
  assert.strictEqual(leap.status, 'partial');
  assert.ok(/other skill/.test(leap.statusLabel));
  assert.strictEqual(leap.weight, 0.8);
  assert.strictEqual(r.verdict.title, 'Strong fit'); // Strength + Crit Chance + CDR = 3 top hits
});

test('only off-slot / low-priority stats gives a Weak fit, and least-important multiplier gives Low priority', () => {
  const offslot = report(`Ring of Offslot
Ancestral Legendary Ring
900 Item Power
x20% Critical Strike Damage Multiplier
+500 Maximum Life
+400 Armor
+100 Strength
x10% All Damage Multiplier
An Aspect:
Some power text.`);
  // Strength is a top hit, so remove it in the second item to isolate the off-slot case.
  assert.strictEqual(offslot.verdict.title, 'Some fit');

  const weak = report(`Chest of Offslot
Ancestral Legendary Chest Armor
900 Item Power
x20% Vulnerable Damage Multiplier
+500 Maximum Life
+400 Armor
+200 Maximum Life
+10% Damage Reduction
An Aspect:
Some power text.`);
  const offVuln = byLabel(weak, 'Vulnerable Damage Multiplier');
  assert.strictEqual(offVuln.status, 'partial');
  assert.ok(/off-slot/.test(offVuln.statusLabel));
  assert.strictEqual(weak.verdict.title, 'Weak fit');

  const low = report(`Boots of Least Importance
Ancestral Legendary Boots
900 Item Power
x25% All Damage Multiplier
+500 Maximum Life
+400 Armor
+5% Dodge Chance
+10% Movement Speed
An Aspect:
Some power text.`);
  assert.strictEqual(byLabel(low, 'Physical / All Damage Multiplier').status, 'low');
  assert.strictEqual(low.verdict.title, 'Low priority');
});

test('item with no Stat Priority affixes is "Not a priority item"', () => {
  const r = report(`Plain Boots
Ancestral Legendary Boots
900 Item Power
+500 Maximum Life
+400 Armor
+5% Dodge Chance
+8% Movement Speed
+10% Damage Reduction
An Aspect:
Some power text.`);
  assert.strictEqual(r.totals.length, 0);
  assert.strictEqual(r.verdict.title, 'Not a priority item');
});

test('mythic detection works even with zero priority affixes', () => {
  const r = report(`Gohr's Devastating Grips
Ancestral Mythic Unique Gloves
900 Item Power
+500 Maximum Life
+400 Armor
+5% Dodge Chance
+8% Movement Speed
+10% Damage Reduction
An Aspect:
Some power text.`);
  assert.ok(r.mythic);
  assert.strictEqual(r.mythic.order, 1);
  assert.strictEqual(r.verdict.title, 'Mythic target #1');
});

test('two copies of Strength on one item are both counted and kept as separate rows', () => {
  const r = report(`Helm of Two Strengths
Ancestral Legendary Helm
900 Item Power
+120 Strength
+80 Strength
+6.0% Critical Strike Chance
+8.0% Cooldown Reduction
+5 Maximum Fury
An Aspect:
Some power text.`);
  assert.strictEqual(r.affixes.filter(a => a.priorityId === 'strength').length, 2);
  assert.strictEqual(r.totals.find(t => t.id === 'strength').value, 200);
  assert.strictEqual(r.totals.find(t => t.id === 'strength').valueText, '+200');
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

console.log('\n' + passed + ' checks passed' + (process.exitCode ? ' (with failures)' : '') + '.');
