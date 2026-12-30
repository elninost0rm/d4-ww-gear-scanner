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
function report(text, slotOverride) {
  return E.evaluate(P.parseGear(text), slotOverride ? { slotOverride } : undefined);
}
function byLabel(report, label) {
  return report.affixes.find(a => a.label === label);
}
function missingIds(report) {
  return report.missing.map(m => m.id);
}

const TUSKHELM_SAMPLE = `TUSKHELM OF JORITZ THE MIGHTY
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

const TUSKHELM_GUIDE = `Tuskhelm of Joritz the Mighty
Ancestral Mythic Unique Helm
900 Item Power
25 Quality
2,004 Armor
16.0% Cooldown Reduction [16.0]%
+25 Maximum Resource [25]
+151 Strength [151]
+1,813 Maximum Life [1,813]
+3,000 Armor [3,000]
When you gain Berserking while already Berserk, you become more enraged granting 65%[x] [65]% increased damage, 6 Fury per second, and 10% Cooldown Reduction.
+90 Strength
+90 Strength`;

const GRANDFATHER = `The Grandfather
Ancestral Mythic Unique Two-Handed Sword
900 Item Power
+34.0% Critical Strike Chance [34.0]%
+450 Strength [375 - 450]
+5,500 Maximum Life [4,578 - 5,500]
x63% Critical Strike Damage Multiplier [33 - 63]%
+7.5% Critical Strike Chance [3.0 - 7.5]%
An Aspect:
Some power text.`;

const HEAVY_HITTING = `Heavy Hitting Obsidian Blade
Ancestral Legendary Sword
900 Item Power
x50% Critical Strike Damage Multiplier [50]%
+225 Strength [188 - 225]
+2,750 Maximum Life [2,289 - 2,750]
x13% Physical Damage Multiplier [9 - 13]%
+3.8% Critical Strike Chance [1.5 - 3.8]%
An Aspect:
Some power text.`;

const RAMALADNI = `Ramaladni's Magnum Opus
Ancestral Mythic Unique Sword
900 Item Power
x50% Critical Strike Damage Multiplier [50]%
+25 Maximum Resource [25]
+225 Strength [225]
+2,750 Maximum Life [2,750]
+3.8% Critical Strike Chance [3.8]%
An Aspect:
Some power text.`;

const TIBAULTS = `Tibault's Will
Ancestral Mythic Unique Pants
900 Item Power
2,004 Armor
+242 Strength [180 - 225]
+1,813 Maximum Life [1,226 - 1,450]
+3,125 Armor [2,500 - 3,500]
+5 Fury Regeneration [3 - 4]
+2,250 Maximum Life [1,500 - 2,000]
An Aspect:
Some power text.`;

const EARTHSTRIKER = `Earthstriker's Runic Cleats
Ancestral Legendary Boots
900 Item Power
+242 Strength [180 - 225]
+30% Movement Speed [20 - 30]%
+5 Fury Regeneration [3 - 4]
+1,813 Maximum Life [1,226 - 1,450]
+38% Movement Speed [30 - 40]%
An Aspect:
Some power text.`;

const HEAVENLY_STRENGTH = `Runic Mail of Heavenly Strength
Ancestral Legendary Chest Armor
900 Item Power
3,506 Armor
+40 Maximum Resource [40]
+151 Strength [125 - 151]
+1,813 Maximum Life [1,533 - 1,813]
+3,125 Armor [2,453 - 3,125]
+2,250 Maximum Life [1,500 - 2,250]
An Aspect:
Some power text.`;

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

const LEAP_GLOVES = `Gloves of Leaping
Ancestral Legendary Gloves
900 Item Power
+10.0% Critical Strike Chance [8.0 - 10.0]%
x56% Vulnerable Damage Multiplier [45 - 60]%
+2 to Leap [1 - 2]
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
An Aspect:
Some power text.`;

const WEAK_HELM = `Helm of Offslot
Ancestral Legendary Helm
900 Item Power
x20% Vulnerable Damage Multiplier [15 - 25]%
x20% Critical Strike Damage Multiplier [15 - 25]%
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
+10.0% Fire Resistance [5.0 - 10.0]%
An Aspect:
Some power text.`;

const LOW_BOOTS = `Boots of Least Importance
Ancestral Legendary Boots
900 Item Power
x25% All Damage Multiplier [15 - 25]%
+400 Armor [300 - 500]
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
+10.0% Fire Resistance [5.0 - 10.0]%
An Aspect:
Some power text.`;

const PLAIN_HELM = `Plain Helm
Ancestral Legendary Helm
900 Item Power
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
+10.0% Fire Resistance [5.0 - 10.0]%
+8.0% Lucky Hit Chance [5.0 - 8.0]%
+10.0% Resistance to All Elements [5.0 - 10.0]%
An Aspect:
Some power text.`;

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

test('guide snapshot carries all 12 Equipment-tab items, tooltip stats, numbered rows and tempers', () => {
  const p = PROF.PROFILE;
  assert.strictEqual(p.guideItems.length, 12);
  for (const it of p.guideItems) {
    assert.ok(it.name && it.group && it.guideSlot, 'item metadata for ' + it.name);
    assert.ok(it.rows.length >= 4, 'numbered Stat Priority rows for ' + it.name);
    assert.ok(it.tempered && it.tempered.key && it.tempered.label, 'temper target for ' + it.name);
    assert.ok(it.tooltipStats.length >= 5, 'Equipment-tab tooltip stats for ' + it.name);
    assert.ok(it.tip, 'author tip for ' + it.name);
  }
  const life = p.cumulative.find(c => c.key === 'life');
  assert.strictEqual(life.top4Count, 8, 'Maximum Life is top-four on 8 of 12 guide pieces');
  assert.ok(p.slotGuides.pants.lookup.furyRegen.core, 'Fury Regen is top-four on Pants');
  assert.ok(p.slotGuides.boots.lookup.moveSpeed.core, 'Movement Speed is top-four on Boots');
  assert.ok(p.slotGuides.boots.lookup.furyRegen.core, 'Fury Regen is top-four on Boots');
  assert.ok(p.slotGuides.chest.lookup.life.core && p.slotGuides.chest.lookup.armor.core, 'Chest values Life + Armor');
  assert.ok(p.slotGuides.weapons.lookup.weaponDamage.core, 'Weapon Damage is top-four on the Channeling mace');
  assert.strictEqual(p.slotGuides.amulet.lookup.physAllMult.core, false, 'Phys/All mult is listed #5 on Amulet, not top-four');
  assert.strictEqual(p.slotGuides.amulet.lookup.physAllMult.secondary, true);
  assert.deepStrictEqual(p.itemGuides.ramaladni.coreTargets.map(t => t.key),
    ['critDamageMult', 'maxResource', 'strength', 'life']);
  assert.deepStrictEqual(p.itemGuides.ramaladni.temperedTargets.map(t => t.key), ['critChance']);
  assert.deepStrictEqual(p.itemGuides.grandfather.coreTargets.map(t => t.key),
    ['critChance', 'strength', 'life', 'critDamageMult']);
  assert.deepStrictEqual(p.itemGuides.heavyHitting.coreTargets.map(t => t.key),
    ['critDamageMult', 'strength', 'life', 'physAllMult']);
});

test('exact guide items are detected by name/aspect for slot-specific evaluation', () => {
  assert.strictEqual(E.detectGuideItem('The Grandfather', '').item.id, 'grandfather');
  assert.strictEqual(E.detectGuideItem("Ramaladni's Magnum Opus", '').item.id, 'ramaladni');
  assert.strictEqual(E.detectGuideItem('Heavy Hitting Obsidian Blade', '').item.id, 'heavyHitting');
  assert.strictEqual(E.detectGuideItem('Bonebreaker of Channeling', '').item.id, 'channeling');
  assert.strictEqual(E.detectGuideItem('Tuskhelm of Joritz the Mighty', '').item.id, 'tuskhelm');
  assert.strictEqual(E.detectGuideItem('Plain Iron Helm', ''), null);
  assert.strictEqual(E.guideFor('ring1').key, 'rings');
  assert.strictEqual(E.guideFor('mainhand').key, 'weapons');
  assert.strictEqual(E.guideFor('pants').key, 'pants');
});

console.log('Evaluator: global + per-slot blend');
test('Tuskhelm sample: Life counts as a Helm top-four hit; Fury Regen is off-slot; tempered 5th is excluded', () => {
  const r = report(TUSKHELM_SAMPLE);
  assert.strictEqual(r.item.name, 'Tuskhelm of Joritz the Mighty');
  assert.strictEqual(r.item.slot, 'helm');
  assert.strictEqual(r.affixes.length, 5);
  assert.strictEqual(r.affixes[0].status, 'top');
  assert.strictEqual(r.affixes[0].priorityId, 'strength');
  assert.strictEqual(r.affixes[0].valueText, '+139');
  assert.strictEqual(r.affixes[1].status, 'top');
  assert.strictEqual(r.affixes[1].key, 'life');
  assert.strictEqual(r.affixes[1].guideRank, 4);
  assert.strictEqual(r.affixes[1].countsForFit, true);
  assert.strictEqual(r.affixes[2].status, 'other');
  assert.ok(/Not in the guide's listed Helm stats/.test(r.affixes[2].note));
  assert.strictEqual(r.affixes[3].status, 'top');
  assert.strictEqual(r.affixes[3].priorityId, 'cdr');
  assert.strictEqual(r.affixes[3].valueText, '+13.1%');
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].status, 'top');
  assert.strictEqual(r.affixes[4].countsForFit, false, 'tempered 5th roll must not count in the fit verdict');
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText), ['cdr:+13.1%', 'strength:+139', 'life:+1,680']);
  assert.strictEqual(r.totals.find(t => t.id === 'life').value, 1680, 'tempered duplicate Life must not be added');
  assert.deepStrictEqual(missingIds(r), ['maxResource']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/3 of 4 Helm top-four targets matched/.test(r.verdict.sub));
  assert.strictEqual(r.gems.length, 1);
  assert.ok(/\+90 Strength/.test(r.gems[0]));
  assert.strictEqual(r.temperedCount, 1);
  assert.strictEqual(r.mythic.order, 3);
});

test("Tuskhelm actual guide tooltip: 4/4 top-four targets, Armor temper flagged but excluded, gem Strength ignored", () => {
  const r = report(TUSKHELM_GUIDE);
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guideItem.id, 'tuskhelm');
  assert.strictEqual(r.missing.length, 0);
  assert.strictEqual(r.affixes[4].label, 'Armor');
  assert.strictEqual(r.affixes[4].status, 'temper');
  assert.strictEqual(r.affixes[4].isTemperedTarget, true);
  assert.strictEqual(r.affixes[4].countsForFit, false);
  assert.strictEqual(r.affixes[4].countsForList, false);
  assert.ok(/Armor/.test(r.affixes[4].note));
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText),
    ['cdr:+16%', 'maxResource:+25', 'strength:+151', 'life:+1,813']);
  assert.ok(!r.totals.some(t => t.id === 'armor'), 'tempered Armor must not be in fresh-drop totals');
  assert.strictEqual(r.totals.find(t => t.id === 'strength').value, 151, 'socketed +90 Strength gems are not counted');
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/4 of 4 Helm top-four targets matched/.test(r.verdict.sub));
  assert.strictEqual(r.gems.length, 1);
});

test('Exact Grandfather uses its own Slicing Weapon list: 4/4 hit, missing empty, tempered Crit Chance excluded', () => {
  const r = report(GRANDFATHER);
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guideItem.id, 'grandfather');
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].countsForFit, false);
  assert.strictEqual(r.totals.find(t => t.id === 'critChance').value, 34, 'tempered +7.5% Crit Chance is not added');
  assert.strictEqual(r.affixes[3].status, 'top');
  assert.strictEqual(r.affixes[3].key, 'critDamageMult');
  assert.strictEqual(r.missing.length, 0);
  assert.ok(!r.missing.some(m => m.id === 'maxResource' || m.id === 'weaponDamage'),
    'must not borrow the Ramaladni/Channeling targets when the exact guide weapon matched');
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/4 of 4 Weapons top-four targets matched/.test(r.verdict.sub));
  assert.strictEqual(r.guideItem.tooltipStats.length, 5);
});

test('Exact Heavy Hitting: Physical Damage Multiplier is a real #4 top-four hit; Crit Chance 5th is the temper', () => {
  const r = report(HEAVY_HITTING);
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guideItem.id, 'heavyHitting');
  const phys = byLabel(r, 'Physical / All Damage Multiplier');
  assert.strictEqual(phys.status, 'top');
  assert.strictEqual(phys.guideRank, 4);
  assert.strictEqual(phys.countsForFit, true);
  assert.strictEqual(phys.valueText, 'x13%');
  const crit = byLabel(r, 'Critical Strike Chance');
  assert.strictEqual(crit.tempered, true);
  assert.strictEqual(crit.status, 'temper');
  assert.strictEqual(crit.countsForFit, false);
  assert.strictEqual(r.missing.length, 0);
  assert.deepStrictEqual(r.multipliers.map(m => m.id + ':' + m.status), ['critDamageMult:top', 'physAllMult:top']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

test('Exact Ramaladni uses Mainhand list: Max Resource counts, Crit Chance 5th is the temper, not a top-four hit', () => {
  const r = report(RAMALADNI);
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guideItem.id, 'ramaladni');
  const maxRes = byLabel(r, 'Maximum Resource');
  assert.strictEqual(maxRes.status, 'top');
  assert.strictEqual(maxRes.guideRank, 2);
  assert.strictEqual(maxRes.countsForFit, true);
  const crit = byLabel(r, 'Critical Strike Chance');
  assert.strictEqual(crit.tempered, true);
  assert.strictEqual(crit.status, 'temper');
  assert.strictEqual(crit.countsForFit, false);
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText),
    ['maxResource:+25', 'strength:+225', 'life:+2,750']);
  assert.strictEqual(r.missing.length, 0);
  assert.ok(!r.multipliers.some(m => m.id === 'physAllMult'), 'Ramaladni tooltip has no Phys/All multiplier roll');
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

test("Tibault's Will: Life, Armor and Fury Regen are needed Pants top-four rolls; tempered Life duplicate is excluded", () => {
  const r = report(TIBAULTS);
  assert.strictEqual(r.item.slot, 'pants');
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guideItem.id, 'tibaults');
  const life = r.affixes[1];
  const armor = r.affixes[2];
  const fury = r.affixes[3];
  assert.strictEqual(life.status, 'top');
  assert.strictEqual(life.key, 'life');
  assert.strictEqual(life.guideRank, 2);
  assert.strictEqual(life.countsForFit, true);
  assert.strictEqual(armor.status, 'top');
  assert.strictEqual(armor.key, 'armor');
  assert.strictEqual(armor.guideRank, 3);
  assert.strictEqual(armor.countsForFit, true);
  assert.strictEqual(fury.status, 'top');
  assert.strictEqual(fury.key, 'furyRegen');
  assert.strictEqual(fury.guideRank, 4);
  assert.strictEqual(fury.countsForFit, true);
  assert.ok(/top four for Pants/.test(fury.note));
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.totals.find(t => t.id === 'life').value, 1813);
  assert.strictEqual(r.totals.find(t => t.id === 'armor').value, 3125);
  assert.strictEqual(r.totals.find(t => t.id === 'furyRegen').value, 5);
  assert.strictEqual(r.missing.length, 0);
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

test("Earthstriker's boots: Movement Speed and Fury Regen are needed; tempered Movement Speed is excluded", () => {
  const r = report(EARTHSTRIKER);
  assert.strictEqual(r.item.slot, 'boots');
  assert.strictEqual(r.guideItem.id, 'boots');
  const ms = byLabel(r, 'Movement Speed');
  assert.ok(ms, 'first Movement Speed roll should be parsed');
  assert.strictEqual(r.affixes[1].status, 'top');
  assert.strictEqual(r.affixes[1].key, 'moveSpeed');
  assert.strictEqual(r.affixes[1].guideRank, 2);
  assert.strictEqual(r.affixes[1].countsForFit, true);
  assert.strictEqual(r.affixes[2].status, 'top');
  assert.strictEqual(r.affixes[2].key, 'furyRegen');
  assert.strictEqual(r.affixes[2].guideRank, 3);
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].status, 'top');
  assert.strictEqual(r.affixes[4].countsForFit, false);
  assert.strictEqual(r.totals.find(t => t.id === 'moveSpeed').value, 30, 'tempered +38% Move Speed does not stack into the fresh total');
  assert.strictEqual(r.totals.find(t => t.id === 'furyRegen').value, 5);
  assert.ok(/top four for Boots/.test(r.affixes[1].note));
  assert.strictEqual(r.missing.length, 0);
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

test('Heavenly Strength chest: Max Resource, Strength, Life and Armor all count; tempered Life is excluded', () => {
  const r = report(HEAVENLY_STRENGTH);
  assert.strictEqual(r.item.slot, 'chest');
  assert.strictEqual(r.guideItem.id, 'chest');
  assert.strictEqual(r.affixes[2].status, 'top');
  assert.strictEqual(r.affixes[2].key, 'life');
  assert.strictEqual(r.affixes[2].countsForFit, true);
  assert.strictEqual(r.affixes[3].status, 'top');
  assert.strictEqual(r.affixes[3].key, 'armor');
  assert.strictEqual(r.affixes[3].countsForFit, true);
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].status, 'top');
  assert.strictEqual(r.affixes[4].countsForFit, false);
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText),
    ['maxResource:+40', 'strength:+151', 'life:+1,813', 'armor:+3,125']);
  assert.strictEqual(r.missing.length, 0);
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

console.log('Evaluator: global priorities, off-slot and temper rules');
test('Weapon (not an exact guide name): Crit Damage Mult is top; Vulnerable is off-slot; additive lines do not count', () => {
  const r = report(WEAPON);
  assert.strictEqual(r.item.slot, 'mainhand');
  assert.strictEqual(r.item.weaponDps, 5610);
  assert.strictEqual(r.guide.itemSpecific, false);
  assert.strictEqual(r.guide.key, 'weapons');
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').status, 'top');
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').valueText, 'x28%');
  assert.strictEqual(byLabel(r, 'Vulnerable Damage Multiplier').status, 'partial');
  assert.ok(/off-slot/.test(byLabel(r, 'Vulnerable Damage Multiplier').statusLabel));
  assert.strictEqual(byLabel(r, 'Critical Strike Damage').status, 'other');
  assert.strictEqual(byLabel(r, 'All Damage').status, 'other');
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.deepStrictEqual(r.totals.map(t => t.id + ':' + t.valueText), ['strength:+225']);
  assert.deepStrictEqual(r.multipliers.map(m => m.id + ':' + m.status), ['critDamageMult:top', 'vulnerableMult:partial']);
  assert.deepStrictEqual(missingIds(r), ['critChance', 'maxResource', 'weaponDamage', 'life', 'physAllMult']);
  assert.strictEqual(r.verdict.title, 'Good fit');
  assert.ok(/2 of 7 Weapons top-four targets matched/.test(r.verdict.sub));
});

test('Ring sample: Vulnerable + Crit Chance + Max Fury + Strength count; Whirlwind ranks as tempered 5th do not', () => {
  const r = report(RING);
  assert.strictEqual(r.item.slot, 'ring1');
  const vuln = byLabel(r, 'Vulnerable Damage Multiplier');
  assert.strictEqual(vuln.status, 'top');
  assert.strictEqual(vuln.guideRank, 2);
  assert.ok(/top four for Rings/.test(vuln.note));
  const crit = byLabel(r, 'Critical Strike Chance');
  assert.strictEqual(crit.status, 'global');
  assert.strictEqual(crit.guideTop4, false);
  assert.ok(/Global P#2/.test(crit.note));
  const ranks = byLabel(r, 'Skill Ranks: Whirlwind');
  assert.strictEqual(ranks.status, 'global');
  assert.strictEqual(ranks.tempered, true);
  assert.strictEqual(ranks.countsForFit, false);
  assert.ok(/Tempered 5th roll/.test(ranks.note));
  assert.ok(/recommended Rings temper/.test(ranks.note));
  const maxFury = byLabel(r, 'Maximum Fury');
  assert.strictEqual(maxFury.status, 'global');
  assert.strictEqual(maxFury.priorityId, 'maxResource');
  const str = r.totals.find(t => t.id === 'strength');
  assert.strictEqual(str.value, 120, 'two +90 Strength gems must not be counted');
  assert.strictEqual(str.valueText, '+120');
  assert.deepStrictEqual(r.totals.map(t => t.id), ['critChance', 'maxResource', 'strength']);
  assert.deepStrictEqual(r.multipliers.map(m => m.id + ':' + m.status), ['vulnerableMult:top']);
  assert.deepStrictEqual(missingIds(r), ['cdr', 'critDamageMult', 'attackSpeed']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/1 of 4 Rings top-four targets matched/.test(r.verdict.sub));
  assert.ok(/3 extra global priorities/.test(r.verdict.sub));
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
  assert.ok(!r.totals.some(t => t.id === 'life'), 'tempered 5th Life is not a fresh-drop contribution');
  assert.deepStrictEqual(missingIds(r), ['cdr', 'critDamageMult']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
});

test("non-Whirlwind skill ranks are a partial and do not satisfy Gloves' Ranks to Whirlwind target", () => {
  const r = report(LEAP_GLOVES);
  const leap = byLabel(r, 'Skill Ranks: Leap');
  assert.ok(leap);
  assert.strictEqual(leap.status, 'partial');
  assert.ok(/other skill/.test(leap.statusLabel));
  assert.strictEqual(leap.weight, 0.8);
  assert.strictEqual(leap.countsForFit, false);
  assert.deepStrictEqual(missingIds(r), ['critDamageMult', 'skillRanks']);
  assert.strictEqual(r.verdict.title, 'Good fit');
  assert.ok(/2 of 4 Gloves top-four targets matched/.test(r.verdict.sub));
});

test('explicit slot override re-evaluates the same tooltip against the new slot goals', () => {
  const asRing = report(RING);
  assert.deepStrictEqual(missingIds(asRing), ['cdr', 'critDamageMult', 'attackSpeed']);
  const asBoots = report(RING, 'boots');
  assert.strictEqual(asBoots.item.slot, 'boots');
  assert.strictEqual(asBoots.guide.key, 'boots');
  assert.deepStrictEqual(missingIds(asBoots), ['moveSpeed', 'furyRegen', 'life']);
  assert.strictEqual(asBoots.verdict.title, 'Strong fit');
  assert.ok(/1 of 4 Boots top-four targets matched/.test(asBoots.verdict.sub));
});

test('uniques are recognised from their unique effect text when the decorative name OCR fails', () => {
  const r = report(`Chlagagter
