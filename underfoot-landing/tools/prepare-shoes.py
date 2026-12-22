#!/usr/bin/env python3
"""Turn raw shoe images into the cut-outs the wall uses.

Put the generated images in underfoot-landing/shoes-src/ named by shelf number:
    01.png  02.jpg  ...  10.webp
Add "-flip" to a name when the toe points left (for example 03-flip.png).
An optional close-up angle of the same pair goes in NN-detail.png (or
NN-flip-detail.png): the page shows it instead of the side view up close.

One-time setup (installs the background-removal model, about 180 MB on first run):
    python3 -m venv underfoot-landing/tools/.venv
    underfoot-landing/tools/.venv/bin/pip install "rembg[cpu]" scipy

Run from the repo root:
    underfoot-landing/tools/.venv/bin/python underfoot-landing/tools/prepare-shoes.py

For each image it removes the plain background (or keeps the transparency if
the image already has it), crops to the shoe, turns the toe to the right,
scales it to 1600 px wide and writes shoes/NN.webp (or shoes/NN-detail.webp).
An image whose cut-out is newer than the source is not cut again. It then
writes shoes/manifest.json, which tells the page which shelves have a photo.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "shoes-src", ROOT / "shoes"
WIDTH = 1600
TOLERANCE = 34  # how far (0-441) a pixel may be from the background colour and still count as background


try:
    from rembg import new_session, remove
except ImportError:  # falls back to plain colour matching
    remove = None
_session = None


def cut_out(img: Image.Image) -> Image.Image:
    global _session
    rgba = img.convert("RGBA")
    a = np.asarray(rgba).astype(np.float32)
    alpha = a[..., 3]
    border = np.concatenate([alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]])
    if border.mean() < 128:  # already transparent around the shoe
        return rgba
    if remove:
        _session = _session or new_session("isnet-general-use")
        return remove(rgba.convert("RGB"), session=_session, post_process_mask=True)
    print("  (rembg not installed: using colour matching, which struggles with white soles)")

    rgb = a[..., :3]
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(edge, axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    like_bg = dist < TOLERANCE
    # Background = background-coloured pixels connected to the image border.
    labels, _ = ndimage.label(like_bg)
    edge_labels = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    background = np.isin(labels, edge_labels[edge_labels > 0])
    # Fill holes inside the shoe (white panels that touch nothing outside).
    shoe = ndimage.binary_fill_holes(~background)
    shoe = ndimage.binary_opening(shoe, iterations=2)
    # Keep the largest piece: drops specks and stray shadows.
    lab, n = ndimage.label(shoe)
    if n > 1:
        sizes = ndimage.sum(shoe, lab, range(1, n + 1))
        shoe = lab == (int(np.argmax(sizes)) + 1)
    mask = Image.fromarray((shoe * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))
    # Soften the edge: pixels close to the background colour fade out.
    soft = np.clip((dist - TOLERANCE * 0.5) / (TOLERANCE * 1.5), 0, 1)
    m = np.asarray(mask).astype(np.float32) / 255
    edge_zone = (m > 0) & (m < 1)
    m = np.where(edge_zone, np.minimum(m, np.maximum(soft, m * 0.6)), m)
    out = rgba.copy()
    out.putalpha(Image.fromarray((m * 255).astype(np.uint8)))
    return out


def main() -> int:
    if not SRC.is_dir():
        print(f"Put the raw images in {SRC} first.")
        return 1
    OUT.mkdir(exist_ok=True)
    photos, details = {}, {}
    for path in sorted(SRC.iterdir()):
        m = re.match(r"^(\d{1,2})(-flip)?(-detail)?\.(png|jpe?g|webp)$", path.name, re.I)
        if not m:
            continue
        n = int(m.group(1))
        if not 1 <= n <= 10:
            continue
        name = f"{n:02d}{'-detail' if m.group(3) else ''}.webp"
        (details if m.group(3) else photos)[n] = name
        if (OUT / name).exists() and (OUT / name).stat().st_mtime > path.stat().st_mtime:
            print(f"{path.name}: shoes/{name} is up to date")
            continue
        img = cut_out(Image.open(path))
        bbox = img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        if not bbox:
            print(f"{path.name}: no shoe found, skipped")
            (details if m.group(3) else photos).pop(n)
            continue
        img = img.crop(bbox)
        if m.group(2):
            img = img.transpose(Image.FLIP_LEFT_RIGHT)
        if img.width > WIDTH:
            img = img.resize((WIDTH, round(img.height * WIDTH / img.width)), Image.LANCZOS)
        img.save(OUT / name, "WEBP", quality=82, method=6)
        print(f"{path.name} -> shoes/{name} ({img.width}x{img.height})")
    listed = []
    for n in sorted(photos):
        entry = {"id": n, "file": photos[n]}
        if n in details:
            entry["detail"] = details[n]
        listed.append(entry)
    (OUT / "manifest.json").write_text(json.dumps({"photos": listed}, indent=2) + "\n")
    print(f"{len(listed)} photo(s) listed in shoes/manifest.json, {sum('detail' in e for e in listed)} with a close-up angle")
    return 0


if __name__ == "__main__":
    sys.exit(main())
