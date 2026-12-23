"""The Hazway apps' icons, 140 x 140 (the car's app list size), the Hazway H in each, doing what its app does:

    cluster  the H inside a rev counter
    ambient  the H with a ribbon of coloured light for its crossbar
    music    a record, and the H as a pair of notes
    arcade   the H on a game pad

    python3 tools/make_icon.py cluster|ambient|music|arcade|haztube out.png [size]
"""
import colorsys, math, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

S = 1120                     # drawn at 8x, scaled down
WHITE, BLUE, RED = (244, 246, 250), (41, 115, 224), (255, 48, 40)


def ground(top, foot):
    y = np.linspace(0, 1, S)[:, None, None]
    a = np.array(top) * (1 - y) + np.array(foot) * y
    return Image.fromarray(np.broadcast_to(a, (S, S, 3)).astype('uint8').copy())


def add(img, light, blur=0):
    return ImageChops.add(img, light.filter(ImageFilter.GaussianBlur(blur)) if blur else light)


def pol(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)


def h_parts(cx, cy, H):
    """The Hazway H (shaders.js hzdash): two uprights slanted by 0.2, a crossbar rising left to right between them."""
    sk, sw, gx = 0.2, H * 0.17, H * 0.46
    up = [[(cx + o - sw + H * sk, cy - H), (cx + o + sw + H * sk, cy - H), (cx + o + sw - H * sk, cy + H), (cx + o - sw - H * sk, cy + H)] for o in (-gx, gx)]
    hb, half, rise = H * 0.16, gx - sw, 0.16
    P = lambda x, y: (cx + x - y * sk, cy + y)
    return up, [P(-half, -hb + half * rise), P(half, -hb - half * rise), P(half, hb - half * rise), P(-half, hb + half * rise)]


def shadow(img, polys, blur=26, dy=14, a=150):
    m = Image.new('L', (S, S)); d = ImageDraw.Draw(m)
    for q in polys: d.polygon([(x, y + dy) for x, y in q], fill=a)
    img.paste((0, 0, 0), (0, 0), m.filter(ImageFilter.GaussianBlur(blur)))


def cluster():
    """The H inside a rev counter, the revs on their way to the red."""
    img = ground((22, 28, 40), (6, 8, 12))
    cx, cy, r, w = S / 2, S * 0.535, S * 0.415, 84
    a0, a1, red, at = 140, 400, 352, 322                       # the dial's sweep, where the red starts, the revs
    glow = Image.new('RGB', (S, S)); g = ImageDraw.Draw(glow)
    box = [cx - r, cy - r, cx + r, cy + r]
    g.arc(box, a0, at, fill=(20, 80, 190), width=100)
    img = add(img, glow, 46); d = ImageDraw.Draw(img)
    d.arc(box, a0, a1, fill=(52, 60, 76), width=w)
    d.arc(box, a0, at, fill=BLUE, width=w)
    d.arc(box, red, a1, fill=RED, width=w)
    for i in range(1, 8):                                      # cut into thousands
        a = a0 + (a1 - a0) * i / 8
        d.line([pol(cx, cy, r + 6, a), pol(cx, cy, r - w - 6, a)], fill=(12, 15, 22), width=17)
    d.line([pol(cx, cy, r + 16, at), pol(cx, cy, r - w - 62, at)], fill=WHITE, width=34)
    up, bar = h_parts(cx, cy, S * 0.205)
    for q in up: d.polygon(q, fill=WHITE)
    d.polygon(bar, fill=BLUE)
    return img


def ambient():
    """The H with a ribbon of coloured light for its crossbar."""
    img = ground((20, 16, 34), (6, 6, 14))
    def ribbon(width, k):
        im = Image.new('RGB', (S, S)); d = ImageDraw.Draw(im)
        for x in range(-60, S + 60, 3):
            t = x / S
            y = S * (0.5 + 0.15 * math.sin((t - 0.5) * 2 * math.pi * 0.95 + math.pi))
            c = colorsys.hsv_to_rgb((0.50 + 0.62 * t) % 1, 0.88, 1)
            d.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=tuple(int(v * 255 * k) for v in c))
        return im
    img = add(img, ribbon(320, 0.6), 110)
    up, _ = h_parts(S / 2, S / 2, S * 0.33)
    d = ImageDraw.Draw(img)
    d.polygon(up[0], fill=WHITE); d.polygon(up[1], fill=WHITE)
    # the light falls on the uprights where it passes, and runs in front of them
    m = Image.new('L', (S, S)); md = ImageDraw.Draw(m)
    for q in up: md.polygon(q, fill=235)
    lit = ribbon(330, 1.0).filter(ImageFilter.GaussianBlur(60))
    img.paste(ImageChops.multiply(img, ImageChops.lighter(lit, Image.new('RGB', (S, S), (238, 238, 246)))), (0, 0), m)
    img = add(img, ribbon(130, 0.55), 26)
    body = ribbon(92, 1.0); k = body.convert('L').point(lambda v: 255 if v > 8 else 0)
    img.paste(body, (0, 0), k.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(2)))
    core = ribbon(26, 1.0).convert('L').point(lambda v: 220 if v > 8 else 0).filter(ImageFilter.GaussianBlur(9))
    img.paste((255, 255, 255), (0, 0), core)
    return img


