"""The small pictures and the numerals' places of Hazway Neon, GT, Classic and Curve (hud/art/hazway_<name>.json).
    python3 tools/art/hazway_more.py      (after hazway_m.py, whose panel light the GT shares)"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hazway_m import tex, ROOT, F
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC = os.path.join(ROOT, 'tools', 'fonts-src'); OUT = os.path.join(ROOT, 'apps', 'hazway_cluster', 'hud', 'art')
def atlas(font, size, stroke, big=None):
    """96 x 44 cells: 0..160 mph, 0..320 km/h, 0..8 thousand"""
    S = 4; im = Image.new('L', (864 * S, 132 * S), 0); d = ImageDraw.Draw(im)
    for r, v in enumerate(([i * 20 for i in range(9)], [i * 40 for i in range(9)], range(9))):
        f = ImageFont.truetype(os.path.join(SRC, font), (big if r == 2 and big else size) * S)
        for i, t in enumerate(v):
            b = f.getbbox(str(t), anchor='ls', stroke_width=stroke); d.text(((48 + 96 * i) * S - (b[0] + b[2]) / 2, (22 + 44 * r) * S - (b[1] + b[3]) / 2), str(t), font=f, fill=255, anchor='ls', stroke_width=stroke, stroke_fill=255)
    return tex('u_num', np.asarray(im.resize((864, 132), Image.LANCZOS), F), 'r8')
def honey():
    """GT's left side panel: a chamfered plate of honeycomb mesh, lit along its edge. x 100..580, y 80..600, as hazway_m's wing"""
    PTS = [(640, 112), (262, 112), (168, 196), (112, 345), (168, 494), (262, 582), (640, 582)]; K = 3
    m = np.zeros((520 * K, 480 * K), np.uint8); cv2.fillPoly(m, [np.round((np.array(PTS) - (100, 80)) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    pad = np.pad(m, ((0, 0), (0, 200 * K)), mode='edge'); dt = cv2.distanceTransform((pad > 127).astype(np.uint8), cv2.DIST_L2, 5)[:, :480 * K] / K
    Y, X = np.mgrid[0:520 * K, 0:480 * K].astype(F); X = X / K + 100; Y = Y / K + 80; mk = m.astype(F) / 255
    # a hexagon grid: the distance to the nearest cell's edge
    h = 15.0; r = h * math.sqrt(3); best = np.full(X.shape, 1e9, F); bx = np.zeros_like(X); by = np.zeros_like(X)
    for ox, oy in ((0, 0), (r / 2, h * 1.5)):
        cx = np.round((X - ox) / r) * r + ox; cy = np.round((Y - oy) / (3 * h)) * 3 * h + oy; d = (X - cx) ** 2 + (Y - cy) ** 2; w = d < best; best[w] = d[w]; bx[w] = (X - cx)[w]; by[w] = (Y - cy)[w]
    e = r / 2 - np.maximum(np.abs(bx), np.abs(bx) * .5 + np.abs(by) * math.sqrt(3) / 2); wall = np.clip(1.5 - e, 0, 1); lipc = np.clip(1 - np.abs(e - 2.4) / 1.3, 0, 1) * np.clip(by / h, 0, 1)
    f = np.clip((560 - X) / 150, 0, 1) * mk; rim = np.exp(-dt / 40)
    L = f * ((.030 + .17 * rim) * wall + (.02 + .30 * rim) * lipc + (.008 + .05 * rim)) + np.clip(1.5 - np.abs(dt - 1.4), 0, 1) * mk * np.clip((600 - X) / 200, 0, 1) * (.25 + .75 * np.exp(-((Y - 345) / 170) ** 2)) + np.exp(-dt / 7) * mk * f * .16
    return tex('u_wing', np.sqrt(np.clip(cv2.resize(L, (480, 520), interpolation=cv2.INTER_AREA), 0, 1)) * 255, 'r8')
def save(n, t, **k):
    p = os.path.join(OUT, 'hazway_%s.json' % n); json.dump(dict({'textures': t}, **k), open(p, 'w'), separators=(',', ':'))
    print('%-8s %4d KB file, %4d KB sent' % (n, os.path.getsize(p) // 1024, sum(x['w'] * x['h'] * (1 if x['format'] == 'r8' else 4) for x in t) // 1024))
# Neon's outline (shaders_m.js NEON): the point at a length s from the first arc's start, and the way inwards
def neon(s):
    if s < 0: return (429.593 - s, 641), (0, -1)
    for c, r, a0, L in (((429.593, 160.993), 480.007, 1.5708, 210.604), ((321.029, 392.345), 224.449, 2.00955, 386.961), ((517.435, 524.421), 461.133, 3.7336, 395.82)):
        if s <= L: a = a0 + s / r; return (c[0] + r * math.cos(a), c[1] + r * math.sin(a)), (-math.cos(a), -math.sin(a))
        s -= L
    return (462.036 + .992757 * s, 66.627 - .120137 * s), (.120137, .992757)
def face():
    """the dials without marks: polished rings, satin faces, their shadows on the board. The brightness's square root."""
    out = np.zeros((596, 956), F)
    for cx, cy, half, R, ring, x0 in ((298, 298, 298, 252, 17, 0), (180, 180, 180, 140, 11, 596)):
        S = 3; Y, X = np.mgrid[0:half * 2 * S, 0:half * 2 * S].astype(F); x = (X + .5) / S - cx; y = (Y + .5) / S - cy; d = np.hypot(x, y); an = np.arctan2(-y, x)
        base = np.full(d.shape, .034, F) * (1 - np.clip(1 - (np.hypot(x, y - 12) - R) / 46, 0, 1) ** 2 * .9)
        t = np.clip((d - (R - ring)) / ring, 0, 1); w = lambda a: np.mod(a, 2 * np.pi)
        env = lambda a: np.clip(.24 + .55 * np.clip(np.sin(a), 0, 1) ** 1.5 + .60 * np.exp(-((w(a) - 2.2) / .26) ** 2) + .42 * np.exp(-((w(a) - 5.3) / .32) ** 2) + .22 * np.exp(-((w(a) - .7) / .18) ** 2) + .16 * np.exp(-((w(a) - 3.7) / .12) ** 2), 0, 1.2)
        rg = np.where(t > .62, env(an), np.where(t > .34, .30 + .70 * env(an + .25), env(an + np.pi) * .75)) * (.70 + .30 * np.sin(t * np.pi)); rg *= 1 - .5 * np.exp(-((t - .62) / .03) ** 2) - .4 * np.exp(-((t - .34) / .03) ** 2)
        f = np.clip(1 - (d / (R - ring)) ** 2 * .45 - y / R * .10, 0, 1.3); gr = 1 + .05 * np.sin(d * 2.4) + .07 * np.cos(an * 2 + .6) * np.exp(-((d / R - .5) / .35) ** 2)
        fc = f * gr * .148 * (.25 + .75 * np.clip((R - ring - d) / 14, 0, 1)) * (1 - .55 * np.clip(1 - (R - ring - d) / 40, 0, 1) * np.clip(.5 - y / R, 0, 1))
        fc *= np.where(d < R * .5, .74, 1); fc += np.exp(-((d - R * .50) / 1.2) ** 2) * (.5 + .5 * np.sin(an)) * .22 + np.exp(-((d - R * .50 + 3) / 1.2) ** 2) * (.5 - .5 * np.sin(an)) * .10
        k = np.clip((R - ring - d) * S + .5, 0, 1); m = np.clip((R - d) * S + .5, 0, 1); a = (fc * k + rg * .93 * (1 - k)) * m + base * (1 - m)
        out[:half * 2, x0:x0 + half * 2] = cv2.resize(a, (half * 2, half * 2), interpolation=cv2.INTER_AREA)
    return tex('u_face', np.sqrt(np.clip(out, 0, 1)) * 255 + np.random.default_rng(1).uniform(-.5, .5, out.shape), 'r8')
if __name__ == '__main__':
    A = atlas('Michroma-Regular.ttf', 28, 5, 31); np_ = []
    for i in range(9): p, n = neon(-22.407 + 1285.8 * i / 8); k = 60 if i in (0, 8) else 68; np_ += [round(p[0] + n[0] * k, 1), round(p[1] + n[1] * k, 1)]
    save('neon', [A], np=np_)
    save('gt', [honey(), A])
    save('classic', [face(), atlas('BarlowCondensed-Bold.ttf', 48, 0, 54)])
    cv = []
    for i in range(9): y = 604 - 484 * i / 8; cv += [round(960 - 846 * math.sqrt(1 - ((y - 352) / 530) ** 2) + 98, 1), round(y, 1)]
    save('curve', [A], np=cv)
