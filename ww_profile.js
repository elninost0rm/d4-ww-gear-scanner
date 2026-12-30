/* Whirlwind Barbarian - Endgame build profile used by the local WW Gear Scanner.
   Source: Maxroll "Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 -
   Tyrael's Gambit" by AoinoMiku. The goals below blend three things from the guide:
     1. the nine global Stat Priorities (character targets and author notes),
     2. the numbered Stat Priority list for every recommended item, and
     3. the actual stats shown in the Equipment-tab tooltips for those items.
   The guide's convention is used to set tiers: numbered slots 1-4 are the needed
   top-four rolls for that piece, later numbered rows are secondary, and the last
   (hammer) row is the recommended tempered affix and is never on a fresh drop.
   Updated on Maxroll December 30, 2026; captured December 30, 2026. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WW_PROFILE = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* Stats that are not one of the nine global priorities but are explicitly listed on the
     guide's per-item Stat Priority cards. Weight is only for ordering / the quick heuristic,
     never a DPS calculation. */
  const GUIDE_STATS = {
    life: {
      name: 'Maximum Life', shortName: 'Maximum Life', weight: 1.6, kind: 'slot',
      blurb: 'Top-four on Helm, Chest, Pants, Boots and all four guide weapons; also the Chest and Pants temper target.'
    },
    armor: {
      name: 'Armor', shortName: 'Armor', weight: 1.0, kind: 'slot',
      blurb: 'Top-four on Chest (#4) and Pants (#3), and the recommended Helm temper.'
    },
    furyRegen: {
      name: 'Fury Regeneration', shortName: 'Fury Regen', weight: 1.2, kind: 'slot',
      blurb: 'Top-four on Pants (#4) and Boots (#3); the guide says Fury Regeneration on gear covers all Fury needs.'
    },
    moveSpeed: {
      name: 'Movement Speed', shortName: 'Move Speed', weight: 1.0, kind: 'slot',
      blurb: 'Top-four on Boots (#2) and also the Boots temper.'
    },
    weaponDamage: {
      name: 'Weapon Damage', shortName: 'Weapon Damage', weight: 1.8, kind: 'slot',
      blurb: 'Top-four on the Channeling two-handed mace (#2).'
    },
    physRes: {
      name: 'Physical Resistance', shortName: 'Physical Res.', weight: 0.5, kind: 'slot',
      blurb: 'Listed #5 on Tibault\'s Will; stacked on Charms and Jewels when using Stone of Jordan.'
    },
    critDamage: {
      name: 'Critical Strike Damage', shortName: 'Crit Damage (additive)', weight: 0.2, kind: 'slot',
      blurb: 'The gloves temper target (additive). The guide wants the [x] Critical Strike Damage Multiplier as a regular roll.'
    }
  };

  /* Per-item rows are exactly the numbered rows from Equipment -> Stat Priority (masterwork
     arrow and temper hammer captured), cross-checked against the Equipment-tab tooltip.
     'mw' marks the guide's masterworking priority; 'key' maps to a canonical stat id.
     'unique: true' rows are item powers, not rollable gear affixes. */
  const GUIDE_ITEMS = [
    {
      id: 'tuskhelm', group: 'helm', guideSlot: 'Helm', guideLabel: 'Helm',
      name: 'Tuskhelm of Joritz the Mighty', shortName: 'Tuskhelm',
      type: 'Mythic Unique Helm',
      rows: [
        { rank: 1, label: 'Cooldown Reduction', key: 'cdr', mw: true },
        { rank: 2, label: 'Maximum Resource', key: 'maxResource' },
        { rank: 3, label: 'Strength', key: 'strength' },
        { rank: 4, label: 'Maximum Life', key: 'life' },
        { rank: 5, label: 'Unique Effect', key: null, unique: true }
      ],
      tempered: { label: 'Armor', key: 'armor' },
      tooltipStats: ['16.0% Cooldown Reduction', '+25 Maximum Resource', '+151 Strength', '+1,813 Maximum Life', '+3,000 Armor (tempered)'],
      tip: 'Mythic priority #3. Great multiplier and additional stats; easily activated thanks to Aspect of Anger Management.'
    },
    {
      id: 'chest', group: 'chest', guideSlot: 'Chest Armor', guideLabel: 'Chest',
      name: 'Heavenly Strength (Runic Mail)', shortName: 'Heavenly Strength',
      type: 'Legendary Chest Armor',
      rows: [
        { rank: 1, label: 'Maximum Resource', key: 'maxResource', mw: true },
        { rank: 2, label: 'Strength', key: 'strength' },
        { rank: 3, label: 'Maximum Life', key: 'life' },
        { rank: 4, label: 'Armor', key: 'armor' }
      ],
      tempered: { label: 'Maximum Life', key: 'life' },
      tooltipStats: ['+40 Maximum Resource', '+151 Strength', '+1,813 Maximum Life', '+3,125 Armor', '+2,250 Maximum Life (tempered)'],
      tip: 'Aspect of Heavenly Strength - insane defensive Aspect for any 2-Hander build. Maximum Resource on chest and helmet are named gear sources for the 200+ target.'
    },
    {
      id: 'gohrs', group: 'gloves', guideSlot: 'Gloves', guideLabel: 'Gloves',
      name: 'Gohr\'s Devastating Grips', shortName: 'Gohr\'s',
      type: 'Mythic Unique Gloves',
      rows: [
        { rank: 1, label: 'Critical Strike Chance', key: 'critChance' },
        { rank: 2, label: 'Vulnerable Damage Multiplier', key: 'vulnerableMult', mw: true },
        { rank: 3, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult' },
        { rank: 4, label: 'Ranks to Whirlwind', key: 'skillRanks' },
        { rank: 5, label: 'Unique Effect', key: null, unique: true }
      ],
      tempered: { label: 'Critical Strike Damage', key: 'critDamage' },
      tooltipStats: ['+10.6% Critical Strike Chance', 'x56% Vulnerable Damage Multiplier', 'x63% Critical Strike Damage Multiplier', '+4 to Whirlwind', '+75% Critical Strike Damage (tempered)'],
      tip: 'Mythic priority #1 and the core of any Whirlwind build - try to get it as soon as possible (e.g. upgrade common Gloves in the cube). Prioritize Aspect of Anger Management on top of your Offensive Aspects: gamble Obols on Gloves and upgrade Gloves to Legendary in the cube.'
    },
    {
      id: 'tibaults', group: 'pants', guideSlot: 'Pants', guideLabel: 'Pants',
      name: 'Tibault\'s Will', shortName: 'Tibault\'s',
      type: 'Mythic Unique Pants',
      rows: [
        { rank: 1, label: 'Strength', key: 'strength', mw: true },
        { rank: 2, label: 'Maximum Life', key: 'life' },
        { rank: 3, label: 'Armor', key: 'armor' },
        { rank: 4, label: 'Fury Regeneration', key: 'furyRegen' },
        { rank: 5, label: 'Physical Resistance', key: 'physRes' },
        { rank: 6, label: 'Unique Effect', key: null, unique: true }
      ],
      tempered: { label: 'Maximum Life', key: 'life' },
      tooltipStats: ['+242 Strength', '+1,813 Maximum Life', '+3,125 Armor', '+5 Fury Regeneration', '+2,250 Maximum Life (tempered)'],
      tip: 'Mythic priority #4. Very decent multiplier that also helps alleviate Resource issues. Tibault\'s Will and other recommended Fury Regeneration on gear covers all your Fury needs. If you are still struggling, see the FAQ for more Fury Regeneration options.'
    },
    {
      id: 'boots', group: 'boots', guideSlot: 'Boots', guideLabel: 'Boots',
      name: 'Earthstriker\'s Runic Cleats', shortName: 'Earthstriker\'s',
      type: 'Legendary Boots',
      rows: [
        { rank: 1, label: 'Strength', key: 'strength', mw: true },
        { rank: 2, label: 'Movement Speed', key: 'moveSpeed' },
        { rank: 3, label: 'Fury Regeneration', key: 'furyRegen' },
        { rank: 4, label: 'Maximum Life', key: 'life' }
      ],
      tempered: { label: 'Movement Speed', key: 'moveSpeed' },
      tooltipStats: ['+242 Strength', '+30% Movement Speed', '+5 Fury Regeneration', '+1,813 Maximum Life', '+38% Movement Speed (tempered)'],
      tip: 'Earthstriker\'s Aspect is only used for the 20% Damage. The Weapon Swap portion is a separate effect and is not used because Overpower already comes from Wrath of the Berserker: Overpower. If you cannot get Aspect of Anger Management on your amulet, place it on your boots temporarily.'
    },
    {
      id: 'amulet', group: 'amulet', guideSlot: 'Amulet', guideLabel: 'Amulet',
      name: 'Crushing Ocelot\'s Eye', shortName: 'Crushing',
      type: 'Legendary Amulet',
      rows: [
        { rank: 1, label: 'Cooldown Reduction', key: 'cdr' },
        { rank: 2, label: 'Vulnerable Damage Multiplier', key: 'vulnerableMult', mw: true },
        { rank: 3, label: 'Critical Strike Chance', key: 'critChance' },
        { rank: 4, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult' },
        { rank: 5, label: 'Physical Damage Multiplier', key: 'physAllMult' },
        { rank: 6, label: 'Strength', key: 'strength' }
      ],
      tempered: { label: 'Cooldown Reduction', key: 'cdr' },
      tooltipStats: ['10.0% Cooldown Reduction', 'x56% Vulnerable Damage Multiplier', '+10.6% Critical Strike Chance', 'x63% Critical Strike Damage Multiplier', '9.0% Cooldown Reduction (tempered)'],
      tip: 'Transfigure Aspect of Anger Management on your amulet using Kullean Tuning Prism. Crushing Aspect is a good multiplier for any build that can sustain even a small amount of Fortify; we gain Fortify with Warbringer and Rallying Cry.'
    },
    {
      id: 'warpath', group: 'rings', guideSlot: 'Left Ring', guideLabel: 'Left Ring',
      name: 'Soulwatch Hoop of the Warpath', shortName: 'Warpath',
      type: 'Legendary Ring',
      rows: [
        { rank: 1, label: 'Cooldown Reduction', key: 'cdr', mw: true },
        { rank: 2, label: 'Vulnerable Damage Multiplier', key: 'vulnerableMult' },
        { rank: 3, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult' },
        { rank: 4, label: 'Attack Speed', key: 'attackSpeed' }
      ],
      tempered: { label: 'Cooldown Reduction', key: 'cdr' },
      tooltipStats: ['16.0% Cooldown Reduction', 'x18% Vulnerable Damage Multiplier', 'x31% Critical Strike Damage Multiplier', '+12.5% Attack Speed', '9.0% Cooldown Reduction (tempered)'],
      tip: 'The guide\'s left ring (Warpath) lists Cooldown Reduction, Vulnerable Damage Multiplier, Critical Strike Damage Multiplier and Attack Speed, with a Cooldown Reduction temper.'
    },
    {
      id: 'elementalFate', group: 'rings', guideSlot: 'Right Ring', guideLabel: 'Right Ring',
      name: 'Soulwatch Hoop of Elemental Fate', shortName: 'Elemental Fate',
      type: 'Legendary Ring',
      rows: [
        { rank: 1, label: 'Cooldown Reduction', key: 'cdr', mw: true },
        { rank: 2, label: 'Vulnerable Damage Multiplier', key: 'vulnerableMult' },
        { rank: 3, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult' },
        { rank: 4, label: 'Attack Speed', key: 'attackSpeed' },
        { rank: 5, label: 'Strength', key: 'strength' }
      ],
      tempered: { label: 'Cooldown Reduction', key: 'cdr' },
      tooltipStats: ['16.0% Cooldown Reduction', 'x18% Vulnerable Damage Multiplier', 'x31% Critical Strike Damage Multiplier', '+12.5% Attack Speed', '9.0% Cooldown Reduction (tempered)'],
      tip: 'Aspect of Elemental Fate - one of the last few offensive Aspects we would want to run. The guide\'s right ring adds Strength as a fifth listed stat.'
    },
    {
      id: 'channeling', group: 'weapons', guideSlot: 'Bludgeoning Weapon', guideLabel: 'Bludgeoning Weapon',
      name: 'Bonebreaker of Channeling', shortName: 'Channeling',
      type: 'Legendary Two-Handed Mace',
      rows: [
        { rank: 1, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult', mw: true },
        { rank: 2, label: 'Weapon Damage', key: 'weaponDamage' },
        { rank: 3, label: 'Strength', key: 'strength' },
        { rank: 4, label: 'Maximum Life', key: 'life' }
      ],
      tempered: { label: 'Critical Strike Chance', key: 'critChance' },
      tooltipStats: ['x100% Critical Strike Damage Multiplier', '+479 Weapon Damage', '+450 Strength', '+5,500 Maximum Life', '+7.5% Critical Strike Chance (tempered)'],
      tip: 'Aspect of Channeling - incredible multiplier for any Channeling Skill, AKA only Whirlwind on Barbarian. The guide\'s two-handed mace lists Critical Strike Damage Multiplier, Weapon Damage, Strength and Maximum Life, with a Critical Strike Chance temper.'
    },
    {
      id: 'grandfather', group: 'weapons', guideSlot: 'Slicing Weapon', guideLabel: 'Slicing Weapon',
      name: 'The Grandfather', shortName: 'The Grandfather',
      type: 'Mythic Unique Two-Handed Sword',
      rows: [
        { rank: 1, label: 'Critical Strike Chance', key: 'critChance', mw: true },
        { rank: 2, label: 'Strength', key: 'strength' },
        { rank: 3, label: 'Maximum Life', key: 'life' },
        { rank: 4, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult' },
        { rank: 5, label: 'Unique Effect', key: null, unique: true }
      ],
      tempered: { label: 'Critical Strike Chance', key: 'critChance' },
      tooltipStats: ['+34.0% Critical Strike Chance', '+450 Strength', '+5,500 Maximum Life', 'x63% Critical Strike Damage Multiplier', '+7.5% Critical Strike Chance (tempered)'],
      tip: 'The Grandfather provides a competitive Damage Multiplier while also granting a ridiculous amount of Critical Strike Chance.'
    },
    {
      id: 'ramaladni', group: 'weapons', guideSlot: 'Mainhand', guideLabel: 'Mainhand',
      name: 'Ramaladni\'s Magnum Opus', shortName: 'Ramaladni\'s',
      type: 'Mythic Unique Sword',
      rows: [
        { rank: 1, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult', mw: true },
        { rank: 2, label: 'Maximum Resource', key: 'maxResource' },
        { rank: 3, label: 'Strength', key: 'strength' },
        { rank: 4, label: 'Maximum Life', key: 'life' },
        { rank: 5, label: 'Physical Damage Multiplier', key: 'physAllMult' },
        { rank: 6, label: 'All Damage Multiplier', key: 'physAllMult' },
        { rank: 7, label: 'Unique Effect', key: null, unique: true }
      ],
      tempered: { label: 'Critical Strike Chance', key: 'critChance' },
      tooltipStats: ['x50% Critical Strike Damage Multiplier', '+25 Maximum Resource', '+225 Strength', '+2,750 Maximum Life', '+3.8% Critical Strike Chance (tempered)'],
      tip: 'Mythic priority #2. Amazing multiplier thanks to Maximum Fury stacking, but can be hard to sustain until you get enough Fury Regeneration. Ramaladni\'s Magnum Opus, Chest and helmet are the named gear sources for the 200+ Maximum Resource target.'
    },
    {
      id: 'heavyHitting', group: 'weapons', guideSlot: 'Offhand', guideLabel: 'Offhand',
      name: 'Heavy Hitting Obsidian Blade', shortName: 'Heavy Hitting',
      type: 'Legendary Sword',
      rows: [
        { rank: 1, label: 'Critical Strike Damage Multiplier', key: 'critDamageMult', mw: true },
        { rank: 2, label: 'Strength', key: 'strength' },
        { rank: 3, label: 'Maximum Life', key: 'life' },
        { rank: 4, label: 'Physical Damage Multiplier', key: 'physAllMult' }
      ],
      tempered: { label: 'Critical Strike Chance', key: 'critChance' },
      tooltipStats: ['x50% Critical Strike Damage Multiplier', '+225 Strength', '+2,750 Maximum Life', 'x13% Physical Damage Multiplier', '+3.8% Critical Strike Chance (tempered)'],
      tip: 'Heavy Hitting Aspect is a good Aspect because we have the Tornado upgrade on Whirlwind. The guide still calls Physical / All Damage Multiplier the least important of the three multipliers because Skull jewels provide most of it.'
    }
  ];

  const GROUP_META = {
    helm: { title: 'Helm', summary: 'the guide\'s Tuskhelm of Joritz the Mighty' },
    chest: { title: 'Chest', summary: 'the guide\'s Heavenly Strength chest' },
    gloves: { title: 'Gloves', summary: 'the guide\'s Gohr\'s Devastating Grips' },
    pants: { title: 'Pants', summary: 'the guide\'s Tibault\'s Will' },
    boots: { title: 'Boots', summary: 'the guide\'s Earthstriker\'s boots' },
    amulet: { title: 'Amulet', summary: 'the guide\'s Crushing amulet' },
    rings: { title: 'Rings', summary: 'the guide\'s Warpath and Elemental Fate rings' },
    weapons: { title: 'Weapons', summary: 'all four guide weapons (Channeling, The Grandfather, Ramaladni\'s Magnum Opus, Heavy Hitting)' }
  };

  /* ---------- global priorities first, so guide lookups can reference them ---------- */
  const PRIORITIES = [
    {
      id: 'cdr', rank: 1, name: 'Cooldown Reduction', target: '60%', kind: 'target', unit: '%',
      source: 'Gear Affixes.', weight: 3.0,
      slotNote: 'Global gear affix; top-four on Helm, Amulet and both Rings, and the Amulet/Ring temper.',
      advice: 'Aim for 60% total from gear affixes. Wrath of the Berserker and shouts want this.'
    },
    {
      id: 'critChance', rank: 2, name: 'Critical Strike Chance', target: '100%', kind: 'target', unit: '%',
      source: 'Gar, Weapon Tempers, Gear Affixes (specially The Grandfather), Paragon.', weight: 3.0,
      slotNote: 'Global gear affix; top-four on Gloves and The Grandfather, and the weapon temper.',
      advice: 'Aim for 100%. Any gear affix helps; weapon tempers and The Grandfather are explicit sources.'
    },
    {
      id: 'attackSpeed', rank: 3, name: 'Attack Speed', target: '67.2%+', kind: 'target', unit: '%',
      source: 'Berú of the Crucible, One-Handed Axe Expertise, Fury Generation, Ferocity stacks, Gear, Paragon.', weight: 2.9,
      slotNote: 'Global gear affix; top-four on both guide rings. One-Handed Axe Expertise is currently bugged for Whirlwind.',
      advice: 'Aim for 67.2%+ total. More Whirlwind hits also means more Dust Devils and Fury. Do not count on One-Handed Axe Expertise until it is fixed.'
    },
    {
      id: 'maxResource', rank: 4, name: 'Maximum Resource', target: '200+', kind: 'target', unit: '',
      source: 'Charms (1 of them), Gear Affixes (Ramaladni\'s Magnum Opus, Chest and helmet), Paragon.', weight: 2.6,
      slotNote: 'Top-four on Chest (#1), Tuskhelm (#2) and Ramaladni\'s Magnum Opus (#2); still a global priority elsewhere.',
      advice: 'Aim for 200+ Maximum Fury. Chest, helmet and Ramaladni\'s Magnum Opus are the named gear sources, and one charm also helps.'
    },
    {
      id: 'skillRanks', rank: 5, name: 'Skill Ranks', target: '35+', kind: 'target', unit: '',
      source: 'Charms (5 of them), Gear Affixes (Gohr\'s Devastating Grips), Skill Tree.', weight: 2.5,
      slotNote: 'Top-four on Gloves (#4, Ranks to Whirlwind); Gohr\'s Devastating Grips is the named gear source.',
      advice: 'Aim for 35+ ranks. Ranks to Whirlwind (or All Skills) get full credit; ranks to another Barbarian skill count toward 35+ but are only a partial hit here.'
    },
    {
      id: 'critDamageMult', rank: 6, name: 'Critical Strike Damage Multiplier', target: 'As much as possible', kind: 'multiplier', unit: '%',
      source: 'As much as possible, prioritize it on Weapons.', weight: 3.4, offslotWeight: 0.9,
      slotNote: 'Top-four on all four guide weapons, Gloves, Amulet and both Rings; the guide still says prioritize it on Weapons.',
      offslotNote: 'Off-slot: not in the guide\'s listed top-four for this slot; the guide says prioritize Critical Strike Damage Multiplier on Weapons (and it is listed on Gloves/Jewelry).',
      advice: 'Prioritize Critical Strike Damage Multiplier on your weapons. The [x] multiplier is what counts, not additive Critical Strike Damage.'
    },
    {
      id: 'vulnerableMult', rank: 7, name: 'Vulnerable Damage Multiplier', target: 'As much as possible', kind: 'multiplier', unit: '%',
      source: 'As much as possible, prioritize it on Jewelry and Gloves.', weight: 3.4, offslotWeight: 0.9,
      slotNote: 'Top-four on Gloves, Amulet and both Rings.',
      offslotNote: 'Off-slot: the guide prioritizes Vulnerable Damage Multiplier on Jewelry and Gloves, and it is not listed for this slot.',
      advice: 'Prioritize Vulnerable Damage Multiplier on jewelry and gloves. Only the [x] multiplier counts.'
    },
    {
      id: 'physAllMult', rank: 8, name: 'Physical / All Damage Multiplier', target: 'Least important', kind: 'low', unit: '%',
      source: 'Least important of the 3 Multipliers, as you get most of it from your Skull jewels.', weight: 0.25,
      topWeight: 0.8, listedWeight: 0.25,
      slotNote: 'Least important of the three multipliers; listed on Heavy Hitting (top-four #4), Amulet (#5) and Ramaladni\'s (#5-6).',
      advice: 'Least important of the three multipliers - most of it already comes from Skull jewels. It still counts as a real slot target where the guide lists it (Heavy Hitting exactly lists it #4).'
    },
    {
      id: 'strength', rank: 9, name: 'Strength', target: '2500+', kind: 'target', unit: '',
      source: 'Strength - 2500+.', weight: 2.4,
      slotNote: 'Top-four on Helm, Chest, Pants, Boots and three guide weapons; listed #5-6 on Right Ring and Amulet.',
      advice: 'Aim for 2500+ Strength. It is the Barbarian main stat and adds damage and armor; All Stats also adds Strength.'
    }
  ];

  const BY_ID = {};
  for (const p of PRIORITIES) BY_ID[p.id] = p;

  function canonicalName(key) {
    if (key === 'physAllMult') return 'Physical / All Damage Multiplier';
    if (key === 'skillRanks') return 'Ranks to Whirlwind (Skill Ranks)';
    if (BY_ID[key]) return BY_ID[key].name;
    if (GUIDE_STATS[key]) return GUIDE_STATS[key].name;
    return key;
  }
  function canonicalShort(key) {
    if (key === 'physAllMult') return 'Phys / All Damage Mult.';
    if (key === 'critDamageMult') return 'Crit Damage Mult.';
    if (key === 'vulnerableMult') return 'Vulnerable Damage Mult.';
    if (key === 'maxResource') return 'Max Resource (Fury)';
    if (key === 'skillRanks') return 'Whirlwind Ranks';
    if (BY_ID[key]) return BY_ID[key].name;
    if (GUIDE_STATS[key]) return GUIDE_STATS[key].shortName;
    return key;
  }

  /* ---------- derive per-group lookups from the guide's numbered rows ---------- */
  function buildGroup(key, items, title, summary) {
    const lookup = {};
    function ensure(statKey, fallbackLabel) {
      if (!lookup[statKey]) {
        lookup[statKey] = {
          key: statKey, name: canonicalName(statKey), shortName: canonicalShort(statKey),
          fallbackLabel: fallbackLabel || canonicalName(statKey),
          core: false, secondary: false, tempered: false,
          guideRank: null, coreRank: null, secondaryRank: null,
          sources: [], coreSources: [], secondarySources: [], temperedSources: []
        };
      }
      return lookup[statKey];
    }
    for (const item of items) {
      for (const row of item.rows) {
        if (!row.key || row.unique) continue;
        const e = ensure(row.key, row.label);
        const src = {
          itemId: item.id, itemName: item.name, itemShort: item.shortName,
          guideSlot: item.guideSlot, rank: row.rank, mw: !!row.mw, tempered: false
        };
        e.sources.push(src);
        if (e.guideRank == null || row.rank < e.guideRank) e.guideRank = row.rank;
        if (row.rank <= 4) {
          e.core = true;
          e.coreSources.push(src);
          if (e.coreRank == null || row.rank < e.coreRank) e.coreRank = row.rank;
        } else {
          e.secondary = true;
          e.secondarySources.push(src);
          if (e.secondaryRank == null || row.rank < e.secondaryRank) e.secondaryRank = row.rank;
        }
      }
      if (item.tempered && item.tempered.key) {
        const t = item.tempered;
        const e = ensure(t.key, t.label);
        const src = {
          itemId: item.id, itemName: item.name, itemShort: item.shortName,
          guideSlot: item.guideSlot, rank: null, mw: false, tempered: true, label: t.label
        };
        e.sources.push(src);
        e.tempered = true;
        e.temperedSources.push(src);
        if (!e.fallbackLabel) e.fallbackLabel = t.label;
      }
    }
    const coreTargets = Object.values(lookup).filter(e => e.core)
      .sort((a, b) => a.coreRank - b.coreRank || ((BY_ID[a.key] ? BY_ID[a.key].rank : 99) - (BY_ID[b.key] ? BY_ID[b.key].rank : 99)) || a.name.localeCompare(b.name))
      .map(e => ({ key: e.key, name: e.name, shortName: e.shortName, guideRank: e.coreRank, sources: e.coreSources }));
    const secondaryTargets = Object.values(lookup).filter(e => e.secondary)
      .sort((a, b) => a.secondaryRank - b.secondaryRank || ((BY_ID[a.key] ? BY_ID[a.key].rank : 99) - (BY_ID[b.key] ? BY_ID[b.key].rank : 99)) || a.name.localeCompare(b.name))
      .map(e => ({ key: e.key, name: e.name, shortName: e.shortName, guideRank: e.secondaryRank, sources: e.secondarySources }));
    const temperedTargets = Object.values(lookup).filter(e => e.tempered).map(e => ({
      key: e.key, name: e.name, shortName: e.shortName,
      label: (e.temperedSources[0] && e.temperedSources[0].label) || e.name,
      sources: e.temperedSources
    }));
    return {
      key, title, summary: summary || '', items,
      lookup, coreTargets, secondaryTargets, temperedTargets,
      tips: items.map(it => it.tip).filter(Boolean)
    };
  }

  const SLOT_GUIDES = {};
  for (const group of ['helm', 'chest', 'gloves', 'pants', 'boots', 'amulet', 'rings', 'weapons']) {
    const items = GUIDE_ITEMS.filter(it => it.group === group);
    SLOT_GUIDES[group] = buildGroup(group, items, GROUP_META[group].title, GROUP_META[group].summary);
  }
  // Convenience aggregate for the Guide view and for anyone reading the profile by broad slot.
  const JEWELRY_ITEMS = GUIDE_ITEMS.filter(it => it.group === 'amulet' || it.group === 'rings');
  SLOT_GUIDES.jewelry = buildGroup('jewelry', JEWELRY_ITEMS, 'Jewelry (Amulet + Rings)', 'the guide\'s Crushing amulet and both rings');
  // Weapons group is already the union of all four guide weapons.
  SLOT_GUIDES.weapon = SLOT_GUIDES.weapons;

  /* Match a hovered item to its exact Equipment-tab entry. When an item is recognized,
     the evaluator uses that item's own numbered list and tooltip instead of the broader
     slot union (this matters most for the four different guide weapons). */
  const GUIDE_ITEM_KEYS = {
    tuskhelm: ['tuskhelm'],
    chest: ['heavenly strength'],
    gohrs: ['gohr'],
    tibaults: ['tibault'],
    boots: ['earthstriker'],
    amulet: ['crushing ocelot'],
    warpath: ['warpath'],
    elementalFate: ['elemental fate'],
    channeling: ['channeling', 'bonebreaker'],
    grandfather: ['grandfather'],
    ramaladni: ['ramaladni', 'magnum opus'],
    heavyHitting: ['heavy hitting', 'obsidian blade']
  };

  /* Unique-effect phrases, used when the decorative item name survives OCR badly. The text comes
     straight from the Equipment-tab tooltips the goals are built from. */
  const GUIDE_ITEM_ASPECTS = {
    tuskhelm: ['gain berserking while already berserk'],
    chest: ['stores offering'],
    gohrs: ['pulls enemies to you every'],
    tibaults: ['primary resource regeneration while unstoppable'],
    boots: ['overpower stack each time you swap weapons'],
    amulet: ['while fortified,? you deal'],
    warpath: ['bludgeoning weapon deal'],
    elementalFate: ['alternating randomly between 2 sets', 'damage types for \\d+ seconds alternating'],
    channeling: ['while channeling a skill,? all damage is increased'],
    grandfather: ['increases your critical strike damage by \\d+'],
    ramaladni: ['per point of fury'],
    heavyHitting: ['iron shrapnel', 'earthquakes,? or dust devils']
  };
  const ITEM_GUIDES = {};
  for (const item of GUIDE_ITEMS) {
    const g = buildGroup(item.id, [item], GROUP_META[item.group].title, `the guide's ${item.name}`);
    g.itemId = item.id;
    g.guideSlot = item.guideSlot;
    ITEM_GUIDES[item.id] = g;
  }

  /* ---------- cumulative tally: how often each stat appears in the numbered top four ---------- */
  const CUMULATIVE = (() => {
    const acc = {};
    function grab(key) {
      if (!acc[key]) acc[key] = {
        key, name: canonicalName(key), shortName: canonicalShort(key),
        globalRank: BY_ID[key] ? BY_ID[key].rank : null,
        top4Count: 0, secondaryCount: 0, temperedCount: 0, sources: []
      };
      return acc[key];
    }
    for (const item of GUIDE_ITEMS) {
      for (const row of item.rows) {
        if (!row.key || row.unique) continue;
        const a = grab(row.key);
        if (row.rank <= 4) a.top4Count++;
        else a.secondaryCount++;
        a.sources.push({ item: item.shortName, guideSlot: item.guideSlot, rank: row.rank });
      }
      if (item.tempered && item.tempered.key) {
        const a = grab(item.tempered.key);
        a.temperedCount++;
        a.sources.push({ item: item.shortName, guideSlot: item.guideSlot, tempered: true, label: item.tempered.label });
      }
    }
    return Object.values(acc).sort((a, b) =>
      (b.top4Count - a.top4Count) ||
      (b.temperedCount - a.temperedCount) ||
      ((a.globalRank || 99) - (b.globalRank || 99)) ||
      a.name.localeCompare(b.name));
  })();

  const PROFILE = {
    id: 'ww-barb-endgame-s16-slot-blend',
    name: 'Whirlwind Barbarian',
    variant: 'Endgame',
    season: 'Season 16 - Tyrael\'s Gambit',
    sourceTitle: 'Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 - Tyrael\'s Gambit',
    sourceUrl: 'https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide',
    section: 'Equipment -> Stat Priorities + Equipment tab tooltips',
    author: 'AoinoMiku',
    updated: '2026-12-30',
    fetched: '2026-12-30',
    guideMethod: 'Goals blend the nine global Stat Priorities, the author\'s notes, and the numbered Stat Priority list + Equipment-tab tooltip for every guide item. Numbered slots 1-4 are treated as needed top-four rolls for that piece; slots 5+ are secondary; the hammer row is the recommended temper and is not on fresh drops. Stats listed #1-4 on any guide piece for a slot also count as full hits (for example Maximum Life on Helm, Chest, Pants, Boots and weapons). The nine global priorities still apply anywhere, except the off-slot multiplier and other-skill-rank rules already stated by the author.',
    guideItems: GUIDE_ITEMS,
    guideItemKeys: GUIDE_ITEM_KEYS,
    guideItemAspects: GUIDE_ITEM_ASPECTS,
    itemGuides: ITEM_GUIDES,
    guideStats: GUIDE_STATS,
    slotGuides: SLOT_GUIDES,
    cumulative: CUMULATIVE,
    topFourTotal: GUIDE_ITEMS.length,

    priorities: PRIORITIES,

    /* Kept for compatibility: simple slot-group fallback lists. The authoritative per-slot
       lists are slotGuides[guideKeyFor(slot)] and are built from the guide items above. */
    slotPriorities: {
      weapons: ['critDamageMult', 'critChance', 'cdr', 'attackSpeed', 'strength'],
      jewelry: ['vulnerableMult', 'critChance', 'cdr', 'attackSpeed', 'strength'],
      gloves: ['vulnerableMult', 'skillRanks', 'critChance', 'attackSpeed', 'cdr', 'strength'],
      helm: ['maxResource', 'cdr', 'critChance', 'attackSpeed', 'strength'],
      chest: ['maxResource', 'cdr', 'critChance', 'attackSpeed', 'strength'],
      pants: ['cdr', 'critChance', 'attackSpeed', 'strength'],
      boots: ['cdr', 'critChance', 'attackSpeed', 'strength']
    },

    mythics: [
      { order: 1, name: 'Gohr\'s Devastating Grips', slot: 'Gloves', keys: ['gohr', 'grips'], note: 'Incredible damage multiplier and utility by easily grouping up enemies every 2 seconds. Core of any Whirlwind build - try to get it as soon as possible.' },
      { order: 2, name: 'Ramaladni\'s Magnum Opus', slot: 'Weapon', keys: ['ramaladni'], note: 'Amazing multiplier thanks to Maximum Fury stacking. Can be hard to sustain until you get enough Fury Regeneration.' },
      { order: 3, name: 'Tuskhelm of Joritz the Mighty', slot: 'Helm', keys: ['tuskhelm'], note: 'Great multiplier and additional stats. Can be easily activated thanks to Aspect of Anger Management.' },
      { order: 4, name: 'Tibault\'s Will', slot: 'Pants', keys: ['tibault'], note: 'Very decent multiplier that also helps alleviate Resource issues.' }
    ],

    /* Endgame -> Equipment notes, kept close to the guide's wording. */
    equipmentNotes: [
      'Prioritize getting Aspect of Anger Management on top of your Offensive Aspects (e.g. gamble Obols on Gloves and upgrade Gloves to Legendary in the cube).',
      'Transfigure Aspect of Anger Management on your amulet using Kullean Tuning Prism. If you cannot get it, place it on your boots temporarily.',
      'The Grandfather provides a competitive Damage Multiplier while also granting a ridiculous amount of Critical Strike Chance.',
      'Gohr\'s Devastating Grips is the core of any Whirlwind build - try to get it as soon as possible (e.g. upgrade common Gloves in the cube).',
      'Tibault\'s Will and other recommended Fury Regeneration on your gear covers all your Fury needs. If you are still struggling, see the FAQ for more Fury Regeneration options.',
      'Earthstriker\'s Aspect is only used for the 20% Damage. The Weapon Swap portion is a separate effect and is not used because Overpower already comes from Wrath of the Berserker: Overpower.',
      'Other pieces: attempt to transfigure % All/Physical Damage or affixes like Cooldown Reduction, Strength, Maximum Resource, Skill Ranks or All Stats.'
    ],

    transfiguration: {
      title: 'Transfiguration priority (other pieces)',
      intro: 'On other pieces, attempt to transfigure in this order of favorability:',
      steps: ['% All / Physical Damage', 'Cooldown Reduction', 'Strength', 'Maximum Resource', 'Skill Ranks', 'All Stats']
    },

    runes: [
      { name: 'Bac + Gar', effect: 'Decent amount of extra Critical Strike Chance.' },
      { name: 'Igni + Jah', effect: 'Provides a free Teleport every 4 seconds.' }
    ],

    talismanNotes: [
      'A Seal of the Diamond Mind is a must to run this 2x 5-set setup - even one with bad or wrong stats will do.',
      'If you do not have a Seal of the Diamond Mind, use the Talisman setup from the Midgame Variant with Stone of Jordan instead of Fists of Fate.',
      'Both Berú of Sescheron\'s Fury and Berú of the Crucible are great all-rounder sets that provide Damage, Survivability and Utility.',
      'Stone of Jordan needs Physical Resistance stacked on your Charms and Jewels.',
      'If you want more damage, equip a Fists of Fate charm instead. Be sure to update your resists.',
      'If you do not have a Hellfire Torch for your set, replace it with one of the set charms from the respective set.'
    ],

    bugs: [
      {
        title: 'One-Handed Axe Expertise is not currently working for Whirlwind',
        detail: 'Spawning a Dust Devil or refreshing Berserking disables it until Whirlwind is cast again, effectively not working at all. Do not count on it for the 67.2%+ Attack Speed target.'
      }
    ],

    /* Contextual notes shown on a scan result for the hovered item's slot. */
    slotTips: {
      helm: [
        'Mythic target: Tuskhelm of Joritz the Mighty is Mythic priority #3. Its multiplier is easily activated thanks to Aspect of Anger Management.',
        'The guide\'s Tuskhelm tooltip: Cooldown Reduction, Maximum Resource, Strength, Maximum Life, plus an Armor temper.'
      ],
      chest: [
        'The guide\'s Heavenly Strength chest lists Maximum Resource, Strength, Maximum Life and Armor, with a second Maximum Life as its temper.',
        'Maximum Resource on chest and helmet are named gear sources for the 200+ target.'
      ],
      gloves: [
        'Gohr\'s Devastating Grips is the core of any Whirlwind build - try to get it as soon as possible.',
        'The guide\'s gloves top four are Critical Strike Chance, Vulnerable Damage Multiplier, Critical Strike Damage Multiplier and Ranks to Whirlwind; the temper is additive Critical Strike Damage.',
        'Prioritize Aspect of Anger Management: gamble Obols on Gloves and upgrade Gloves to Legendary in the cube.'
      ],
      pants: [
        'Mythic target: Tibault\'s Will is Mythic priority #4 and also helps alleviate Resource issues.',
        'Tibault\'s Will and other recommended Fury Regeneration on gear covers all your Fury needs.'
      ],
      boots: [
        'If you cannot get Aspect of Anger Management on your amulet, place it on boots temporarily.',
        'Earthstriker\'s Aspect is only used for the 20% Damage; the Weapon Swap portion is not used because Overpower already comes from Wrath of the Berserker: Overpower.'
      ],
      amulet: [
        'Transfigure Aspect of Anger Management on your amulet using Kullean Tuning Prism.',
        'Crushing Aspect is a good multiplier for any build that can sustain even a small amount of Fortify; we gain Fortify with Warbringer and Rallying Cry.'
      ],
      ring1: [
        'The guide\'s rings list Cooldown Reduction, Vulnerable Damage Multiplier, Critical Strike Damage Multiplier and Attack Speed, with a Cooldown Reduction temper.',
        'Stone of Jordan needs Physical Resistance stacked on Charms and Jewels.'
      ],
      ring2: [
        'The guide\'s rings list Cooldown Reduction, Vulnerable Damage Multiplier, Critical Strike Damage Multiplier and Attack Speed, with a Cooldown Reduction temper.',
        'Stone of Jordan needs Physical Resistance stacked on Charms and Jewels.'
      ],
      mainhand: [
        'All four guide weapons list Critical Strike Damage Multiplier, Strength and Maximum Life; Crit Chance and Weapon Damage depend on the weapon (see Guide reference).',
        'Tempering Critical Strike Chance is listed on all four guide weapons.',
        'The Grandfather grants a competitive Damage Multiplier and a ridiculous amount of Critical Strike Chance.',
        'Mythic target: Ramaladni\'s Magnum Opus is Mythic priority #2 (Maximum Fury stacking) and a named source of Maximum Resource.'
      ],
      offhand: [
        'All four guide weapons list Critical Strike Damage Multiplier, Strength and Maximum Life; Crit Chance and Weapon Damage depend on the weapon (see Guide reference).',
        'Tempering Critical Strike Chance is listed on all four guide weapons.',
        'Mythic target: Ramaladni\'s Magnum Opus is Mythic priority #2 (Maximum Fury stacking) and a named source of Maximum Resource.'
      ],
      ranged: [
        'All four guide weapons list Critical Strike Damage Multiplier, Strength and Maximum Life; Crit Chance and Weapon Damage depend on the weapon (see Guide reference).',
        'Tempering Critical Strike Chance is listed on all four guide weapons.'
      ]
    },

    notes: [
      'Mythic Priority Order: Gohr\'s Devastating Grips -> Ramaladni\'s Magnum Opus -> Tuskhelm of Joritz the Mighty -> Tibault\'s Will. You can only equip one Mythic crafted with the Horadric Cube "Upgrade to Mythic" recipe.',
      'Known bug listed in the guide: One-Handed Axe Expertise is not currently working for Whirlwind, so do not count on it for the Attack Speed target.',
      'Physical / All Damage Multiplier is the least important of the three multipliers because Skull jewels already provide most of it. It is still a listed top-four stat on Heavy Hitting (#4) and a secondary listing on the Amulet and Ramaladni\'s.',
      'The guide\'s stat targets are character totals, not one-item rolls. This scanner shows what the hovered item contributes toward each target.',
      'Numbered priority slots 1-4 on a guide piece are treated as needed for that slot. Slots 5+ are secondary, and the hammer row is a temper target that a fresh drop will not have.',
      'Maximum Life appears in the top four on 8 of the 12 guide equipment pieces (Helm, Chest, Pants, Boots and all four weapons); it is also the Chest and Pants temper.'
    ]
  };

  return { PROFILE, BY_ID, GUIDE_STATS, GUIDE_ITEMS, GROUP_META };
});
