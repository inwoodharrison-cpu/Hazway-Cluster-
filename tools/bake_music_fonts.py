#!/usr/bin/env python3
"""Saira (OFL, tools/fonts-src) baked for Hazway Music, in the kit's glyph format: apps/hazway_music/musicfonts.js."""
import base64, json, os, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(R, 'tools/fonts-src/Saira[wdth,wght].ttf')
CHARS = ''.join(chr(c) for c in range(32, 127)) + '\u00b7'
FAM = {'mtitle': (96, 700, [24, 34, 48, 66, 104]), 'mtext': (92, 500, [20, 26, 34, 46])}
out = {}
for name, (wdth, wght, sizes) in FAM.items():
    L = []
    for size in sizes:
        f = ImageFont.truetype(SRC, size)
        ax = [a['name'].decode() if isinstance(a['name'], bytes) else a['name'] for a in f.get_variation_axes()]
        f.set_variation_by_axes([wght if 'eight' in a else wdth for a in ax])
        W, x, y, rowh, G, put = 1024, 1, 1, 0, {}, []
        for ch in CHARS:
            b = f.getbbox(ch, anchor='ls'); adv = f.getlength(ch); w, h = b[2] - b[0], b[3] - b[1]
            if w <= 0 or h <= 0 or ch == ' ':
                G[ord(ch)] = [0, 0, 0, 0, 0, 0, round(adv, 2)]; continue
            w += 2; h += 2
            if x + w + 1 > W: x, y, rowh = 1, y + rowh + 1, 0
            put.append((ch, x, y, b)); G[ord(ch)] = [x, y, w, h, b[0] - 1, b[1] - 1, round(adv, 2)]
            x += w + 1; rowh = max(rowh, h)
        H = y + rowh + 1; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
        for ch, px, py, b in put: d.text((px + 1 - b[0], py + 1 - b[1]), ch, font=f, fill=255, anchor='ls')
        a, de = f.getmetrics()
        L.append({'size': size, 'ascent': a, 'descent': de, 'atlasW': W, 'atlasH': H, 'glyphs': G, 'alpha': base64.b64encode(zlib.compress(np.asarray(im).tobytes(), 9)).decode()})
    out[name] = {'family': name, 'source': 'Saira (OFL-1.1)', 'cacheKey': 'saira1', 'sizes': L}
p = os.path.join(R, 'apps/hazway_music/musicfonts.js')
open(p, 'w').write("'use strict';\n// Saira, SIL Open Font License 1.1 (NOTICE); made by tools/bake_music_fonts.py\nmodule.exports = " + json.dumps(out, separators=(',', ':')) + ';\n')
print(p, os.path.getsize(p))
