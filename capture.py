"""Screen capture, tooltip detection and OCR image preparation for WW Gear Scanner.

Kept separate from the Tk overlay so the image pipeline can be tested on its own.
Windows only (uses the Win32 API through ctypes, Pillow and OpenCV).
"""
from __future__ import annotations

import base64
import ctypes
import io
import math
import time
from dataclasses import dataclass
from ctypes import wintypes
from typing import Optional

import cv2
import numpy as np
from PIL import Image, ImageGrab

PASSES = (
    {"key": "standard", "label": "Standard", "variant": "soft", "psm": "6"},
    {"key": "sparse", "label": "Sparse", "variant": "soft", "psm": "11"},
    {"key": "contrast", "label": "High contrast", "variant": "binary", "psm": "11"},
)


# --------------------------------------------------------------------------------------
# DPI + Win32 helpers
# --------------------------------------------------------------------------------------

def enable_dpi_awareness() -> None:
    """Make cursor and monitor coordinates match physical screen pixels."""
    try:
        # PROCESS_PER_MONITOR_DPI_AWARE
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
        return
    except Exception:
        pass
    try:
        ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass


@dataclass
class Monitor:
    left: int
    top: int
    right: int
    bottom: int

    @property
    def width(self) -> int:
        return self.right - self.left

    @property
    def height(self) -> int:
        return self.bottom - self.top

    def contains(self, x: int, y: int) -> bool:
        return self.left <= x < self.right and self.top <= y < self.bottom


@dataclass
class Capture:
    image: Image.Image          # monitor area as RGB
    monitor: Monitor            # monitor rectangle in virtual-screen coordinates
    cursor: tuple[int, int]     # cursor in virtual-screen coordinates
    cursor_local: tuple[int, int]
    taken_at: float

    @property
    def size(self):
        return self.image.size


def get_cursor_pos() -> tuple[int, int]:
    pt = wintypes.POINT()
    ctypes.windll.user32.GetCursorPos(ctypes.byref(pt))
    return int(pt.x), int(pt.y)


def get_monitors() -> list[Monitor]:
    monitors: list[Monitor] = []

    class RECT(ctypes.Structure):
        _fields_ = [("left", ctypes.c_long), ("top", ctypes.c_long),
                    ("right", ctypes.c_long), ("bottom", ctypes.c_long)]

    MONITORENUMPROC = ctypes.WINFUNCTYPE(
        ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.POINTER(RECT), ctypes.c_double,
    )

    def _cb(hmon, hdc, lprc, data):
        r = lprc.contents
        monitors.append(Monitor(int(r.left), int(r.top), int(r.right), int(r.bottom)))
        return True

    try:
        ctypes.windll.user32.EnumDisplayMonitors(0, 0, MONITORENUMPROC(_cb), 0)
    except Exception:
        pass
    if not monitors:
        w = ctypes.windll.user32.GetSystemMetrics(0)
        h = ctypes.windll.user32.GetSystemMetrics(1)
        monitors.append(Monitor(0, 0, int(w), int(h)))
    return monitors


def monitor_for_cursor(cursor: Optional[tuple[int, int]] = None) -> Monitor:
    cursor = cursor or get_cursor_pos()
    monitors = get_monitors()
    for m in monitors:
        if m.contains(*cursor):
            return m
    # Fall back to the primary monitor (origin 0,0) or the first one.
    for m in monitors:
        if m.left == 0 and m.top == 0:
            return m
    return monitors[0]


def capture_for_cursor() -> Capture:
    """Grab just the monitor under the mouse cursor. Call AFTER hiding our overlay."""
    cursor = get_cursor_pos()
    monitor = monitor_for_cursor(cursor)
    try:
        img = ImageGrab.grab(bbox=(monitor.left, monitor.top, monitor.right, monitor.bottom), all_screens=True)
    except Exception:
        img = ImageGrab.grab()
        if img.size != (monitor.width, monitor.height):
            monitor = Monitor(0, 0, img.width, img.height)
    img = img.convert("RGB")
    return Capture(
        image=img, monitor=monitor, cursor=cursor,
        cursor_local=(cursor[0] - monitor.left, cursor[1] - monitor.top),
        taken_at=time.time(),
    )