Ancestral Unique Sword
900 Item Power
1,876 Damage Per Second
[1,392 - 2,020] Damage per Hit
1.10 Attacks per Second
+136 Weapon Damage [94 - 157]
+225 Strength
+599 Life on Kill +[526 - 632]
+18 Maximum Resource [15 - 20]
Skills deal 0.41%[x] [0.35 - 0.50]% increased damage per point of Fury you have, but 7% Fury Drains per second while in combat.
Empty Socket`);
  assert.strictEqual(r.guide.itemSpecific, true);
  assert.strictEqual(r.guide.itemId, 'ramaladni');
  assert.strictEqual(r.mythic.order, 2, 'Mythic order still resolves without the item name');
  assert.deepStrictEqual(r.missing.map(m => m.id), ['critDamageMult', 'life'],
    'Ramaladni is scored against its own list, not the four-weapon union');
  assert.strictEqual(r.verdict.title, 'Good fit');
  assert.ok(/2 of 4 Weapons top-four targets matched/.test(r.verdict.sub));

  const gohr = report(`Garbled Name
Ancestral Mythic Unique Gloves
900 Item Power
+10.6% Critical Strike Chance
x56% Vulnerable Damage Multiplier
x63% Critical Strike Damage Multiplier
+4 to Whirlwind
+75% Critical Strike Damage
Whirlwind deals 117% increased damage and pulls enemies to you every 2 seconds.`);
  assert.strictEqual(gohr.guide.itemId, 'gohrs');
  assert.strictEqual(gohr.mythic.order, 1);

  const gf = report(`Garbled Blade
