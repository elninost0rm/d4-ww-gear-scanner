# WW Gear Scanner

A standalone, local-only Windows overlay for **Diablo IV** (Season 16, patch 3.3.x).

Hover a piece of gear in game, press **F9**, and the scanner:

1. hides its own window for a moment,
2. captures the tooltip under the mouse cursor,
3. reads it with local OCR (three passes, best read wins),
4. blends the guide's **nine global Stat Priorities** with the numbered **Stat Priority list** for
   that exact item and the stats its **Equipment-tab tooltip** actually shows,
5. comes back on top **without taking focus from the game**.

The result is a fit verdict, a row-by-row explanation, what the item contributes to the guide's
targets, which top-four targets are missing for that slot, and the relevant guide notes — so you
do not need to alt-tab.

> **Isolation:** this is a separate app at `C:\WW Gear Scanner` with its own git repository.
> It has its own copy of the gear parser (`ws_parser.js`), its own Tesseract language file, and its
> own launcher. Nothing here is part of the earlier `diablo4-gear-stats` dashboard, and nothing in
> the dashboard was changed to build it.

---

## Quick start

- Double-click **`WW Gear Scanner`** on the desktop, or run **`start_scanner.bat`** in this folder.
- In Diablo IV use **Windowed (Borderless)**. Exclusive fullscreen can capture as a black frame and
  hides overlays.
- Hover the item so its tooltip is open, then press **F9**.
- Press F9 again for the next item, or leave the overlay on a second monitor. It is always-on-top
  and remembers its size and position.

The overlay header has:

- **Scan result / Guide reference** — switch between the latest scan and the bundled guide notes.
- **Hotkey: F9 ▾** — choose F8, F9, F10, Ctrl+Alt+D or Ctrl+Shift+D. If another app already owns
  the key the scanner says so in the status line and still works when its own window is focused.
- **Pinned** — toggle always-on-top.
- **— / ✕** — minimise or quit (quitting also stops the local OCR process).

### Test it without the game

On the empty **Scan result** view:

- **Load sample gloves** — runs the built-in `assets/sample_gloves_tooltip.png` through the real
  pipeline. Expected: **Strong fit** with Critical Strike Chance +8.5%, Attack Speed +9.5%,
  Strength +200, and the 5th affix (Maximum Life +450) flagged **TEMPERED**.
- **Paste text…** — paste tooltip text from any screenshot or from the OCR text box.
- **Image file…** — load a tooltip screenshot or a full screenshot that contains the tooltip.

The same buttons are at the bottom of every scan result.

---

## Reading a scan result

### Verdict

The verdict counts **fit hits**: an affix is a fit hit when it is in the hovered slot's numbered
**top four** for that item, or when it is one of the nine **global** Stat Priorities. A tempered 5th
roll never counts, because a fresh drop does not have it.

| Verdict | Meaning |
| --- | --- |
| **Strong fit** | 3 or more fit hits. |
| **Good fit** | 2 fit hits. |
| **Some fit** | 1 fit hit. |
| **Mythic target #N** | No fit hits, but it is one of the four Mythic Priority Order items. |
| **Weak fit** | No fit hits; the detected stats are off-slot or for another skill. |
| **Low priority** | Only Physical / All Damage Multiplier where the slot does not list it. |
| **Not a priority item** | Nothing from the slot list or the global list. |
| **Could not read affixes** | OCR produced text but no usable item rows; try another OCR read or paste text. |

### Affix flags

| Flag | Meaning |
| --- | --- |
| **TOP 4 #n** | In the hovered slot's numbered top four (`#n` is the guide's rank). A full fit hit, counted in "Counts toward the guide's targets". |
| **GLOBAL P#n** | One of the nine global Stat Priorities even though this slot's list does not name it. Also a full fit hit. |
| **LISTED #n** | Listed lower (#5+) on this slot's guide list. Shown as a contribution, but not a top-four fit hit. |
| **TEMPER** | The guide's recommended temper for this slot. Fresh drops are untempered, so it never counts in the verdict or totals. |
| **PARTIAL** | Right stat, wrong slot (e.g. Vulnerable Damage Multiplier on a helm), or ranks to a skill other than Whirlwind / All Skills. Shown, not counted. |
| **LOW** | Physical / All Damage Multiplier where the slot does not list it — the least important of the three multipliers. |
| **OTHER** | Not in this slot's list and not a global priority. Still listed so nothing is hidden. |
| **TEMPERED** | The 5th affix on the tooltip. It stays visible with its own flag, but it is excluded from the fit verdict and from fresh-drop totals. |