def is_black(img: Image.Image, threshold: float = 2.5) -> bool:
    arr = np.asarray(img.convert("RGB"))
    return float(arr.mean()) < threshold


# --------------------------------------------------------------------------------------
# Tooltip detection
# --------------------------------------------------------------------------------------

def _merge_segments(segments: list[tuple[int, int, int]], gap: int = 34) -> list[tuple[int, int, int]]:
    """Merge (pos, start, end) line segments that sit on the same rail and overlap/touch."""
    segs = sorted(segments, key=lambda s: (s[0], s[1]))
    groups: list[dict] = []
    for pos, a, b in segs:
        placed = False
        for g in groups:
            if abs(g["pos_avg"] - pos) <= 6 and a <= g["end"] + gap and b >= g["start"] - gap:
                g["positions"].append(pos)
                g["pos_avg"] = sum(g["positions"]) / len(g["positions"])
                g["start"] = min(g["start"], a)
                g["end"] = max(g["end"], b)
                placed = True
                break
        if not placed:
            groups.append({"positions": [pos], "pos_avg": pos, "start": a, "end": b})
    # A second pass lets chains A-B-C merge even if A and C were not adjacent at first.
    merged = True
    while merged:
        merged = False
        out: list[dict] = []
        for g in sorted(groups, key=lambda x: (x["pos_avg"], x["start"])):
            hit = None
            for o in out:
                if abs(o["pos_avg"] - g["pos_avg"]) <= 6 and g["start"] <= o["end"] + gap and g["end"] >= o["start"] - gap:
                    hit = o
                    break
            if hit:
                hit["positions"].extend(g["positions"])
                hit["pos_avg"] = sum(hit["positions"]) / len(hit["positions"])
                hit["start"] = min(hit["start"], g["start"])
                hit["end"] = max(hit["end"], g["end"])
                merged = True
            else:
                out.append(g)
        groups = out
    return [(int(round(g["pos_avg"])), g["start"], g["end"]) for g in groups]


def _edge_support(edges: np.ndarray, axis: str, pos: int, start: int, end: int, band: int = 5) -> float:
    """Fraction of the span that has an edge within `band` pixels of the rail."""
    h, w = edges.shape
    if end <= start:
        return 0.0
    if axis == "v":
        x0, x1 = max(0, pos - band), min(w, pos + band + 1)
        if x1 <= x0:
            return 0.0
        strip = edges[max(0, start):min(h, end), x0:x1]
        return float((strip.max(axis=1) > 0).mean())
    y0, y1 = max(0, pos - band), min(h, pos + band + 1)
    if y1 <= y0:
        return 0.0
    strip = edges[y0:y1, max(0, start):min(w, end)]
    return float((strip.max(axis=0) > 0).mean())


