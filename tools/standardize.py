#!/usr/bin/env python3
"""Produce the *_standard.jpg cover images used by the site.

For every item in assets/data.js the original photograph (e.g. images/treasures/t001.jpg)
is turned into images/treasures/t001_standard.jpg (1200 x 1600, for cards) and
images/treasures/t001_large.jpg (up to 2400 x 3200, for the lightbox, never upscaled): a 3:4
canvas, the ratio most originals share, with a
uniform warm-white ground (#F3F0E8). Items listed in KEEP_BACKGROUND were photographed in
or on their presentation boxes; their photograph is kept and only fitted to 3:4 by trimming
the long sides and adding pure background where the object leaves room. Everything else has the object segmented out with rembg (ISNet),
centred, given a soft shadow and a gentle luminance stretch. Originals are never modified.

Usage:  python3 tools/standardize.py [item-id ...]      (no ids = every item without a standard file)
        python3 tools/standardize.py --force t001        (re-make even if the standard file exists)
Requires: pip install "rembg[cpu]" pillow numpy opencv-python-headless scipy
"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = tuple(int(v) for v in os.environ.get("STANDARD_BG", "227,222,212").split(","))   # light grey-beige (浅灰米) by default; warm white 243,240,232 until 2026-10
OUT_ROOT = os.environ.get("STANDARD_OUT", ROOT)       # where the standard files are written (tests only)
RATIO = 3 / 4                 # width / height shared by most of the original photographs
W, H = 1200, 1600             # 3:4 canvas of the _standard image (cards, grids)
LARGE_H = 3200                # the _large image (lightbox) is at most 2400 x 3200 and never upscales the source
FILL = 0.84                   # the object fills this fraction of the limiting dimension
KEEP_BACKGROUND = {"t021", "t015", "t019", "t016", "t027", "t003", "t026", "t018", "t014"}   # 2026-12: t022 removed (cut out onto the light grey-beige ground, curator)
MODEL = "birefnet-general-lite"
RATIO_TOL = 0.015            # an original within this of RATIO is only resized
# Per-item colour ranges (OpenCV HSV, H 0-179) removed from the segmentation mask, for
# photographs where a second object lay under the item.
STRIP_COLOUR = {"r015": ((5, 25), 60, 60)}   # tan overcoat under the trench coat
# Items whose photograph carries a colour cast: the object's average is pulled towards neutral grey.
NEUTRALIZE = {}                               # id -> strength 0..1
# Cut-outs kept at the photograph's own tone: the gentle levels stretch is skipped (curator's request for t030).
KEEP_TONE = {"t030"}
# Items too close in tone to the warm-white ground are set on their own colour instead.
BG_OVERRIDE = {"r009": (22, 20, 20), "t029": (22, 20, 20), "t030": (22, 20, 20)}   # pale or silver objects sit on black
# Pendants whose chain left the photograph at the top edge: the object is set against the top of the canvas so the chain
# runs off the frame instead of ending in the ground.
TOP_ALIGN = {"t029", "t030", "t025"}   # 2026-12: t025 added (front reshot 2026-12-23)
# Garments photographed on a hanger: the hook above the shoulders is removed.
REMOVE_HANGER = {"r009", "r012", "r014"}
# Garments photographed on a dress form: the pole and base below the form are removed, the form stays.
REMOVE_STAND = {"r013"}
# Detail photographs that show the whole object and whose cover is a cut-out are cut out the same way.
CHRONICLE_CUT_OUT = {"c004b", "c012b", "c012c", "c012d", "c002b", "c002c", "c002d", "c002e", "c002f", "c002g", "c002h", "c002i", "c002j", "c002k", "c015d",   # 2026-12: c002e (t012 oblique), c002f-k (connectors, backs, front close-ups) added
                     "c016b", "c016c", "c016d", "c016e", "c016f", "c016g", "c016h"}
# Detail photographs whose top strip shows the chain the object hangs from: the fraction of the height cut off before
# the cut-out, just above the object's own ring.
CROP_TOP = {"c016h": 0.04}
# 2026-12 (added): per-channel gains applied to a cover photograph before processing, measured on its background so that
# the background reads neutral (t025: the 2026-12-23 reshoot has a cool cast, background RGB about 190, 196, 196)
WB_GAIN = {"t025": (1.020, 0.989, 0.992)}
# 2026-12 (added): cover photographs trimmed before processing, as fractions (left, top, right, bottom); t016 loses the box wall
COVER_CROP = {"t016": (0.035, 0.035, 1.0, 1.0)}
# 2026-12 (added): cut-out covers whose object reads too dark: midtones lifted by this gamma after the levels stretch
LIFT = {"t009": 1.6, "t022": 0.7}   # 2026-12: t022 below 1 darkens midtones to match the other jewellery covers
# 2026-12 (added): cut-out details kept in their own framing: the object is cut out and toned like its cover, then set back on
# BG at the position and scale it had in the photograph, instead of being rescaled to FILL (curator: change only the ground).
KEEP_FRAME = {"c002f", "c002g", "c002h", "c002i", "c002j", "c002k"}
# 2026-12 (added): target mean lightness (alpha-weighted) per detail, calibrated so the composite matches its cover (t001 100, t012 108 on the ground-difference measure).
COVER_TONE = {"c002f": 90, "c002h": 86, "c002j": 87, "c002g": 96, "c002i": 91, "c002k": 99}   # calibrated so the cut-out reads as its cover
# Photographs on black velvet kept in their own framing, with the velvet (and its lint) replaced by the site black
# #161414: the object is cut out, dark velvet seen through openwork counts as ground, nothing is moved or rescaled.
GROUND_SWAP = {"t018", "c017b", "c017c", "c017e", "c017f", "c017g"}   # 2026-12: c017e-g added (t030 details)
SWAP_GROUND = (22, 20, 20)
# 2026-12 (added): ground-swapped details brought to the mean object lightness of their cover (t030_standard: 156), so
# that stepping through an item's images in the lightbox does not change its tone. Only the object moves; the ground stays.
TONE_MATCH = {"c017e": 156, "c017f": 156, "c017g": 156}
# photographs on dark velvet whose ground is cleaned before fitting: lint and fibres are inpainted, the box rim and
# lighter patches are flattened down to the velvet level; the objects themselves are untouched
CLEAN_GROUND = {"t027", "c015b"}
# detail photographs kept on their own (textured) ground but still brought to RATIO, like a KEEP_BACKGROUND cover
CHRONICLE_FIT = {"c006b", "c015b"}
# Group photographs used as article covers that are cut out like item covers: id -> folder
EXTRA_CUT_OUT = {"r016": "regalia"}   # c018c (back of t031) is cut out by hand onto a 3:2 canvas, see the site manual
# Convex objects whose mask loses a bite at the edge (dark leather read as ground): fill the mask to its convex hull and take the colour from the source.
CONVEX_FILL = {"c018c"}
# Cut-outs that drop a part close to the ground tone (white enamel): source-pixel seeds whose enclosed transparent
# region is filled back in. c016g: the upper arm of the Merite agricole star, enclosed by the suspension legs;
# c016d: the six arms of the same star seen from the front.
FILL_HOLE = {"c016g": [(1436, 1500)],
             "c016d": [(900, 1570), (640, 1700), (1180, 1710), (600, 2090), (1220, 2090), (900, 2250)]}


def source(folder, name):
    """An original lives in images/<folder>/; one withdrawn from the served tree lives in _archive/<folder>/ (not published by Pages)."""
    for base in ("images", "_archive"):
        p = os.path.join(ROOT, base, folder, f"{name}.jpg")
        if os.path.exists(p): return p
    return os.path.join(ROOT, "images", folder, f"{name}.jpg")


def items():
    src = open(os.path.join(ROOT, "assets/data.js"), encoding="utf-8").read()
    return re.findall(r'\{ id:"([rt]\d+)".*?image:"/images/([a-z]+)/\1(?:_standard)?\.jpg"', src)


def neutralize(rgb, alpha, strength):
    """Grey-world white balance on the object only, blended by `strength`."""
    a = np.asarray(rgb).astype(np.float32); m = np.asarray(alpha) > 128
    mean = a[m].mean(axis=0); gain = mean.mean() / np.maximum(mean, 1)
    gain = 1 + (gain - 1) * strength
    return Image.fromarray(np.clip(a * gain, 0, 255).astype(np.uint8))


def stretch(rgb, alpha):
    a = np.asarray(rgb).astype(np.float32); m = np.asarray(alpha) > 128
    if m.sum() < 100: return rgb
    lum = a.mean(axis=2)[m]
    lo, hi = min(np.percentile(lum, 0.5), 30), max(np.percentile(lum, 99.5), 225)
    return Image.fromarray(np.clip((a - lo) * (255.0 / max(hi - lo, 1)), 0, 255).astype(np.uint8))


def object_mask(im, session):
    """Binary mask of the main object, used only to decide where background can be added."""
    from rembg import remove
    a = np.asarray(remove(im, session=session, only_mask=True))
    return a > 128


def background_band(im, side, size):
    """A strip of pure background, made from the image's outermost rows/columns on `side`,
    stretched to `size` pixels and blurred so that no detail is invented."""
    w, h = im.size; n = max(6, int(0.03 * (h if side in ("top", "bottom") else w)))
    if side == "top": band = im.crop((0, 0, w, n)).resize((w, size), Image.LANCZOS)
    elif side == "bottom": band = im.crop((0, h - n, w, h)).resize((w, size), Image.LANCZOS)
    elif side == "left": band = im.crop((0, 0, n, h)).resize((size, h), Image.LANCZOS)
    else: band = im.crop((w - n, 0, w, h)).resize((size, h), Image.LANCZOS)
    return band.filter(ImageFilter.GaussianBlur(10))


def fit_ratio(im, mask, size=(W, H)):
    """Bring a photograph to RATIO without inventing content: first trim the long sides where
    the object leaves room, then add background on whichever side(s) the object does not touch."""
    im = im.convert("RGB"); w, h = im.size; r = RATIO
    if abs(w / h - r) <= RATIO_TOL * r: return im.resize(size, Image.LANCZOS)
    ys, xs = np.where(mask)
    if len(xs) == 0: x0, x1, y0, y1 = 0, w, 0, h
    else: x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    mx, my = int(0.04 * w), int(0.04 * h)
    if w / h > r:   # too wide: trim the sides, then add background above/below
        need_w = int(round(h * r)); min_w = min(w, (x1 - x0) + 2 * mx)
        new_w = max(need_w, min_w); cx = (x0 + x1) // 2
        left = min(max(0, cx - new_w // 2), w - new_w); im = im.crop((left, 0, left + new_w, h)); mask = mask[:, left:left + new_w]
        w = new_w; pad = int(round(w / r)) - h
        if pad > 0:
            top_free, bot_free = y0 > my, y1 < h - my
            pt = pad if top_free and not bot_free else 0 if bot_free and not top_free else pad // 2
            pb = pad - pt
            out = Image.new("RGB", (w, h + pad))
            if pt: out.paste(background_band(im, "top", pt), (0, 0))
            out.paste(im, (0, pt))
            if pb: out.paste(background_band(im, "bottom", pb), (0, pt + h))
            im = out
    else:           # too tall: trim top/bottom, then add background left/right
        need_h = int(round(w / r)); min_h = min(h, (y1 - y0) + 2 * my)
        new_h = max(need_h, min_h); cy = (y0 + y1) // 2
        top = min(max(0, cy - new_h // 2), h - new_h); im = im.crop((0, top, w, top + new_h)); mask = mask[top:top + new_h, :]
        h = new_h; pad = int(round(h * r)) - w
        if pad > 0:
            left_free, right_free = x0 > mx, x1 < w - mx
            pl = pad if left_free and not right_free else 0 if right_free and not left_free else pad // 2
            pr = pad - pl
            out = Image.new("RGB", (w + pad, h))
            if pl: out.paste(background_band(im, "left", pl), (0, 0))
            out.paste(im, (pl, 0))
            if pr: out.paste(background_band(im, "right", pr), (pl + w, 0))
            im = out
    return im.resize(size, Image.LANCZOS)


def clean_ground(im, thresh=58, min_obj=20000, sigma=50):
    """Dark-velvet photographs: inpaint lint outside the objects, then flatten the ground illumination (box rim, light patches)."""
    import cv2
    from scipy import ndimage
    a = np.asarray(im).copy(); hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    L = a.astype(int).mean(-1); sat = hsv[..., 1].astype(int)
    notvelvet = L > thresh
    lab, n = ndimage.label(notvelvet); idx = range(1, n + 1)
    sizes = ndimage.sum(notvelvet, lab, idx); sats = ndimage.mean(sat, lab, idx)
    border = np.zeros_like(notvelvet); border[:3, :] = border[-3:, :] = border[:, :3] = border[:, -3:] = True
    touches = ndimage.sum(border, lab, idx)
    obj = np.zeros_like(notvelvet); lint = np.zeros_like(notvelvet)
    for k, (sz, st_, tb) in enumerate(zip(sizes, sats, touches), 1):
        comp = lab == k
        if sz >= min_obj and st_ >= 40: obj |= comp          # ribbons with the medals hanging from them
        elif sz >= 4000 and tb == 0: obj |= comp              # a bright piece away from the frame edge (pin bar, medal)
        elif sz < 4000: lint |= comp                          # specks and fibres
    objp = ndimage.binary_dilation(obj, iterations=6)         # protects frayed ribbon threads
    fix = ndimage.binary_dilation(lint, iterations=3) & ~objp
    a = cv2.inpaint(a, fix.astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA)
    L2 = a.astype(float).mean(-1); bg = ~objp
    target = np.percentile(L2[bg], 35)
    base = cv2.GaussianBlur(np.where(bg, L2, target).astype(np.float32), (0, 0), sigma)
    gain = np.clip(target / np.maximum(base, 1), 0.25, 1.0)   # only ever darkens
    soft = cv2.GaussianBlur(bg.astype(np.float32), (0, 0), 4)
    gain = 1 - soft * (1 - gain)
    return Image.fromarray(np.clip(a.astype(float) * gain[..., None], 0, 255).astype(np.uint8))


def ground_swap(im, session):
    """Replace a dark velvet ground by SWAP_GROUND in place; the object keeps its position, size and framing."""
    from rembg import remove
    import cv2
    a = np.asarray(remove(im, session=session, only_mask=True, post_process_mask=True)).astype(np.float32) / 255
    rgb = np.asarray(im).astype(np.float32)
    keep = a * np.clip((rgb.mean(2) - 45) / 30, 0, 1)        # velvet showing through the openwork is ground too
    keep = cv2.GaussianBlur(keep, (0, 0), 1.0)[..., None]
    out = rgb * keep + np.array(SWAP_GROUND, np.float32) * (1 - keep)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def tone_match(im, target):
    """2026-12 (added). Scale the object's distance from SWAP_GROUND so that its mean lightness (pixels above 60) is target."""
    g0 = np.array(SWAP_GROUND, np.float32); a = np.asarray(im).astype(np.float32)
    lum = a.mean(2); obj = lum > 60
    if not obj.any(): return im
    out = g0 + (a - g0) * (target / lum[obj].mean())
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def is_plain_background(im, mask):
    """True when the outer 5% of the photograph, excluding the object, is close to one colour."""
    a = np.asarray(im.convert("RGB")).astype(np.float32); h, w = a.shape[:2]; n = max(4, int(0.05 * min(h, w)))
    border = np.zeros((h, w), bool); border[:n] = border[-n:] = True; border[:, :n] = border[:, -n:] = True
    sel = border & ~mask
    return sel.sum() > 0.6 * border.sum() and float(a[sel].std(axis=0).mean()) < 20


