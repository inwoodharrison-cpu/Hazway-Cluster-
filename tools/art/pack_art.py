"""Pack the art designs' pictures for the car: apps/hazway_cluster/hud/art/<name>.json (shared/shaders_art.js reads them).

    python3 tools/art/pack_art.py <folder with the rendered PNGs>

A full-colour picture goes as its brightness (R8, full size) and its colour (a small RGBA): 1.6 MB instead of 5 on the
display's slow link, with every edge sharp. The renders come from the other scripts here (Blender's bpy, cairo, numpy).
"""
import base64, json, os, sys, zlib
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'apps', 'hazway_cluster', 'hud', 'art'); FONTS = os.path.join(ROOT, 'tools', 'fonts-src')
load = lambda n: np.asarray(Image.open(os.path.join(SRC, n)).convert('RGB'), np.float32) / 255

def tex(name, a, fmt, sampling='bilinear'):
    return {'name': name, 'format': fmt, 'w': a.shape[1], 'h': a.shape[0], 'sampling': sampling, 'z': base64.b64encode(zlib.compress(a.astype(np.uint8).tobytes(), 9)).decode()}

def split(rgb, small):
    w, h = small; big = (rgb.shape[1], rgb.shape[0]); lum = rgb.max(2, keepdims=True)
    num = cv2.resize(rgb * lum, small, interpolation=cv2.INTER_AREA); den = cv2.resize(lum * lum, small, interpolation=cv2.INTER_AREA)[..., None] + 1e-5
    c = num / den; c = np.clip(c / np.maximum(c.max(2, keepdims=True), 1e-4), 0, 1)
    C = cv2.resize(c.astype(np.float32), big, interpolation=cv2.INTER_LINEAR)
    L = np.clip((rgb * C).sum(2) / np.maximum((C * C).sum(2), 1e-4), 0, 1)       # the brightness that fits this colour best
    L = np.clip(L * 255 + np.random.default_rng(1).random(L.shape) , 0, 255)       # half a step of noise: no banding
    return [tex('u_luma', L, 'r8'), tex('u_chroma', np.dstack([c * 255 + 0.5, np.full((h, w), 255.0)]), 'rgba8')]

def save(name, textures):
    p = os.path.join(OUT, name + '.json'); json.dump({'textures': textures}, open(p, 'w'), separators=(',', ':'))
    print('%-18s %4d KB file, %4d KB sent' % (name, os.path.getsize(p) // 1024, sum(t['w'] * t['h'] * (1 if t['format'] == 'r8' else 4) for t in textures) // 1024))

def grade(a, foot=30):
    a = np.clip(a, 0, 1); a[-foot:] *= np.linspace(1, 0.55, foot)[:, None, None]; return a

def tapes():
    """the Viper's sliding scales: speed left (a number every 10), revs right (hundreds, every 500 rpm), 60 px a step"""
    im = Image.new('L', (256, 2048), 0); d = ImageDraw.Draw(im); f = ImageFont.truetype(os.path.join(FONTS, 'B612Mono-Bold.ttf'), 25)
    for k in range(34):
        y = 1990 - 60 * k; d.rectangle([104, y - 1, 127, y + 1], fill=255); d.text((94, y), str(k * 10), font=f, fill=235, anchor='rm')
        if k < 33: d.rectangle([115, y - 31, 127, y - 30], fill=190)
    for k in range(17):
        y = 1990 - 60 * k; d.rectangle([128, y - 1, 152, y + 1], fill=255); d.text((164, y), str(k * 5), font=f, fill=235, anchor='lm')
        if k < 16: d.rectangle([128, y - 31, 140, y - 30], fill=190)
    return np.asarray(im, np.float32)

def viper():
    t = load('viper_terrain.png').mean(2); h, w = t.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.clip((t - 0.12) / 0.70, 0, 1) ** 0.85; t = cv2.createCLAHE(2.2, (12, 5)).apply((t * 255).astype(np.uint8)).astype(np.float32) / 255
    t = 0.17 + 0.83 * t      # shadows an image intensifier still sees into
    sky = load('viper_terrain.png').mean(2); s0 = sky[5, 5]; mask = (abs(sky - s0) < 0.012).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); n, lab = cv2.connectedComponents(mask); mask = cv2.GaussianBlur((lab == lab[5, 5]).astype(np.float32), (0, 0), 1)
    r = np.random.default_rng(6); air = 0.17 + 0.30 * np.exp(-((yy - 330) / 150) ** 2)
    clouds = sum(cv2.resize(r.random((2 * 2 ** k + 2, 5 * 2 ** k + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) / 2 ** k for k in range(6)) / 2
    air += np.clip(clouds - 0.52, 0, 1) * 0.55
    for _ in range(260): x, y = int(r.integers(0, w)), int(r.integers(0, 260)); air[y, x] += r.uniform(0.3, 0.9)
    out = t * 0.95 * (1 - mask) + air * mask
    # the canopy's bows, out of focus, with a lit edge
    for sx in (-1, 1):
        d = (xx - w / 2) * sx - (820 + 0.00036 * (yy - 700) ** 2 * 0.62); out *= 1 - 0.93 * np.clip((d + 6) / 14, 0, 1) * np.clip((74 - d) / 14, 0, 1); out += 0.32 * np.exp(-((d + 4) / 3.2) ** 2)
    return np.clip(out, 0, 1) * 255

def arcade():
    a = np.asarray(Image.open(os.path.join(SRC, 'arcade.png')).convert('RGBA')).copy()
    for x0, y0, x1, y1 in ((30, 16, 98, 38), (222, 16, 290, 38), (12, 84, 88, 107), (232, 84, 308, 107)):
        a[y0:y1, x0:x1] = (255, 240, 206, 225); a[y0 + 1:y1 - 1, x0 + 1:x1 - 1] = (11, 25, 40, 225); a[y0 + 1, x0 + 1:x1 - 1] = (30, 62, 84, 225)
        a[y1:y1 + 1, x0 + 1:x1 + 1] = (6, 14, 24, 225); a[y0 + 1:y1 + 1, x1:x1 + 1] = (6, 14, 24, 225)
        for cx, cy in ((x0, y0), (x1 - 1, y0), (x0, y1 - 1)): a[cy, cx] = (6, 14, 24, 225)
    return a

os.makedirs(OUT, exist_ok=True)
for u in ('us', 'metric'):
    if os.path.exists(os.path.join(SRC, 'tourbillon_%s.png' % u)): save('tourbillon_' + u, split(grade(load('tourbillon_%s.png' % u)), (480, 165)))
save('turbine', split(grade(load('turbine.png') ** 1.08), (480, 165)))
save('viper', [tex('u_luma', viper(), 'r8'), tex('u_tape', tapes(), 'r8')])
save('touge', split(grade(load('touge.png'), 12), (640, 220)) + [tex('u_brush', np.asarray(Image.open(os.path.join(SRC, 'touge_brush.png')), np.float32), 'r8')])
save('arcade', [tex('u_luma', arcade(), 'rgba8', 'nearest')])
