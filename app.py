"""WW Gear Scanner - a standalone, local-only Diablo IV tooltip scanner.

Hover an item in Diablo IV, press the global hotkey, and this always-on-top overlay
captures the tooltip, reads it with local OCR, and checks it against the Maxroll
Whirlwind Barbarian (Endgame, Season 16) Stat Priorities. Everything stays on this PC.
"""
from __future__ import annotations

import ctypes
import json
import os
import queue
import shutil
import socket
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.request
import webbrowser
from ctypes import wintypes
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import capture  # noqa: E402  (Pillow/OpenCV + Win32 helpers)

capture.enable_dpi_awareness()

import tkinter as tk  # noqa: E402
import tkinter.font as tkfont  # noqa: E402
from tkinter import filedialog, ttk  # noqa: E402
from PIL import Image  # noqa: E402

APP_NAME = "WW Gear Scanner"
VERSION = "1.1.0"
CAPTURE_DIR = HERE / "captures"
CONFIG_PATH = HERE / "config.json"
SAMPLE_PATH = HERE / "assets" / "sample_gloves_tooltip.png"
ICON_PATH = HERE / "assets" / "icon.ico"
OCR_SERVER = HERE / "ocr_server.js"

HOTKEYS = {
    "F8": (0x77, 0),
    "F9": (0x78, 0),
    "F10": (0x79, 0),
    "Ctrl+Alt+D": (0x44, 0x0001 | 0x0002),
    "Ctrl+Shift+D": (0x44, 0x0002 | 0x0004),
}
DEFAULT_CONFIG = {"hotkey": "F9", "width": 650, "height": 940, "x": None, "y": 36}

# ----------------------------------------------------------------------------- palette
BG = "#100c0a"
CARD = "#1b1410"
CARD2 = "#251b15"
INSET = "#0c0908"
BORDER = "#3a2a20"
BORDER_SOFT = "#2a1e17"
GOLD = "#dca659"
GOLD_BRIGHT = "#f5d596"
GOLD_DARK = "#1d140c"
TEXT = "#f2e9dd"
MUTED = "#b3a08f"
FAINT = "#827165"
GREEN = "#8bd681"
GREEN_BG = "#162215"
AMBER = "#e5b25c"
AMBER_BG = "#271d0e"
RED = "#ea8274"
RED_BG = "#2a1412"
PURPLE = "#c99bec"
PURPLE_BG = "#201526"
BLUE = "#7dbfe8"
BLUE_BG = "#13212b"
LOW = "#a7968a"
LOW_BG = "#211a16"

TONE = {
    "good": (GREEN, GREEN_BG, "STRONG FIT"),
    "ok": (AMBER, AMBER_BG, "PARTIAL FIT"),
    "warn": (AMBER, AMBER_BG, "WEAK FIT"),
    "low": (LOW, LOW_BG, "LOW PRIORITY"),
    "mythic": (PURPLE, PURPLE_BG, "MYTHIC TARGET"),
    "none": (LOW, LOW_BG, "NO READ"),
}
STATUS_STYLE = {
    "top": (GREEN, GREEN_BG, "TOP 4"),
    "global": (BLUE, BLUE_BG, "GLOBAL"),
    "listed": (AMBER, AMBER_BG, "LISTED"),
    "temper": (AMBER, AMBER_BG, "TEMPER"),
    "partial": (AMBER, AMBER_BG, "PARTIAL"),
    "low": (LOW, LOW_BG, "LOW"),
    "other": (FAINT, CARD2, "OTHER"),
}
SLOT_LABELS = {
    "helm": "Helm", "chest": "Chest", "gloves": "Gloves", "pants": "Pants", "boots": "Boots",
    "amulet": "Amulet", "ring1": "Ring", "ring2": "Ring", "mainhand": "Weapon",
    "offhand": "Off-Hand", "ranged": "Ranged",
}


SLOT_CHOICES = [
    ("helm", "Helm"), ("chest", "Chest Armor"), ("gloves", "Gloves"), ("pants", "Pants"),
    ("boots", "Boots"), ("amulet", "Amulet"), ("ring1", "Ring 1"), ("ring2", "Ring 2"),
    ("mainhand", "Main Hand Weapon"), ("offhand", "Off-Hand Weapon"), ("ranged", "Ranged Weapon"),
]


def short_slot(slot: str) -> str:
    return SLOT_LABELS.get(slot, (slot or "slot").replace("_", " ").title())


# ----------------------------------------------------------------------------- config
def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            for k in cfg:
                if k in data:
                    cfg[k] = data[k]
    except Exception:
        pass
    if cfg.get("hotkey") not in HOTKEYS:
        cfg["hotkey"] = DEFAULT_CONFIG["hotkey"]
    return cfg


def save_config(cfg: dict) -> None:
    try:
        CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    except Exception:
        pass


# ----------------------------------------------------------------------------- OCR server
class OcrServer:
    """Owns the local Node/Tesseract process. Never binds to anything but 127.0.0.1."""

    def __init__(self, events: queue.Queue):
        self.events = events
        self.proc: subprocess.Popen | None = None
        self.port: int | None = None
        self.ready = False
        self.error: str | None = None
        self.log_path = CAPTURE_DIR / "ocr_server.log"
        self._log = None
        self._started = threading.Event()
        self._lock = threading.Lock()

    @staticmethod
    def _free_port() -> int:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", 0))
            return int(s.getsockname()[1])

    def start(self) -> None:
        threading.Thread(target=self._start, daemon=True, name="ocr-server-start").start()

    def _start(self) -> None:
        try:
            node = shutil.which("node") or shutil.which("node.exe")
            if not node:
                raise RuntimeError("Node.js was not found on PATH. Install Node 18+ and reopen the scanner.")
            CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
            port = self._free_port()
            self.port = port
            self._log = open(self.log_path, "wb")
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            self.proc = subprocess.Popen(
                [node, str(OCR_SERVER), str(port)], cwd=str(HERE),
                stdout=self._log, stderr=subprocess.STDOUT, creationflags=flags,
            )
            self._started.set()
            deadline = time.time() + 45
            while time.time() < deadline:
                if self.proc.poll() is not None:
                    raise RuntimeError(f"OCR engine exited early (code {self.proc.returncode}). See captures/ocr_server.log.")
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=1) as r:
                        health = json.loads(r.read().decode("utf-8"))
                    if health.get("engine") == "ready":
                        self.ready = True
                        self.error = None
                        self.events.put(("server_ready", port))
                        return
                except Exception:
                    pass
                time.sleep(0.2)
            raise RuntimeError("OCR engine did not become ready in time. See captures/ocr_server.log.")
        except Exception as exc:
            self.error = str(exc)
            self._started.set()
            self.events.put(("server_error", str(exc)))

    def wait_ready(self, timeout: float = 45.0) -> bool:
        self._started.wait(timeout=2)
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.ready:
                return True
            if self.error:
                return False
            time.sleep(0.15)
        return self.ready

    def scan(self, payload: dict) -> dict:
        if not self.wait_ready():
            raise RuntimeError(self.error or "OCR engine is still starting. Try again in a moment.")
        if not self.port:
            raise RuntimeError("OCR engine is not running.")
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}/scan",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=150) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            try:
                detail = json.loads(exc.read().decode("utf-8")).get("error", "")
            except Exception:
                detail = ""
            raise RuntimeError(detail or f"OCR server returned HTTP {exc.code}.") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Could not reach the local OCR engine: {exc.reason}") from exc

    def reslot(self, text: str, slot: str) -> dict:
        """Re-evaluate one OCR read against a user-chosen slot without running OCR again."""
        if not self.wait_ready():
            raise RuntimeError(self.error or "OCR engine is still starting. Try again in a moment.")
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}/reslot",
            data=json.dumps({"text": text, "slot": slot}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            try:
                detail = json.loads(exc.read().decode("utf-8")).get("error", "")
            except Exception:
                detail = ""
            raise RuntimeError(detail or f"OCR server returned HTTP {exc.code}.") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Could not reach the local OCR engine: {exc.reason}") from exc
        if not data.get("ok") or not data.get("evaluation"):
            raise RuntimeError(data.get("error") or "Could not re-evaluate the item for that slot.")
        return data["evaluation"]

    def stop(self) -> None:
        proc, self.proc = self.proc, None
        if proc and proc.poll() is None:
            try:
                proc.terminate()
                proc.wait(timeout=3)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass
        if self._log:
            try:
                self._log.close()
            except Exception:
                pass
            self._log = None


# ----------------------------------------------------------------------------- global hotkey
class HotkeyManager:
    """Registers one system-wide hotkey with Win32 RegisterHotKey on its own message loop."""

    def __init__(self, events: queue.Queue):
        self.events = events
        self.thread: threading.Thread | None = None
        self.thread_id: int | None = None
        self.current: str | None = None

    def register(self, name: str) -> None:
        self.unregister()
        if name not in HOTKEYS:
            return
        self.current = name
        self.thread = threading.Thread(target=self._run, args=(name,), daemon=True, name="global-hotkey")
        self.thread.start()

    def unregister(self) -> None:
        tid, self.thread_id = self.thread_id, None
        if tid:
            try:
                ctypes.windll.user32.PostThreadMessageW(tid, 0x0012, 0, 0)  # WM_QUIT
            except Exception:
                pass
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=1.0)
        self.thread = None

    def _run(self, name: str) -> None:
        vk, mods = HOTKEYS[name]
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        self.thread_id = kernel32.GetCurrentThreadId()
        ok = bool(user32.RegisterHotKey(None, 1, mods | 0x4000, vk))  # MOD_NOREPEAT
        self.events.put(("hotkey_reg", (name, ok)))
        if not ok:
            self.thread_id = None
            return
        msg = wintypes.MSG()
        try:
            while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
                if msg.message == 0x0312:  # WM_HOTKEY
                    self.events.put(("hotkey", name))
        finally:
            user32.UnregisterHotKey(None, 1)
            self.thread_id = None


