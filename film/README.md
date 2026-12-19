# The cover film

`media/film.mp4` (43 s, with sound) is "Things nobody wants to do": a to-do list of boring jobs, ticked off one at a
time by the five projects. Its silent loop sits at the top of the homepage (`media/film-loop.mp4`). Everything is made
here with nothing to install but Python and Microsoft Edge.

- **`capture.py`** records the apps in use. It opens each one in a headless Edge, moves a cursor, clicks and types
  like a person, and saves the frames to `film/footage/` (not committed). KC and Gigsy use their public demos.
  DiskMind and Maitre run on this PC with made-up data, never a real profile, because some takes press buttons:
  - DiskMind: `python demo/make_demo.py <folder>/Downloads` in its repo, a scratch `DISKMIND_HOME` whose
    `config.json` watches only that folder, then its dev server on port 8801.
  - Maitre: `MAITRE_HOME` set to a scratch folder with source `mock` (its built-in made-up reviews), served on
    port 8815. A stand-in model on port 8816 writes the drafts, so nothing is sent anywhere.
- **`launch.html`** is the film. Every element is a canvas on a plane in a Three.js scene, so the list, the type
  and the app recordings can tilt in perspective; each frame is drawn six times across the shutter for motion blur.
  The score (marimba, claps, bass) is synthesised with Web Audio. It needs Three.js 0.187 in `film/vendor/`
  (not committed): `npm pack three@0.187.0`, then unpack its `build/` and `examples/` folders there.
- **`render.py`** renders it with WebCodecs and writes the MP4 (`mp4.py`): `python film/render.py film`, or
  `python film/render.py still 5.3` to check one frame. Output goes to `film/out/`.

The web copies are re-encoded from that master with ffmpeg (`pip install imageio-ffmpeg` brings one):

```
ffmpeg -i film/out/film.mp4 -c:v libx264 -preset slow -crf 22 -c:a aac -b:a 160k -movflags +faststart media/film.mp4
ffmpeg -ss 4.3 -t 5.6 -i film/out/film.mp4 -an -vf scale=1280:-2 -c:v libx264 -preset slow -crf 25 -movflags +faststart media/film-loop.mp4
ffmpeg -ss 4.3 -i film/out/film.mp4 -frames:v 1 -vf scale=1280:-2 media/film-loop-poster.jpg
ffmpeg -ss 5.3 -i film/out/film.mp4 -frames:v 1 -vf scale=1200:-2 media/film-poster.jpg
```

## The clips

The short clips in the work section (`media/kc.mp4`, `maitre.mp4`, `diskmind.mp4`, `gigsy.mp4`) are the recordings
on their own, drawn by `film.html` and rendered by `python film/record.py clips`.

Every app screen in the film and the clips is a real recording of the app with made-up data.