def detect_tooltip(img: Image.Image, cursor_local: tuple[int, int]) -> Optional[dict]:
    """Find the dark, gold-bordered rectangular item tooltip in a full-screen grab.

    Returns {"box": (x, y, w, h), "method": "rails", "score": float} in monitor coordinates,
    or None when no convincing rectangle is found (the caller then uses a cursor-area crop).
    """
    arr = np.asarray(img.convert("RGB"))
    full_h, full_w = arr.shape[:2]
    cx, cy = int(cursor_local[0]), int(cursor_local[1])

    # Search near the cursor even on very large monitors. Tooltips are anchored at the cursor.
    sx0 = max(0, cx - int(full_w * 0.58))
    sx1 = min(full_w, cx + int(full_w * 0.58))
    sy0 = max(0, cy - int(full_h * 0.55))
    sy1 = min(full_h, cy + int(full_h * 0.97))
    if sx1 - sx0 < 300 or sy1 - sy0 < 300:
        return None

    rgb = arr[sy0:sy1, sx0:sx1]
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    blur = cv2.GaussianBlur(gray, (3, 3), 0)
    edges = cv2.Canny(blur, 22, 78)

    # Pull out long, straight vertical and horizontal strokes. Closing bridges the tiny gaps
    # from ornament details before the opening keeps only runs that are genuinely long.
    col_k = max(21, int(round(full_h * 0.032)) | 1)
    row_k = max(21, int(round(full_w * 0.032)) | 1)
    v_close = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 13)))
    h_close = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (13, 1)))
    vert = cv2.morphologyEx(v_close, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, col_k)))
    horiz = cv2.morphologyEx(h_close, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (row_k, 1)))

    def _segments(mask: np.ndarray, vertical: bool):
        n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
        segs = []
        for i in range(1, n):
            x, y, w, h, area = stats[i]
            if vertical:
                if h >= max(120, int(full_h * 0.12)) and w <= 36:
                    segs.append((x + w // 2, y, y + h))
            else:
                if w >= max(120, int(full_w * 0.10)) and h <= 36:
                    segs.append((y + h // 2, x, x + w))
        return _merge_segments(segs)

    v_rails = _segments(vert, True)
    h_rails = _segments(horiz, False)
    if len(v_rails) < 2:
        return None

    min_w = max(230, int(full_w * 0.14))
    max_w = min(820, int(full_w * 0.40))
    min_h = max(230, int(full_h * 0.21))
    max_h = int(full_h * 0.96)
    roi_h, roi_w = gray.shape[:2]
    integral_dark = cv2.integral((gray < 96).astype(np.uint8))
    integral_bright = cv2.integral((gray > 150).astype(np.uint8))

    def _frac(integral, x0, y0, x1, y1):
        if x1 <= x0 or y1 <= y0:
            return 0.0
        s = integral[y1, x1] - integral[y0, x1] - integral[y1, x0] + integral[y0, x0]
        return float(s) / float((x1 - x0) * (y1 - y0))

    cursor_roi = (cx - sx0, cy - sy0)
    best = None

    # Keep the longest few rails on each side of the pair to limit combinations.
    v_rails = sorted(v_rails, key=lambda r: r[2] - r[1], reverse=True)[:18]
    h_rails = sorted(h_rails, key=lambda r: r[2] - r[1], reverse=True)[:24]

    for i in range(len(v_rails)):
        for j in range(i + 1, len(v_rails)):
            lx, ly0, ly1 = v_rails[i]
            rx, ry0, ry1 = v_rails[j]
            if rx < lx:
                lx, rx = rx, lx
                ly0, ly1, ry0, ry1 = ry0, ry1, ly0, ly1
            w = rx - lx
            if not (min_w <= w <= max_w):
                continue
            overlap = min(ly1, ry1) - max(ly0, ry0)
            height = max(ly1, ry1) - min(ly0, ry0)
            if overlap < max(120, height * 0.45) or not (min_h <= height <= max_h):
                continue
            top, bottom = min(ly0, ry0), max(ly1, ry1)
            # Snap top/bottom to nearby horizontal rails if present.
            top_hits = [h for h in h_rails if abs(h[0] - top) <= 45 and h[1] <= lx + w * 0.45 and h[2] >= rx - w * 0.45]
            bot_hits = [h for h in h_rails if abs(h[0] - bottom) <= 45 and h[1] <= lx + w * 0.45 and h[2] >= rx - w * 0.45]
            if top_hits:
                top = min(top_hits, key=lambda h: abs(h[0] - top))[0]
            if bot_hits:
                bottom = max(bot_hits, key=lambda h: abs(h[0] - bottom))[0]
            h = bottom - top
            if h < min_h or h > max_h:
                continue
            left, right = max(0, lx), min(roi_w - 1, rx)
            topc, botc = max(0, top), min(roi_h - 1, bottom)
            if right - left < 80 or botc - topc < 80:
                continue

            # Horizontal border support: find best-supported rail near top and bottom.
            hsup = max(
                [_edge_support(edges, "h", h[0], lx, rx, band=6) for h in h_rails if abs(h[0] - top) <= 50] or [0.0]
            ) * 0.5 + max(
                [_edge_support(edges, "h", h[0], lx, rx, band=6) for h in h_rails if abs(h[0] - bottom) <= 50] or [0.0]
            ) * 0.5
            lsup = _edge_support(edges, "v", lx, topc, botc, band=6)
            rsup = _edge_support(edges, "v", rx, topc, botc, band=6)
            vsup = (lsup + rsup) * 0.5
            rail_cov = min(1.0, (min(ly1 - ly0, ry1 - ry0) + 1) / float(h))

            inner = gray[topc + 6:botc - 6, left + 6:right - 6]
            if inner.size == 0:
                continue
            dark = _frac(integral_dark, left + 6, topc + 6, right - 6, botc - 6)
            bright = _frac(integral_bright, left + 6, topc + 6, right - 6, botc - 6)

            # Cursor sits on the hovered inventory slot, normally just outside the panel.
            contains_cursor = (left - 8 <= cursor_roi[0] <= right + 8) and (topc - 8 <= cursor_roi[1] <= botc + 8)
            dx = 0 if contains_cursor else min(abs(cursor_roi[0] - left), abs(cursor_roi[0] - right))
            dy = 0 if contains_cursor else max(0, max(topc - cursor_roi[1], cursor_roi[1] - botc))
            near = max(0.0, 1.0 - dx / 420.0) * max(0.0, 1.0 - dy / 360.0)

            # A tooltip's inside is dark with a useful amount of bright text (not empty, not a
            # bright scene). Size is a soft prior, not a hard filter.
            text_score = 1.0 if 0.012 <= bright <= 0.32 else (0.55 if 0.005 <= bright < 0.012 or 0.32 < bright <= 0.45 else 0.15)
            dark_score = 1.0 if dark >= 0.45 else max(0.25, dark / 0.45)
            size_score = 1.0
            if w < min_w * 1.15 or w > max_w * 0.86:
                size_score -= 0.12
            if h < min_h * 1.2:
                size_score -= 0.08
            aspect = h / float(max(1, w))
            if aspect < 0.8 or aspect > 3.3:
                size_score -= 0.12

            score = (
                vsup * 2.0 + hsup * 1.1 + rail_cov * 1.25 + dark_score * 1.3 + text_score * 1.0
                + near * 1.8 + size_score * 0.8 - (1.4 if contains_cursor else 0.0)
            )
            # Reject weak rectangles that are probably just inventory panel edges.
            if vsup < 0.42 or rail_cov < 0.55 or dark < 0.28 or bright < 0.004:
                continue
            if best is None or score > best["score"]:
                best = {
                    "box": (sx0 + left, sy0 + topc, right - left, botc - topc),
                    "method": "rails", "score": round(float(score), 3),
                    "debug": {"vsup": round(vsup, 2), "hsup": round(hsup, 2), "dark": round(dark, 2),
                              "bright": round(bright, 3), "rail_cov": round(rail_cov, 2), "near": round(near, 2)},
                }
    return best


def cursor_area_crop(img: Image.Image, cursor_local: tuple[int, int]) -> tuple[int, int, int, int]:
    """Fallback crop around the cursor when the tooltip border could not be detected."""
    w, h = img.size
    cw = min(w, int(round(w * 0.66)))
    ch = min(h, int(round(h * 0.86)))
    cx, cy = cursor_local
    left = int(min(max(0, cx - cw * 0.5), w - cw))
    top = int(min(max(0, cy - ch * 0.42), h - ch))
    return left, top, cw, ch


def detect_text_panel(img: Image.Image, cursor_local=None) -> Optional[dict]:
    """Find the tooltip by its block of text lines instead of its border.

    The ornate gold border often fails the straight-edge test, especially over a busy scene, while
    the panel's text still forms a tall, dense block. Returns {"box", "method": "text-panel", ...}.
    """
    arr = np.asarray(img.convert("RGB"))
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    full_h, full_w = gray.shape[:2]

    mask = (gray > 110).astype(np.uint8) * 255
    lines = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (21, 1)))
    block = cv2.morphologyEx(lines, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 9)))
    n, _, stats, _ = cv2.connectedComponentsWithStats(block, connectivity=8)

    boxes = []
    for i in range(1, n):
        x, y, bw, bh, _ = stats[i]
        if bw < 120 or bh < 8:
            continue
        boxes.append((int(x), int(y), int(bw), int(bh)))

    # Merge vertically adjacent pieces of one panel (name block, stat block, lore block).
    boxes.sort(key=lambda b: b[1])
    merged = []
    for b in boxes:
        if merged:
            px, py, pw, ph = merged[-1]
            overlap = min(px + pw, b[0] + b[2]) - max(px, b[0])
            gap = b[1] - (py + ph)
            if overlap > 0.55 * min(pw, b[2]) and gap < 80:
                nx, ny = min(px, b[0]), min(py, b[1])
                nx2, ny2 = max(px + pw, b[0] + b[2]), max(py + ph, b[1] + b[3])
                merged[-1] = (nx, ny, nx2 - nx, ny2 - ny)
                continue
        merged.append(b)

    best = None
    for (x, y, bw, bh) in merged:
        if bw < 220 or bw > min(820, int(full_w * 0.5)):
            continue
        if bh < 300 or bh > full_h:
            continue
        if bh / float(max(1, bw)) < 1.1:
            continue
        inner = gray[y + 6:y + bh - 6, x + 6:x + bw - 6]
        if inner.size == 0:
            continue
        dark = float((inner < 100).mean())
        bright = float((inner > 140).mean())
        if dark < 0.55 or bright < 0.015 or bright > 0.38:
            continue
        score = dark * 1.2 + min(1.0, bright / 0.12) * 1.0 + min(1.0, (bw * bh) / 260000.0) * 1.1
        if cursor_local is not None:
            cx, cy = cursor_local
            dx = max(0, max(x - cx, cx - (x + bw)))
            dy = max(0, max(y - cy, cy - (y + bh)))
            score += max(0.0, 1.0 - (dx + dy) / 700.0) * 0.9
        if best is None or score > best["score"]:
            best = {"box": (x, y, bw, bh), "method": "text-panel", "score": round(float(score), 3),
                    "debug": {"dark": round(dark, 2), "bright": round(bright, 3)}}
    return best