def music():
    """A record, and the H as a pair of notes: its uprights the stems, its crossbar the beam."""
    img = ground((44, 120, 230), (12, 48, 122))
    cx, cy, r = S * 0.5, S * 0.5, S * 0.44
    sh = Image.new('L', (S, S)); ImageDraw.Draw(sh).ellipse([cx - r, cy - r + 30, cx + r, cy + r + 30], fill=150)
    img.paste((2, 10, 34), (0, 0), sh.filter(ImageFilter.GaussianBlur(30)))
    d = ImageDraw.Draw(img, 'RGBA')
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(10, 12, 16, 255))
    li = Image.new('L', (S, S)); l = ImageDraw.Draw(li)        # light across the grooves
    for a in (215, 35): l.pieslice([cx - r, cy - r, cx + r, cy + r], a - 17, a + 17, fill=74)
    li = li.filter(ImageFilter.GaussianBlur(26)); m = Image.new('L', (S, S)); ImageDraw.Draw(m).ellipse([cx - r + 8, cy - r + 8, cx + r - 8, cy + r - 8], fill=255)
    img.paste((255, 255, 255), (0, 0), ImageChops.multiply(li, m))
    d = ImageDraw.Draw(img, 'RGBA')
    for k in (0.92, 0.84, 0.76): d.ellipse([cx - r * k, cy - r * k, cx + r * k, cy + r * k], outline=(255, 255, 255, 34), width=8)
    H = S * 0.235; hx, hy = cx + S * 0.035, cy - S * 0.03
    up, bar = h_parts(hx, hy, H)
    shadow(img, up)
    d = ImageDraw.Draw(img)
    for q in up: d.polygon(q, fill=WHITE)
    d.polygon(bar, fill=(70, 150, 255))
    for q in up:                                               # the note heads, at the foot of each stem
        x, y = q[2][0] - 84, q[2][1] - 6
        h = Image.new('L', (S, S)); ImageDraw.Draw(h).ellipse([x - 92, y - 64, x + 92, y + 64], fill=255)
        img.paste(WHITE, (0, 0), h.rotate(20, Image.BICUBIC, center=(x, y)))
    return img


def arcade():
    """The H on a game pad."""
    img = ground((120, 62, 214), (44, 20, 96))
    m = Image.new('L', (S, S)); d = ImageDraw.Draw(m)
    y0, y1 = S * 0.27, S * 0.70
    d.rounded_rectangle([S * 0.10, y0, S * 0.90, y1], radius=int(S * 0.2), fill=255)
    for x in (0.235, 0.765): d.ellipse([S * (x - 0.165), S * 0.45, S * (x + 0.165), S * 0.80], fill=255)
    d.polygon([(S * 0.33, S * 0.8), (S * 0.40, S * 0.66), (S * 0.60, S * 0.66), (S * 0.67, S * 0.8)], fill=0)
    m = m.filter(ImageFilter.GaussianBlur(12)).point(lambda v: 255 if v > 127 else 0).filter(ImageFilter.GaussianBlur(2))
    sh = Image.new('L', (S, S)); sh.paste(m.point(lambda v: v * 0.55), (0, 30)); img.paste((14, 4, 40), (0, 0), sh.filter(ImageFilter.GaussianBlur(30)))
    img.paste(ground((38, 42, 56), (14, 16, 24)), (0, 0), m); d = ImageDraw.Draw(img)
    cx, cy, a, b = S * 0.235, S * 0.475, S * 0.082, S * 0.028     # the cross
    d.rounded_rectangle([cx - a, cy - b, cx + a, cy + b], radius=14, fill=(200, 208, 222)); d.rounded_rectangle([cx - b, cy - a, cx + b, cy + a], radius=14, fill=(200, 208, 222))
    for dx, dy, c in ((0, -1, (255, 204, 0)), (1, 0, RED), (0, 1, (90, 214, 90)), (-1, 0, BLUE)):
        x, y, r = S * 0.765 + dx * S * 0.062, S * 0.475 + dy * S * 0.062, S * 0.034
        d.ellipse([x - r, y - r, x + r, y + r], fill=c)
    up, bar = h_parts(S * 0.5, S * 0.475, S * 0.155)
    for q in up: d.polygon(q, fill=WHITE)
    d.polygon(bar, fill=BLUE)
    return img


def haztube():
    """The H on a screen, a play triangle where its crossbar would be."""
    img = ground((226, 40, 48), (112, 8, 26))
    m = Image.new('L', (S, S)); ImageDraw.Draw(m).rounded_rectangle([S * 0.09, S * 0.17, S * 0.91, S * 0.77], radius=int(S * 0.055), fill=255)
    sh = Image.new('L', (S, S)); sh.paste(m.point(lambda v: v * 0.6), (0, 30)); img.paste((30, 0, 6), (0, 0), sh.filter(ImageFilter.GaussianBlur(30)))
    img.paste(ground((30, 34, 46), (10, 12, 18)), (0, 0), m); d = ImageDraw.Draw(img)
    d.rounded_rectangle([S * 0.36, S * 0.83, S * 0.64, S * 0.865], radius=18, fill=(255, 214, 214))
    cx, cy, H = S * 0.5, S * 0.47, S * 0.215
    sk, sw, gx = 0.2, H * 0.17, H * 0.74
    for o in (-gx, gx): d.polygon([(cx + o - sw + H * sk, cy - H), (cx + o + sw + H * sk, cy - H), (cx + o + sw - H * sk, cy + H), (cx + o - sw - H * sk, cy + H)], fill=WHITE)
    t = H * 0.42
    d.polygon([(cx - t * 0.72, cy - t), (cx + t * 1.0, cy), (cx - t * 0.72, cy + t)], fill=(74, 150, 255))
    return img


if __name__ == '__main__':
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 140
    {'cluster': cluster, 'ambient': ambient, 'music': music, 'arcade': arcade, 'haztube': haztube}[sys.argv[1]]().resize((n, n), Image.LANCZOS).save(sys.argv[2])