### Important rules baked in

- **Gems are never counted.** They appear in their own "reference only, never counted" card. On the
  Tuskhelm test tooltip two `+90 Strength` gems are listed but Strength totals `+151`, not `+331`.
- **The 5th affix is the tempered roll.** It is flagged and excluded from the verdict and from the
  fresh-drop totals; if a top-four stat exists only as that 5th roll, it is still reported as missing.
- **Ranks 1–4 of a slot's list are treated as needed.** If the guide lists Maximum Life as #2 on
  Pants, #3 on Chest and #4 on the Helm, Life counts as a real hit on all three slots even though it
  is not one of the nine global priorities.
- **Duplicate stats stay separate rows** (for example two Maximum Life rolls on one item).
- **Additive damage is not a multiplier.** `+90% Critical Strike Damage` is OTHER; only
  `x28% Critical Strike Damage Multiplier` (or a line marked `[x]` / `Multiplier`) becomes P#6.
- **Slot matters, and exact guide items matter more.** A recognized Equipment-tab item (The
  Grandfather, Ramaladni's Magnum Opus, Bonebreaker of Channeling, Heavy Hitting, Tuskhelm, Tibault's,
  Gohr's, Earthstriker's, Heavenly Strength, Crushing, Warpath, Elemental Fate) is scored against its
  own numbered list instead of a generic weapon/jewelry union. Unknown items fall back to the slot.

### OCR robustness

Real tooltips are noisy, and the panel itself is hard to find over a bright scene. Three layers
keep a scan usable:

- **Panel detection.** The scanner first looks for the tooltip as a tall block of text on a dark
  panel, which survives the ornate gold border and busy backgrounds. The older straight-edge
  detector and the cursor-area crop stay as fallbacks.
- **Retry on a bad crop.** If the first crop yields fewer than four affix rows, or did not use the
  text-panel crop, the scanner re-reads the tooltip with the other crop candidates and keeps the
  read that recognises the most affixes (preferring the text-panel crop on a tie).
- **Parser tolerance.** Real tooltips wrap long affix names, so the roll range often lands on the
  next line, and OCR adds bullets, stray digits or glyphs in front of the value:
  - a range on its own line (`[16 - 28]%`) is folded back into the affix above it;
  - junk before the marker (`| 2 x29% Vulnerable Damage Multiplier`) is stripped, and the displayed
    roll comes from the parsed value, so it reads `x29%` and not `x2%`;
  - an unrecognized line after the affixes is treated as noise instead of opening the "aspect"
    block, which previously swallowed every later affix row;
  - `+4 to All Skills` is read as Skill Ranks, not as a modeled stat the parser has to drop.
- **Unique matching.** Unique names are decorative and often survive OCR badly, so each guide
  item's unique effect text is matched too. Ramaladni's Magnum Opus is recognised from "…damage per
  point of Fury", The Grandfather from "Increases your Critical Strike Damage by…", Gohr's from
  "pulls enemies to you every 2 seconds", and so on; the item is then scored against its own
  numbered list.

If a row is still missed, the card warns you when fewer than four affix rows were read.

### Slot override

OCR usually reads the item type line ("Ancestral Legendary Gloves", "Unique Ring", …), which sets
the slot. When that line is lost, the scanner infers the slot instead of silently assuming Helm:

