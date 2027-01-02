"""Crop hand-picked seal images into assets/seals/ (160px, 256 colors, transparent).

Used for seals that fetch_seals.py cannot get right on its own. Each result must also be
listed under "manual" in data/seals_overrides.json, which fetch_seals.py never replaces.

    python scripts/crop_seals.py <usip.png> <usps.png> <csosa.png>

Sources (download first, then pass the local paths):
    usip   https://commons.wikimedia.org/wiki/File:United_States_Institute_of_Peace_logo.svg (1280px PNG render)
           cropped to the circular emblem (left 395px of the logo)
    usps   https://commons.wikimedia.org/wiki/File:USPS_-_Color_Logo.svg (1280px PNG render)
           cropped to the blue eagle block (left 352px)
    csosa  https://blog.umd.edu/ccjsusg/2026/07/10/community-supervision-officer-court-services-and-offender-supervision-agency/
           white background removed with a circular mask
Needs Pillow.
"""
import os
import sys
from PIL import Image, ImageChops, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "seals")


def alpha_box(im):
    return im.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()


def save(im, name, pad=0.03):
    w, h = im.size
    s = int(max(w, h) * (1 + pad * 2))
    sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sq.paste(im, ((s - w) // 2, (s - h) // 2), im)
    sq.thumbnail((160, 160), Image.LANCZOS)
    sq.quantize(256, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, name + ".png"), optimize=True)
    print("saved", name)


def left_mark(path, width):
    im = Image.open(path).convert("RGBA")
    im = im.crop((0, 0, width, im.height))
    return im.crop(alpha_box(im))


def circle_on_white(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, im.getpixel((0, 0)))
    im = im.crop(ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 30 else 0).getbbox())
    s = im.size[0]
    mask = Image.new("L", (s * 4, s * 4), 0)
    ImageDraw.Draw(mask).ellipse((4, 4, s * 4 - 5, s * 4 - 5), fill=255)
    im.putalpha(mask.resize(im.size, Image.LANCZOS))
    return im


if __name__ == "__main__":
    usip, usps, csosa = sys.argv[1:4]
    save(left_mark(usip, 395), "usip")
    save(left_mark(usps, 352), "usps")
    save(circle_on_white(csosa), "csosa", pad=0)
