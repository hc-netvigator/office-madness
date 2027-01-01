#!/usr/bin/env python3
"""Bundle src/ into offline dist/index.html and streaming docs/index.html for Pages."""
from pathlib import Path
import base64

ROOT = Path(__file__).parent
SRC = ROOT / "src"
ORDER = [
    "config.js", "core.js", "career.js", "rpg.js", "progression.js", "politics.js", "boss.js", "quick.js", "audio.js", "pixel.js", "world.js", "ui.js", "story.js",
    "games/common.js", "games/mosquito.js", "games/alarm.js", "games/bus.js",
    "games/quickmath.js", "games/emails.js", "games/stamp.js", "games/coffee.js",
    "games/meeting.js", "games/finalfile.js", "games/seat.js", "games/office.js",
    "games/lookbusy.js", "games/escape.js",
    "main.js",
]

def main():
    tpl = (SRC / "index.template.html").read_text(encoding="utf-8")
    css = (SRC / "style.css").read_text(encoding="utf-8")
    js = "\n".join(f"/* ==== {name} ==== */\n" + (SRC / name).read_text(encoding="utf-8") for name in ORDER)
    js = js.replace("</script", "<\\/script")
    bgm = ROOT / "docs" / "audio" / "office-bgm.mp3"
    data = "data:audio/mpeg;base64," + base64.b64encode(bgm.read_bytes()).decode("ascii") if bgm.exists() else ""
    out = tpl.replace("/*__CSS__*/", css).replace("//__JS__", js)
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    offline = out.replace("__BGM_DATA__", data)
    (dist / "index.html").write_text(offline, encoding="utf-8")
    docs = ROOT / "docs"
    docs.mkdir(exist_ok=True)
    (docs / "index.html").write_text(out.replace("__BGM_DATA__", "audio/office-bgm.mp3" if bgm.exists() else ""), encoding="utf-8")
    print(f"dist/index.html: {len(offline.encode('utf-8')) / 1024:.1f} KB (offline); docs/index.html: streaming Pages build")

if __name__ == "__main__":
    main()