- a known guide/Mythic item name (Tibault's, Tuskhelm, Grandfather, …) picks that item's slot;
- a slot word in the item name ("Runic Gloves of Ferocity", "Crown of …") picks that slot;
- a tooltip with no base Armor and no DPS is treated as jewelry (Ring, or Amulet when the text says
  amulet / pendant / necklace / talisman);
- anything else falls back to Helm.

When the slot was inferred, the item card says **"Item type was not read — slot inferred as …"** in
amber and shows one-click **SET SLOT** buttons (Helm, Chest, Gloves, Pants, Boots, Amulet, Ring,
Weapon). Clicking one re-evaluates the same OCR text instantly without redoing OCR, and the card then
shows "Manual override — auto-detected …". The copy summary records the inference too.

If fewer than four affix rows were read, the stat-priority card adds a warning: a gear tooltip shows
four affixes plus the tempered roll, so a missing row means you should switch the OCR read or paste
corrected text before trusting the verdict.

### Other result sections

- **Counts toward the guide's targets** — the item's fresh-drop contributions, never your character
  totals and never the tempered 5th roll.
- **Not on this item — `<guide>` top-four targets** — the numbered top-four stats for that exact
  guide item (or slot) that are not printed here, with the guide rank each one comes from. A stat
  that appears only as the tempered 5th roll is marked "printed only as tempered 5th".
- **Guide's Equipment-tab tooltip** — when the hovered item is one the guide lists, the exact stats
  the guide's own selected item shows, with the tempered line flagged. This is what the goals are
  derived from, so you can compare your roll against the reference item directly.
- **From the guide for this item** — the relevant Mythic note and slot-specific tips.
- **OCR reads** — switch between Standard (PSM 6), Sparse (PSM 11) and High contrast binary
  (PSM 11). Each read keeps its own evaluation. **Show OCR text** displays exactly what was read;
  **Copy OCR text** copies it. If the chosen read is bad, try another or paste corrected text.

---

## What "matches the guide" means here

Snapshot of Maxroll's **Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 – Tyrael's
Gambit** by AoinoMiku, updated **December 30, 2026** (Equipment → Stat Priorities, plus the numbered
Stat Priority list and the Equipment-tab tooltip of every item on the Equipment tab). The profile
lives in `ww_profile.js`.

#### The nine global Stat Priorities

| Rank | Priority | Guide target | Priority slots / notes |
| --- | --- | --- | --- |
| P#1 | Cooldown Reduction | 60% | Any gear affix. |
| P#2 | Critical Strike Chance | 100% | Any gear affix; weapon tempers are a listed source. |
| P#3 | Attack Speed | 67.2%+ | Any gear affix. The guide notes One-Handed Axe Expertise is currently bugged for Whirlwind. |
| P#4 | Maximum Resource (Fury) | 200+ | Chest, helmet and Ramaladni's Magnum Opus are the named gear sources; charms and paragon also contribute. |
| P#5 | Skill Ranks | 35+ | Whirlwind or All Skills; Gohr's Devastating Grips is the named gear source. Other barbarian skills count as PARTIAL. |
| P#6 | Critical Strike Damage Multiplier | As much as possible | Multiplier priority on **weapons**; off-slot elsewhere. |
| P#7 | Vulnerable Damage Multiplier | As much as possible | Multiplier priority on **jewelry and gloves**; off-slot elsewhere. |
| P#8 | Physical / All Damage Multiplier | Least important | Always LOW; most of it already comes from Skull jewels. |
| P#9 | Strength | 2500+ | Any gear affix. All Stats adds Strength and counts. |

**Mythic Priority Order:** #1 Gohr's Devastating Grips → #2 Ramaladni's Magnum Opus → #3 Tuskhelm
of Joritz the Mighty → #4 Tibault's Will. The overlay detects these by name even if no other priority
affix is present and shows the guide's note. The guide's reminder that only one Mythic can be crafted
via the Horadric Cube "Upgrade to Mythic" recipe is included in the Guide reference.

#### Per-slot numbered lists (ranks 1–4 are needed)

Each item on the Equipment tab has its own numbered Stat Priority list; mousing over it shows the
tooltip the guide actually uses. The scanner reads both. `↑` is the guide's masterwork priority,
`T` is the recommended temper, `★` is the item's unique effect.

| Item | Numbered list | Temper (T) |
| --- | --- | --- |
| Helm · Tuskhelm of Joritz the Mighty | 1 CDR↑, 2 Maximum Resource, 3 Strength, 4 Maximum Life, ★ unique | Armor |
| Chest · Heavenly Strength | 1 Maximum Resource↑, 2 Strength, 3 Maximum Life, 4 Armor | Maximum Life |
| Gloves · Gohr's Devastating Grips | 1 Crit Chance, 2 Vulnerable Mult↑, 3 Crit Damage Mult, 4 Ranks to Whirlwind, ★ unique | Crit Damage (additive) |
| Pants · Tibault's Will | 1 Strength↑, 2 Maximum Life, 3 Armor, 4 Fury Regeneration, 5 Physical Resistance, ★ unique | Maximum Life |
| Boots · Earthstriker's | 1 Strength↑, 2 Movement Speed, 3 Fury Regeneration, 4 Maximum Life | Movement Speed |
| Amulet · Crushing | 1 CDR, 2 Vulnerable Mult↑, 3 Crit Chance, 4 Crit Damage Mult, 5 Physical Mult, 6 Strength | CDR |
| Left Ring · Warpath | 1 CDR↑, 2 Vulnerable Mult, 3 Crit Damage Mult, 4 Attack Speed | CDR |
| Right Ring · Elemental Fate | 1 CDR↑, 2 Vulnerable Mult, 3 Crit Damage Mult, 4 Attack Speed, 5 Strength | CDR |
| Weapon · Bonebreaker of Channeling | 1 Crit Damage Mult↑, 2 Weapon Damage, 3 Strength, 4 Maximum Life | Crit Chance |
| Weapon · The Grandfather | 1 Crit Chance↑, 2 Strength, 3 Maximum Life, 4 Crit Damage Mult, ★ unique | Crit Chance |
| Weapon · Ramaladni's Magnum Opus | 1 Crit Damage Mult↑, 2 Maximum Resource, 3 Strength, 4 Maximum Life, 5 Physical Mult, 6 All Damage Mult, ★ unique | Crit Chance |
| Weapon · Heavy Hitting | 1 Crit Damage Mult↑, 2 Strength, 3 Maximum Life, 4 Physical Mult | Crit Chance |

#### Cumulative check

Counting only ranks 1–4 across those twelve pieces, the guide's own gear goals come out as:

| Stat | Top-four on | Global rank |
| --- | --- | --- |
| Maximum Life | 8 of 12 — Helm #4, Chest #3, Pants #2, Boots #4, Bludgeoning #4, Slicing #3, Mainhand #4, Offhand #3 | not a global priority |
| Critical Strike Damage Multiplier | 8 of 12 — Gloves #3, Amulet #4, Left Ring #3, Right Ring #3, Bludgeoning #1, Slicing #4, Mainhand #1, Offhand #1 | P#6 |
| Strength | 8 of 12 — Helm #3, Chest #2, Pants #1, Boots #1, Bludgeoning #3, Slicing #2, Mainhand #3, Offhand #2 | P#9 |
| Cooldown Reduction | 4 — Helm #1, Amulet #1, Left Ring #1, Right Ring #1 | P#1 |
| Vulnerable Damage Multiplier | 4 — Gloves #2, Amulet #2, Left Ring #2, Right Ring #2 | P#7 |
| Critical Strike Chance | 3 — Gloves #1, Amulet #3, Slicing #1 | P#2 |
| Maximum Resource | 3 — Helm #2, Chest #1, Mainhand #2 | P#4 |
| Armor | 2 — Chest #4, Pants #3 | not a global priority |
| Attack Speed | 2 — Left Ring #4, Right Ring #4 | P#3 |
| Fury Regeneration | 2 — Pants #4, Boots #3 | not a global priority |
| Movement Speed | 1 — Boots #2 | not a global priority |
| Ranks to Whirlwind | 1 — Gloves #4 | P#5 |

That is why the scanner treats Life, Armor, Fury Regeneration, Movement Speed and Weapon Damage as
real targets on the slots that list them in the top four, instead of calling them "not in the guide".
The Guide reference shows this table live, and each item card shows its own list plus the
Equipment-tab tooltip it was taken from.

The verdict is a **quick fit heuristic**, not a DPS calculation. The guide's targets are character
totals, so a single item can never meet them alone. The overlay tells you what the item contributes
and which top-four targets are normally expected on that slot.

### Extra guide material bundled for no-alt-tab checks

Open **Guide reference** in the overlay:

- All nine Stat Priorities with target, source and a one-line practical note.
- The **cumulative check** — every stat that sits in ranks 1–4 somewhere, how many pieces list it
  and exactly which slots/ranks, so you can see why Life or Armor is treated as needed.
- Every one of the twelve Equipment-tab items as its own card: numbered Stat Priority list with
  `↑` masterwork marks, the recommended temper, the exact Equipment-tab tooltip stats, and the
  author's tip for that item.
- Mythic Priority Order with each item's role.
- Transfiguration priority for other pieces: % All / Physical Damage → Cooldown Reduction → Strength
  → Maximum Resource → Skill Ranks → All Stats.
- Runes: Bac + Gar (extra Crit Chance) and Igni + Jah (free Teleport every 4 s).
- Equipment notes: Aspect of Anger Management on amulet / boots fallback, Kullean Tuning Prism, The
  Grandfather, Gohr's, Tibault's and Fury Regeneration guidance, Earthstriker's note.
- Talisman notes: Seal of the Diamond Mind, the Midgame fallback with Stone of Jordan, Berú sets,
  Physical Resistance stacking, Fists of Fate and Hellfire Torch notes.
- Known bug: One-Handed Axe Expertise is not currently working for Whirlwind.
- A button to open the source guide on Maxroll if you want the live page.

---

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| "Captured a black frame" | Switch Diablo IV to **Windowed (Borderless)** in video settings. Exclusive fullscreen blocks capture. |
| "Could not read affixes" / the card shows the inventory instead of the tooltip | The scan already retries the other crop candidates automatically. Check `captures/last_crop.png`; if it is still wrong, keep the tooltip fully on screen and press F9 again, or use **Paste text…**. |
| Wrong item name or slot | Correct the slot with **SLOT ▾** and/or switch OCR read. For persistent name problems, use **Paste text…**. |
| Wrong verdict because a stat was misread | **Show OCR text** to see what OCR saw. Switch OCR read; if all three are wrong, paste corrected text. |
| Gem value looks missing | It is missing on purpose — gems are reference-only and never counted. |
| 5th stat shows TEMPERED | Expected: the 5th affix is highlighted as the tempered roll. |
| Hotkey does not fire | The status line says if the global key is busy in another app. Pick another key from **Hotkey**; F8/F10 are usually free. |
| "OCR engine did not become ready" | Check `captures/ocr_server.log`. Run `npm install` in this folder once if `node_modules` is missing; Node.js 18+ must be on PATH. |
| Window is buried behind the game | Click **Pinned** to re-enable always-on-top; borderless windowed mode is recommended. |
| Two copies will not open | Only one scanner may run at a time, so two overlays never fight over the hotkey and Tesseract worker. |

Diagnostic files kept in `captures/` (ignored by git):

- `last_full.png` — full monitor capture before cropping.
- `last_crop.png` — exact tooltip crop sent to OCR.
- `ocr_server.log` — local OCR engine output.
- `last_error.log` — stack traces if something fails.

---

## How it works

```
F9 (Win32 RegisterHotKey, dedicated message-loop thread)
  └─ Tk overlay hides via ShowWindow(SW_HIDE) and waits 160 ms
       └─ app.py / capture.py grabs the monitor under the cursor (Pillow ImageGrab)
            └─ overlay returns via ShowWindow(SW_SHOWNOACTIVATE) + SetWindowPos(HWND_TOPMOST, NOACTIVATE)
                 └─ capture.detect_tooltip() finds the dark gold-bordered tooltip rectangle near the cursor
                      (falls back to a bounded cursor-area crop if nothing convincing is found)
                      └─ three OCR image passes (same preprocessing as the dashboard OCR):
                         Standard soft PSM 6, Sparse soft PSM 11, High contrast binary Otsu PSM 11
                           └─ POST http://127.0.0.1:<ephemeral port>/scan
                                └─ ocr_server.js: Tesseract.js (self-hosted eng.traineddata.gz)
                                     └─ ws_parser.js: standalone copy of the gear tooltip parser
                                          └─ ww_eval.js + ww_profile.js: Stat Priority report
                                               └─ UI shows best-scoring read; all reads stay selectable
```

- The Node OCR server starts with the app on a **random localhost port** and only listens on
  `127.0.0.1`. It is hidden (`CREATE_NO_WINDOW`) and terminated when the overlay closes.
- The Tesseract model (`assets/lang/eng.traineddata.gz`) is bundled; there are no external network
  requests during scans.
- OCR reads are scored on parsed affixes, item metadata, title cleanliness and recognized Whirlwind
  priorities, so the best-structured read wins even if another has a slightly higher raw confidence.
- Worker threads never touch Tk widgets; they report through a queue drained on the UI thread.
- Changing the hotkey unregisters the old Win32 hotkey before registering the new one.
- Config (`hotkey`, window size/position) is saved to `config.json` on exit.

### Project layout

| File | Purpose |
| --- | --- |
| `app.py` | Tk overlay, worker queue, global hotkey, OCR server lifecycle, Scan + Guide views. |
| `capture.py` | DPI awareness, monitor/cursor capture, tooltip rectangle detection, fallback crop, OCR preprocessing. |
| `ocr_server.js` | Localhost HTTP OCR backend: `/health`, `/profile`, `/scan`, `/reslot`. |
| `ws_parser.js` | Standalone gear tooltip parser (copied from the dashboard's parser and detached from its data module). |
| `ww_profile.js` | Guide snapshot: nine global priorities, twelve Equipment-tab items with numbered lists, tempers and tooltip stats, derived per-slot guides, cumulative tally, mythics, runes, notes, bugs, slot tips. |
| `ww_eval.js` | Pure evaluator: parsed item → exact guide-item match, affix statuses, totals, multipliers, contributions, missing top-four targets, verdict. |
| `assets/lang/eng.traineddata.gz` | Bundled English Tesseract model. |
| `assets/sample_gloves_tooltip.png` | Built-in sample tooltip image. |
| `assets/icon.ico`, `assets/icon.png` | App icon. |
| `tests/scanner.test.js` | 32 evaluator/profile regression checks (Node, dependency-free). |
| `tests/test_capture.py` | 5 image-pipeline regression checks (preprocessing, passes, border detection, text-panel detection, fallback). |
| `start_scanner.bat` | Double-click launcher (uses `pythonw` so no console stays open). |

### Requirements on this PC

Already installed and verified here:

- Python 3.12 with **Pillow**, **numpy**, **opencv-python** (tkinter is bundled with Python on Windows).
- Node.js 18+ (tested on v26) with `npm install` already run in this folder (`tesseract.js@6.0.1`,
  13 packages in `node_modules`).
- Windows 10/11. Win32 calls are used for DPI awareness, the global hotkey and no-activate hide/show.

If you ever move the folder to another PC: install Python 3.12 + `pip install pillow numpy opencv-python`,
install Node 18+, then run `npm install` here.

### Tests

From `C:\WW Gear Scanner`:

```powershell
node tests/scanner.test.js     # profile + evaluator checks (32)
python tests/test_capture.py   # preprocessing + tooltip detection checks (5)
```

The evaluator tests cover: the nine global priorities, all twelve Equipment-tab items with their
numbered lists, tempers and tooltip stats, the cumulative tally (Life top-four on 8 pieces), exact
guide-item detection (Grandfather, Ramaladni, Heavy Hitting, Channeling, Tuskhelm…), the actual
scraped tooltips for Tuskhelm / Tibault's / Earthstriker's / Heavenly Strength / Grandfather /
Ramaladni / Heavy Hitting, Life/Armor/Fury Regen/Move Speed/Weapon Damage counting only where the
slot lists them, tempered 5th rolls excluded from the verdict and totals (including tempered-only
missing stats), gems never counted, duplicate rows, off-slot partials, other-skill ranks, the
low-priority and non-priority verdicts, mythic detection, slot overrides, and slot inference when the
item-type line is unreadable. Extra tests assert the guide's runes, transfiguration order,
equipment/talisman notes, bug note and slot tips are present.

---

## Known limits and honest caveats

- **Guide targets are character totals.** The overlay deliberately does not pretend a single item
  reaches 60% CDR, 2500 Strength or 35 ranks. It shows contributions and flags. Your dashboard does
  full build-wide accounting; this tool answers "does this item look like what the guide wants for
  this slot?" quickly while hovering.
- **OCR is good but not perfect.** On the real Tuskhelm tooltip the title is noisy across passes,
  yet rows and the Mythic identity evaluate correctly thanks to the name key. The three-read switcher
  and **Paste text…** are the escape hatch.
- **Tooltip detection was tuned against synthetic full-HD captures and a real 393×666 tooltip crop**
  (cursor left/right, busy backgrounds). It has not been exercised inside a live Diablo IV client in
  this environment. If the border is missed the scanner tells you it used the cursor-area crop and
  saves `captures/last_crop.png` so the heuristic can be tuned from real feedback.
- **Borderless windowed is required** for reliable screen capture and overlay display.
- **The guide snapshot is frozen to December 30, 2026.** Maxroll can change after a patch; the
  Guide reference shows the "updated" date and has a button to open the live page. Update
  `ww_profile.js` and the tests when the guide changes.
- **Verdict weights are a heuristic**, not a DPS simulator. Ranks 1–4 count as needed for a slot and
  the nine global priorities count everywhere; that is intentional, but it is still a fit check.
- **The tempered 5th roll is excluded.** A fresh drop does not have it, so an item whose only
  top-four stat is the temper is reported as missing that stat.
- **Only one Mythic can be crafted** with the Horadric Cube recipe; the overlay lists the full
  priority order but does not track which one you already own.
- **No class/skill-tree/paragon import.** The scanner only reads the hovered tooltip, which is why
  gem lines and non-priority stats are listed separately instead of being folded into totals.

---

## Source snapshot

- Guide: <https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide>
- Title: *Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 – Tyrael's Gambit*
- Author: AoinoMiku · Updated on Maxroll: 2026-12-30 · Captured: 2026-12-30
- Section: Endgame → Equipment → Stat Priorities, plus the numbered Stat Priority list and the
  Equipment-tab tooltip of every item on the Equipment tab.
