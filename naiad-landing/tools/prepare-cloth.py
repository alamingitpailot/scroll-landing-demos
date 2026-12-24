#!/usr/bin/env python3
"""Turn raw garment images into the cut-outs the rail uses.

Put the generated images in naiad-landing/cloth-src/ named by rail number:
    01.jpeg  02.png  ...  10.webp
Each one is a single garment, front view, on a plain background.
Add "-fill" to a name (for example 09-fill.jpeg) when white parts of the
garment match a white background and get cut away, as with white stripes:
the gaps between the coloured parts are then filled back in.

It uses the background-removal setup of underfoot-landing (rembg), so run it
with that virtual environment, from the repo root:
    underfoot-landing/tools/.venv/bin/python naiad-landing/tools/prepare-cloth.py

For each image it removes the background (or keeps the transparency if the
image already has it), crops to the garment, scales it to 900 px wide and
writes cloth/NN.webp. An image whose cut-out is newer than the source is not
cut again. It prints each garment's main colour, which the page uses for the
colour dot and the drawn back view.
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "cloth-src", ROOT / "cloth"
WIDTH = 900

from rembg import new_session, remove

_session = None


def cut_out(img: Image.Image) -> Image.Image:
    global _session
    rgba = img.convert("RGBA")
    alpha = np.asarray(rgba)[..., 3]
    border = np.concatenate([alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]])
    if border.mean() < 128:  # already transparent around the garment
        return rgba
    _session = _session or new_session("isnet-general-use")
    return remove(rgba.convert("RGB"), session=_session, post_process_mask=True)


def fill_gaps(img: Image.Image, src: Image.Image) -> Image.Image:
    """Put back white parts that were cut away between coloured parts."""
    alpha = np.asarray(img.getchannel("A"))
    solid = alpha > 128
    gap = max(9, img.height // 30)  # taller than one white stripe
    closed = ndimage.binary_closing(solid, structure=np.ones((gap, 1)), iterations=1)
    closed = ndimage.binary_fill_holes(closed | solid)
    soft = np.asarray(Image.fromarray((closed * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))
    out = src.convert("RGBA")  # the cut-out has blanked the colour of what it removed
    out.putalpha(Image.fromarray(np.maximum(alpha, soft)))
    return out


def main_colour(img: Image.Image) -> str:
    a = np.asarray(img).astype(np.float32)
    solid = a[a[..., 3] > 250][:, :3]
    r, g, b = (int(v) for v in np.median(solid, axis=0))
    return f"#{r:02x}{g:02x}{b:02x}"


def main() -> int:
    if not SRC.is_dir():
        print(f"Put the raw images in {SRC} first.")
        return 1
    OUT.mkdir(exist_ok=True)
    for path in sorted(SRC.iterdir()):
        m = re.match(r"^(\d{1,2})(-fill)?\.(png|jpe?g|webp)$", path.name, re.I)
        if not m or not 1 <= int(m.group(1)) <= 10:
            continue
        name = f"{int(m.group(1)):02d}.webp"
        target = OUT / name
        if target.exists() and target.stat().st_mtime > path.stat().st_mtime:
            print(f"{path.name}: cloth/{name} is up to date, colour {main_colour(Image.open(target).convert('RGBA'))}")
            continue
        src = Image.open(path)
        img = cut_out(src)
        if m.group(2):
            img = fill_gaps(img, src)
        bbox = img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        if not bbox:
            print(f"{path.name}: no garment found, skipped")
            continue
        img = img.crop(bbox)
        if img.width > WIDTH:
            img = img.resize((WIDTH, round(img.height * WIDTH / img.width)), Image.LANCZOS)
        img.save(target, "WEBP", quality=82, method=6)
        print(f"{path.name} -> cloth/{name} ({img.width}x{img.height}), colour {main_colour(img)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