Ancestral Mythic Unique Two-Handed Sword
900 Item Power
4,146 Damage Per Second
+34.0% Critical Strike Chance
+450 Strength
+5,500 Maximum Life
x63% Critical Strike Damage Multiplier
+7.5% Critical Strike Chance
Increases your Critical Strike Damage by 120%[x].`);
  assert.strictEqual(gf.guide.itemId, 'grandfather');
  assert.deepStrictEqual(gf.missing.map(m => m.id), []);
});

console.log('OCR robustness: real tooltip noise');
test('real amulet OCR: a junk-prefixed multiplier and a range on its own line still yield all four affixes', () => {
  const r = report(`| M@NUMENTAL     écuaé i
Ancestral Rare Amulet                   Ee
900 Item Power
25 (# +25) Quality

       288 All Resist (-2.1% Toughness)

• +9.8% Critical Strike Chance [6.5 -
|           8.5]%
|        2 x29% Vulnerable Damage Multiplier
[16 - 28]%
| • 10.0% Cooldown Reduction [5.0 -
8.0]%
@ +4 to All Skills [2 - 4]
     (Empty Socket
Requires Level 70

|                                                  Account Bound

                                       Sell Value: 14,789 #

                                                   Tempers: 3/3

   "• Select

  Compare                                                  |

  Unmark Item`);
  assert.strictEqual(r.item.slot, 'amulet');
  assert.strictEqual(r.item.slotSource, 'type');
  assert.strictEqual(r.affixes.length, 4);
  assert.deepStrictEqual(r.affixes.map(a => a.label),
    ['Critical Strike Chance', 'Vulnerable Damage Multiplier', 'Cooldown Reduction', 'Skill Ranks: All Skills']);
  assert.strictEqual(r.affixes[1].valueText, 'x29%', 'the stray "2" before x29% must not become the roll');
  assert.strictEqual(r.affixes[1].status, 'top');
  assert.strictEqual(r.affixes[1].guideRank, 2);
  assert.strictEqual(r.affixes[2].status, 'top');
  assert.strictEqual(r.affixes[2].guideRank, 1);
  assert.strictEqual(r.affixes[3].status, 'global');
  assert.strictEqual(r.affixes[3].tempered, false);
  assert.deepStrictEqual(missingIds(r), ['critDamageMult']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/3 of 4 Amulet top-four targets matched/.test(r.verdict.sub));
  assert.ok(!/Vulnerable Damage Multiplier/.test(r.item.aspectText || ''),
    'the aspect block must not swallow affix lines');
});

test('an unrecognized line after the affixes does not open the aspect block and swallow the rest', () => {
  const r = report(`Test Ring
Ancestral Legendary Ring
900 Item Power
+6.0% Critical Strike Chance
7 x25% Vulnerable Damage Multiplier
+16.0% Cooldown Reduction
+12.5% Attack Speed`);
  assert.strictEqual(r.affixes.length, 4);
  assert.strictEqual(byLabel(r, 'Vulnerable Damage Multiplier').valueText, 'x25%');
  assert.strictEqual(byLabel(r, 'Cooldown Reduction').status, 'top');
  assert.strictEqual(byLabel(r, 'Attack Speed').status, 'top');
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.deepStrictEqual(missingIds(r), ['critDamageMult']);
});

console.log('Slot inference when the item-type line is unreadable');test('a ring whose type line was missed is scored as a ring, not defaulted to Helm', () => {
  const r = report(`Anc Oial Ulnul Nie
900 Item Power
173 All Resist
+118 Strength [100 - 121]
+1,338 Maximum Life [1,226 - 1,450]
x25% Critical Strike Damage Multiplier [13 - 25]%
x11% Vulnerable Damage Multiplier [8 - 14]%
Empty Socket`);
  assert.strictEqual(r.item.slot, 'ring1');
  assert.strictEqual(r.item.slotSource, 'layout');
  assert.strictEqual(r.guide.key, 'rings');
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').status, 'top');
  assert.strictEqual(byLabel(r, 'Critical Strike Damage Multiplier').guideRank, 3);
  assert.strictEqual(byLabel(r, 'Vulnerable Damage Multiplier').status, 'top');
  assert.strictEqual(byLabel(r, 'Vulnerable Damage Multiplier').guideRank, 2);
  assert.strictEqual(byLabel(r, 'Maximum Life').status, 'other');
  assert.deepStrictEqual(missingIds(r), ['cdr', 'attackSpeed']);
});

test('the item-type line still wins when it is read', () => {
  const r = report(`RING OF RED FUROR
Ancestral Unique Ring
900 Item Power
+118 Strength [100 - 121]
x25% Critical Strike Damage Multiplier [13 - 25]%`);
  assert.strictEqual(r.item.slot, 'ring1');
  assert.strictEqual(r.item.slotSource, 'type');
});

test('an item name with a slot word is used when the type line is missing', () => {
  const gloves = report(`Runic Gloves of Ferocity
900 Item Power
801 Armor
+200 Strength
+8.5% Critical Strike Chance
+9.5% Attack Speed
+450 Maximum Life`);
  assert.strictEqual(gloves.item.slot, 'gloves');
  assert.strictEqual(gloves.item.slotSource, 'name');
  assert.strictEqual(gloves.guide.key, 'gloves');

  const tibaults = report(`Tibault's Will
900 Item Power
+242 Strength
+1,813 Maximum Life
+3,125 Armor
+5 Fury Regeneration
+2,250 Maximum Life`);
  assert.strictEqual(tibaults.item.slot, 'pants');
  assert.strictEqual(tibaults.item.slotSource, 'name');
  assert.strictEqual(tibaults.guideItem.id, 'tibaults');
});

test('an amulet word in the tooltip keeps the jewelry guess as an amulet', () => {
  const r = report(`Oial of the Deep
900 Item Power
+500 All Resist
+16.0% Cooldown Reduction
x20% Vulnerable Damage Multiplier
+10.0% Critical Strike Chance`);
  assert.strictEqual(r.item.slot, 'ring1', 'no amulet word in this text, so jewelry defaults to a ring');

  const named = report(`Amulet of the Deep
900 Item Power
+500 All Resist
+16.0% Cooldown Reduction
x20% Vulnerable Damage Multiplier
+10.0% Critical Strike Chance`);
  assert.strictEqual(named.item.slot, 'amulet');
  assert.strictEqual(named.guide.key, 'amulet');
});

test('an explicit slot override is recorded as manual and re-scores the same text', () => {
  const r = report(`Anc Oial Ulnul Nie
900 Item Power
+118 Strength [100 - 121]
x25% Critical Strike Damage Multiplier [13 - 25]%`, 'helm');
  assert.strictEqual(r.item.slot, 'helm');
  assert.strictEqual(r.item.slotSource, 'manual');
  assert.strictEqual(r.guide.key, 'helm');
});

console.log('Evaluator: weak items and fresh-drop temper handling');test('only off-slot partials gives a Weak fit; only least-important Phys/All mult gives Low priority', () => {
  const weak = report(WEAK_HELM);
  const offVuln = byLabel(weak, 'Vulnerable Damage Multiplier');
  assert.strictEqual(offVuln.status, 'partial');
  assert.ok(/off-slot/.test(offVuln.statusLabel));
  assert.strictEqual(byLabel(weak, 'Critical Strike Damage Multiplier').status, 'partial');
  assert.strictEqual(weak.verdict.title, 'Weak fit');
  assert.ok(/2 off-slot\/other-skill partials/.test(weak.verdict.sub));
  assert.strictEqual(weak.totals.length, 0);
  assert.strictEqual(weak.contributions.length, 0);

  const low = report(LOW_BOOTS);
  const phys = byLabel(low, 'Physical / All Damage Multiplier');
  assert.strictEqual(phys.status, 'low');
  assert.strictEqual(phys.countsForFit, false);
  assert.ok(/least important/.test(phys.statusLabel));
  assert.ok(/does not list it for Boots/.test(phys.note));
  assert.strictEqual(low.verdict.title, 'Low priority');
  assert.deepStrictEqual(missingIds(low), ['strength', 'moveSpeed', 'furyRegen', 'life']);
});

test('item with no slot-listed or global stats is "Not a priority item" and lists the four missing targets', () => {
  const r = report(PLAIN_HELM);
  assert.strictEqual(r.affixes.length, 5);
  assert.strictEqual(r.totals.length, 0);
  assert.strictEqual(r.contributions.length, 0);
  assert.strictEqual(r.verdict.title, 'Not a priority item');
  assert.deepStrictEqual(missingIds(r), ['cdr', 'maxResource', 'strength', 'life']);
  const life = r.missing.find(m => m.id === 'life');
  assert.strictEqual(life.isGlobal, false);
  assert.strictEqual(life.badge, 'TOP 4');
  assert.strictEqual(life.guideRank, 4);
  assert.strictEqual(life.characterTarget, '');
  assert.ok(/Helm #4/.test(life.sourcesText));
});

test('a top-four stat printed only as the tempered 5th roll does not count and is flagged tempered-only in missing', () => {
  const r = report(`Chest of Tempered Life
Ancestral Legendary Chest Armor
900 Item Power
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
+10.0% Fire Resistance [5.0 - 10.0]%
+8.0% Lucky Hit Chance [5.0 - 8.0]%
+2,250 Maximum Life [1,500 - 2,250]
An Aspect:
Some power text.`);
  const life = r.affixes[4];
  assert.strictEqual(life.label, 'Maximum Life');
  assert.strictEqual(life.tempered, true);
  assert.strictEqual(life.status, 'top');
  assert.strictEqual(life.countsForFit, false);
  assert.strictEqual(life.countsForList, false);
  assert.ok(/not counted in the fit verdict/.test(life.note));
  assert.strictEqual(r.totals.length, 0);
  assert.strictEqual(r.contributions.length, 0);
  assert.strictEqual(r.verdict.title, 'Not a priority item');
  const missLife = r.missing.find(m => m.id === 'life');
  assert.ok(missLife, 'Life must still be listed as missing on a fresh drop');
  assert.strictEqual(missLife.temperedOnly, true);
  assert.strictEqual(missLife.badge, 'TOP 4');
  assert.strictEqual(missLife.guideRank, 3);
});

test("Gloves: tempered additive Crit Damage is the guide's temper target, excluded; 2 real top-four hits still give Good fit", () => {
  const r = report(`Gloves of Tempered Crit
Ancestral Legendary Gloves
900 Item Power
+10.0% Critical Strike Chance [8.0 - 10.0]%
x56% Vulnerable Damage Multiplier [45 - 60]%
+5.0% Dodge Chance [3.0 - 5.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
+75% Critical Strike Damage [50 - 75]%
An Aspect:
Some power text.`);
  const crit = r.affixes[4];
  assert.strictEqual(crit.label, 'Critical Strike Damage');
  assert.strictEqual(crit.tempered, true);
  assert.strictEqual(crit.status, 'temper');
  assert.strictEqual(crit.isTemperedTarget, true);
  assert.strictEqual(crit.countsForFit, false);
  assert.ok(/gloves temper/i.test(crit.note));
  assert.deepStrictEqual(r.totals.map(t => t.id), ['critChance']);
  assert.deepStrictEqual(r.contributions.map(c => c.id), ['critChance', 'vulnerableMult']);
  assert.deepStrictEqual(missingIds(r), ['critDamageMult', 'skillRanks']);
  assert.strictEqual(r.verdict.title, 'Good fit');
});

test('additive Crit Damage rolled normally on Gloves is still the temper target, so it is not a fit hit', () => {
  const r = report(`Runic Gloves of Ferocity
Ancestral Legendary Gloves
900 Item Power
+200 Strength
+8.5% Critical Strike Chance
+72.0% Critical Strike Damage
+9.5% Attack Speed
+450 Maximum Life`);
  const crit = byLabel(r, 'Critical Strike Damage');
  assert.ok(crit, 'additive Crit Damage row should exist');
  assert.strictEqual(crit.status, 'temper');
  assert.strictEqual(crit.tempered, false);
  assert.strictEqual(crit.countsForFit, false);
  assert.strictEqual(crit.countsForList, false);
  assert.ok(/recommended Gloves temper/.test(crit.note));
  assert.ok(!/#null/.test(crit.note), 'guide source must not print a null rank');
  assert.strictEqual(byLabel(r, 'Critical Strike Chance').status, 'top');
  assert.strictEqual(byLabel(r, 'Attack Speed').status, 'global');
  assert.strictEqual(byLabel(r, 'Strength').status, 'global');
  assert.deepStrictEqual(r.totals.map(t => t.id), ['critChance', 'attackSpeed', 'strength']);
  assert.deepStrictEqual(missingIds(r), ['vulnerableMult', 'critDamageMult', 'skillRanks']);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/1 of 4 Gloves top-four targets matched/.test(r.verdict.sub));
});

test('mythic detection works even with zero priority affixes', () => {
  const r = report(`Gohr's Devastating Grips
Ancestral Mythic Unique Gloves
900 Item Power
+500 Maximum Life [400 - 500]
+400 Armor [300 - 500]
+5.0% Dodge Chance [3.0 - 5.0]%
+8.0% Movement Speed [5.0 - 8.0]%
+10.0% Damage Reduction [6.0 - 10.0]%
An Aspect:
Some power text.`);
  assert.ok(r.mythic);
  assert.strictEqual(r.mythic.order, 1);
  assert.strictEqual(r.verdict.title, 'Mythic target #1');
  assert.strictEqual(r.totals.length, 0);
});

test('two copies of Strength on one item are both counted, kept as separate rows, and the tempered 5th Max Fury stays missing', () => {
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
  assert.strictEqual(r.affixes.filter(a => a.key === 'strength').every(a => a.status === 'top'), true);
  assert.strictEqual(r.totals.find(t => t.id === 'strength').value, 200);
  assert.strictEqual(r.totals.find(t => t.id === 'strength').valueText, '+200');
  assert.strictEqual(r.affixes[4].tempered, true);
  assert.strictEqual(r.affixes[4].countsForFit, false);
  assert.deepStrictEqual(missingIds(r), ['maxResource', 'life']);
  assert.strictEqual(r.missing.find(m => m.id === 'maxResource').temperedOnly, true);
  assert.strictEqual(r.verdict.title, 'Strong fit');
  assert.ok(/2 of 4 Helm top-four targets matched/.test(r.verdict.sub));
  assert.ok(/1 extra global priority/.test(r.verdict.sub));
});

console.log('\n' + passed + ' checks passed' + (process.exitCode ? ' (with failures)' : '') + '.');
