#!/usr/bin/env python3
"""Copy the Christmas audiobook recordings into public/hoeren/ and write one player page per story.

Sources: the English Christmas audiobooks for grade 4 (long and short versions).
Each story gets public/hoeren/<slug>.mp3 and public/hoeren/<slug>.html, plus an index page.
The service worker skips /hoeren/, so these files never go into the app cache.
"""

from __future__ import annotations

import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "hoeren"
SRC = Path("/workspace/unterricht/englisch/hoerbuch-weihnachten")
BASE_URL = "https://muellkuebel.github.io/soundsalat/hoeren/"

SETS = [
    ("lang", "Lange Fassung", SRC / "Hoerbuch Audios lang", SRC / "stories.txt"),
    ("kurz", "Kurze Fassung", SRC / "kurz" / "Hoerbuch Audios kurz", SRC / "kurz" / "stories_kurz.txt"),
]


def german_titles(stories: Path) -> dict[int, str]:
    out = {}
    for block in stories.read_text().split("### ")[1:]:
        parts = [p.strip() for p in block.strip().split("\n")[0].split("|")]
        out[int(parts[0])] = parts[2]
    return out


def slugify(text: str) -> str:
    text = text.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    text = text.replace("'", "").replace("\u2019", "")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout
    return float(out.strip())


STYLE = """
@font-face { font-family: Fredoka; src: url(fredoka-700.woff2) format("woff2"); font-weight: 700; font-display: swap; }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; }
body {
  font-family: Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif; font-weight: 700;
  background: #eaf3df; color: #24402a; text-align: center;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  min-height: 100vh; min-height: 100dvh; padding: 24px 20px 32px;
}
.badge { display: inline-block; background: #c8304f; color: white; border-radius: 999px; padding: 6px 18px; font-size: clamp(15px, 2.4vw, 20px); }
h1 { font-size: clamp(32px, 6vw, 60px); line-height: 1.08; margin: 18px 0 6px; color: #2f7a34; }
.de { font-size: clamp(18px, 3vw, 26px); margin: 0 0 22px; color: #5a6e52; }
.play {
  width: clamp(130px, 22vmin, 190px); height: clamp(130px, 22vmin, 190px); border-radius: 50%; border: 0;
  background: #4caf50; color: white; box-shadow: 0 8px 0 #2f7a34; cursor: pointer;
  display: grid; place-items: center; transition: transform .08s;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.play:active { transform: translateY(5px); box-shadow: 0 3px 0 #2f7a34; }
.play.playing { background: #f2c014; box-shadow: 0 8px 0 #b98d00; }
.play svg { width: 46%; height: 46%; }
.hint { font-size: clamp(16px, 2.4vw, 21px); margin: 22px 0 14px; color: #5a6e52; }
audio { width: min(560px, 92vw); }
.time { margin-top: 6px; font-size: 16px; color: #5a6e52; }
.all { margin-top: 26px; font-size: 17px; color: #2f7a34; }
ul { list-style: none; padding: 0; margin: 0 auto; max-width: 760px; width: 100%; text-align: left; }
li a { display: block; background: white; border-radius: 18px; padding: 12px 18px; margin: 8px 0; color: #24402a; text-decoration: none; font-size: 19px; box-shadow: 0 3px 0 rgba(0,0,0,.08); }
li small { display: block; color: #5a6e52; font-size: 15px; }
h2 { color: #c8304f; margin: 26px 0 6px; }
"""

PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>'
PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/></svg>'


def page(story: dict) -> str:
    e = html.escape
    minutes = f"{int(story['duration'] // 60)}:{int(story['duration'] % 60):02d}"
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>{e(story['title'])} – Hörbuch</title>
<style>{STYLE}</style>
</head>
<body>
<span class="badge">Weihnachts-Hörbuch {story['n']} · {e(story['label'])}</span>
<h1 lang="en">{e(story['title'])}</h1>
<p class="de">{e(story['de'])}</p>
<button class="play" id="play" type="button" aria-label="Abspielen">{PLAY}</button>
<p class="hint" id="hint">Tippe auf den großen Knopf. Dann geht es los!</p>
<audio id="audio" controls preload="metadata" src="{e(story['mp3'])}"></audio>
<div class="time">Länge: {minutes} Minuten</div>
<a class="all" href="./">Alle Geschichten</a>
<script>
const a = document.getElementById('audio'), b = document.getElementById('play'), h = document.getElementById('hint')
const PLAY = '{PLAY}', PAUSE = '{PAUSE}'
function show() {{
  const on = !a.paused && !a.ended
  b.classList.toggle('playing', on)
  b.innerHTML = on ? PAUSE : PLAY
  b.setAttribute('aria-label', on ? 'Pause' : 'Abspielen')
  h.textContent = on ? 'Gut zuhören!' : a.ended ? 'Fertig! Nochmal? Tippe auf den Knopf.' : 'Tippe auf den großen Knopf. Dann geht es los!'
}}
b.addEventListener('click', () => {{ if (a.paused || a.ended) a.play().catch(() => {{}}); else a.pause() }})
for (const ev of ['play', 'pause', 'ended']) a.addEventListener(ev, show)
</script>
</body>
</html>
"""


def index(stories: list[dict]) -> str:
    e = html.escape
    parts = []
    for key, label, _, _ in SETS:
        items = "".join(
            f'<li><a href="{s["slug"]}.html">{s["n"]}. <span lang="en">{e(s["title"])}</span><small>{e(s["de"])}</small></a></li>'
            for s in stories if s["set"] == key
        )
        parts.append(f"<h2>{e(label)}</h2><ul>{items}</ul>")
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Weihnachts-Hörbücher</title>
<style>{STYLE} body {{ justify-content: flex-start; }}</style>
</head>
<body>
<h1>Weihnachts-Hörbücher</h1>
<p class="de">Englisch, Klasse 4</p>
{''.join(parts)}
</body>
</html>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    stories = []
    for key, label, folder, text in SETS:
        de = german_titles(text)
        for mp3 in sorted(folder.glob("*.mp3")):
            m = re.match(r"(\d+) (.+)\.mp3$", mp3.name)
            assert m, mp3
            n, title = int(m.group(1)), m.group(2)
            slug = f"{key}-{n:02d}-{slugify(title)}"
            shutil.copyfile(mp3, OUT / f"{slug}.mp3")
            story = dict(set=key, label=label, n=n, title=title, de=de.get(n, ""), slug=slug,
                         mp3=f"{slug}.mp3", duration=round(duration(mp3), 1), url=f"{BASE_URL}{slug}.html")
            (OUT / f"{slug}.html").write_text(page(story))
            stories.append(story)
    (OUT / "index.html").write_text(index(stories))
    (OUT / "stories.json").write_text(json.dumps(stories, ensure_ascii=False, indent=1) + "\n")
    print(len(stories), "stories")


if __name__ == "__main__":
    sys.exit(main())