def drop_hanger(cut):
    """Clear the narrow rows above the shoulders (the hanger hook) from a garment's mask."""
    from scipy import ndimage
    a = np.asarray(cut).copy(); m = a[..., 3] > 128
    rows = np.where(m.any(axis=1))[0]
    if len(rows) == 0: return cut
    width = m.sum(axis=1).astype(np.float32); full = np.percentile(width[rows], 95)
    top = rows[0]
    while top < rows[-1] and width[top] < 0.35 * full: top += 1
    a[:top, :, 3] = 0
    # anything still floating above the garment (a hook crossing the collar) goes with it
    lab, n = ndimage.label(a[..., 3] > 128)
    if n > 1:
        keep = 1 + int(np.argmax(ndimage.sum(a[..., 3] > 128, lab, range(1, n + 1))))
        a[lab != keep, 3] = 0
    return Image.fromarray(a, "RGBA")


def drop_stand(cut):
    """Remove the pole and base under a dress form: everything below the pale form, in a central
    band, that is not the dark cloth of the garment."""
    import cv2
    from scipy import ndimage
    a = np.asarray(cut).copy(); rgb = np.ascontiguousarray(a[..., :3]); alpha = a[..., 3]; obj = alpha > 128
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV); s, v = hsv[..., 1], hsv[..., 2]
    pale = ndimage.binary_opening(obj & (v > 150) & (s < 70), iterations=2)
    lab, n = ndimage.label(pale)
    if n == 0: return cut
    sizes = ndimage.sum(pale, lab, range(1, n + 1)); form = np.isin(lab, 1 + np.where(sizes > 0.004 * obj.sum())[0])
    ys, xs = np.where(form)
    if len(ys) == 0: return cut
    bottom = ys.max(); cx = int(np.median(xs[ys > np.percentile(ys, 90)])); h, w = obj.shape
    band = np.zeros_like(obj); band[max(0, bottom - 10):, max(0, cx - int(0.18 * w)):min(w, cx + int(0.18 * w))] = True
    cloth = (v < 110) | ((s > 60) & (v < 150))
    stand = ndimage.binary_dilation(ndimage.binary_closing(obj & band & ~cloth & ~form, iterations=3), iterations=3)
    keep = obj & ~stand
    lab, n = ndimage.label(keep)
    if n: keep = lab == (1 + int(np.argmax(ndimage.sum(keep, lab, range(1, n + 1)))))
    a[..., 3] = cv2.GaussianBlur((alpha * keep).astype(np.uint8), (0, 0), 1.0)
    return Image.fromarray(a, "RGBA")


