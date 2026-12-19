"""Record the screen footage for the portfolio film: real apps, driven by a script, demo data only.

Each take opens an app in a headless Microsoft Edge, shows a soft cursor, clicks and types like a person
would, and saves what the screen showed as JPEG frames with their timestamps (film/footage/<take>/). It
talks to Edge over the DevTools protocol with a small WebSocket client from the standard library, so
nothing needs installing.

    python film/capture.py              # every take
    python film/capture.py kc gigsy     # just these

KC and Gigsy are their public demos. DiskMind and Maitre run locally with made-up data: see the README
next to this file for how to start them. Never point a take at a real profile: some takes press buttons.
"""
import base64
import json
import os
import queue
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "footage")
EDGE = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"]
URLS = {
    "kc": "https://ennyw.github.io/kc-kitchen-check/?demo",
    "gigsy": "https://gigsy-demo.vercel.app/",
    "diskmind": os.environ.get("DISKMIND_URL", "http://127.0.0.1:8801/"),
    "maitre": os.environ.get("MAITRE_URL", "http://127.0.0.1:8815/"),
}


class CDP:
    """A DevTools connection: a reader thread hands replies to callers and screencast frames to a sink."""

    def __init__(self, url):
        host, rest = url[len("ws://"):].split("/", 1)
        name, port = host.split(":")
        self.s = socket.create_connection((name, int(port)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /{rest} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            head += self.s.recv(1)
        self.n, self.waiting, self.lock, self.on_frame = 0, {}, threading.Lock(), None
        threading.Thread(target=self._reader, daemon=True).start()

    def _read(self, n):
        out = b""
        while len(out) < n:
            got = self.s.recv(n - len(out))
            if not got:
                raise ConnectionError("Edge closed the connection")
            out += got
        return out

    def _reader(self):
        try:
            while True:
                msg = b""
                while True:
                    a, b = self._read(2)
                    n = b & 0x7F
                    if n == 126:
                        n = struct.unpack(">H", self._read(2))[0]
                    elif n == 127:
                        n = struct.unpack(">Q", self._read(8))[0]
                    msg += self._read(n)
                    if a & 0x80:
                        break
                m = json.loads(msg)
                if "id" in m and m["id"] in self.waiting:
                    self.waiting.pop(m["id"]).put(m)
                elif m.get("method") == "Page.screencastFrame":
                    p = m["params"]
                    self.send_raw("Page.screencastFrameAck", sessionId=p["sessionId"])
                    if self.on_frame:
                        self.on_frame(p["data"], p["metadata"]["timestamp"])
        except (ConnectionError, OSError):
            pass

    def send_raw(self, method, **params):
        with self.lock:
            self.n += 1
            data = json.dumps({"id": self.n, "method": method, "params": params}).encode()
            head = bytes([0x81])
            if len(data) < 126:
                head += bytes([0x80 | len(data)])
            elif len(data) < 65536:
                head += bytes([0x80 | 126]) + struct.pack(">H", len(data))
            else:
                head += bytes([0x80 | 127]) + struct.pack(">Q", len(data))
            mask = os.urandom(4)
            self.s.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
            return self.n

    def call(self, method, **params):
        q = queue.Queue()
        with self.lock:
            nxt = self.n + 1
            self.waiting[nxt] = q
        got = self.send_raw(method, **params)
        assert got == nxt
        r = q.get(timeout=120)
        if "error" in r:
            raise RuntimeError(f"{method}: {r['error']}")
        return r.get("result", {})


# A soft cursor drawn in the page, because headless Edge has none. It glides to its target, then clicks.
CURSOR = r"""
(() => {
  if (window.__cur) return;
  const c = document.createElement('div');
  c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.6 1.5-3.4 6.3z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, {position:'fixed', left:'0', top:'0', zIndex:2147483647, pointerEvents:'none',
    transform:'translate(-200px,-200px)', filter:'drop-shadow(0 3px 6px rgba(0,0,0,.35))', willChange:'transform'});
  const ring = document.createElement('div');
  Object.assign(ring.style, {position:'fixed', left:'-22px', top:'-22px', width:'44px', height:'44px', borderRadius:'50%',
    background:'rgba(255,255,255,.35)', border:'2px solid rgba(255,255,255,.8)', zIndex:2147483646, pointerEvents:'none', opacity:0});
  document.documentElement.append(ring, c);
  let x = innerWidth * .62, y = innerHeight * .78;
  const put = () => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; };
  put();
  window.__cur = {
    move(tx, ty, ms) {
      const x0 = x, y0 = y, t0 = performance.now();
      return new Promise((done) => { const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        x = x0 + (tx - x0) * e; y = y0 + (ty - y0) * e - Math.sin(Math.PI * k) * 18; put();
        k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
    },
    pulse() {
      ring.animate([{transform:`translate(${x}px,${y}px) scale(.4)`, opacity:.9}, {transform:`translate(${x}px,${y}px) scale(1.25)`, opacity:0}],
        {duration: 520, easing:'cubic-bezier(.2,.8,.2,1)'});
      c.animate([{scale:1}, {scale:.82}, {scale:1}], {duration: 220});
    },
    where() { return [x, y]; },
  };
})();
"""


class Take:
    def __init__(self, cdp, name, w, h):
        self.cdp, self.name, self.w, self.h = cdp, name, w, h
        self.dir = os.path.join(OUT, name)
        shutil.rmtree(self.dir, ignore_errors=True)
        os.makedirs(self.dir)
        self.frames, self.t0 = [], None

    # ---- recording
    def _frame(self, data, ts):
        if self.t0 is None:
            self.t0 = ts
        f = f"{len(self.frames):05d}.jpg"
        with open(os.path.join(self.dir, f), "wb") as fh:
            fh.write(base64.b64decode(data))
        self.frames.append([round(ts - self.t0, 4), f])

    def start(self):
        self.cdp.on_frame = self._frame
        self.cdp.call("Page.startScreencast", format="jpeg", quality=88, maxWidth=self.w * 2, maxHeight=self.h * 2)
        self.sleep(.4)

    def stop(self):
        self.cdp.call("Page.stopScreencast")
        time.sleep(.3)
        self.cdp.on_frame = None
        with open(os.path.join(self.dir, "index.json"), "w") as fh:
            json.dump({"w": self.w, "h": self.h, "frames": self.frames}, fh)
        dur = self.frames[-1][0] if self.frames else 0
        print(f"{self.name}: {len(self.frames)} frames, {dur:.1f} s")

    # ---- acting
    def js(self, expr):
        r = self.cdp.call("Runtime.evaluate", expression=expr, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in r:
            raise RuntimeError(r["exceptionDetails"].get("exception", {}).get("description", expr))
        return r.get("result", {}).get("value")

    def wait_for(self, expr, seconds=60):
        end = time.time() + seconds
        while time.time() < end:
            try:
                if self.js(f"!!({expr})"):
                    return
            except RuntimeError:
                pass
            time.sleep(.25)
        raise TimeoutError(f"{self.name}: {expr}")

    def sleep(self, s):
        time.sleep(s)

    def goto(self, url, ready="document.readyState === 'complete'"):
        self.cdp.call("Page.navigate", url=url)
        time.sleep(.5)
        self.wait_for(ready)
        self.js(CURSOR)

    def _center(self, sel, text=None):
        # the smallest visible element that matches, so "div containing X" means X's own box
        find = (f"[...document.querySelectorAll({json.dumps(sel)})].filter(e => e.getClientRects().length && "
                f"{('e.textContent.includes(' + json.dumps(text) + ')') if text else 'true'})"
                f".map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && r.height && r.top + r.height / 2 > 8 && r.top + r.height / 2 < innerHeight - 40)"
                f".sort((a, b) => a[1].width * a[1].height - b[1].width * b[1].height)[0]?.[0]")
        return find, self.js(f"(() => {{ const e = {find}; if (!e) return null; const r = e.getBoundingClientRect();"
                             f" return [r.left + r.width / 2, r.top + r.height / 2]; }})()")

    def point(self, sel, text=None, ms=900):
        self.wait_for(self._center(sel, text)[0])
        _, (x, y) = self._center(sel, text)
        self.js(f"__cur.move({x}, {y}, {ms})")
        return x, y

    def click(self, sel, text=None, ms=900, after=.5):
        self.js(CURSOR)
        x, y = self.point(sel, text, ms)
        time.sleep(.12)
        self.js("__cur.pulse()")
        for t in ("mousePressed", "mouseReleased"):
            self.cdp.call("Input.dispatchMouseEvent", type=t, x=x, y=y, button="left", clickCount=1)
        time.sleep(after)

    def type(self, text, per=.055):
        for ch in text:
            self.cdp.call("Input.insertText", text=ch)
            time.sleep(per * (2.2 if ch in " ,." else 1))

    def key(self, name, code, vk):
        for t in ("keyDown", "keyUp"):
            self.cdp.call("Input.dispatchKeyEvent", type=t, key=name, code=code, windowsVirtualKeyCode=vk)

    def scroll(self, dy, ms=1200, el="document.scrollingElement"):
        self.js(f"""new Promise((done) => {{ const s = {el}, y0 = s.scrollTop, t0 = performance.now();
          const step = (now) => {{ const k = Math.min(1, (now - t0) / {ms}), e = k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k+2, 3)/2;
            s.scrollTop = y0 + {dy} * e; k < 1 ? requestAnimationFrame(step) : done(); }}; requestAnimationFrame(step); }})""")


# ---------------------------------------------------------------- the takes
def kc(t):
    t.goto(URLS["kc"], "document.querySelector('[aria-label=\"Tell KC by voice or text\"]') || /Good (morning|afternoon|evening)/.test(document.body.innerText)")
    t.sleep(1.5)
    t.start()
    t.sleep(1.6)
    t.click("button, [role=button], div", "Tell KC what happened", ms=1100, after=.9)
    t.js("document.querySelector('textarea')?.focus()")
    t.type("Walk-in chiller 3 degrees, dessert fridge 4.5, binned 2 beef burgers")
    t.sleep(.7)
    t.click("button", "Check it", after=1.6)
    t.sleep(1.0)
    t.click("button", "Save", after=1.8)
    t.sleep(1.2)
    t.stop()


def gigsy(t):
    t.goto(URLS["gigsy"])
    t.sleep(2.5)
    t.start()
    t.sleep(2.4)
    t.click("nav a, header a", "Bounties", after=1.6)
    t.wait_for("location.pathname.startsWith('/bounties')")
    t.sleep(.6)
    t.scroll(330, 1300)
    t.sleep(.5)
    t.click("a[href^='/bounties/']", "Landing page", after=1.8)
    t.sleep(.6)
    t.scroll(380, 1400)
    t.sleep(1.4)
    t.stop()


def maitre(t):
    t.goto(URLS["maitre"], "document.querySelector('main') && /Needs a person/.test(document.body.innerText)")
    t.sleep(2.0)
    t.start()
    t.sleep(1.4)
    t.scroll(560, 1500)
    t.sleep(.6)
    t.click("a, button, div", "Karen W", after=1.6)
    t.click("a, button, div", "Hannah Price", after=1.8)
    t.scroll(260, 1000)
    t.sleep(1.6)
    t.stop()


def diskmind(t):
    t.goto(URLS["diskmind"], "document.querySelector('.drawer-row.spot')")
    t.js("sessionStorage.setItem('diskmind-intro','1'); localStorage.setItem('diskmind-theme','dark')")
    t.goto(URLS["diskmind"], "document.querySelector('.drawer-row.spot')")
    t.sleep(1.5)
    t.start()
    t.sleep(1.2)
    t.click("input[type=search]", None, ms=1000, after=.4)
    t.type("train ticket to Manchester", per=.06)
    t.sleep(2.4)
    t.key("Escape", "Escape", 27)
    t.sleep(.6)
    t.click(".drawer-row.spot", "Downloads", after=2.2)
    t.click("#tidy", None, after=2.8)
    t.stop()


TAKES = {"kc": (kc, 1440, 900), "gigsy": (gigsy, 1440, 900), "maitre": (maitre, 1440, 900),
         "diskmind": (diskmind, 1440, 900)}


def main(names):
    edge = next(p for p in EDGE if os.path.isfile(p))
    for name in names:
        fn, w, h = TAKES[name]
        port = 9340 + list(TAKES).index(name)
        profile = tempfile.mkdtemp(prefix="film-take-")
        proc = subprocess.Popen([edge, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                 "--hide-scrollbars", "--no-first-run", "--mute-audio", f"--window-size={w},{h}",
                                 "--deny-permission-prompts", "about:blank"])
        try:
            for _ in range(60):
                try:
                    pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=2))
                    page = next(p for p in pages if p["type"] == "page")
                    break
                except (OSError, StopIteration):
                    time.sleep(.5)
            cdp = CDP(page["webSocketDebuggerUrl"])
            cdp.call("Page.enable")
            cdp.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1.5, mobile=False)
            fn(Take(cdp, name, w, h))
        finally:
            proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
            shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    main(sys.argv[1:] or list(TAKES))
