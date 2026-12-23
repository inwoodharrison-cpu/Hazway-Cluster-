"""Hazway M's pictures for the car: apps/hazway_cluster/hud/art/hazway_m.json (shared/shaders_m.js reads them).

    python3 tools/art/hazway_m.py

Only what doesn't move is a picture (about 0.5 MB, sent once): the light on the side panels, the two small dials and the
car. The rev brackets, needles, marks and the map's window are drawn by the shader. The brackets' shape follows the
measurements in markwwd/BMW-Apps docs/DESIGN.md (MIT), taken from photos of the G80 M3's M view; no BMW artwork is used.
"""
import base64, json, math, os, zlib
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = np.float32; S = 4

def smooth(p, n=40):
    P = np.array([p[0]] + p + [p[-1]], float); o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n; o.append(tuple(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)))
    return o + [tuple(P[-2])]

def tex(name, a, fmt):
    a = np.clip(a + .5, 0, 255).astype(np.uint8)
    return {'name': name, 'format': fmt, 'w': a.shape[1], 'h': a.shape[0], 'sampling': 'bilinear', 'z': base64.b64encode(zlib.compress(a.tobytes(), 9)).decode()}

def poly(shape, pts, x0, y0, k):
    m = np.zeros(shape, np.uint8); cv2.fillPoly(m, [np.round((np.array(pts) - (x0, y0)) * k * 16 - 8).astype(np.int32)], 255, cv2.LINE_AA, 4); return m

# the left side panel (the right one is its mirror): R8, x 100..580, y 80..600. The shader tints it.
WX, WY, WW, WH = 100, 80, 480, 520
WING = smooth([(566, 92), (400, 112), (250, 164), (152, 248), (112, 335), (148, 442), (226, 532), (276, 566), (340, 579), (440, 580), (566, 580)], 60)
def wing():
    m = poly((WH * 2, WW * 2), WING, WX, WY, 2); dt = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 5) / 2
    dt = cv2.resize(dt, (WW, WH), interpolation=cv2.INTER_AREA); mk = cv2.resize(m, (WW, WH), interpolation=cv2.INTER_AREA).astype(F) / 255
    Y, X = np.mgrid[0:WH, 0:WW].astype(F); X += WX + .5; Y += WY + .5
    ci = (X // 6 + Y // 6).astype(int) % 4; tx = (X % 6) / 6; ty = (Y % 6) / 6
    weave = np.where(ci < 2, .5 + .5 * np.sin(tx * np.pi), .35 + .3 * np.sin(ty * np.pi))
    f = np.clip((548 - X) / 190, 0, 1) ** 1.2 * mk; rim = np.exp(-dt / 34) * np.clip((536 - X) / 120, 0, 1); fall = np.exp(-((Y - 335) / 190) ** 2) * np.clip((520 - X) / 260, 0, 1)
    edge = np.clip(1.4 - np.abs(dt - 1.2), 0, 1) * mk * np.clip((530 - X) / 170, 0, 1)
    L = f * (.055 + .30 * rim ** 1.5) * (.55 + .45 * weave) + edge * (.12 + .88 * fall) + np.exp(-dt / 7) * (mk > .5) * fall * .2
    return tex('u_wing', np.sqrt(np.clip(L, 0, 1)) * 255, 'r8')          # its square root: fine steps in the dark parts

# one small dial (x 40..300, y 420..660) and the car: RGBA8. R the line and its marks, G how far round (0..1 by angle),
# B the light under the line.
DX, DY, DW, DH = 40, 420, 260, 240; GC = (255, 474)
DIAL = np.array(smooth([(192, 640), (138, 628), (92, 574), (64, 508), (68, 462), (98, 442)], 60))
def dial():
    Y, X = np.mgrid[0:DH, 0:DW].astype(F); X += DX + .5; Y += DY + .5
    d = np.full(X.shape, 1e9, F)
    for a, b in zip(DIAL[:-1:3], DIAL[3::3]):
        v = b - a; t = np.clip(((X - a[0]) * v[0] + (Y - a[1]) * v[1]) / (v @ v), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - t * v[0], Y - a[1] - t * v[1]))
    n = len(DIAL) - 1; th = np.unwrap(np.arctan2(DIAL[:, 1] - GC[1], DIAL[:, 0] - GC[0])); order = np.argsort(th); ang = np.arctan2(Y - GC[1], X - GC[0])
    lo, hi = th.min(), th.max(); ang = np.where(ang < lo - .5, ang + 2 * np.pi, ang); T = np.interp(ang, th[order], (np.arange(n + 1) / n)[order]); inside = (ang > lo) & (ang < hi)
    rr = np.interp(ang, th[order], np.hypot(DIAL[:, 0] - GC[0], DIAL[:, 1] - GC[1])[order]); inn = inside & (np.hypot(X - GC[0], Y - GC[1]) < rr)
    line = np.clip(1.6 - d + .5, 0, 1); marks = np.zeros((DH * S, DW * S), np.uint8)
    for f in (0, .25, .5, .75, 1):
        p = DIAL[int(f * n)]; k = .115 if f in (0, .5, 1) else .07; q = p + (np.array(GC) - p) * k
        cv2.line(marks, tuple(np.round((p - (DX, DY)) * S * 16).astype(int)), tuple(np.round((q - (DX, DY)) * S * 16).astype(int)), 255, int(2.8 * S), cv2.LINE_AA, 4)
    marks = cv2.resize(marks, (DW, DH), interpolation=cv2.INTER_AREA)
    return np.dstack([np.maximum(line * 255, marks), T * 255, np.where(inn, np.exp(-d / 30), 0) * 255, np.full(d.shape, 255, F)])