def cut_out(im, iid, session):
    from rembg import remove
    import cv2
    from scipy import ndimage
    cut = remove(im, session=session, post_process_mask=True)
    rgba = np.asarray(cut); rgb, a = rgba[..., :3], rgba[..., 3]
    if iid in STRIP_COLOUR:
        (h0, h1), smin, vmin = STRIP_COLOUR[iid]
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        keep = (a > 0) & ~((hsv[..., 0] >= h0) & (hsv[..., 0] <= h1) & (hsv[..., 1] > smin) & (hsv[..., 2] > vmin))
        keep = ndimage.binary_opening(keep, iterations=3)
        lab, n = ndimage.label(keep)
        if n: keep = lab == (1 + int(np.argmax(ndimage.sum(keep, lab, range(1, n + 1)))))
        keep = ndimage.binary_closing(ndimage.binary_fill_holes(keep), iterations=4)
        a = cv2.GaussianBlur((a * keep).astype(np.uint8), (0, 0), 1.2)
        cut = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    if iid in FILL_HOLE:
        lab, _ = ndimage.label(a < 128); src = np.asarray(im.convert("RGB"))
        for x, y in FILL_HOLE[iid]:
            hole = lab == lab[y, x]
            if hole.any() and not (hole[0].any() or hole[-1].any() or hole[:, 0].any() or hole[:, -1].any()):
                hole = ndimage.binary_dilation(hole, iterations=2)   # rembg blanks the colour it drops: restore it from the source
                a = np.where(hole, 255, a).astype(np.uint8); rgb = np.where(hole[..., None], src, rgb).astype(np.uint8)
        cut = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    if iid in CONVEX_FILL:
        hull = cv2.convexHull(cv2.findNonZero((a >= 128).astype(np.uint8)))
        full = np.zeros_like(a); cv2.fillConvexPoly(full, hull, 255)
        gap = (full > 0) & (a < 255); src = np.asarray(im.convert("RGB"))
        a = np.where(gap, 255, a).astype(np.uint8); rgb = np.where(gap[..., None], src, rgb).astype(np.uint8)
        cut = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    if iid in REMOVE_HANGER:
        cut = drop_hanger(cut)
    if iid in REMOVE_STAND:
        cut = drop_stand(cut)
    bbox = cut.getbbox()
    if not bbox: raise RuntimeError(f"{iid}: no object found")
    sub = cut.crop(bbox); alpha = sub.split()[3]
    rgb = sub.convert("RGB") if iid in KEEP_TONE else stretch(sub.convert("RGB"), alpha)
    if iid in NEUTRALIZE: rgb = neutralize(rgb, alpha, NEUTRALIZE[iid])
    if iid in LIFT: rgb = rgb.point(lambda v: int(round(255 * (v / 255) ** (1 / LIFT[iid]))))   # 2026-12 (added)
    out = Image.merge("RGBA", (*rgb.split(), alpha)); out.info["bbox"] = bbox   # 2026-12: bbox kept for compose_in_place
    return out


