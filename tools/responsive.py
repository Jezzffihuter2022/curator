#!/usr/bin/env python3
"""Produce the responsive WebP variants of every image the site shows, and their manifest.

For each image referenced in assets/data.js (image, image2 ... image8, and the gallery and galleryExtra lists), WebP copies are written next to it at the
widths in WIDTHS that the source can supply without upscaling: images/treasures/t001_standard.jpg gives
t001_standard_w320.webp, _w480.webp, _w800.webp and _w1200.webp. Where an item also has a _large.jpg (up to 2400 x 3200), the
wider variants (_w1600, _w2400) are cut from that file, so the lightbox can still serve full detail. Sources are never
modified. The manifest assets/img-sizes.js maps each referenced path to the widths written and to the largest file
(the "full" image, loaded only when the visitor zooms in). site.js builds srcset/sizes from it, so the browser picks
the smallest variant that fills the space at the device's pixel density.

Usage:  python3 tools/responsive.py            (writes missing or outdated variants, rewrites the manifest)
        python3 tools/responsive.py --force    (re-encodes every variant)
Run it after tools/standardize.py whenever images are added or replaced. Requires: pip install pillow
"""
import json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = (320, 480, 800, 1200, 1600, 2400)   # 2026-12: 320 added for phone gallery thumbnails (about 120 px drawn, 240 px at the 2x cap)
QUALITY = 80
MANIFEST = os.path.join(ROOT, "assets", "img-sizes.js")


def referenced_images():
    text = open(os.path.join(ROOT, "assets", "data.js"), encoding="utf-8").read()
    found = set(re.findall(r'\bimage[0-9]*:\s*"([^"]+)"', text))
    # 2026-12 (added): lightbox gallery lists (gallery, galleryExtra) may name images that no image field references
    for arr in re.findall(r'\bgallery(?:Extra)?:\s*\[([^\]]*)\]', text):
        found.update(re.findall(r'"([^"]+)"', arr))
    # 2026-12 (added): per-object essay images (introImages, objImages; objImages is a list of lists)
    for arr in re.findall(r'\b(?:introImages|objImages):\s*(\[[^=]*?\]\]?)\s*,', text):
        found.update(re.findall(r'"([^"]+)"', arr))
    return sorted(found)


def disk(path):
    return os.path.join(ROOT, path.lstrip("/"))


def variant_path(src, width):
    stem, _ = os.path.splitext(src)
    return f"{stem}_w{width}.webp"


def main(force=False):
    manifest, written = {}, 0
    for src in referenced_images():
        if not os.path.exists(disk(src)):
            print("missing", src, file=sys.stderr)
            continue
        large = src.replace("_standard.jpg", "_large.jpg") if src.endswith("_standard.jpg") else None
        if large and not os.path.exists(disk(large)):
            large = None
        sources = [src] + ([large] if large else [])
        with Image.open(disk(src)) as im:
            base_w = im.width
        top_w = base_w
        if large:
            with Image.open(disk(large)) as im:
                top_w = im.width
        widths = []
        for w in WIDTHS:
            if w > top_w:
                break
            origin = src if w <= base_w else large
            out = variant_path(src, w)
            stale = force or not os.path.exists(disk(out)) or os.path.getmtime(disk(out)) < os.path.getmtime(disk(origin))
            if stale:
                with Image.open(disk(origin)) as im:
                    im = im.convert("RGB")
                    if im.width != w:
                        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
                    im.save(disk(out), "WEBP", quality=QUALITY, method=6)
                written += 1
            widths.append(w)
        if top_w not in widths and top_w < WIDTHS[-1] and (not widths or top_w >= widths[-1] * 1.2):
            # a source well beyond the last step but short of the next one (e.g. a 1512 px large image, or a 638 px
            # detail photograph) gets one variant at its own width; a few pixels more than the last step are not worth a file
            origin = sources[-1]
            out = variant_path(src, top_w)
            if force or not os.path.exists(disk(out)) or os.path.getmtime(disk(out)) < os.path.getmtime(disk(origin)):
                with Image.open(disk(origin)) as im:
                    im.convert("RGB").save(disk(out), "WEBP", quality=QUALITY, method=6)
                written += 1
            widths.append(top_w)
        manifest[src] = {"w": widths, "full": large or src}
    keep = {disk(variant_path(src, w)) for src, m in manifest.items() for w in m["w"]}
    removed = 0
    for src in manifest:
        folder = os.path.dirname(disk(src))
        for name in os.listdir(folder):
            path = os.path.join(folder, name)
            if re.search(r"_w[0-9]+\.webp$", name) and path not in keep:
                os.remove(path)
                removed += 1
    if removed:
        print(f"{removed} unused variants removed")
    body = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    with open(MANIFEST, "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/responsive.py: responsive WebP widths and the full-size file for each image. */\n")
        f.write("window.IMG_SIZES=" + body + ";\n")
    print(f"{len(manifest)} images, {written} variants written, manifest {MANIFEST}")


if __name__ == "__main__":
    main(force="--force" in sys.argv)
