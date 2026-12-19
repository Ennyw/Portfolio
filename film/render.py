"""Render the cover film, "Things nobody wants to do", with nothing to install but Python and Microsoft Edge: Edge
draws film/launch.html headless (Three.js on the GPU), encodes every frame with WebCodecs and posts the samples
here; mp4.py writes them into an MP4 in film/out/.

    python film/render.py film          # film/out/film.mp4: the whole film, 1080p30 with the score (a few minutes)
    python film/render.py still 5.3     # film/out/still.jpg: one frame, for checking (5.3,9,12 saves several)

Needs the recordings in film/footage (python film/capture.py) and Three.js 0.187 in film/vendor (see film/README.md).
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

ROOT = os.path.dirname(os.path.abspath(__file__))
MEDIA = os.path.join(ROOT, "out")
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
                print(f"saved out/{name}.mp4 ({os.path.getsize(out) / 1e6:.1f} MB, {secs:.1f} s, "
                      f"{head['width']}x{head['height']} at {head['fps']} fps)")
            done.set()
        elif self.path.startswith("/still"):
            with open(os.path.join(MEDIA, name + ".jpg"), "wb") as f:
                f.write(body)
            print(f"saved out/{name}.jpg")
            if "last=0" not in self.path:
                done.set()
        elif self.path.startswith("/error"):
            print("the film page failed:", body.decode(errors="replace"))
            done.set()
        self.send_response(204)
        self.end_headers()


def run(query, timeout=3600, page="launch.html"):
    done.clear()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    srv.handle_error = lambda *a: None
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    edge = next(p for p in EDGE if os.path.exists(p))
    profile = tempfile.mkdtemp(prefix="portfolio-film-")
    url = f"http://127.0.0.1:{srv.server_port}/{page}?{query}"
    proc = subprocess.Popen([edge, "--headless=new", f"--user-data-dir={profile}", "--window-size=1920,1080",
                             "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
                             "--disable-features=CalculateNativeWinOcclusion", "--autoplay-policy=no-user-gesture-required",
                             "--no-first-run", "--mute-audio", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11", *os.environ.get("EDGE_FLAGS", "").split(), url])
    try:
        done.wait(timeout)
    finally:
        proc.terminate()
        srv.shutdown()
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "film"
    if what == "film":
        run("render=1&name=film")
    elif what == "still":
        run(f"still={sys.argv[2]}&name=still", 600)