def cover_tone(sub, target):
    """2026-12 (added). Scale a cut object's colour so that its mean lightness is target (on a light ground)."""
    a = np.asarray(sub).astype(np.float32); obj = a[..., 3] > 128
    if not obj.any(): return sub
    a[..., :3] *= target / a[..., :3][obj].mean()
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA"); out.info["bbox"] = sub.info["bbox"]
    return out


def compose_in_place(sub, src_size, canvas_h):
    """2026-12 (added). Set a cut object back where it lay in a 3:4 photograph of src_size, on BG with the usual shadow."""
    cw, ch = int(round(canvas_h * RATIO)), canvas_h; k = ch / src_size[1]
    x0, y0 = sub.info["bbox"][:2]; x, y = int(round(x0 * k)), int(round(y0 * k))
    obj = sub.resize((max(1, int(round(sub.width * k))), max(1, int(round(sub.height * k)))), Image.LANCZOS)
    canvas = Image.new("RGBA", (cw, ch), BG + (255,)); s = ch / 1600
    shadow = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    shadow.paste(Image.new("RGBA", obj.size, (70, 55, 45, 70)), (x + int(6 * s), y + int(14 * s)), obj.split()[3])
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(22 * s)))
    canvas.alpha_composite(obj, (x, y))
    return canvas.convert("RGB")