# ----------------------------------------------------------------------------- app
class ScannerApp:
    def __init__(self, root: tk.Tk):
        self.root = root
        self.cfg = load_config()
        self.events: queue.Queue = queue.Queue()
        self.server = OcrServer(self.events)
        self.hotkeys = HotkeyManager(self.events)
        self.busy = False
        self.busy_label = ""
        self.server_ready = False
        self.hotkey_ok = False
        self.view = "scan"
        self.topmost = True
        self.last_result: dict | None = None
        self.selected_read: int = 0
        self.show_ocr_text = False
        self.profile: dict | None = None
        self.last_error: str | None = None
        self._wrap_labels: list[tk.Label] = []
        self._dialog: tk.Toplevel | None = None
        self._spinner_job = None
        self._spinner_i = 0

        CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
        self._setup_window()
        self._build_shell()
        self._bind_keys()
        self.hotkeys.register(self.cfg["hotkey"])
        self.server.start()
        self.render()
        self.root.after(60, self._poll_events)

    # ------------------------------------------------------------------ window / shell
    def _setup_window(self) -> None:
        r = self.root
        r.title(APP_NAME)
        r.configure(bg=BG)
        r.minsize(590, 640)
        w = int(self.cfg.get("width") or 650)
        h = int(self.cfg.get("height") or 940)
        sw, sh = r.winfo_screenwidth(), r.winfo_screenheight()
        w = min(w, max(590, sw - 40))
        h = min(h, max(640, sh - 90))
        x = self.cfg.get("x")
        y = self.cfg.get("y")
        if x is None:
            x = max(0, sw - w - 28)
        if y is None:
            y = 36
        x = min(max(0, int(x)), max(0, sw - w))
        y = min(max(0, int(y)), max(0, sh - h - 50))
        r.geometry(f"{w}x{h}+{x}+{y}")
        r.attributes("-topmost", True)
        r.protocol("WM_DELETE_WINDOW", self.on_close)
        if ICON_PATH.exists():
            try:
                r.iconbitmap(str(ICON_PATH))
            except Exception:
                pass
        fams = set(tkfont.families(r))
        self.f_display = "Cinzel" if "Cinzel" in fams else ("Georgia" if "Georgia" in fams else "Segoe UI")
        self.f_ui = "Segoe UI" if "Segoe UI" in fams else "TkDefaultFont"
        self.f_bold = "Segoe UI Semibold" if "Segoe UI Semibold" in fams else self.f_ui
        self.f_mono = "Cascadia Mono" if "Cascadia Mono" in fams else ("Consolas" if "Consolas" in fams else "Courier New")
        style = ttk.Style(r)
        try:
            style.theme_use("clam")
        except Exception:
            pass
        style.configure("D4.Vertical.TScrollbar", gripcount=0, background=BORDER, darkcolor=BG, lightcolor=BG,
                        troughcolor=BG, bordercolor=BG, arrowcolor=MUTED, relief="flat", width=11)
        style.map("D4.Vertical.TScrollbar", background=[("active", GOLD_DARK), ("pressed", GOLD_DARK)])
        style.configure("D4.Horizontal.TProgressbar", troughcolor=INSET, background=GOLD, bordercolor=INSET,
                        lightcolor=GOLD, darkcolor=GOLD, thickness=3)
        r.bind("<Configure>", self._on_root_configure)

    def _build_shell(self) -> None:
        r = self.root
        # Header row 1: brand + window controls
        head = tk.Frame(r, bg=BG)
        head.pack(fill="x", padx=16, pady=(12, 0))
        left = tk.Frame(head, bg=BG)
        left.pack(side="left", fill="x", expand=True)
        tk.Label(left, text="WW GEAR SCANNER", bg=BG, fg=GOLD, font=(self.f_display, 17, "bold")).pack(anchor="w")
        tk.Label(left, text="Whirlwind Barbarian  ·  Endgame  ·  Season 16 Stat Priorities",
                 bg=BG, fg=MUTED, font=(self.f_ui, 9)).pack(anchor="w", pady=(1, 0))
        right = tk.Frame(head, bg=BG)
        right.pack(side="right", anchor="n")
        self.pin_btn = self._button(right, "Pinned", self.toggle_pin, padx=8, pady=3)
        self.pin_btn.pack(side="left", padx=(0, 4))
        self._button(right, "—", self.minimize, padx=8, pady=3).pack(side="left", padx=2)
        self._button(right, "✕", self.on_close, padx=8, pady=3).pack(side="left")

        # Header row 2: view switcher + hotkey selector
        nav = tk.Frame(r, bg=BG)
        nav.pack(fill="x", padx=16, pady=(10, 0))
        self.nav_scan = self._button(nav, "  Scan result  ", lambda: self.switch_view("scan"), padx=8, pady=5,
                                     font=(self.f_bold, 10))
        self.nav_scan.pack(side="left")
        self.nav_guide = self._button(nav, "  Guide reference  ", lambda: self.switch_view("guide"), padx=8, pady=5,
                                      font=(self.f_bold, 10))
        self.nav_guide.pack(side="left", padx=(6, 0))
        self.hotkey_btn = self._button(nav, f"Hotkey: {self.cfg['hotkey']}  ▾", self._open_hotkey_menu, padx=10, pady=5)
        self.hotkey_btn.pack(side="right")

        # Status strip
        strip = tk.Frame(r, bg=CARD, highlightbackground=BORDER_SOFT, highlightthickness=1)
        strip.pack(fill="x", padx=16, pady=(10, 0))
        inner = tk.Frame(strip, bg=CARD)
        inner.pack(fill="x", padx=10, pady=(6, 5))
        self.dot = tk.Label(inner, text="●", bg=CARD, fg=AMBER, font=(self.f_ui, 9))
        self.dot.pack(side="left")
        self.status_lbl = tk.Label(inner, text="Starting OCR engine…", bg=CARD, fg=TEXT, font=(self.f_ui, 9),
                                   anchor="w", justify="left")
        self.status_lbl.pack(side="left", padx=(6, 0), fill="x", expand=True)
        self.progress = ttk.Progressbar(strip, mode="indeterminate", style="D4.Horizontal.TProgressbar")
        # Only shown while a scan is running (packed/unpacked in _sync_status).

        # Scrollable body
        self.canvas = tk.Canvas(r, bg=BG, highlightthickness=0, bd=0)
        self.scroll = ttk.Scrollbar(r, orient="vertical", command=self.canvas.yview, style="D4.Vertical.TScrollbar")
        self.canvas.configure(yscrollcommand=self.scroll.set)
        self.canvas.pack(side="left", fill="both", expand=True, padx=(0, 0), pady=(8, 0))
        self.scroll.pack(side="right", fill="y", pady=(8, 0))
        self.inner = tk.Frame(self.canvas, bg=BG)
        self._win = self.canvas.create_window((0, 0), window=self.inner, anchor="nw")
        self.inner.bind("<Configure>", lambda e: self.canvas.configure(scrollregion=self.canvas.bbox("all")))
        self.canvas.bind("<Configure>", self._on_canvas_configure)
        try:
            self.root.bind_all("<MouseWheel>", self._on_mousewheel)
        except Exception:
            pass
        self._sync_nav()
        self._update_pin_btn()

    def _bind_keys(self) -> None:
        self.root.bind("<F8>", lambda e: self._local_hotkey("F8"))
        self.root.bind("<F9>", lambda e: self._local_hotkey("F9"))
        self.root.bind("<F10>", lambda e: self._local_hotkey("F10"))
        self.root.bind("<Control-d>", lambda e: self._local_hotkey("Ctrl+Alt+D"))
        self.root.bind("<Control-Shift-D>", lambda e: self._local_hotkey("Ctrl+Shift+D"))
        self.root.bind("<Control-Shift-d>", lambda e: self._local_hotkey("Ctrl+Shift+D"))
        self.root.bind("<Escape>", lambda e: self._close_dialog() if self._dialog else None)

    def _local_hotkey(self, name: str) -> None:
        # Win32 normally delivers the global hotkey. This fallback keeps the key working when
        # another app already owns it but this window happens to be focused.
        if name == self.cfg["hotkey"] and not self.hotkey_ok:
            self.start_capture_scan()

    # ------------------------------------------------------------------ small UI helpers
    def _button(self, parent, text, command, bg=CARD2, fg=TEXT, padx=10, pady=4, font=None):
        b = tk.Button(parent, text=text, command=command, bg=bg, fg=fg, activebackground=BORDER,
                      activeforeground=GOLD_BRIGHT, relief="flat", bd=0, highlightthickness=0,
                      padx=padx, pady=pady, cursor="hand2", font=font or (self.f_ui, 9))
        b._base = bg
        b._hover = BORDER
        b.bind("<Enter>", lambda e: b.configure(bg=b._hover) if b["state"] != "disabled" else None)
        b.bind("<Leave>", lambda e: b.configure(bg=b._base) if b["state"] != "disabled" else None)
        return b

    @staticmethod
    def _set_btn(b: tk.Button, bg: str, fg: str | None = None, hover: str | None = None) -> None:
        b._base = bg
        if hover:
            b._hover = hover
        b.configure(bg=bg)
        if fg:
            b.configure(fg=fg)

    def _lbl(self, parent, text, size=10, color=TEXT, bold=False, wrap=False, bg=CARD, **kw):
        font = (self.f_bold if bold else self.f_ui, size)
        if wrap:
            # Set it at creation too: re-renders reuse the same canvas size and do not fire a
            # fresh <Configure> event, so waiting for one would leave the new labels unwrapped.
            cur = self.canvas.winfo_width() if hasattr(self, "canvas") else 650
            kw.setdefault("wraplength", max(280, cur - 92))
        lab = tk.Label(parent, text=text, bg=bg, fg=color, font=font, justify="left", anchor="w", **kw)
        if wrap:
            lab._wrap = True
            self._wrap_labels.append(lab)
        return lab

    def _card(self, pady=(0, 10), bg=CARD, border=BORDER, padx=14, pady_in=12, parent=None):
        outer = tk.Frame(parent or self.inner, bg=bg, highlightbackground=border, highlightthickness=1)
        outer.pack(fill="x", padx=16, pady=pady)
        body = tk.Frame(outer, bg=bg)
        body.pack(fill="x", padx=padx, pady=pady_in)
        return body

    def _section_title(self, parent, text, bg=CARD, color=GOLD, right_text=None):
        row = tk.Frame(parent, bg=bg)
        row.pack(fill="x", pady=(0, 7))
        tk.Label(row, text=text.upper(), bg=bg, fg=color, font=(self.f_bold, 9)).pack(side="left")
        if right_text:
            tk.Label(row, text=right_text, bg=bg, fg=FAINT, font=(self.f_ui, 8)).pack(side="right")
        return row

    def _clear(self) -> None:
        for w in self.inner.winfo_children():
            w.destroy()
        self._wrap_labels = []
        self.canvas.yview_moveto(0)

    def _on_canvas_configure(self, event) -> None:
        self.canvas.itemconfigure(self._win, width=event.width)
        self._update_wrap(event.width)

    def _on_root_configure(self, event) -> None:
        if event.widget is self.root:
            self._update_wrap(self.canvas.winfo_width())

    def _update_wrap(self, width: int) -> None:
        wl = max(280, width - 92)
        for lab in list(self._wrap_labels):
            try:
                lab.configure(wraplength=wl)
            except Exception:
                self._wrap_labels.remove(lab)

    def _on_mousewheel(self, event) -> None:
        try:
            w = self.root.winfo_containing(event.x_root, event.y_root)
            if isinstance(w, tk.Text):
                return
            if w is None:
                return
            # Only scroll when the pointer is over this app.
            if not str(w).startswith(str(self.canvas.winfo_toplevel())):
                return
            delta = int(-event.delta / 120 * 3) or (-1 if event.delta > 0 else 1)
            self.canvas.yview_scroll(delta, "units")
        except Exception:
            pass

    def _sync_nav(self) -> None:
        active = self.view
        for btn, key in ((self.nav_scan, "scan"), (self.nav_guide, "guide")):
            if key == active:
                self._set_btn(btn, GOLD, GOLD_DARK, GOLD_BRIGHT)
            else:
                self._set_btn(btn, CARD2, MUTED, BORDER)
        if hasattr(self, "dot"):
            self._sync_status()

    def _update_pin_btn(self) -> None:
        if self.topmost:
            self._set_btn(self.pin_btn, GOLD_DARK, GOLD_BRIGHT, BORDER)
            self.pin_btn.configure(text="Pinned")
        else:
            self._set_btn(self.pin_btn, CARD2, MUTED, BORDER)
            self.pin_btn.configure(text="Unpinned")

    # ------------------------------------------------------------------ status / spinner
    def _sync_status(self) -> None:
        if self.busy:
            self.dot.configure(fg=GOLD)
            self.status_lbl.configure(text=self.busy_label or "Scanning…", fg=GOLD_BRIGHT)
            if self._spinner_job is None:
                self._spinner_i = 0
                self.progress.pack(fill="x", padx=1, pady=(0, 1))
                self.progress.start(12)
                self._spin()
            return
        if self._spinner_job is not None:
            self.root.after_cancel(self._spinner_job)
            self._spinner_job = None
        self.progress.stop()
        self.progress.pack_forget()
        if self.last_error:
            self.dot.configure(fg=RED)
            self.status_lbl.configure(text=self.last_error, fg=RED)
        elif not self.server_ready:
            self.dot.configure(fg=AMBER)
            self.status_lbl.configure(text="Starting OCR engine…", fg=AMBER)
        elif not self.hotkey_ok:
            self.dot.configure(fg=AMBER)
            self.status_lbl.configure(text=f"OCR ready. Global {self.cfg['hotkey']} is busy in another app — click Scan or use the key here.", fg=AMBER)
        else:
            self.dot.configure(fg=GREEN)
            self.status_lbl.configure(
                text=f"OCR ready  ·  hover gear in Diablo IV and press {self.cfg['hotkey']}  ·  overlay hides while capturing",
                fg=MUTED)

    def _spin(self) -> None:
        if not self.busy:
            self._spinner_job = None
            return
        frames = ("Scanning", "Scanning.", "Scanning..", "Scanning...")
        base = (self.busy_label or "Scanning").rstrip(". ")
        self.status_lbl.configure(text=f"{base}{'.' * (self._spinner_i % 4)}")
        self._spinner_i += 1
        self._spinner_job = self.root.after(320, self._spin)

    def _set_busy(self, label: str) -> None:
        self.busy = True
        self.busy_label = label
        self.last_error = None
        self._sync_status()

    def _clear_busy(self) -> None:
        self.busy = False
        self.busy_label = ""

    # ------------------------------------------------------------------ event pump
    def _poll_events(self) -> None:
        try:
            while True:
                kind, payload = self.events.get_nowait()
                self._handle_event(kind, payload)
        except queue.Empty:
            pass
        self.root.after(60, self._poll_events)

    def _handle_event(self, kind: str, payload) -> None:
        if kind == "hotkey":
            if self._dialog is None and not self.busy:
                self.start_capture_scan()
        elif kind == "hotkey_reg":
            name, ok = payload
            if name == self.cfg["hotkey"]:
                self.hotkey_ok = bool(ok)
                self._sync_status()
        elif kind == "server_ready":
            self.server_ready = True
            self._fetch_profile()
            if not self.last_result and not self.busy:
                self.last_error = None
                self._sync_status()
                if self.view == "scan":
                    self.render()
            else:
                self._sync_status()
        elif kind == "profile_loaded":
            self.profile = payload
            if not self.busy and self._dialog is None:
                if self.view == "guide" or self.last_result:
                    self.render()
        elif kind == "server_error":
            if not self.busy:
                self.last_error = payload
            self._sync_status()
            if self.view == "scan" and not self.last_result:
                self.render()
        elif kind == "scan_done":
            self._clear_busy()
            self.last_error = None
            self.last_result = payload
            self.selected_read = int(payload.get("best") or 0)
            self.show_ocr_text = False
            self.view = "scan"
            self._sync_nav()
            self.render()
        elif kind == "scan_error":
            self._clear_busy()
            self.last_error = payload
            self._sync_status()
            if self.view == "scan":
                self.render()
        elif kind == "busy_label":
            if self.busy:
                self.busy_label = payload
                self._sync_status()
        elif kind == "reslot_done":
            self._clear_busy()
            self.last_error = None
            if self.last_result:
                reads = self.last_result.get("reads") or []
                idx = payload.get("readIndex", 0)
                if 0 <= idx < len(reads):
                    reads[idx]["evaluation"] = payload["evaluation"]
                meta = self.last_result.setdefault("meta", {})
                meta["slotOverride"] = payload.get("slot")
                if payload.get("slot") == meta.get("slotAuto"):
                    meta["slotOverride"] = None
            self._sync_status()
            self.render()
        elif kind == "reslot_error":
            self._clear_busy()
            self.last_error = "Could not change slot: " + str(payload)
            self._sync_status()
            self.render()

    def _fetch_profile(self) -> None:
        """Pull the bundled guide profile from the local OCR server for the Guide view."""
        port = self.server.port

        def run():
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/profile", timeout=5) as r:
                    data = json.loads(r.read().decode("utf-8"))
                if data.get("ok") and data.get("profile"):
                    self.events.put(("profile_loaded", data["profile"]))
            except Exception:
                pass

        if port:
            threading.Thread(target=run, daemon=True, name="profile-fetch").start()

    # ------------------------------------------------------------------ window actions
    def toggle_pin(self) -> None:
        self.topmost = not self.topmost
        self.root.attributes("-topmost", self.topmost)
        if self.topmost:
            self.root.lift()
        self._update_pin_btn()

    def minimize(self) -> None:
        self.root.iconify()

    def _open_hotkey_menu(self) -> None:
        menu = tk.Menu(self.root, tearoff=0, bg=CARD2, fg=TEXT, activebackground=GOLD_DARK,
                       activeforeground=GOLD_BRIGHT, bd=1, relief="solid", font=(self.f_ui, 9))
        var = tk.StringVar(value=self.cfg["hotkey"])
        for name in HOTKEYS:
            menu.add_radiobutton(label=name, variable=var, value=name, command=lambda n=name: self.change_hotkey(n))
        menu.add_separator()
        menu.add_command(label="F9 is recommended", state="disabled")
        try:
            x = self.hotkey_btn.winfo_rootx()
            y = self.hotkey_btn.winfo_rooty() + self.hotkey_btn.winfo_height() + 2
            menu.tk_popup(x, y)
        finally:
            menu.grab_release()

    def change_hotkey(self, name: str) -> None:
        if name not in HOTKEYS:
            return
        self.cfg["hotkey"] = name
        save_config(self.cfg)
        self.hotkey_btn.configure(text=f"Hotkey: {name}  ▾")
        self.hotkey_ok = False
        self.hotkeys.register(name)
        self._sync_status()

    def switch_view(self, view: str) -> None:
        if self.view == view:
            return
        self.view = view
        self._sync_nav()
        self.render()

    def on_close(self) -> None:
        try:
            self.cfg["width"] = self.root.winfo_width()
            self.cfg["height"] = self.root.winfo_height()
            self.cfg["x"] = self.root.winfo_x()
            self.cfg["y"] = self.root.winfo_y()
            save_config(self.cfg)
        except Exception:
            pass
        try:
            self.hotkeys.unregister()
        except Exception:
            pass
        try:
            self.server.stop()
        except Exception:
            pass
        try:
            self.root.destroy()
        except Exception:
            pass

    def _root_hwnd(self) -> int:
        user32 = ctypes.windll.user32
        child = self.root.winfo_id()
        return int(user32.GetParent(child) or child)

    def _hide_for_capture(self) -> None:
        # Hide with Win32 directly. Tk's withdraw()/deiconify() can activate the window when it
        # comes back; SW_HIDE + SW_SHOWNOACTIVATE keeps focus on Diablo IV.
        try:
            ctypes.windll.user32.ShowWindow(self._root_hwnd(), 0)  # SW_HIDE
            self.root.update()
        except Exception:
            self.root.withdraw()
            self.root.update()
        time.sleep(0.16)

    def _show_after_capture(self) -> None:
        try:
            user32 = ctypes.windll.user32
            hwnd = self._root_hwnd()
            user32.ShowWindow(hwnd, 4)  # SW_SHOWNOACTIVATE
            if self.topmost:
                # HWND_TOPMOST, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE
                user32.SetWindowPos(hwnd, -1, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010)
            self.root.update_idletasks()
            self.root.update()
        except Exception:
            try:
                self.root.deiconify()
                if self.topmost:
                    self.root.attributes("-topmost", True)
                    self.root.lift()
            except Exception:
                pass

    # ------------------------------------------------------------------ scan entry points
    def start_capture_scan(self) -> None:
        if self.busy:
            return
        self.last_error = None
        self._hide_for_capture()
        try:
            cap = capture.capture_for_cursor()
        except Exception as exc:
            self._show_after_capture()
            self.last_error = f"Screen capture failed: {exc}"
            self._sync_status()
            self.render()
            return
        self._show_after_capture()
        try:
            cap.image.save(CAPTURE_DIR / "last_full.png")
        except Exception:
            pass
        if capture.is_black(cap.image):
            self.last_error = ("Captured a black frame. Diablo IV is probably in exclusive fullscreen — "
                               "switch it to Windowed (Borderless) in the game video settings.")
            self._sync_status()
            self.render()
            return
        self._set_busy("Reading tooltip")
        threading.Thread(target=self._capture_worker, args=(cap,), daemon=True, name="capture-scan").start()

    def _capture_worker(self, cap: capture.Capture) -> None:
        t0 = time.time()
        try:
            found = capture.find_tooltip_crop(cap)
            crop_img = found["image"]
            crop_path = CAPTURE_DIR / "last_crop.png"
            try:
                crop_img.save(crop_path)
            except Exception:
                pass
            self.events.put(("busy_label", "Preparing images"))
            passes = capture.make_passes(crop_img)
            self.events.put(("busy_label", "Reading tooltip with 3 OCR passes"))
            result = self.server.scan({"passes": passes})
            if not result.get("ok"):
                raise RuntimeError(result.get("error") or "OCR failed.")

            # The border detector sometimes locks onto the inventory grid or another dark panel.
            # When the first read is weak, or it did not use the text-panel crop, retry with the
            # other crop candidates and keep whichever read recognises the most affixes (preferring
            # the text-panel crop on a tie).
            retried = []
            candidates = capture.tooltip_crop_candidates(cap.image, cap.cursor_local, found)[1:]
            have_panel_alt = any(c["method"] == "text-panel" for c in candidates)
            need_retry = self._affix_count(result) < 4 or (
                found.get("method") != "text-panel" and have_panel_alt) or (
                found.get("method") == "cursor-area" and self._affix_count(result) < 3)
            if need_retry and candidates:
                best_count = self._affix_count(result)
                best_result, best_crop, best_found = result, crop_img, found
                for cand in candidates:
                    self.events.put(("busy_label", f"Re-reading {cand['method'].replace('-', ' ')}"))
                    probe = self.server.scan({"passes": capture.make_passes(cand["image"], capture.PASSES[:1])})
                    count = self._affix_count(probe)
                    retried.append(f"{cand['method']}:{count}")
                    better = count > best_count or (
                        count == best_count and cand["method"] == "text-panel" and best_found.get("method") != "text-panel")
                    if not better:
                        continue
                    if count < 4:
                        best_result, best_crop, best_found = probe, cand["image"], cand
                        best_count = count
                        continue
                    full = self.server.scan({"passes": capture.make_passes(cand["image"])})
                    full_count = self._affix_count(full)
                    if full_count >= count:
                        best_result, best_crop, best_found = full, cand["image"], cand
                        best_count = full_count
                    else:
                        best_result, best_crop, best_found = probe, cand["image"], cand
                        best_count = count
                    if best_count >= 4 and cand["method"] == "text-panel":
                        break
                if best_found is not found:
                    result, crop_img, found = best_result, best_crop, best_found
                    try:
                        crop_img.save(crop_path)
                    except Exception:
                        pass

            result["meta"] = {
                "method": found.get("method", "detect"),
                "score": found.get("score"),
                "box": list(found.get("box") or []),
                "cropSize": list(crop_img.size),
                "captureSize": list(cap.image.size),
                "cropPath": str(crop_path),
                "fullPath": str(CAPTURE_DIR / "last_full.png"),
                "retried": retried,
                "wallMs": int((time.time() - t0) * 1000),
            }
            self.events.put(("scan_done", result))
        except Exception as exc:
            self._log_error("capture scan", exc)
            self.events.put(("scan_error", f"Scan failed: {exc}"))

    @staticmethod
    def _affix_count(result: dict) -> int:
        """How many affix rows the best read of a scan recognised."""
        reads = (result or {}).get("reads") or []
        counts = []
        for r in reads:
            ev = (r or {}).get("evaluation") or {}
            counts.append(len(ev.get("affixes") or []))
        return max(counts) if counts else 0

    def _start_image_scan(self, path: str, label: str, sample: bool = False) -> None:
        if self.busy:
            return
        self.last_error = None
        self._set_busy("Reading image")
        threading.Thread(target=self._image_worker, args=(path, label, sample), daemon=True, name="image-scan").start()

    def _image_worker(self, path: str, label: str, sample: bool) -> None:
        t0 = time.time()
        try:
            img = Image.open(path).convert("RGB")
            method = "sample" if sample else "image-file"
            box = [0, 0, img.width, img.height]
            crop_img = img
            if not sample:
                det = capture.detect_tooltip(img, (img.width // 2, img.height // 2))
                if det and det.get("debug", {}).get("vsup", 0) >= 0.6:
                    x, y, w, h = det["box"]
                    crop_img = img.crop((x, y, x + w, y + h))
                    box = [x, y, w, h]
                    method = "image-file-detected"
                elif img.width > 1100 or img.height > 1400:
                    raise RuntimeError("Could not find a tooltip in that image. Crop the screenshot down to the tooltip and try again.")
            crop_path = CAPTURE_DIR / "last_crop.png"
            try:
                crop_img.save(crop_path)
            except Exception:
                pass
            passes = capture.make_passes(crop_img)
            self._start_worker(label)
            result = self.server.scan({"passes": passes})
            if not result.get("ok"):
                raise RuntimeError(result.get("error") or "OCR failed.")
            result["meta"] = {
                "method": method, "score": None, "box": box, "cropSize": list(crop_img.size),
                "captureSize": list(img.size), "cropPath": str(crop_path), "fullPath": None,
                "sourceLabel": label, "wallMs": int((time.time() - t0) * 1000),
            }
            self.events.put(("scan_done", result))
        except Exception as exc:
            self._log_error("image scan", exc)
            self.events.put(("scan_error", str(exc)))

    def _start_worker(self, label: str) -> None:
        # Worker threads never touch tkinter directly; the UI thread drains this queue.
        self.events.put(("busy_label", label))

    def _start_text_scan(self, text: str) -> None:
        if self.busy:
            return
        self.last_error = None
        self._set_busy("Evaluating pasted text")
        threading.Thread(target=self._text_worker, args=(text,), daemon=True, name="text-scan").start()

    def _text_worker(self, text: str) -> None:
        t0 = time.time()
        try:
            result = self.server.scan({"text": text})
            if not result.get("ok"):
                raise RuntimeError(result.get("error") or "Could not parse that text.")
            result["meta"] = {
                "method": "pasted-text", "score": None, "box": [], "cropSize": [], "captureSize": [],
                "cropPath": None, "fullPath": None, "wallMs": int((time.time() - t0) * 1000),
            }
            self.events.put(("scan_done", result))
        except Exception as exc:
            self._log_error("text scan", exc)
            self.events.put(("scan_error", str(exc)))

    def load_sample(self) -> None:
        if SAMPLE_PATH.exists():
            self._start_image_scan(str(SAMPLE_PATH), "Built-in sample", sample=True)
        else:
            self.last_error = "Sample tooltip image is missing from assets/."
            self._sync_status()
            self.render()

    def choose_image_file(self) -> None:
        try:
            path = filedialog.askopenfilename(
                parent=self.root, title="Choose a Diablo IV tooltip image or screenshot",
                filetypes=[("Images", "*.png;*.jpg;*.jpeg;*.bmp;*.webp"), ("All files", "*.*")],
            )
        except Exception:
            path = ""
        if path:
            self._start_image_scan(path, Path(path).name)

    def open_paste_dialog(self) -> None:
        if self._dialog is not None:
            return
        dlg = tk.Toplevel(self.root)
        self._dialog = dlg
        dlg.title("Paste OCR text")
        dlg.configure(bg=BG)
        dlg.attributes("-topmost", True)
        dlg.transient(self.root)
        dlg.geometry("560x470")
        dlg.minsize(460, 380)
        try:
            dlg.grab_set()
        except Exception:
            pass
        body = tk.Frame(dlg, bg=BG)
        body.pack(fill="both", expand=True, padx=16, pady=14)
        tk.Label(body, text="PASTE TOOLTIP TEXT", bg=BG, fg=GOLD, font=(self.f_bold, 10)).pack(anchor="w")
        tk.Label(body, text="Paste the text from a tooltip screenshot or from the OCR text box. "
                            "The 5th affix is treated as the tempered roll; gems are never counted.",
                 bg=BG, fg=MUTED, font=(self.f_ui, 9), justify="left", wraplength=510).pack(anchor="w", pady=(4, 8))
        box = tk.Frame(body, bg=INSET, highlightbackground=BORDER, highlightthickness=1)
        box.pack(fill="both", expand=True)
        txt = tk.Text(box, bg=INSET, fg=TEXT, insertbackground=GOLD, relief="flat", bd=0, wrap="word",
                      font=(self.f_mono, 10), padx=10, pady=8, undo=True)
        txt.pack(fill="both", expand=True)
        btns = tk.Frame(body, bg=BG)
        btns.pack(fill="x", pady=(10, 0))
        self._button(btns, "Cancel", self._close_dialog, padx=14, pady=6).pack(side="right")
        submit = self._button(btns, "Evaluate text", lambda: self._submit_paste(txt), bg=GOLD, fg=GOLD_DARK,
                              padx=16, pady=6, font=(self.f_bold, 9))
        submit.pack(side="right", padx=(0, 8))
        dlg.protocol("WM_DELETE_WINDOW", self._close_dialog)
        txt.focus_set()
        dlg.bind("<Control-Return>", lambda e: self._submit_paste(txt))
        try:
            dlg.lift()
        except Exception:
            pass

    def _submit_paste(self, txt: tk.Text) -> None:
        text = txt.get("1.0", "end").strip()
        if not text:
            return
        self._close_dialog()
        self._start_text_scan(text)

    def _close_dialog(self) -> None:
        dlg, self._dialog = self._dialog, None
        if dlg is not None:
            try:
                dlg.grab_release()
                dlg.destroy()
            except Exception:
                pass

    @staticmethod
    def _log_error(where: str, exc: Exception) -> None:
        try:
            CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
            with open(CAPTURE_DIR / "last_error.log", "a", encoding="utf-8") as f:
                f.write(f"\n[{time.strftime('%Y-%m-%d %H:%M:%S')}] {where}: {exc}\n")
                f.write(traceback.format_exc())
        except Exception:
            pass

    # ------------------------------------------------------------------ rendering
    def render(self) -> None:
        self._clear()
        if self.view == "guide":
            self._render_guide()
        else:
            self._render_scan()
        self.canvas.yview_moveto(0)

    def _error_card(self, text: str):
        body = self._card(bg=RED_BG, border=RED, pady=(0, 10))
        self._lbl(body, "HEADS UP", size=9, color=RED, bold=True, bg=RED_BG).pack(anchor="w")
        self._lbl(body, text, size=10, color=TEXT, bg=RED_BG, wrap=True).pack(anchor="w", pady=(3, 0))
        return body

    def _target_for(self, priority_id: str | None, rank: int | None) -> str:
        prof = getattr(self, "profile", None)
        if prof and prof.get("priorities"):
            for p in prof["priorities"]:
                if priority_id and p.get("id") == priority_id:
                    return p.get("target") or ""
                if not priority_id and rank and p.get("rank") == rank:
                    return p.get("target") or ""
        return ""

    def _render_scan(self) -> None:
        if not self.last_result:
            self._render_welcome()
        else:
            self._render_result(self.last_result)

    # ------------------------------------------------------------------ welcome
    def _render_welcome(self) -> None:
        if self.last_error:
            self._error_card(self.last_error)

        hk = self.cfg["hotkey"]
        body = self._card(bg=CARD, border=GOLD_DARK, padx=18, pady_in=16)
        self._lbl(body, "QUICK SCAN", size=9, color=GOLD, bold=True).pack(anchor="w")
        self._lbl(body, f"Hover gear. Press {hk}.", size=21, color=GOLD_BRIGHT, bold=True).pack(anchor="w", pady=(4, 6))
        self._lbl(body, "The overlay hides for a moment, captures only the tooltip under your mouse, "
                        "reads it with OCR on this PC, and comes back with a fit verdict that blends the nine "
                        "global Whirlwind Stat Priorities with the numbered Stat Priority list and Equipment-tab "
                        "tooltip for the hovered slot.", size=10, color=TEXT, wrap=True).pack(anchor="w")
        steps = [
            ("1", "Use Windowed (Borderless) in Diablo IV. Exclusive fullscreen can capture as a black frame and hides overlays."),
            ("2", "Hover the item so the tooltip is open, then press " + hk + "."),
            ("3", "Read the verdict, the per-affix flags, and what is missing for the slot. Press " + hk + " again for the next item."),
            ("4", "Change the hotkey with the menu at the top right. Your window size and position are remembered."),
        ]
        for num, text in steps:
            row = tk.Frame(body, bg=CARD)
            row.pack(fill="x", pady=(8, 0))
            tk.Label(row, text=num, bg=GOLD_DARK, fg=GOLD, font=(self.f_bold, 9), width=2).pack(side="left", anchor="n")
            self._lbl(row, text, size=9, color=MUTED, wrap=True, bg=CARD).pack(side="left", fill="x", expand=True, padx=(8, 0))
        if not self.server_ready:
            self._lbl(body, "Starting the local OCR engine (Tesseract). The first start can take ~10 seconds.", size=9,
                      color=AMBER, wrap=True, bg=CARD).pack(anchor="w", pady=(12, 0))
        else:
            self._lbl(body, "Local OCR engine ready. Nothing is uploaded.", size=9, color=GREEN, bg=CARD).pack(anchor="w", pady=(12, 0))

        body = self._card()
        self._section_title(body, "Try it without the game")
        self._lbl(body, "Use the sample gloves, paste tooltip text, or load a cropped screenshot. "
                        "All three use the exact same evaluator as the hotkey capture.", size=9, color=MUTED,
                  wrap=True).pack(anchor="w", pady=(0, 9))
        row = tk.Frame(body, bg=CARD)
        row.pack(fill="x")
        self._button(row, "Load sample gloves", self.load_sample, bg=GOLD, fg=GOLD_DARK, padx=12, pady=6,
                     font=(self.f_bold, 9)).pack(side="left")
        self._button(row, "Paste text…", self.open_paste_dialog, padx=12, pady=6).pack(side="left", padx=(8, 0))
        self._button(row, "Image file…", self.choose_image_file, padx=12, pady=6).pack(side="left", padx=(8, 0))

        body = self._card()
        self._section_title(body, "How to read a scan")
        legend = [
            (GREEN, GREEN_BG, "TOP 4", "In this slot's numbered top-four guide list. Counts as a full hit in the fit verdict."),
            (BLUE, BLUE_BG, "GLOBAL", "One of the nine global Stat Priorities, even when the slot list does not name it. Also a full hit."),
            (AMBER, AMBER_BG, "LISTED", "Listed lower (#5+) on this slot's guide list. Shown as a contribution, but not a top-four fit hit."),
            (AMBER, AMBER_BG, "TEMPER", "The guide's recommended temper for this slot. Fresh drops are untempered, so it never counts in the verdict."),
            (LOW, LOW_BG, "PARTIAL / LOW", "Off-slot restricted multiplier, another skill's ranks, or least-important Phys/All mult where not listed. Not counted."),
            (FAINT, CARD2, "OTHER", "Not in this slot's list or the nine global priorities. Still shown so nothing is hidden."),
        ]
        for fg, bg, word, desc in legend:
            row = tk.Frame(body, bg=CARD)
            row.pack(fill="x", pady=(0, 6))
            tk.Label(row, text=word, bg=bg, fg=fg, font=(self.f_bold, 8), padx=6, pady=2, width=12).pack(side="left", anchor="n")
            self._lbl(row, desc, size=9, color=MUTED, wrap=True, bg=CARD, wraplength=440).pack(side="left", fill="x", expand=True, padx=(8, 0))
        self._lbl(body, "Ranks 1–4 on a slot's guide list are treated as needed rolls; #5+ are secondary. The 5th affix on a "
                        "tooltip is flagged as the tempered roll and is excluded from the verdict and fresh-drop totals. "
                        "Gems are never counted. Guide targets are character totals — a single item only contributes to them.",
                  size=9, color=FAINT, wrap=True).pack(anchor="w", pady=(2, 0))

        foot = tk.Frame(self.inner, bg=BG)
        foot.pack(fill="x", padx=18, pady=(0, 16))
        self._lbl(foot, "Standalone app · OCR runs on 127.0.0.1 · captures stay in ./captures · "
                        "Source: Maxroll Whirlwind Barbarian Endgame guide (updated Dec 30, 2026)",
                  size=8, color=FAINT, wrap=True, bg=BG).pack(anchor="w")

    # ------------------------------------------------------------------ result
    def _render_result(self, result: dict) -> None:
        reads = result.get("reads") or []
        idx = min(max(0, self.selected_read), len(reads) - 1)
        read = reads[idx] if reads else {}
        ev = read.get("evaluation") or {}
        meta = result.get("meta") or {}

        if self.last_error:
            self._error_card(self.last_error)

        if not ev:
            body = self._card(bg=RED_BG, border=RED)
            self._lbl(body, "THIS OCR READ FAILED", size=9, color=RED, bold=True, bg=RED_BG).pack(anchor="w")
            self._lbl(body, read.get("error") or "No evaluation was produced for this read. Try another OCR read below.",
                      size=10, color=TEXT, wrap=True, bg=RED_BG).pack(anchor="w", pady=(3, 0))
            self._render_reads_card(result, None)
            return

        item = ev.get("item") or {}
        meta.setdefault("slotAuto", item.get("slot"))
        verdict = ev.get("verdict") or {}
        tone = TONE.get(verdict.get("tone") or "none", TONE["none"])
        t_fg, t_bg, t_tag = tone
        t_tag = {"strong": "STRONG FIT", "good": "GOOD FIT", "some": "SOME FIT", "weak": "WEAK FIT",
                 "mythic": "MYTHIC TARGET", "low": "LOW PRIORITY", "none": "NO READ"}.get(
                     verdict.get("grade") or "", t_tag)

        # --- verdict hero
        body = self._card(bg=CARD, border=t_fg, padx=16, pady_in=14)
        top = tk.Frame(body, bg=CARD)
        top.pack(fill="x")
        self._lbl(top, verdict.get("title") or "Scan result", size=20, color=t_fg, bold=True, bg=CARD).pack(side="left", anchor="w")
        tk.Label(top, text=t_tag, bg=t_bg, fg=t_fg, font=(self.f_bold, 8), padx=8, pady=3).pack(side="right", anchor="n")
        self._lbl(body, verdict.get("sub") or "", size=10, color=TEXT, wrap=True, bg=CARD).pack(anchor="w", pady=(3, 8))
        chips = []
        if ev.get("mythic"):
            chips.append(f"Mythic priority #{ev['mythic']['order']}: {ev['mythic']['name']}")
        chips.append(short_slot(item.get("slot")))
        if ev.get("temperedCount"):
            chips.append(f"{ev['temperedCount']} tempered row{'s' if ev['temperedCount'] > 1 else ''} flagged")
        conf = read.get("confidence") or 0
        chosen = read.get("label") or "Read"
        if (result.get("meta") or {}).get("method") == "pasted-text" or result.get("source") == "text":
            chips.append("Pasted text (direct, no OCR)")
        else:
            chips.append(f"Chosen read: {chosen} ({conf:.0f}% conf)")
        chip_row = tk.Frame(body, bg=CARD)
        chip_row.pack(fill="x")
        self._lbl(chip_row, "   ·   ".join(chips), size=9, color=MUTED, wrap=True, bg=CARD).pack(anchor="w")

        # --- item card
        body = self._card()
        self._lbl(body, item.get("name") or "Unrecognized item", size=13, color=GOLD_BRIGHT, bold=True, bg=CARD, wrap=True).pack(anchor="w")
        parts = []
        if item.get("rarity"):
            parts.append(item["rarity"])
        parts.append(short_slot(item.get("slot")))
        if item.get("itemPower"):
            parts.append(f"{int(item['itemPower']):,} Item Power")
        if item.get("armor"):
            parts.append(f"{int(item['armor']):,} Armor")
        if item.get("weaponDps"):
            parts.append(f"{float(item['weaponDps']):,.0f} DPS")
        self._lbl(body, "  ·  ".join(parts), size=9, color=MUTED, wrap=True).pack(anchor="w", pady=(2, 8))

        # Slot selector: OCR occasionally misses the item-type line; slot changes must re-check the
        # rows because multipliers are only full priorities on the slots the guide calls out.
        slot_row = tk.Frame(body, bg=CARD)
        slot_row.pack(fill="x", pady=(0, 9))
        self._lbl(slot_row, "SLOT", size=8, color=FAINT, bold=True, bg=CARD).pack(side="left")
        cur_slot = item.get("slot") or "helm"
        cur_label = next((lab for sid, lab in SLOT_CHOICES if sid == cur_slot), short_slot(cur_slot))
        slot_btn = self._button(slot_row, f"{cur_label}  ▾", lambda: self._open_slot_menu(slot_btn, cur_slot),
                                padx=9, pady=3, font=(self.f_bold, 9))
        slot_btn.pack(side="left", padx=(8, 8))
        auto = meta.get("slotAuto")
        override = meta.get("slotOverride")
        source = item.get("slotSource") or "type"
        if override and auto and override != auto:
            auto_label = next((lab for sid, lab in SLOT_CHOICES if sid == auto), short_slot(auto))
            self._lbl(slot_row, f"Manual override — auto-detected {auto_label}. Rows re-checked for {cur_label}.",
                      size=8, color=AMBER, bg=CARD, wrap=True).pack(side="left", fill="x", expand=True)
        elif source in ("layout", "name", "default") and not override:
            self._lbl(slot_row, f"Item type was not read — slot inferred as {cur_label}. Confirm:",
                      size=8, color=AMBER, bg=CARD, wrap=True).pack(side="left", fill="x", expand=True)
        else:
            self._lbl(slot_row, "Auto-detected. Change it if OCR misread the item type.", size=8, color=FAINT,
                      bg=CARD, wrap=True).pack(side="left", fill="x", expand=True)

        if source in ("layout", "name", "default") and not override:
            quick = tk.Frame(body, bg=CARD)
            quick.pack(fill="x", pady=(0, 9))
            self._lbl(quick, "SET SLOT", size=8, color=FAINT, bold=True, bg=CARD).pack(side="left", padx=(0, 6))
            for sid, lab in (("helm", "Helm"), ("chest", "Chest"), ("gloves", "Gloves"), ("pants", "Pants"),
                             ("boots", "Boots"), ("amulet", "Amulet"), ("ring1", "Ring"), ("mainhand", "Weapon")):
                if sid == cur_slot:
                    continue
                b = self._button(quick, lab, lambda s=sid: self.change_slot(s), padx=7, pady=2,
                                 font=(self.f_ui, 8))
                b.pack(side="left", padx=(0, 4))

        contrib = list(ev.get("contributions") or [])

        inset = tk.Frame(body, bg=INSET, highlightbackground=BORDER_SOFT, highlightthickness=1)
        inset.pack(fill="x")
        pad = tk.Frame(inset, bg=INSET)
        pad.pack(fill="x", padx=10, pady=8)
        self._lbl(pad, "COUNTS TOWARD THE GUIDE'S TARGETS  ·  FRESH DROP, NO TEMPERED ROLL", size=8, color=GOLD,
                  bold=True, bg=INSET).pack(anchor="w", pady=(0, 4))
        if contrib:
            for c in contrib:
                block = tk.Frame(pad, bg=INSET)
                block.pack(fill="x", pady=(2, 1))
                row = tk.Frame(block, bg=INSET)
                row.pack(fill="x")
                self._lbl(row, c.get("name") or "", size=10, color=TEXT, bg=INSET).pack(side="left")
                val = c.get("valueText") or ""
                self._lbl(row, val, size=11, color=GOLD_BRIGHT, bold=True, bg=INSET).pack(side="right")
                extra = []
                if c.get("tag"):
                    extra.append(c["tag"])
                target = c.get("target") or self._target_for(c.get("id"), c.get("rank"))
                if target:
                    extra.append(f"character target {target}")
                if c.get("kind") == "mult":
                    extra.append("multiplier priority")
                if c.get("status") == "listed":
                    extra.append("lower-listed — not a top-four fit hit")
                if extra:
                    self._lbl(block, "  ·  ".join(extra), size=8, color=FAINT, bg=INSET, wrap=True).pack(anchor="w")
        else:
            self._lbl(pad, "No fresh-drop top-four, global or listed contributions were detected. The affixes are still "
                           "explained row by row below.", size=9, color=MUTED, bg=INSET, wrap=True).pack(anchor="w")
        self._lbl(pad, "These are this item's contributions, not your character totals. The tempered 5th roll and gems "
                       "are excluded.", size=8, color=FAINT, bg=INSET, wrap=True).pack(anchor="w", pady=(6, 0))

        # --- affix rows
        body = self._card()
        n_rows = len(ev.get("affixes") or [])
        self._section_title(body, "Stat priority check", right_text=f"{n_rows} affix row{'s' if n_rows != 1 else ''}")
        if not n_rows:
            self._lbl(body, "No gear affixes were recognized on this read. If the tooltip is open in the capture, "
                            "try another OCR read or paste the text instead.", size=9, color=AMBER, wrap=True).pack(anchor="w")
        for a in ev.get("affixes") or []:
            self._affix_row(body, a)
        if 0 < n_rows < 4:
            self._lbl(body, f"Only {n_rows} affix row{'s' if n_rows != 1 else ''} read. A gear tooltip normally shows "
                            "four affixes plus the tempered roll, so a row was probably missed — switch the OCR read "
                            "or paste corrected text before trusting this verdict.", size=8, color=AMBER,
                      wrap=True).pack(anchor="w", pady=(2, 0))

        # --- gems (reference only)
        gems = ev.get("gems") or []
        if gems:
            body = self._card(bg=INSET, border=BORDER_SOFT, padx=14, pady_in=11)
            self._section_title(body, "Gems — reference only, never counted", bg=INSET, color=MUTED)
            for g in gems:
                text = str(g).replace("Socketed gem:", "").strip()
                row = tk.Frame(body, bg=INSET)
                row.pack(fill="x", pady=1)
                tk.Label(row, text="◆", bg=INSET, fg=PURPLE, font=(self.f_ui, 8)).pack(side="left", anchor="n", padx=(0, 6))
                self._lbl(row, text, size=9, color=MUTED, bg=INSET, wrap=True).pack(side="left", fill="x", expand=True)
            self._lbl(body, "Gems sit at the bottom of the tooltip and are excluded from every total and verdict above.",
                      size=8, color=FAINT, bg=INSET, wrap=True).pack(anchor="w", pady=(5, 0))

        # --- missing for slot
        body = self._card()
        guide_info = ev.get("guide") or {}
        guide_title = guide_info.get("title") or short_slot(item.get("slot"))
        self._section_title(
            body, f"Not on this item  ·  {guide_title} top-four targets",
            right_text="matched exact guide item" if guide_info.get("itemSpecific") else None)
        missing = ev.get("missing") or []
        if missing:
            for m in missing:
                block = tk.Frame(body, bg=CARD)
                block.pack(fill="x", pady=(0, 5))
                row = tk.Frame(block, bg=CARD)
                row.pack(fill="x")
                badge = m.get("badge") or ("TOP 4" if not m.get("isGlobal") else f"P#{m.get('globalRank')}")
                tk.Label(row, text=badge, bg=CARD2, fg=GOLD if not m.get("isGlobal") else BLUE,
                         font=(self.f_bold, 8), padx=5, pady=1, width=6).pack(side="left")
                self._lbl(row, m.get("fullName") or m.get("name") or "", size=10, color=TEXT, bg=CARD).pack(side="left", padx=(8, 0))
                target = m.get("characterTarget") or ""
                if target:
                    self._lbl(row, f"target {target}", size=8, color=FAINT, bg=CARD).pack(side="right")
                if m.get("temperedOnly"):
                    self._lbl(row, "printed only as tempered 5th", size=8, color=AMBER, bg=CARD).pack(side="right", padx=(0, 8))
                src = m.get("sourcesText") or ""
                if src:
                    self._lbl(block, f"Guide source: {src}", size=8, color=FAINT, bg=CARD, wrap=True).pack(
                        anchor="w", padx=(0, 0), pady=(1, 0))
            self._lbl(body, "Missing means the stat is not printed as a fresh (non-tempered) roll on this item. "
                            "Other slots, charms, paragon, skills or runes can still supply it.",
                      size=8, color=FAINT, wrap=True).pack(anchor="w", pady=(4, 0))
        else:
            self._lbl(body, f"This fresh item shows every top-four target the guide lists for {guide_title}.", size=9,
                      color=GREEN, wrap=True).pack(anchor="w")

        # --- exact guide item's Equipment-tab tooltip
        gi = ev.get("guideItem")
        if gi:
            body = self._card()
            self._section_title(body, "Guide's Equipment-tab tooltip",
                                right_text=f"{gi.get('guideSlot', '')}  ·  {gi.get('type', '')}".strip(" ·"))
            self._lbl(body, gi.get("name") or "", size=11, color=GOLD_BRIGHT, bold=True, bg=CARD, wrap=True).pack(
                anchor="w", pady=(0, 5))
            tip_box = tk.Frame(body, bg=INSET, highlightbackground=BORDER_SOFT, highlightthickness=1)
            tip_box.pack(fill="x")
            for line in gi.get("tooltipStats") or []:
                is_tempered = "(tempered)" in str(line)
                text = str(line).replace(" (tempered)", "")
                r = tk.Frame(tip_box, bg=INSET)
                r.pack(fill="x", padx=9, pady=2)
                tk.Label(r, text="◆", bg=INSET, fg=GOLD, font=(self.f_ui, 7)).pack(side="left", anchor="n", padx=(0, 6), pady=(2, 0))
                self._lbl(r, text, size=9, color=MUTED, bg=INSET, wrap=True).pack(side="left", fill="x", expand=True)
                if is_tempered:
                    tk.Label(r, text="TEMPERED", bg=AMBER_BG, fg=AMBER, font=(self.f_bold, 7), padx=5, pady=1).pack(
                        side="right", padx=(6, 0))
            if gi.get("tip"):
                self._lbl(body, f"Author note: {gi['tip']}", size=9, color=MUTED, wrap=True, bg=CARD).pack(
                    anchor="w", pady=(6, 0))

        # --- guide notes for this slot
        notes = []
        if ev.get("mythic"):
            notes.append(f"Mythic priority #{ev['mythic']['order']}: {ev['mythic']['note']}")
        for tip in ev.get("slotTips") or []:
            # The generic "Mythic target: ..." slot tip repeats the mythic note right above it.
            if ev.get("mythic") and tip.startswith("Mythic target:"):
                continue
            if tip not in notes:
                notes.append(tip)
        if notes:
            body = self._card()
            self._section_title(body, "From the guide for this item")
            for tip in notes:
                self._bullet(body, tip)

        self._render_reads_card(result, read)

        # --- toolbar
        tools = tk.Frame(self.inner, bg=BG)
        tools.pack(fill="x", padx=16, pady=(0, 8))
        self._button(tools, "Copy summary", self.copy_summary, padx=10, pady=5).pack(side="left")
        self._button(tools, "Copy OCR text", self.copy_ocr_text, padx=10, pady=5).pack(side="left", padx=(6, 0))
        self._button(tools, "Image file…", self.choose_image_file, padx=10, pady=5).pack(side="left", padx=(6, 0))
        self._button(tools, "Paste text…", self.open_paste_dialog, padx=10, pady=5).pack(side="left", padx=(6, 0))
        self._button(tools, "Sample", self.load_sample, padx=10, pady=5).pack(side="left", padx=(6, 0))

        foot = tk.Frame(self.inner, bg=BG)
        foot.pack(fill="x", padx=18, pady=(0, 16))
        if meta.get("method") == "pasted-text":
            foot_text = f"Pasted text evaluated directly. Press {self.cfg['hotkey']} while hovering gear for a screenshot scan."
        elif meta.get("fullPath"):
            foot_text = (f"Press {self.cfg['hotkey']} while hovering the next item. Crop of this scan: captures/last_crop.png. "
                         "Full-screen capture: captures/last_full.png.")
        else:
            foot_text = f"Press {self.cfg['hotkey']} while hovering the next item. Crop of this scan: captures/last_crop.png."
        self._lbl(foot, foot_text, size=8, color=FAINT, wrap=True, bg=BG).pack(anchor="w")

    def _affix_row(self, parent, a: dict) -> None:
        status = a.get("status") or "other"
        s_fg, s_bg, _ = STATUS_STYLE.get(status, STATUS_STYLE["other"])
        rank = a.get("priorityRank")
        guide_rank = a.get("guideRank")
        if status == "top":
            badge = f"TOP 4  #{guide_rank}" if guide_rank else "TOP 4"
            if rank:
                badge += f"  P#{rank}"
        elif status == "global":
            badge = f"GLOBAL  P#{rank}" if rank else "GLOBAL"
        elif status == "listed":
            badge = f"LISTED  #{guide_rank}" if guide_rank else "LISTED"
        elif status == "temper":
            badge = "TEMPER"
        elif status == "partial":
            badge = f"PARTIAL  P#{rank}" if rank else "PARTIAL"
        elif status == "low":
            badge = f"LOW  P#{rank}" if rank else "LOW"
        else:
            badge = "OTHER"
        strong = status in ("top", "global")

        row = tk.Frame(parent, bg=CARD2, highlightbackground=BORDER_SOFT, highlightthickness=1)
        row.pack(fill="x", pady=(0, 6))
        top = tk.Frame(row, bg=CARD2)
        top.pack(fill="x", padx=9, pady=(7, 2))
        tk.Label(top, text=badge, bg=s_bg, fg=s_fg, font=(self.f_bold, 8), padx=6, pady=2).pack(side="left", anchor="w")
        self._lbl(top, a.get("label") or "", size=10, color=TEXT if status != "other" else MUTED,
                  bold=strong, bg=CARD2).pack(side="left", padx=(8, 0))
        val = a.get("valueText") or ""
        self._lbl(top, val, size=11, color=GOLD_BRIGHT if strong else (TEXT if status != "other" else MUTED),
                  bold=True, bg=CARD2).pack(side="right")
        if a.get("tempered"):
            tk.Label(top, text="TEMPERED", bg=AMBER_BG, fg=AMBER, font=(self.f_bold, 7), padx=5, pady=2).pack(side="right", padx=(0, 8))
        if status == "other":
            note = a.get("note") or ""
        else:
            note = a.get("slotNote") or a.get("note") or ""
        if a.get("tempered") and "Tempered 5th roll" not in note:
            note = ("Tempered 5th roll — not counted in the fit verdict or fresh-drop totals; fresh drops are untempered. " + note).strip()
        if note:
            self._lbl(row, note, size=8, color=MUTED if status != "other" else FAINT, wrap=True, bg=CARD2).pack(
                anchor="w", padx=10, pady=(0, 7))

    def _bullet(self, parent, text: str, bg=CARD) -> None:
        row = tk.Frame(parent, bg=bg)
        row.pack(fill="x", pady=(0, 5))
        tk.Label(row, text="◆", bg=bg, fg=GOLD, font=(self.f_ui, 7)).pack(side="left", anchor="n", padx=(0, 6), pady=(3, 0))
        self._lbl(row, text, size=9, color=MUTED, wrap=True, bg=bg).pack(side="left", fill="x", expand=True)

    def _render_reads_card(self, result: dict, read: dict | None) -> None:
        reads = result.get("reads") or []
        meta = result.get("meta") or {}
        body = self._card()
        self._section_title(body, "OCR reads", right_text="pick another if this looks wrong")
        row = tk.Frame(body, bg=CARD)
        row.pack(fill="x", pady=(0, 8))
        for i, r in enumerate(reads):
            active = i == self.selected_read
            text = r.get("label") or f"Read {i + 1}"
            if r.get("error"):
                text += "  ✕"
            b = self._button(row, text, lambda n=i: self.select_read(n), padx=10, pady=5,
                             font=(self.f_bold if active else self.f_ui, 9))
            if active:
                self._set_btn(b, GOLD, GOLD_DARK, GOLD_BRIGHT)
            else:
                self._set_btn(b, CARD2, MUTED, BORDER)
            b.pack(side="left", padx=(0, 6))

        if read:
            if result.get("source") == "text" or meta.get("method") == "pasted-text":
                info = "Pasted text evaluated directly — no OCR was involved."
            else:
                conf = read.get("confidence") or 0
                info = (f"{read.get('label', 'Read')}  ·  score {read.get('score', 0)}  ·  {conf:.0f}% confidence  ·  "
                        f"{read.get('elapsedMs', 0)} ms OCR")
                if result.get("elapsedMs"):
                    info += f"  ·  {result.get('elapsedMs')} ms all passes"
            self._lbl(body, info, size=8, color=FAINT, bg=CARD, wrap=True).pack(anchor="w", pady=(0, 5))

        method = meta.get("method") or ""
        source_bits = []
        if method == "rails":
            source_bits.append("Tooltip panel detected next to the cursor")
        elif method == "cursor-area":
            source_bits.append("Tooltip border was not detected — used the cursor-area crop. Check captures/last_crop.png or try another read.")
        elif method == "sample":
            source_bits.append("Built-in sample tooltip")
        elif method == "image-file":
            source_bits.append("Image file read as-is")
        elif method == "image-file-detected":
            source_bits.append("Tooltip panel detected in the image file")
        elif method == "pasted-text":
            source_bits.append("Pasted text (no screenshot)")
        if meta.get("cropSize"):
            try:
                source_bits.append(f"crop {int(meta['cropSize'][0])}×{int(meta['cropSize'][1])}")
            except Exception:
                pass
        if source_bits:
            warn = method == "cursor-area"
            self._lbl(body, "  ·  ".join(source_bits), size=8, color=AMBER if warn else FAINT, bg=CARD, wrap=True).pack(anchor="w")

        row = tk.Frame(body, bg=CARD)
        row.pack(fill="x", pady=(8, 0))
        toggle_text = "Hide OCR text" if self.show_ocr_text else "Show OCR text"
        self._button(row, toggle_text, self.toggle_ocr_text, padx=10, pady=4).pack(side="left")
        if read:
            self._button(row, "Copy OCR text", self.copy_ocr_text, padx=10, pady=4).pack(side="left", padx=(6, 0))
        if self.show_ocr_text and read:
            box = tk.Frame(body, bg=INSET, highlightbackground=BORDER_SOFT, highlightthickness=1)
            box.pack(fill="x", pady=(8, 0))
            t = tk.Text(box, bg=INSET, fg=TEXT, relief="flat", bd=0, wrap="word", font=(self.f_mono, 9),
                        height=11, padx=10, pady=8, insertbackground=GOLD)
            t.insert("1.0", read.get("text") or "(no text recognized)")
            t.configure(state="disabled")
            t.pack(fill="x")

    # ------------------------------------------------------------------ result actions
    def select_read(self, index: int) -> None:
        if not self.last_result or self.busy:
            return
        reads = self.last_result.get("reads") or []
        if 0 <= index < len(reads):
            self.selected_read = index
            self.show_ocr_text = False
            self.render()

    def toggle_ocr_text(self) -> None:
        self.show_ocr_text = not self.show_ocr_text
        self.render()

    def _open_slot_menu(self, button: tk.Button, current_slot: str) -> None:
        menu = tk.Menu(self.root, tearoff=0, bg=CARD2, fg=TEXT, activebackground=GOLD_DARK,
                       activeforeground=GOLD_BRIGHT, bd=1, relief="solid", font=(self.f_ui, 9))
        # The guide scores weapons, jewelry and gloves differently, so only offer slots that
        # exist as distinct groups. Ring 1 / Ring 2 and the weapon slots are equivalent here.
        choices = [("helm", "Helm"), ("chest", "Chest Armor"), ("gloves", "Gloves"), ("pants", "Pants"),
                   ("boots", "Boots"), ("amulet", "Amulet"), ("ring1", "Ring 1"), ("ring2", "Ring 2"),
                   ("mainhand", "Main Hand Weapon"), ("offhand", "Off-Hand Weapon"), ("ranged", "Ranged Weapon")]
        var = tk.StringVar(value=current_slot)
        for sid, lab in choices:
            menu.add_radiobutton(label=lab, variable=var, value=sid, command=lambda s=sid: self.change_slot(s))
        try:
            x = button.winfo_rootx()
            y = button.winfo_rooty() + button.winfo_height() + 2
            menu.tk_popup(x, y)
        finally:
            menu.grab_release()

    def change_slot(self, slot: str) -> None:
        if self.busy or not self.last_result or slot not in dict(SLOT_CHOICES):
            return
        read = self._current_read()
        if not read or not (read.get("text") or "").strip():
            return
        cur = ((read.get("evaluation") or {}).get("item") or {}).get("slot")
        if cur == slot:
            return
        self.last_error = None
        self._set_busy(f"Re-checking as {short_slot(slot)}")
        idx = self.selected_read
        threading.Thread(target=self._reslot_worker, args=(read["text"], slot, idx), daemon=True,
                         name="reslot").start()

    def _reslot_worker(self, text: str, slot: str, read_index: int) -> None:
        try:
            evaluation = self.server.reslot(text, slot)
            self.events.put(("reslot_done", {"slot": slot, "readIndex": read_index, "evaluation": evaluation}))
        except Exception as exc:
            self._log_error("reslot", exc)
            self.events.put(("reslot_error", str(exc)))

    def _current_read(self) -> dict | None:
        if not self.last_result:
            return None
        reads = self.last_result.get("reads") or []
        if not reads:
            return None
        return reads[min(max(0, self.selected_read), len(reads) - 1)]

    def copy_summary(self) -> None:
        read = self._current_read()
        if not read or not read.get("evaluation"):
            return
        ev = read["evaluation"]
        item = ev.get("item") or {}
        verdict = ev.get("verdict") or {}
        lines = [f"WW Gear Scanner — {item.get('name') or 'Unrecognized item'}",
                 f"{verdict.get('title', '')}: {verdict.get('sub', '')}"]
        if item.get("slotSource") in ("layout", "name", "default"):
            lines.append(f"Slot: {short_slot(item.get('slot'))} — inferred because the item-type line was not read. "
                         "Confirm it in the scanner if that is wrong.")
        gi = ev.get("guideItem")
        if gi:
            lines.append(f"Matched guide item: {gi.get('name')} ({gi.get('guideSlot')})")
        if ev.get("mythic"):
            lines.append(f"Mythic priority #{ev['mythic']['order']}: {ev['mythic']['name']}")
        lines.append("")
        for a in ev.get("affixes") or []:
            flag = a.get("statusLabel") or a.get("status")
            extra = " [TEMPERED — not counted]" if a.get("tempered") else ""
            lines.append(f"  {flag}: {a.get('label')} {a.get('valueText')}{extra}")
        contrib = ev.get("contributions") or []
        if contrib:
            lines.append("")
            lines.append("Counts toward targets (fresh drop, no tempered roll):")
            for c in contrib:
                target = f", target {c['target']}" if c.get("target") else ""
                lines.append(f"  {c.get('tag', '')}: {c.get('name')} {c.get('valueText')}{target}")
        if ev.get("missing"):
            lines.append("Not on this item: " + ", ".join(
                f"{m.get('badge', '')} {m.get('fullName')}{' (tempered 5th only)' if m.get('temperedOnly') else ''}".strip()
                for m in ev["missing"]))
        else:
            lines.append("Not on this item: none — all listed top-four targets are present as fresh rolls.")
        if gi and gi.get("tooltipStats"):
            lines.append("Guide's Equipment-tab tooltip: " + "; ".join(gi["tooltipStats"]))
        if ev.get("gems"):
            lines.append("Gems (not counted): " + "; ".join(g.replace("Socketed gem:", "").strip() for g in ev["gems"]))
        lines.append("")
        lines.append("Compared with Maxroll Whirlwind Barbarian Endgame Stat Priorities (Season 16), "
                     "per-slot Stat Priority lists and Equipment-tab tooltips.")
        self._copy_text("\n".join(lines))

    def copy_ocr_text(self) -> None:
        read = self._current_read()
        if read:
            self._copy_text(read.get("text") or "")

    def _copy_text(self, text: str) -> None:
        try:
            self.root.clipboard_clear()
            self.root.clipboard_append(text)
            self.root.update_idletasks()
        except Exception:
            pass

    # ------------------------------------------------------------------ guide reference
    def _render_guide(self) -> None:
        prof = self.profile
        if not prof:
            body = self._card()
            self._section_title(body, "Guide reference")
            self._lbl(body, "Loading the bundled guide profile from the local OCR engine…" if not self.last_error
                      else "The guide profile is unavailable because the local OCR engine has not started.",
                      size=10, color=MUTED, wrap=True).pack(anchor="w")
            return

        priorities = prof.get("priorities") or []
        by_rank = sorted(priorities, key=lambda p: p.get("rank") or 99)

        body = self._card(border=GOLD_DARK, padx=16, pady_in=14)
        self._lbl(body, f"{prof.get('name', 'Whirlwind Barbarian')}  ·  {prof.get('variant', 'Endgame')}",
                  size=16, color=GOLD_BRIGHT, bold=True, bg=CARD, wrap=True).pack(anchor="w")
        self._lbl(body, f"{prof.get('season', '')}  ·  {prof.get('section', 'Equipment -> Stat Priorities')}",
                  size=9, color=GOLD, bg=CARD).pack(anchor="w", pady=(2, 6))
        self._lbl(body, f"Source: \"{prof.get('sourceTitle', 'Maxroll guide')}\" by {prof.get('author', '')}, "
                        f"updated {prof.get('updated', '')}. Snapshot bundled with this app so you do not need to alt-tab.",
                  size=9, color=MUTED, wrap=True).pack(anchor="w")
        row = tk.Frame(body, bg=CARD)
        row.pack(fill="x", pady=(10, 0))
        self._button(row, "Open source on Maxroll", lambda: webbrowser.open(prof.get("sourceUrl", "https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide")),
                     padx=10, pady=5).pack(side="left")
        self._lbl(row, f"  snapshot {prof.get('fetched', '')}", size=8, color=FAINT, bg=CARD).pack(side="left")

        # Stat priorities
        body = self._card()
        self._section_title(body, "Stat Priorities", right_text="in the guide's order")
        for p in by_rank:
            self._priority_card(body, p)
        self._lbl(body, "Targets are character totals, not single-item rolls. Use the Scan view to see what the hovered item "
                        "contributes to each one.", size=8, color=FAINT, wrap=True).pack(anchor="w", pady=(2, 0))

        # How the blended evaluation works
        body = self._card(border=GOLD_DARK)
        self._section_title(body, "How the scanner blends the goals")
        for text in (
            "Global: the nine Stat Priorities above apply to any gear affix, with the author's off-slot "
            "multiplier and other-skill-rank notes. A global hit counts in the fit verdict.",
            "Per slot: the numbered Stat Priority list for the hovered item's slot is layered on top. "
            "Ranks 1–4 are treated as needed top-four rolls and also count as full fit hits.",
            "Cumulative: a stat listed in ranks 1–4 on any guide piece for that slot counts there too "
            "(for example Maximum Life on Helm, Chest, Pants, Boots and all four guide weapons).",
            "Lower listed ranks (#5+) are shown as contributions, not top-four fit hits. The hammer row is "
            "the recommended temper; the tempered 5th roll on a tooltip is flagged and never counted in the "
            "fresh-drop verdict or totals.",
        ):
            self._bullet(body, text)

        # Cumulative tally: how often a stat sits in the numbered top four across every guide piece
        items = prof.get("guideItems") or []
        cum = [c for c in (prof.get("cumulative") or []) if (c.get("top4Count") or 0) > 0]
        if cum:
            body = self._card(border=GOLD_DARK)
            self._section_title(body, "Counted across every guide item  ·  ranks 1–4 only",
                                right_text=f"{prof.get('topFourTotal') or len(items)} guide pieces")
            self._lbl(body, "This is the cumulative check. A stat that appears in ranks 1–4 on several guide pieces "
                            "is treated as needed for those slots, even when it is not one of the nine global Stat "
                            "Priorities. Maximum Life is the clearest example: it is a top-four roll on most of the "
                            "Equipment tab, so it counts as a hit on every slot that lists it.", size=9, color=MUTED,
                      wrap=True).pack(anchor="w", pady=(0, 8))
            for c in cum:
                row = tk.Frame(body, bg=CARD2, highlightbackground=BORDER_SOFT, highlightthickness=1)
                row.pack(fill="x", pady=(0, 6))
                top = tk.Frame(row, bg=CARD2)
                top.pack(fill="x", padx=9, pady=(6, 2))
                count = tk.Label(top, text=f"{c.get('top4Count')}×", bg=GREEN_BG, fg=GREEN, font=(self.f_bold, 8),
                                 padx=6, pady=2)
                count.pack(side="left", anchor="n")
                self._lbl(top, c.get("name") or "", size=10, color=TEXT, bold=True, bg=CARD2).pack(side="left", padx=(8, 0))
                grank = c.get("globalRank")
                self._lbl(top, f"Global P#{grank}" if grank else "Not a global priority", size=8,
                          color=(BLUE if grank else FAINT), bg=CARD2).pack(side="right")
                bits = []
                for s in c.get("sources") or []:
                    if s.get("tempered"):
                        continue
                    if (s.get("rank") or 99) > 4:
                        continue
                    bits.append(f"{s.get('guideSlot') or s.get('item')} #{s.get('rank')}")
                if bits:
                    self._lbl(row, "Top-four on: " + ", ".join(bits), size=8, color=MUTED, wrap=True,
                              bg=CARD2).pack(anchor="w", padx=10, pady=(0, 2))
                tail = []
                if c.get("secondaryCount"):
                    tail.append(f"listed #5+ on {c['secondaryCount']} piece{'s' if c['secondaryCount'] != 1 else ''}")
                if c.get("temperedCount"):
                    tail.append(f"recommended temper on {c['temperedCount']}")
                if tail:
                    self._lbl(row, "Also " + "  ·  ".join(tail), size=8, color=FAINT, bg=CARD2).pack(
                        anchor="w", padx=10, pady=(0, 6))

        # Per-slot numbered lists + Equipment-tab tooltip stats
        if items:
            body = self._card()
            self._section_title(body, "Equipment tab  ·  every guide item",
                                right_text="↑ masterwork  ·  T = temper target")
            self._lbl(body, "Each card is what the guide lists for that exact item. Ranks 1–4 (green) are treated as "
                            "needed for the slot; #5+ are secondary; the T row is the recommended temper. The tooltip "
                            "lines below each list are the stats the guide's own selected item shows on Maxroll.",
                      size=9, color=MUTED, wrap=True).pack(anchor="w", pady=(0, 8))
            group_titles = [
                ("helm", "HELM"), ("chest", "CHEST"), ("gloves", "GLOVES"), ("pants", "PANTS"),
                ("boots", "BOOTS"), ("amulet", "AMULET"), ("rings", "RINGS"), ("weapons", "WEAPONS"),
            ]
            for gkey, gtitle in group_titles:
                g_items = [it for it in items if it.get("group") == gkey]
                if not g_items:
                    continue
                tk.Label(body, text=gtitle, bg=BG, fg=GOLD, font=(self.f_bold, 8), padx=0, pady=2).pack(anchor="w", pady=(4, 4))
                for it in g_items:
                    self._guide_item_card(body, it)

        # Mythics
        mythics = sorted(prof.get("mythics") or [], key=lambda m: m.get("order") or 99)
        if mythics:
            body = self._card()
            self._section_title(body, "Mythic Priority Order")
            if prof.get("notes"):
                self._lbl(body, prof["notes"][0], size=9, color=AMBER, wrap=True).pack(anchor="w", pady=(0, 8))
            for m in mythics:
                row = tk.Frame(body, bg=CARD2, highlightbackground=BORDER_SOFT, highlightthickness=1)
                row.pack(fill="x", pady=(0, 6))
                pad = tk.Frame(row, bg=CARD2)
                pad.pack(fill="x", padx=10, pady=8)
                top = tk.Frame(pad, bg=CARD2)
                top.pack(fill="x")
                tk.Label(top, text=f"#{m.get('order')}", bg=PURPLE_BG, fg=PURPLE, font=(self.f_bold, 9), padx=7, pady=2).pack(side="left")
                self._lbl(top, m.get("name") or "", size=10, color=TEXT, bold=True, bg=CARD2, wrap=True).pack(side="left", padx=(8, 0))
                self._lbl(top, m.get("slot") or "", size=8, color=FAINT, bg=CARD2).pack(side="right")
                self._lbl(pad, m.get("note") or "", size=9, color=MUTED, wrap=True, bg=CARD2).pack(anchor="w", pady=(4, 0))

        # Transfiguration
        tf = prof.get("transfiguration") or {}
        if tf.get("steps"):
            body = self._card()
            self._section_title(body, tf.get("title") or "Transfiguration priority")
            if tf.get("intro"):
                self._lbl(body, tf["intro"], size=9, color=MUTED, wrap=True).pack(anchor="w", pady=(0, 7))
            for i, step in enumerate(tf["steps"]):
                row = tk.Frame(body, bg=CARD)
                row.pack(fill="x", pady=2)
                tk.Label(row, text=str(i + 1), bg=GOLD_DARK, fg=GOLD, font=(self.f_bold, 8), width=2).pack(side="left")
                self._lbl(row, step, size=10, color=TEXT if i == 0 else MUTED, bold=(i == 0), bg=CARD).pack(side="left", padx=(8, 0))

        # Runes
        runes = prof.get("runes") or []
        if runes:
            body = self._card()
            self._section_title(body, "Runes")
            for r in runes:
                row = tk.Frame(body, bg=CARD)
                row.pack(fill="x", pady=(0, 6))
                tk.Label(row, text=r.get("name") or "", bg=CARD2, fg=GOLD_BRIGHT, font=(self.f_bold, 9), padx=8, pady=3).pack(side="left", anchor="n")
                self._lbl(row, r.get("effect") or "", size=9, color=MUTED, wrap=True, bg=CARD).pack(side="left", fill="x", expand=True, padx=(9, 0), pady=(2, 0))

        # Equipment notes
        notes = prof.get("equipmentNotes") or []
        if notes:
            body = self._card()
            self._section_title(body, "Equipment notes")
            for n in notes:
                self._bullet(body, n)

        # Talisman notes
        tal = prof.get("talismanNotes") or []
        if tal:
            body = self._card()
            self._section_title(body, "Talisman notes")
            for n in tal:
                self._bullet(body, n)

        # Bugs
        bugs = prof.get("bugs") or []
        if bugs:
            body = self._card(bg=AMBER_BG, border=AMBER, padx=14, pady_in=12)
            self._section_title(body, "Known bugs listed in the guide", bg=AMBER_BG, color=AMBER)
            for b in bugs:
                self._lbl(body, b.get("title") or "", size=10, color=TEXT, bold=True, bg=AMBER_BG, wrap=True).pack(anchor="w")
                self._lbl(body, b.get("detail") or "", size=9, color=MUTED, bg=AMBER_BG, wrap=True).pack(anchor="w", pady=(2, 0))

        # Extra notes
        extra = (prof.get("notes") or [])[1:]
        if extra:
            body = self._card()
            self._section_title(body, "Good to know")
            for n in extra:
                self._bullet(body, n)

        foot = tk.Frame(self.inner, bg=BG)
        foot.pack(fill="x", padx=18, pady=(0, 16))
        self._lbl(foot, "The guide can change with a patch. This snapshot says when it was captured; re-check Maxroll after major updates.",
                  size=8, color=FAINT, wrap=True, bg=BG).pack(anchor="w")

    def _guide_item_card(self, parent, it: dict) -> None:
        bg = CARD2
        box = tk.Frame(parent, bg=bg, highlightbackground=BORDER_SOFT, highlightthickness=1)
        box.pack(fill="x", pady=(0, 8))
        pad = tk.Frame(box, bg=bg)
        pad.pack(fill="x", padx=10, pady=8)
        top = tk.Frame(pad, bg=bg)
        top.pack(fill="x")
        tk.Label(top, text=it.get("guideSlot") or "", bg=GOLD_DARK, fg=GOLD, font=(self.f_bold, 8),
                 padx=6, pady=2).pack(side="left", anchor="n")
        self._lbl(top, it.get("name") or "", size=10, color=GOLD_BRIGHT, bold=True, bg=bg, wrap=True).pack(
            side="left", padx=(8, 0))
        if it.get("type"):
            self._lbl(top, it.get("type") or "", size=8, color=FAINT, bg=bg).pack(side="right", anchor="n")

        for row in it.get("rows") or []:
            r = tk.Frame(pad, bg=bg)
            r.pack(fill="x", pady=1)
            unique = bool(row.get("unique"))
            rank = row.get("rank")
            core = isinstance(rank, int) and rank <= 4
            tag = "★" if unique else f"#{rank}"
            tk.Label(r, text=tag, bg=bg, fg=(PURPLE if unique else (GREEN if core else MUTED)),
                     font=(self.f_bold, 8), width=3, anchor="w").pack(side="left", anchor="n")
            self._lbl(r, row.get("label") or "", size=9, color=(MUTED if unique else TEXT), bg=bg).pack(side="left", padx=(4, 0))
            marks = []
            if unique:
                marks.append("item power")
            elif core:
                marks.append("needed")
            else:
                marks.append("secondary")
            if row.get("mw"):
                marks.append("↑ masterwork priority")
            tk.Label(r, text="  ·  ".join(marks), bg=bg, fg=(GREEN if core and not unique else FAINT),
                     font=(self.f_ui, 8)).pack(side="right")

        tmp = it.get("tempered") or {}
        if tmp.get("label"):
            r = tk.Frame(pad, bg=bg)
            r.pack(fill="x", pady=1)
            tk.Label(r, text="T", bg=AMBER_BG, fg=AMBER, font=(self.f_bold, 8), width=2).pack(side="left", anchor="w")
            self._lbl(r, f"Temper target: {tmp.get('label')}", size=9, color=AMBER, bg=bg).pack(side="left", padx=(5, 0))

        stats = it.get("tooltipStats") or []
        if stats:
            tbox = tk.Frame(pad, bg=INSET, highlightbackground=BORDER_SOFT, highlightthickness=1)
            tbox.pack(fill="x", pady=(6, 0))
            tk.Label(tbox, text="EQUIPMENT-TAB TOOLTIP", bg=INSET, fg=FAINT, font=(self.f_bold, 7),
                     padx=8, pady=3).pack(anchor="w")
            for line in stats:
                is_tempered = "(tempered)" in str(line)
                text = str(line).replace(" (tempered)", "")
                r = tk.Frame(tbox, bg=INSET)
                r.pack(fill="x", padx=8, pady=1)
                tk.Label(r, text="◆", bg=INSET, fg=GOLD, font=(self.f_ui, 7)).pack(side="left", anchor="n", padx=(0, 5), pady=(2, 0))
                self._lbl(r, text, size=8, color=MUTED, bg=INSET, wrap=True).pack(side="left", fill="x", expand=True)
                if is_tempered:
                    tk.Label(r, text="TEMPERED", bg=AMBER_BG, fg=AMBER, font=(self.f_bold, 7), padx=4, pady=0).pack(
                        side="right", padx=(5, 0))

        if it.get("tip"):
            self._lbl(pad, f"Author note: {it['tip']}", size=8, color=MUTED, wrap=True, bg=bg).pack(anchor="w", pady=(6, 0))

    def _priority_card(self, parent, p: dict) -> None:
        rank = p.get("rank")
        accent = LOW if p.get("kind") == "low" else GOLD
        bg = CARD2
        row = tk.Frame(parent, bg=bg, highlightbackground=BORDER_SOFT, highlightthickness=1)
        row.pack(fill="x", pady=(0, 6))
        stripe = tk.Frame(row, bg=accent, width=3)
        stripe.pack(side="left", fill="y")
        pad = tk.Frame(row, bg=bg)
        pad.pack(side="left", fill="x", expand=True, padx=10, pady=8)
        top = tk.Frame(pad, bg=bg)
        top.pack(fill="x")
        tk.Label(top, text=f"P#{rank}", bg=GOLD_DARK, fg=GOLD, font=(self.f_bold, 8), padx=6, pady=2).pack(side="left")
        self._lbl(top, p.get("name") or "", size=10, color=TEXT, bold=True, bg=bg, wrap=True).pack(side="left", padx=(8, 0))
        target = p.get("target") or ""
        if target:
            tk.Label(top, text=f"Target: {target}", bg=INSET, fg=GOLD_BRIGHT, font=(self.f_bold, 8), padx=7, pady=2).pack(side="right", padx=(6, 0))
        src = p.get("source") or ""
        if src:
            self._lbl(pad, f"Source: {src}", size=8, color=MUTED, wrap=True, bg=bg).pack(anchor="w", pady=(5, 0))
        advice = p.get("advice") or ""
        if advice:
            self._lbl(pad, advice, size=9, color=FAINT, wrap=True, bg=bg).pack(anchor="w", pady=(3, 0))


# ----------------------------------------------------------------------------- entry point
def _single_instance() -> bool:
    """Return False when another WW Gear Scanner is already running."""
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateMutexW.restype = wintypes.HANDLE
        kernel32.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
        handle = kernel32.CreateMutexW(None, False, "Local\\WWGearScannerSingleton")
        if not handle:
            return True
        if ctypes.get_last_error() == 183:  # ERROR_ALREADY_EXISTS
            return False
        _single_instance.handle = handle  # keep the handle alive for the process lifetime
        return True
    except Exception:
        return True


def main() -> None:
    CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
    if not _single_instance():
        try:
            ctypes.windll.user32.MessageBoxW(
                None, "WW Gear Scanner is already running. Use its window or press the hotkey.",
                "WW Gear Scanner", 0x40)
        except Exception:
            pass
        return
    root = tk.Tk()
    ScannerApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
