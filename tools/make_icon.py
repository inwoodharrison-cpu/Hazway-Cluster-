"""The Hazway apps' icons, 140 x 140 (the car's app list size), each showing what its app does:

    cluster  a rev counter, its needle on the way to the red
    ambient  a ribbon of light running through the colours
    music    a record with a note on it

    python3 tools/make_icon.py cluster|ambient|music out.png [size]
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


def cluster():
    img = ground((22, 28, 40), (6, 8, 12))
    cx, cy, r = S / 2, S * 0.56, S * 0.385
    a0, a1, red, at = 150, 390, 345, 318                       # the dial's sweep, where the red starts, the needle
    glow = Image.new('RGB', (S, S)); g = ImageDraw.Draw(glow)
    g.arc([cx - r, cy - r, cx + r, cy + r], a0, at, fill=(20, 80, 190), width=90)
    img = add(img, glow, 46); d = ImageDraw.Draw(img)
    w = 74
    d.arc([cx - r, cy - r, cx + r, cy + r], a0, a1, fill=(52, 60, 76), width=w)
    d.arc([cx - r, cy - r, cx + r, cy + r], a0, at, fill=BLUE, width=w)
    d.arc([cx - r, cy - r, cx + r, cy + r], red, a1, fill=RED, width=w)
    for i in range(1, 8):                                      # cut into thousands
        a = a0 + (a1 - a0) * i / 8
        d.line([pol(cx, cy, r + 6, a), pol(cx, cy, r - w - 6, a)], fill=(12, 15, 22), width=16)
    tip, b1, b2 = pol(cx, cy, r - w - 34, at), pol(cx, cy, 44, at + 90), pol(cx, cy, 44, at - 90)
    d.polygon([tip, b1, b2], fill=WHITE)
    d.ellipse([cx - 66, cy - 66, cx + 66, cy + 66], fill=WHITE)
    d.ellipse([cx - 28, cy - 28, cx + 28, cy + 28], fill=(12, 15, 22))
    return img


def ambient():
    img = ground((20, 16, 34), (6, 6, 14))
    def ribbon(width, k, dy=0.0, phase=0.0):
        im = Image.new('RGB', (S, S)); d = ImageDraw.Draw(im)
        for x in range(-40, S + 40, 3):
            t = x / S
            y = S * (0.5 + dy + 0.2 * math.sin(t * 2 * math.pi * 0.92 + 0.35 + phase))
            c = colorsys.hsv_to_rgb((0.50 + 0.62 * t) % 1, 0.86, 1)
            h = width * (0.75 + 0.25 * math.sin(t * math.pi))
            d.ellipse([x - h / 2, y - h / 2, x + h / 2, y + h / 2], fill=tuple(int(v * 255 * k) for v in c))
        return im
    img = add(img, ribbon(300, 0.55), 110)
    img = add(img, ribbon(26, 0.55, -0.17, 0.25), 3)
    img = add(img, ribbon(26, 0.55, 0.17, -0.25), 3)
    img = add(img, ribbon(150, 0.7), 34)
    body = ribbon(112, 1.0)
    img = ImageChops.lighter(img, body.filter(ImageFilter.GaussianBlur(4)))
    core = ribbon(34, 1.0).convert('L').point(lambda v: 210 if v > 8 else 0).filter(ImageFilter.GaussianBlur(9))
    img.paste((255, 255, 255), (0, 0), core)
    return img


def music():
    img = ground((44, 120, 230), (12, 48, 122))
    cx, cy, r = S * 0.5, S * 0.5, S * 0.405
    sh = Image.new('L', (S, S)); ImageDraw.Draw(sh).ellipse([cx - r, cy - r + 34, cx + r, cy + r + 34], fill=150)
    img.paste((2, 10, 34), (0, 0), sh.filter(ImageFilter.GaussianBlur(34)))
    d = ImageDraw.Draw(img, 'RGBA')
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(10, 12, 16, 255))
    li = Image.new('L', (S, S)); l = ImageDraw.Draw(li)        # light across the grooves
    for a in (232, 52):
        l.pieslice([cx - r, cy - r, cx + r, cy + r], a - 17, a + 17, fill=74)
    li = li.filter(ImageFilter.GaussianBlur(26)); m = Image.new('L', (S, S)); ImageDraw.Draw(m).ellipse([cx - r + 8, cy - r + 8, cx + r - 8, cy + r - 8], fill=255)
    img.paste((255, 255, 255), (0, 0), ImageChops.multiply(li, m))
    d = ImageDraw.Draw(img, 'RGBA')
    for k in (0.9, 0.8, 0.7):
        d.ellipse([cx - r * k, cy - r * k, cx + r * k, cy + r * k], outline=(255, 255, 255, 34), width=8)
    # the note: two heads, two stems, a slanted beam
    x0, x1, yb, yt, sw, sl = S * 0.385, S * 0.625, S * 0.655, S * 0.315, 46, -46
    for x, dy in ((x0, 0), (x1, sl)):
        h = Image.new('L', (S, S)); ImageDraw.Draw(h).ellipse([x - 92, yb + dy - 66, x + 92, yb + dy + 66], fill=255)
        h = h.rotate(20, Image.BICUBIC, center=(x, yb + dy)); img.paste(WHITE, (0, 0), h)
        d.rectangle([x + 84 - sw, yt + dy + 30, x + 84, yb + dy], fill=WHITE + (255,))
    xa, xb = x0 + 84 - sw, x1 + 84
    d.polygon([(xa, yt), (xb, yt + sl - 6), (xb, yt + sl + 96), (xa, yt + 102)], fill=WHITE + (255,))
    return img


if __name__ == '__main__':
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 140
    {'cluster': cluster, 'ambient': ambient, 'music': music}[sys.argv[1]]().resize((n, n), Image.LANCZOS).save(sys.argv[2])