def tooltip_crop_candidates(image: Image.Image, cursor_local: tuple[int, int],
                            primary: Optional[dict] = None) -> list[dict]:
    """Ordered crops to try for one capture.

    The detector is good but can lock onto an inventory grid or another dark panel instead of the
    tooltip. If OCR finds almost nothing in the first crop, the caller retries these, so a wrong
    detection costs a second rather than losing the scan.
    """
    w, h = image.size
    cx, cy = cursor_local
    seen: set = set()
    out: list[dict] = []

    def add(box, method):
        x, y, cw, ch = (int(round(v)) for v in box)
        cw, ch = max(8, cw), max(8, ch)
        x = min(max(0, x), max(0, w - cw))
        y = min(max(0, y), max(0, h - ch))
        cw, ch = min(cw, w - x), min(ch, h - y)
        key = (x, y, cw, ch)
        if key in seen:
            return
        seen.add(key)
        out.append({"image": image.crop((x, y, x + cw, y + ch)), "box": key, "method": method})

    if primary:
        add(primary["box"], primary.get("method", "detect"))
    panel = detect_text_panel(image, cursor_local)
    if panel:
        add(panel["box"], "text-panel")
    det = detect_tooltip(image, cursor_local)
    if det:
        add(det["box"], "rails")
    add(cursor_area_crop(image, (cx, cy)), "cursor-area")
    return out