def compose(sub, iid, canvas_h):
    """Place the cut object on a 3:4 canvas of the given height, filling FILL of it."""
    cw, ch = int(round(canvas_h * RATIO)), canvas_h
    scale = min(FILL * cw / sub.width, FILL * ch / sub.height)
    obj = sub.resize((max(1, int(sub.width * scale)), max(1, int(sub.height * scale))), Image.LANCZOS) if abs(scale - 1) > 1e-3 else sub
    x, y = (cw - obj.width) // 2, (ch - obj.height) // 2
    if iid in TOP_ALIGN: y = 0
    ground = BG_OVERRIDE.get(iid, BG)
    canvas = Image.new("RGBA", (cw, ch), ground + (255,))
    if sum(ground) > 300:   # a shadow only reads on a light ground
        k = canvas_h / 1600
        shadow = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        shadow.paste(Image.new("RGBA", obj.size, (70, 55, 45, 70)), (x + int(6 * k), y + int(14 * k)), obj.split()[3])
        canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(22 * k)))
    canvas.alpha_composite(obj, (x, y))
    return canvas.convert("RGB")


def large_height(obj_w, obj_h):
    """Canvas height at which the object is shown at its native size, within 1600..LARGE_H."""
    return int(min(LARGE_H, max(H, round(obj_h / FILL), round(obj_w / FILL / RATIO))))


