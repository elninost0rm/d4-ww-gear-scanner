/* Whirlwind Barbarian - Endgame build profile used by the local WW Gear Scanner.
   Source: Maxroll "Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 -
   Tyrael's Gambit" by AoinoMiku, Equipment -> Stat Priorities / Mythic Priority Order,
   plus the Endgame Equipment / Talisman / Bugs notes in the same section.
   Updated on Maxroll December 30, 2026; captured December 30, 2026. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WW_PROFILE = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const PROFILE = {
    id: 'ww-barb-endgame-s16',
    name: 'Whirlwind Barbarian',
    variant: 'Endgame',
    season: 'Season 16 - Tyrael\'s Gambit',
    sourceTitle: 'Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 - Tyrael\'s Gambit',
    sourceUrl: 'https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide',
    section: 'Equipment -> Stat Priorities',
    author: 'AoinoMiku',
    updated: '2026-12-30',
    fetched: '2026-12-30',

    /* rank = order shown on Maxroll. weight drives the quick "fit" verdict; it is NOT a DPS
       calculation. Multipliers only earn full weight on the slots the guide calls out. */
    priorities: [
      {
        id: 'cdr', rank: 1, name: 'Cooldown Reduction', target: '60%', kind: 'target', unit: '%',
        source: 'Gear Affixes.', weight: 3.0, slotNote: 'Any gear affix',
        advice: 'Aim for 60% total from gear affixes. Wrath of the Berserker and shouts want this.'
      },
      {
        id: 'critChance', rank: 2, name: 'Critical Strike Chance', target: '100%', kind: 'target', unit: '%',
        source: 'Gar, Weapon Tempers, Gear Affixes (specially The Grandfather), Paragon.', weight: 3.0,
        slotNote: 'Any gear affix; weapon tempers are a listed source',
        advice: 'Aim for 100%. Any gear affix helps; weapon tempers are an explicit source.'
      },
      {
        id: 'attackSpeed', rank: 3, name: 'Attack Speed', target: '67.2%+', kind: 'target', unit: '%',
        source: 'Berú of the Crucible, One-Handed Axe Expertise, Fury Generation, Ferocity stacks, Gear, Paragon.', weight: 2.9,
        slotNote: 'Any gear affix',
        advice: 'Aim for 67.2%+ total. More Whirlwind hits also means more Dust Devils and Fury.'
      },
      {
        id: 'maxResource', rank: 4, name: 'Maximum Resource', target: '200+', kind: 'target', unit: '',
        source: 'Charms (1 of them), Gear Affixes (Ramaladni\'s Magnum Opus, Chest and helmet), Paragon.', weight: 2.6,
        slotNote: 'Chest, helmet and Ramaladni\'s Magnum Opus are the listed gear sources',
        advice: 'Aim for 200+ Maximum Fury. Chest, helmet and Ramaladni\'s Magnum Opus are the named gear sources.'
      },
      {
        id: 'skillRanks', rank: 5, name: 'Skill Ranks', target: '35+', kind: 'target', unit: '',
        source: 'Charms (5 of them), Gear Affixes (Gohr\'s Devastating Grips), Skill Tree.', weight: 2.5,
        slotNote: 'Gohr\'s Devastating Grips is the listed gear source',
        advice: 'Aim for 35+ ranks. Ranks to Whirlwind (or All Skills) are the ones that matter here.'
      },
      {
        id: 'critDamageMult', rank: 6, name: 'Critical Strike Damage Multiplier', target: 'As much as possible', kind: 'multiplier', unit: '%',
        source: 'As much as possible, prioritize it on Weapons.', weight: 3.4, offslotWeight: 0.9,
        slotNote: 'Prioritize on weapons', offslotNote: 'Off-slot: the guide prioritizes Crit Damage Multiplier on weapons',
        advice: 'Prioritize Critical Strike Damage Multiplier on your weapons.'
      },
      {
        id: 'vulnerableMult', rank: 7, name: 'Vulnerable Damage Multiplier', target: 'As much as possible', kind: 'multiplier', unit: '%',
        source: 'As much as possible, prioritize it on Jewelry and Gloves.', weight: 3.4, offslotWeight: 0.9,
        slotNote: 'Prioritize on jewelry and gloves', offslotNote: 'Off-slot: the guide prioritizes Vulnerable Damage Multiplier on jewelry and gloves',
        advice: 'Prioritize Vulnerable Damage Multiplier on jewelry and gloves.'
      },
      {
        id: 'physAllMult', rank: 8, name: 'Physical / All Damage Multiplier', target: 'Least important', kind: 'low', unit: '%',
        source: 'Least important of the 3 Multipliers, as you get most of it from your Skull jewels.', weight: 0.25,
        slotNote: 'Least important of the three multipliers',
        advice: 'Least important of the three multipliers - most of it already comes from Skull jewels.'
      },
      {
        id: 'strength', rank: 9, name: 'Strength', target: '2500+', kind: 'target', unit: '',
        source: 'Strength - 2500+.', weight: 2.4, slotNote: 'Any gear affix',
        advice: 'Aim for 2500+ Strength. It is the Barbarian main stat and adds damage and armor.'
      }
    ],

    /* Slots a player should expect to see each priority on. Used only for the "not on this item"
       checklist; the item itself is always judged by what is printed on it. */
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
      'Tibault\'s Will and other recommended Fury Regeneration on your gear covers all your Fury needs.',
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
      helm: ['Mythic target: Tuskhelm of Joritz the Mighty is Mythic priority #3. Its multiplier is easily activated thanks to Aspect of Anger Management.', 'Maximum Resource is a listed gear affix for helmets.'],
      chest: ['Maximum Resource is a listed gear affix for chest armor.'],
      gloves: ['Gohr\'s Devastating Grips is the core of any Whirlwind build - try to get it as soon as possible.', 'Vulnerable Damage Multiplier is prioritized on gloves and jewelry.'],
      pants: ['Mythic target: Tibault\'s Will is Mythic priority #4 and also helps alleviate Resource issues.'],
      boots: ['If you cannot get Aspect of Anger Management on your amulet, place it on boots temporarily.'],
      amulet: ['Transfigure Aspect of Anger Management on your amulet using Kullean Tuning Prism.', 'Vulnerable Damage Multiplier is prioritized on jewelry and gloves.'],
      ring1: ['Vulnerable Damage Multiplier is prioritized on jewelry and gloves.', 'Stone of Jordan needs Physical Resistance stacked on Charms and Jewels.'],
      ring2: ['Vulnerable Damage Multiplier is prioritized on jewelry and gloves.', 'Stone of Jordan needs Physical Resistance stacked on Charms and Jewels.'],
      mainhand: ['Weapons are the priority slot for Critical Strike Damage Multiplier.', 'Mythic target: Ramaladni\'s Magnum Opus is Mythic priority #2 (Maximum Fury stacking).', 'The Grandfather grants a competitive Damage Multiplier and a lot of Critical Strike Chance.'],
      offhand: ['Weapons are the priority slot for Critical Strike Damage Multiplier.', 'Mythic target: Ramaladni\'s Magnum Opus is Mythic priority #2 (Maximum Fury stacking).', 'The Grandfather grants a competitive Damage Multiplier and a lot of Critical Strike Chance.'],
      ranged: ['Weapons are the priority slot for Critical Strike Damage Multiplier.']
    },

    notes: [
      'Mythic Priority Order: Gohr\'s Devastating Grips -> Ramaladni\'s Magnum Opus -> Tuskhelm of Joritz the Mighty -> Tibault\'s Will. You can only equip one Mythic crafted with the Horadric Cube "Upgrade to Mythic" recipe.',
      'Known bug listed in the guide: One-Handed Axe Expertise is not currently working for Whirlwind, so do not count on it for the Attack Speed target.',
      'Physical / All Damage Multiplier is the least important of the three multipliers because Skull jewels already provide most of it.',
      'The guide\'s stat targets are character totals, not one-item rolls. This scanner shows what the hovered item contributes toward each target.'
    ]
  };

  const BY_ID = {};
  for (const p of PROFILE.priorities) BY_ID[p.id] = p;

  return { PROFILE, BY_ID };
});