def find_tooltip_crop(capture: Capture, force_box: Optional[tuple[int, int, int, int]] = None) -> dict:
    """Return {"image": RGB crop, "box": (x,y,w,h), "method": ...} for the current capture."""
    if force_box:
        x, y, w, h = force_box
        return {"image": capture.image.crop((x, y, x + w, y + h)), "box": force_box, "method": "manual"}
    # The tooltip is a tall block of text on a dark panel. That survives ornate borders and busy
    # scenes better than the straight-edge detector, so try it first and keep rails as a fallback.
    panel = detect_text_panel(capture.image, capture.cursor_local)
    if panel:
        x, y, w, h = panel["box"]
        return {"image": capture.image.crop((x, y, x + w, y + h)), "box": panel["box"],
                "method": "text-panel", "score": panel["score"], "debug": panel.get("debug")}
    det = detect_tooltip(capture.image, capture.cursor_local)
    if det:
        x, y, w, h = det["box"]
        return {"image": capture.image.crop((x, y, x + w, y + h)), "box": det["box"], "method": "rails", "score": det["score"], "debug": det.get("debug")}
    box = cursor_area_crop(capture.image, capture.cursor_local)
    x, y, w, h = box
    return {"image": capture.image.crop((x, y, x + w, y + h)), "box": box, "method": "cursor-area"}