def chronicle_images():
    src = open(os.path.join(ROOT, "assets/data.js"), encoding="utf-8").read()
    return sorted(set(re.findall(r'"/images/chronicles/(c\d+[a-z])(?:_standard)?\.jpg"', src)))   # 2026-12: gallery-only details too


def main(argv):
    force = "--force" in argv; wanted = [a for a in argv if not a.startswith("--")]
    session = None
    if "--chronicles" in argv:
        # detail photographs with a plain background are brought to RATIO as well
        from rembg import new_session; session = new_session(MODEL)
        for cid in chronicle_images():
            src = source("chronicles", cid); dst = os.path.join(OUT_ROOT, "images/chronicles", f"{cid}_standard.jpg")
            if not os.path.exists(src): continue
            if wanted and cid not in wanted: continue
            if os.path.exists(dst) and not force: continue
            im = ImageOps.exif_transpose(Image.open(src)).convert("RGB"); im.thumbnail((4096, 4096))
            if cid in CROP_TOP: im = im.crop((0, int(im.height * CROP_TOP[cid]), im.width, im.height))
            if im.width > im.height: continue                       # landscape close-ups stay as they are
            if cid in CHRONICLE_CUT_OUT:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if cid in KEEP_FRAME:   # 2026-12 (added)
                    sub = cut_out(im, cid, session)
                    if cid in COVER_TONE: sub = cover_tone(sub, COVER_TONE[cid])
                    compose_in_place(sub, im.size, H).save(dst, quality=88, optimize=True); print(f"{cid}: cut out in its own framing"); continue
                compose(cut_out(im, cid, session), cid, H).save(dst, quality=88, optimize=True); print(f"{cid}: cut out like its cover"); continue
            if cid in GROUND_SWAP: im = ground_swap(im, session)
            if cid in TONE_MATCH: im = tone_match(im, TONE_MATCH[cid])   # 2026-12 (added)
            if cid in CLEAN_GROUND: im = clean_ground(im)
            mask = object_mask(im, session)
            if cid not in CHRONICLE_FIT and not is_plain_background(im, mask): print(f"{cid}: textured background, left as it is"); continue
            os.makedirs(os.path.dirname(dst), exist_ok=True); fit_ratio(im, mask).save(dst, quality=88, optimize=True); print(f"{cid}: plain background, fitted to 3:4")
        for xid, folder in EXTRA_CUT_OUT.items():
            if wanted and xid not in wanted: continue
            src = source(folder, xid); dst = os.path.join(OUT_ROOT, "images", folder, f"{xid}_standard.jpg")
            if not os.path.exists(src) or (os.path.exists(dst) and not force): continue
            im = ImageOps.exif_transpose(Image.open(src)).convert("RGB"); im.thumbnail((4096, 4096))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            compose(cut_out(im, xid, session), xid, H).save(dst, quality=88, optimize=True); print(f"{xid}: cut out (article cover)")
        return
    for iid, folder in items():
        if wanted and iid not in wanted: continue
        src = source(folder, iid); dst = os.path.join(OUT_ROOT, "images", folder, f"{iid}_standard.jpg")
        if not os.path.exists(src): print(f"{iid}: original missing, skipped"); continue
        if os.path.exists(dst) and not force: continue
        im = ImageOps.exif_transpose(Image.open(src)).convert("RGB"); im.thumbnail((4096, 4096))   # full resolution
        if iid in WB_GAIN:   # 2026-12 (added)
            im = Image.fromarray(np.clip(np.asarray(im).astype(np.float32) * np.array(WB_GAIN[iid], np.float32), 0, 255).astype(np.uint8))
        if iid in COVER_CROP:   # 2026-12 (added)
            l, t, r, b = COVER_CROP[iid]; im = im.crop((int(l * im.width), int(t * im.height), int(r * im.width), int(b * im.height)))
        if session is None:
            from rembg import new_session; session = new_session(MODEL)
        large = dst.replace("_standard.jpg", "_large.jpg")
        if iid in KEEP_BACKGROUND:
            if iid in GROUND_SWAP: im = ground_swap(im, session)
            if iid in CLEAN_GROUND: im = clean_ground(im)
            mask = object_mask(im, session)
            out = fit_ratio(im, mask); how = "background kept, fitted to 3:4"
            lh = int(min(LARGE_H, max(H, im.height))); big = fit_ratio(im, mask, (int(round(lh * RATIO)), lh))
        else:
            sub = cut_out(im, iid, session); how = "cut out"
            out = compose(sub, iid, H); big = compose(sub, iid, large_height(sub.width, sub.height))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        out.save(dst, quality=88, optimize=True); big.save(large, quality=86, optimize=True)
        print(f"{iid}: {how} -> {os.path.relpath(dst, ROOT)}, large {big.size[0]}x{big.size[1]}")


if __name__ == "__main__":
    main(sys.argv[1:])
