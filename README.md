# WW Gear Scanner

A standalone, local-only Windows overlay for **Diablo IV** (Season 16, patch 3.3.x).

Hover a piece of gear in game, press **F9**, and the scanner:

1. hides its own window for a moment,
2. captures the tooltip under the mouse cursor,
3. reads it with local OCR (three passes, best read wins),
4. checks every affix against the **Whirlwind Barbarian Endgame → Stat Priorities** from Maxroll,
5. comes back on top **without taking focus from the game**.

The result is a fit verdict, a row-by-row explanation, what the item contributes to the guide's
targets, which usual priorities are missing for that slot, and the relevant guide notes — so you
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

| Verdict | Meaning |
| --- | --- |
| **Strong fit** | 3 or more on-slot Whirlwind priorities on this item. |
| **Good fit** | 2 on-slot priorities. |
| **Some fit** | 1 on-slot priority. |
| **Mythic target #N** | No priority hits, but it is one of the four Mythic Priority Order items. |
| **Weak fit** | No on-slot priorities; the detected stats are off-slot or for another skill. |
| **Low priority** | Only Physical / All Damage Multiplier, the least important of the three. |
| **Not a priority item** | Nothing from the Stat Priorities list. |
| **Could not read affixes** | OCR produced text but no usable item rows; try another OCR read or paste text. |

### Affix flags

| Flag | Meaning |
| --- | --- |
| **TOP P#n** | On-slot priority. Counted in "Counts toward the guide's targets". |
| **PARTIAL P#n** | Right stat but off-slot (e.g. Crit Damage Multiplier on a ring), or ranks to a skill other than Whirlwind / All Skills. Shown, not counted as a full hit. |
| **LOW P#n** | Physical / All Damage Multiplier — P#8, least important of the three multipliers. |
| **OTHER** | Not one of the nine priorities. Still listed so nothing is hidden. |
| **TEMPERED** | The 5th affix (or a roll the parser flags). It is counted on this card, but fresh drops are untempered, so do not treat it as a reason to replace gear. |

### Important rules baked in

- **Gems are never counted.** They appear in their own "reference only, never counted" card. On the
  Tuskhelm test tooltip two `+90 Strength` gems are listed but Strength totals `+139`, not `+319`.
- **The 5th affix is the tempered roll** and is flagged. It still counts in this item's totals; the
  flag tells you it will not be on a fresh drop.
- **Duplicate stats stay separate rows** (for example two Maximum Life rolls on one item).
- **Additive damage is not a multiplier.** `+90% Critical Strike Damage` is OTHER; only
  `x28% Critical Strike Damage Multiplier` (or a line marked `[x]` / `Multiplier`) becomes P#6.
- **Slot matters.** Crit Damage Multiplier is TOP only on weapons; Vulnerable Damage Multiplier is
  TOP only on jewelry and gloves.

### Slot override

OCR usually reads the item type line ("Ancestral Legendary Gloves", "Unique Helm", …), which sets
the slot. If that line is missed, the slot defaults to Helm. Use the **SLOT ▾** button in the item
card to correct it: the OCR text is re-evaluated instantly for the chosen slot without redoing OCR,
and the card marks it as a manual override. Choosing the auto-detected slot again clears the override.

### Other result sections

- **Counts toward the guide's targets** — the item's own contributions, never your character totals.
- **Not on this item — usual `<slot>` targets** — the priorities the guide normally looks for on
  that slot that are not printed here.
- **From the guide for this item** — the relevant Mythic note and slot-specific tips.
- **OCR reads** — switch between Standard (PSM 6), Sparse (PSM 11) and High contrast binary
  (PSM 11). Each read keeps its own evaluation. **Show OCR text** displays exactly what was read;
  **Copy OCR text** copies it. If the chosen read is bad, try another or paste corrected text.

---

## What "matches the guide" means here

Snapshot of Maxroll's **Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 – Tyrael's
Gambit** by AoinoMiku, updated **December 30, 2026** (Equipment → Stat Priorities and surrounding
Equipment notes). The profile lives in `ww_profile.js`.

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

The verdict is a **quick fit heuristic**, not a DPS calculation. Weights exist only to rank "how many
on-slot priorities does this item show"; the guide's targets are character totals, so a single item
can never meet them alone. The overlay tells you what the item contributes and what is normally
expected on that slot.

### Extra guide material bundled for no-alt-tab checks

Open **Guide reference** in the overlay:

- All nine Stat Priorities with target, source and a one-line practical note.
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
| "Tooltip border was not detected — used the cursor-area crop" | Check `captures/last_crop.png`. Use the OCR pass buttons or paste text. The status line and border detection work best when the tooltip is fully on screen, not clipped by a monitor edge. |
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
| `ww_profile.js` | Guide snapshot: nine priorities, slot lists, mythics, runes, notes, bugs, slot tips. |
| `ww_eval.js` | Pure evaluator: parsed item → affix statuses, totals, multipliers, missing list, verdict. |
| `assets/lang/eng.traineddata.gz` | Bundled English Tesseract model. |
| `assets/sample_gloves_tooltip.png` | Built-in sample tooltip image. |
| `assets/icon.ico`, `assets/icon.png` | App icon. |
| `tests/scanner.test.js` | 11 evaluator/profile regression checks (Node, dependency-free). |
| `tests/test_capture.py` | 4 image-pipeline regression checks (preprocessing, passes, detection, fallback). |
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
node tests/scanner.test.js     # profile + evaluator checks (11)
python tests/test_capture.py   # preprocessing + tooltip detection checks (4)
```

The evaluator tests cover: Tuskhelm (Strength + CDR, gems excluded, tempered 5th row, Mythic #3),
a two-hand weapon (Crit Damage Multiplier TOP, Vulnerable off-slot, additive lines OTHER), a ring
(Vulnerable + Crit Chance + Max Fury + Whirlwind ranks + Strength without gem inflation), `[x]`
vulnerable lines, other-skill ranks as PARTIAL, off-slot/low/empty verdicts, mythic detection with
zero priorities, and duplicate Strength rows. Extra tests assert the guide's runes, transfiguration
order, equipment/talisman notes, bug note and slot tips are all present in the profile.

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
- **Verdict weights are a heuristic**, not a DPS simulator. Multipliers are only full hits on the
  slots the guide names; that is intentional.
- **Only one Mythic can be crafted** with the Horadric Cube recipe; the overlay lists the full
  priority order but does not track which one you already own.
- **No class/skill-tree/paragon import.** The scanner only reads the hovered tooltip, which is why
  gem lines and non-priority stats are listed separately instead of being folded into totals.

---

## Source snapshot

- Guide: <https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide>
- Title: *Whirlwind Barbarian Endgame Build Guide for Diablo IV Season 16 – Tyrael's Gambit*
- Author: AoinoMiku · Updated on Maxroll: 2026-12-30 · Captured: 2026-12-30
- Section: Endgame → Equipment → Stat Priorities, plus the same section's Equipment, Talisman and
  Bugs notes.
