"""Image-pipeline regression checks for WW Gear Scanner.

Run from the project folder with:  python tests/test_capture.py
No game or OCR engine is needed: these tests exercise preprocessing and tooltip detection.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import capture  # noqa: E402

SAMPLE = ROOT / "assets" / "sample_gloves_tooltip.png"
passed = 0


def test(name, fn):
    global passed
    try:
        fn()
        passed += 1
        print("  ok  " + name)
    except Exception as exc:  # noqa: BLE001
        print(f"FAIL  {name}\n      {exc}")
        raise


def scene_with_tooltip():
    sample = Image.open(SAMPLE).convert("RGB")
    bg = Image.new("RGB", (1920, 1080), (30, 25, 20))
    draw = ImageDraw.Draw(bg)
    for i in range(0, 1920, 90):
        draw.rectangle([i, 0, i + 40, 1080], fill=(40 + ((i * 7) % 80), 34 + ((i * 3) % 60), 22),
                       outline=(95, 80, 50))
    bg = bg.filter(ImageFilter.GaussianBlur(2))
    bg.paste(sample, (1000, 110))
    return bg, sample.size


def scene_without_tooltip():
    bg = Image.new("RGB", (1920, 1080), (32, 30, 26))
    draw = ImageDraw.Draw(bg)
    for y in range(0, 1080, 70):
        draw.rectangle([0, y, 1920, y + 18], fill=(48, 42, 34))
    return bg.filter(ImageFilter.GaussianBlur(8))


def scene_text_only_panel():
    """A tooltip-like text block with no straight border: the rails detector finds nothing, but the
    text-panel detector should still find the block."""
    font = ImageFont.load_default(18)
    bg = Image.new("RGB", (1920, 1080), (26, 22, 18))
    draw = ImageDraw.Draw(bg)
    for i in range(0, 1920, 70):
        draw.rectangle([i, 0, i + 30, 1080], fill=(52, 40, 28))
    bg = bg.filter(ImageFilter.GaussianBlur(2))
    draw = ImageDraw.Draw(bg)
    x, y = 1000, 90
    draw.rectangle([x - 14, y - 14, x + 330, y + 860], fill=(20, 17, 14))
    lines = ["RAMALADNI OPUS", "Ancestral Unique Sword", "900 Item Power", "+136 Weapon Damage",
             "+225 Strength", "+599 Life on Kill", "+18 Maximum Resource", "Skills deal 0.41%",
             "increased damage per Fury", "you have, but 7% Fury", "Drains per second",
             "while in combat", "Empty Socket", "Requires Level 70", "Unique Equipped",
             "Sell Value 147885", "Tempers 3/3"]
    for i, line in enumerate(lines):
        draw.text((x, y + i * 48), line, fill=(225, 205, 160), font=font)
    return bg


def check_preprocess():
    sample = Image.open(SAMPLE).convert("RGB")
    soft = capture.preprocess_tooltip(sample, "soft")
    binary = capture.preprocess_tooltip(sample, "binary")
    for im in (soft, binary):
        assert im.mode == "L", im.mode
        assert im.width == 1520 and im.height == 1680, im.size
        assert float(np.asarray(im).mean()) > 220, "background should be near-white for OCR"
    soft_arr = np.asarray(soft)
    binary_arr = np.asarray(binary)
    assert int(((soft_arr > 40) & (soft_arr < 230)).sum()) > 1000, "soft pass should keep antialiased edges"
    assert set(np.unique(binary_arr)).issubset({0, 255}), "binary pass should be strictly black/white"


def check_passes():
    sample = Image.open(SAMPLE).convert("RGB")
    passes = capture.make_passes(sample)
    assert [p["key"] for p in passes] == ["standard", "sparse", "contrast"]
    assert [p["label"] for p in passes] == ["Standard", "Sparse", "High contrast"]
    assert [p["psm"] for p in passes] == ["6", "11", "11"]
    assert [p["variant"] for p in passes] == ["soft", "soft", "binary"]
    assert all(len(p["png"]) > 5000 for p in passes), "each pass should carry a real PNG payload"


def check_detection():
    bg, (sw, sh) = scene_with_tooltip()
    det = capture.detect_tooltip(bg, (900, 380))
    assert det is not None, "tooltip panel should be detected next to the cursor"
    x, y, w, h = det["box"]
    assert det["method"] == "rails"
    assert abs(x - 1000) <= 8, f"x {x} should be close to 1000"
    assert abs(y - 110) <= 8, f"y {y} should be close to 110"
    assert abs(w - sw) <= 8, f"width {w} should be close to {sw}"
    assert abs(h - sh) <= 45, f"height {h} should be close to {sh} (bottom ornament may trim)"


def check_cursor_fallback():
    bg = scene_without_tooltip()
    det = capture.detect_tooltip(bg, (960, 540))
    assert det is None, "plain game scene must not be reported as a detected tooltip panel"
    assert capture.detect_text_panel(bg, (960, 540)) is None, "no text panel in a plain scene"
    box = capture.cursor_area_crop(bg, (960, 540))
    x, y, w, h = box
    assert 0 <= x and 0 <= y and x + w <= 1920 and y + h <= 1080, box
    assert w >= 900 and h >= 600, box


def check_text_panel_detection():
    bg = scene_text_only_panel()
    assert capture.detect_tooltip(bg, (800, 450)) is None, "this scene deliberately has no border rails"
    det = capture.detect_text_panel(bg, (800, 450))
    assert det is not None, "the text block should still be found"
    x, y, w, h = det["box"]
    assert det["method"] == "text-panel"
    assert 960 <= x <= 1010, x
    assert 60 <= y <= 110, y
    assert 180 <= w <= 400, w
    assert 400 <= h <= 620, h

    class _Cap:
        image = bg
        cursor_local = (800, 450)

    found = capture.find_tooltip_crop(_Cap())
    assert found["method"] == "text-panel", found["method"]
    cands = capture.tooltip_crop_candidates(bg, (800, 450), found)
    assert cands[0]["method"] == "text-panel"
    assert any(c["method"] == "cursor-area" for c in cands), "cursor-area stays as a fallback"


def main():
    print("Capture + preprocessing")
    test("preprocessing mirrors the dashboard: 2x upscale, white background, soft/binary variants", check_preprocess)
    test("three OCR passes: Standard (PSM 6), Sparse (PSM 11), High contrast binary (PSM 11)", check_passes)
    test("tooltip panel is found next to the cursor in a busy full-HD scene", check_detection)
    test("plain scene does not trigger panel detection and falls back to a bounded cursor crop", check_cursor_fallback)
    test("a tooltip with no straight border is still found by its text block", check_text_panel_detection)
    print(f"\n{passed} checks passed.")


if __name__ == "__main__":
    main()
