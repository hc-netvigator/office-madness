#!/usr/bin/env python3
"""Bundle src/ into a single self-contained dist/index.html (no external JS)."""
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
ORDER = [
    "config.js", "core.js", "career.js", "rpg.js", "audio.js", "pixel.js", "world.js", "ui.js", "story.js",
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
    out = tpl.replace("/*__CSS__*/", css).replace("//__JS__", js)
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "index.html").write_text(out, encoding="utf-8")
    print(f"dist/index.html  {len(out.encode('utf-8')) / 1024:.1f} KB")

if __name__ == "__main__":
    main()