# --------------------------------------------------------------------------------------
# OCR preprocessing (mirrors js/ocr.js so the scanner and dashboard read tooltips alike)
# --------------------------------------------------------------------------------------

def preprocess_tooltip(img: Image.Image, variant: str = "soft") -> Image.Image:
    """Upscale a tooltip crop and turn it into dark-on-white text, soft or binary."""
    rgb = img.convert("RGB")
    sw, sh = rgb.size
    target_w, min_scale = 1500.0, 2.0
    max_w, max_h = 2800.0, 4200.0
    scale = max(min_scale, target_w / float(sw))
    scale = min(scale, max_w / float(sw), max_h / float(sh))
    scale = max(1.0, scale)
    scale = min(scale, 3.5)
    out_w = max(8, int(round(sw * scale)))
    out_h = max(8, int(round(sh * scale)))
    resized = rgb.resize((out_w, out_h), Image.Resampling.LANCZOS)
    rgb_arr = np.asarray(resized, dtype=np.uint8)
    v = rgb_arr.max(axis=2).astype(np.uint8)
    n = v.size
    hist = np.bincount(v.ravel(), minlength=256).astype(np.int64)

    # p60 background level and p99.6 text level, same as the browser OCR.
    cum = np.cumsum(hist)
    lo = int(np.searchsorted(cum, 0.60 * n, side="left"))
    lo = min(255, max(0, lo))
    acc, top = 0, 255
    for val in range(255, -1, -1):
        acc += int(hist[val])
        if acc >= n * 0.004:
            top = val
            break
    hi = top
    if hi - lo < 45:
        lo = max(0, lo - 20)
        hi = min(255, hi + 40)
    if variant == "binary":
        total = float(n)
        sum_all = float(np.dot(np.arange(256), hist))
        sum_b, w_b, best_var, thr = 0.0, 0.0, -1.0, max(90, lo)
        for val in range(256):
            w_b += float(hist[val])
            if w_b == 0:
                continue
            w_f = total - w_b
            if w_f == 0:
                break
            sum_b += val * float(hist[val])
            m_b = sum_b / w_b
            m_f = (sum_all - sum_b) / w_f
            between = w_b * w_f * (m_b - m_f) ** 2
            if between > best_var:
                best_var, thr = between, val
        thr = max(thr, 75)
        ink = np.where(v > thr, 0, 255).astype(np.uint8)
    else:
        rng = float(max(1, hi - lo))
        g = np.clip((v.astype(np.float32) - lo) / rng, 0.0, 1.0)
        ink = np.round(255.0 - g * 255.0).astype(np.uint8)
    return Image.fromarray(ink, mode="L")


def make_passes(tooltip_img: Image.Image, passes=PASSES) -> list[dict]:
    """Create base64 PNG payloads for the OCR server."""
    out = []
    for p in passes:
        im = preprocess_tooltip(tooltip_img, p["variant"])
        buf = io.BytesIO()
        im.save(buf, format="PNG", optimize=False)
        out.append({
            "key": p["key"], "label": p["label"], "variant": p["variant"], "psm": p["psm"],
            "width": im.width, "height": im.height,
            "png": base64.b64encode(buf.getvalue()).decode("ascii"),
        })
    return out


def image_to_base64_png(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")
