"""Build the Data Glass logo SVGs (white and navy) in the repo root.

The glass bars are the original artwork, unchanged. The wordmark is Inter:
"DATA" in Bold and "GLASS" in Light, converted to vector shapes so the logo
looks identical on every device (no dependence on installed fonts).

Layout: the bars fill a 75 x 80 box at the origin. The wordmark starts 18 units
to the right of the bars; the top of the "DATA" capitals lines up with the top
of the tallest bar and the "GLASS" baseline with the bottom of the bars. The
viewBox is trimmed to the artwork, so the file has no built-in empty space.

Requirements: pip install fonttools==4.55.3 uharfbuzz==0.43.0
Inter (SIL Open Font License 1.1, which allows outlining glyphs in a logo):
https://github.com/rsms/inter/releases  (use extras/ttf/Inter-Bold.ttf and Inter-Light.ttf)

Usage: python scripts/build_logo.py path/to/Inter-Bold.ttf path/to/Inter-Light.ttf
"""
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent

TEXT_X = 93          # left edge of the wordmark (bars end at 75)
FONT_SIZE = 43       # wordmark size in logo units
TRACKING = -1.4      # extra space between letters, in logo units
GLASS_BASELINE = 80  # bottom of the bars


def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def word_path(font_path, text, baseline_from_cap=False, baseline=0.0):
    """Return (svg path data, bounds) for `text` set in the font at FONT_SIZE."""
    tt = TTFont(font_path)
    upem = tt["head"].unitsPerEm
    scale = FONT_SIZE / upem
    if baseline_from_cap:
        baseline = tt["OS/2"].sCapHeight * scale  # cap tops land on y = 0

    blob = hb.Blob.from_file_path(str(font_path))
    face = hb.Face(blob)
    font = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {"kern": True, "liga": False})

    glyph_set = tt.getGlyphSet()
    order = tt.getGlyphOrder()
    pen = SVGPathPen(glyph_set, ntos=num)
    bounds = BoundsPen(glyph_set)
    x = TEXT_X
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        ox = x + pos.x_offset * scale
        oy = baseline - pos.y_offset * scale
        t = (scale, 0, 0, -scale, ox, oy)
        glyph_set[name].draw(TransformPen(pen, t))
        glyph_set[name].draw(TransformPen(bounds, t))
        x += pos.x_advance * scale + TRACKING
    return pen.getCommands(), bounds.bounds


GRID = "".join(f'<line x1="37" y1="{y}" x2="68" y2="{y}"/>' for y in range(8, 72, 7)) + \
       "".join(f'<line x1="{x}" y1="5" x2="{x}" y2="73"/>' for x in (42, 48, 54, 60, 66))

# Original bar artwork from the previous dataglass-logo-*.svg files, moved to the origin.
BARS = {
    "white": {
        "defs": '<linearGradient id="dgGlass" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75"/><stop offset="50%" stop-color="#E8E8E8" stop-opacity="0.45"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.85"/></linearGradient>'
                '<linearGradient id="dgHighlight" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.4"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.2"/></linearGradient>'
                '<filter id="dgShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="1" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.15"/></filter>',
        "stroke": "#FFFFFF", "grid_opacity": "0.6", "ink": "#FFFFFF",
    },
    "navy": {
        "defs": '<linearGradient id="dgGlass" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1B365D" stop-opacity="0.75"/><stop offset="50%" stop-color="#2A4A7A" stop-opacity="0.45"/><stop offset="100%" stop-color="#1B365D" stop-opacity="0.85"/></linearGradient>'
                '<linearGradient id="dgHighlight" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.3"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.1"/></linearGradient>'
                '<filter id="dgShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="1" dy="2" stdDeviation="2" flood-color="#1B365D" flood-opacity="0.25"/></filter>',
        "stroke": "#1B365D", "grid_opacity": "0.5", "ink": "#1B365D",
    },
}


def build(variant, data_path, data_bounds, glass_path, glass_bounds):
    v = BARS[variant]
    right = max(data_bounds[2], glass_bounds[2])
    x0, y0 = -2, -2
    width = right + 2 - x0
    height = 92  # bars end at 80; leaves room for the soft drop shadow
    bars = (
        f'<g filter="url(#dgShadow)">'
        f'<rect x="0" y="45" width="45" height="35" rx="4" fill="url(#dgGlass)" opacity="0.55"/>'
        f'<rect x="15" y="25" width="45" height="55" rx="4" fill="url(#dgGlass)" opacity="0.65"/>'
        f'<rect x="30" y="0" width="45" height="80" rx="4" fill="url(#dgGlass)" stroke="{v["stroke"]}" stroke-width="1" opacity="0.8"/>'
        f'<g stroke="#FFFFFF" stroke-width="0.6" opacity="{v["grid_opacity"]}" fill="none">{GRID}</g>'
        f'</g>'
        f'<rect x="35" y="5" width="8" height="70" rx="2" fill="url(#dgHighlight)" opacity="0.3"/>'
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{num(x0)} {num(y0)} {num(width)} {height}" role="img" aria-label="Data Glass">\n'
        f'  <title>Data Glass</title>\n'
        f'  <!-- Generated by scripts/build_logo.py. Wordmark: Inter Bold and Light (SIL OFL 1.1), as outlines. -->\n'
        f'  <defs>{v["defs"]}</defs>\n'
        f'  {bars}\n'
        f'  <path fill="{v["ink"]}" d="{data_path}"/>\n'
        f'  <path fill="{v["ink"]}" d="{glass_path}"/>\n'
        f'</svg>\n'
    )


def main():
    bold, light = Path(sys.argv[1]), Path(sys.argv[2])
    data_path, data_bounds = word_path(bold, "DATA", baseline_from_cap=True)
    glass_path, glass_bounds = word_path(light, "GLASS", baseline=GLASS_BASELINE)
    print(f"DATA bounds {tuple(round(b, 2) for b in data_bounds)}, GLASS bounds {tuple(round(b, 2) for b in glass_bounds)}")
    for variant in ("white", "navy"):
        out = ROOT / f"dataglass-logo-{variant}.svg"
        out.write_text(build(variant, data_path, data_bounds, glass_path, glass_bounds), encoding="utf-8", newline="\n")
        print(f"Saved {out}")


if __name__ == "__main__":
    main()