CX, CY = 340, 338; CW, CH = 100, 200       # the car, x 290..390, y 238..438
def car():
    k = 176 / 150; im = Image.new('RGBA', (CW * S, CH * S), (40, 90, 190, 0)); d = ImageDraw.Draw(im); O = (CW / 2, CH / 2)
    P = lambda pts, c: d.polygon([((O[0] + x * k) * S, (O[1] + y * k) * S) for x, y in pts], fill=c)
    H = lambda pts, c: P([(x, y) for x, y in smooth(pts, 12)] + [(-x, y) for x, y in smooth(pts, 12)[::-1]], c)
    for sx in (-1, 1):
        for y in (-46, 46): x = O[0] + sx * 31 * k; y = O[1] + (y - 13) * k; d.rounded_rectangle([(x - 5) * S, y * S, (x + 5) * S, (y + 30) * S], 3 * S, fill=(96, 104, 118, 255))
    H([(0, -75), (14, -74), (26, -67), (31, -52), (31, -20), (30, 10), (31, 44), (30, 62), (24, 72), (12, 75), (0, 75)], (16, 44, 110, 255))
    H([(0, -72), (12, -71), (23, -64), (27.5, -50), (27.5, -20), (27, 10), (27.5, 44), (26.5, 60), (21, 69), (10, 72), (0, 72)], (42, 100, 210, 255))
    H([(0, -66), (9, -65), (15, -58), (17, -40), (15, -30), (0, -31)], (56, 118, 226, 255))
    H([(0, -26), (14, -25), (23, -20), (24, -16), (20, -3), (10, -5), (0, -6)], (16, 20, 28, 255)); H([(0, 52), (12, 51), (21, 47), (22, 43), (18, 31), (9, 33), (0, 33)], (16, 20, 28, 255))
    H([(0, -4), (9, -3), (18, -1), (20.5, 4), (20, 24), (17, 30), (9, 31), (0, 31)], (62, 126, 232, 255))
    for sx in (-1, 1):
        q = lambda pts: [(sx * x, y) for x, y in pts]
        P(q([(25, -12), (26.5, -6), (26.2, 12), (22.5, 11), (21.5, 0)]), (16, 20, 28, 255)); P(q([(26.2, 15), (26.3, 36), (20.5, 29), (22, 14)]), (16, 20, 28, 255))
        P(q([(30, -15), (38, -12), (38, -7), (30, -8)]), (14, 16, 22, 255)); P(q([(14, -72), (24, -66), (27, -57), (18, -66)]), (240, 246, 255, 255)); P(q([(13, 72), (23, 68), (26, 60), (18, 68)]), (255, 52, 44, 255))
    a = np.asarray(im).astype(F); al = cv2.resize(a[..., 3], (CW, CH), interpolation=cv2.INTER_AREA); rgb = cv2.resize(a[..., :3] * a[..., 3:] / 255, (CW, CH), interpolation=cv2.INTER_AREA)
    return np.dstack([rgb, al])                                          # premultiplied

def numerals():
    """0 2 4 6 8 in 64 px cells"""
    im = Image.new('L', (320 * S, 64 * S), 0); d = ImageDraw.Draw(im); f = ImageFont.truetype(os.path.join(ROOT, 'tools', 'fonts-src', 'Michroma-Regular.ttf'), 34 * S)
    for i, t in enumerate('02468'): b = f.getbbox(t, anchor='ls'); d.text(((32 + 64 * i) * S - (b[0] + b[2]) / 2, 32 * S - (b[1] + b[3]) / 2), t, font=f, fill=255, anchor='ls', stroke_width=5, stroke_fill=255)
    return np.asarray(im.resize((320, 64), Image.LANCZOS), F)

def main():
    sp = np.zeros((DH, DW + CW, 4), F); sp[:, :DW] = dial(); sp[:CH, DW:] = car()
    out = [wing(), tex('u_sprite', sp, 'rgba8'), tex('u_num', numerals(), 'r8')]; p = os.path.join(ROOT, 'apps', 'hazway_cluster', 'hud', 'art', 'hazway_m.json')
    os.makedirs(os.path.dirname(p), exist_ok=True); n = len(DIAL) - 1; at = [[round(float(v), 1) for v in DIAL[int(round(i / 40 * n))]] for i in range(41)]
    json.dump({'textures': out, 'dial': at}, open(p, 'w'), separators=(',', ':'))
    print('%d KB file, %d KB sent' % (os.path.getsize(p) // 1024, sum(t['w'] * t['h'] * (1 if t['format'] == 'r8' else 4) for t in out) // 1024))
if __name__ == '__main__': main()
