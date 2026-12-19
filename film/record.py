"""Render the portfolio film with nothing to install: Microsoft Edge draws film/film.html headless, encodes every
frame with WebCodecs and posts the samples here; mp4.py writes them into an MP4.

    python film/record.py film      # media/film.mp4: the full film, 1080p60 with the score (several minutes)
    python film/record.py loop      # media/film-loop.mp4: 12 silent seconds for the top of the homepage
    python film/record.py clips     # media/kc.mp4, maitre.mp4, diskmind.mp4, gigsy.mp4: the recordings on their own
    python film/record.py poster    # media/film-poster.jpg and media/film-loop-poster.jpg
    python film/record.py still 15  # media/still.jpg: any one frame, for checking

Needs the footage (python film/capture.py) and the stock clips in film/stock (see film/README.md).
"""
import base64
import http.server
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import threading

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mp4  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MEDIA = os.path.join(ROOT, "media")
EDGE = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"]
done = threading.Event()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        name = self.path.split("name=")[-1].split("&")[0] if "name=" in self.path else "out"
        os.makedirs(MEDIA, exist_ok=True)
        if self.path.startswith("/encoded"):
            n = struct.unpack(">I", body[:4])[0]
            head = json.loads(body[4:4 + n])
            data, pos, video, audio = body[4 + n:], 0, [], []
            for size, _ in head["video"]:
                video.append(data[pos:pos + size]); pos += size
            for size in head["audio"]:
                audio.append(data[pos:pos + size]); pos += size
            if head["reordered"]:
                print("the encoder reordered frames, which this writer doesn't support")
            else:
                head["keys"] = [k for _, k in head["video"]]
                head["vdesc"] = base64.b64decode(head["vdesc"])
                head["adesc"] = base64.b64decode(head["adesc"]) if head["adesc"] else bytes([0x11, 0x90])
                out = os.path.join(MEDIA, name + ".mp4")
                secs = mp4.write(out, head, video, audio)
                print(f"saved media/{name}.mp4 ({os.path.getsize(out) / 1e6:.1f} MB, {secs:.1f} s, "
                      f"{head['width']}x{head['height']} at {head['fps']} fps)")
            done.set()
        elif self.path.startswith("/still"):
            with open(os.path.join(MEDIA, name + ".jpg"), "wb") as f:
                f.write(body)
            print(f"saved media/{name}.jpg")
            if "last=0" not in self.path:
                done.set()
        elif self.path.startswith("/error"):
            print("the film page failed:", body.decode(errors="replace"))
            done.set()
        self.send_response(204)
        self.end_headers()


def run(query, timeout=3600):
    done.clear()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    edge = next(p for p in EDGE if os.path.exists(p))
    profile = tempfile.mkdtemp(prefix="portfolio-film-")
    url = f"http://127.0.0.1:{srv.server_port}/film/film.html?{query}"
    proc = subprocess.Popen([edge, "--headless=new", f"--user-data-dir={profile}", "--window-size=1920,1080",
                             "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
                             "--disable-features=CalculateNativeWinOcclusion", "--autoplay-policy=no-user-gesture-required",
                             "--no-first-run", "--mute-audio", url])
    try:
        done.wait(timeout)
    finally:
        proc.terminate()
        srv.shutdown()
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "film"
    if what == "film":
        run("render&name=film")
    elif what == "loop":
        run("render&loop&to=12&w=1280&fps=30&br=1600000&audio=0&name=film-loop")
    elif what == "clips":                       # media/<app>.mp4: one recording each, for the work section
        for key, a, b, sp in (("kc", 1.2, 16.8, 1.5), ("maitre", .6, 8.2, 1.0), ("diskmind", 1.0, 14.1, 1.4), ("gigsy", 1.4, 12.1, 1.3)):
            run(f"render&take={key}&from={a}&to={b}&speed={sp}&w=1120&fps=30&br=1400000&audio=0&name={key}")
    elif what == "poster":
        run("still=14.8&name=film-loop-poster")
        run("still=62.6&name=film-poster")
    elif what == "still":
        run(f"still={sys.argv[2]}&name=still")      # several: still 1,5,9 saves still-0.jpg, still-1.jpg...
