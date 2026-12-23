#!/usr/bin/env python3
"""Hazway Arcade's pictures: Kenney's Racing Pack, Space Shooter Redux and Puzzle Pack (CC0, kenney.nl), turned to face
the way they go and packed into apps/hazway_arcade/sprites.js.    python3 tools/bake_arcade.py <folder with the packs>"""
import base64, colorsys, json, os, sys, zlib
import numpy as np
from PIL import Image
K, R = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAR, OBJ, SP, PZ = 'kenney_racingpack_updated/PNG/Cars/', 'kenney_racingpack_updated/PNG/Objects/', 'spaceshooter/PNG/', 'puzzlepack/png/'
S = {}
def put(name, f, k=1.0, rot=0, blue=False):
    im = Image.open(os.path.join(K, f)).convert('RGBA')
    if blue:                                             # Portimao Blue
        a = np.asarray(im).astype(float) / 255; h = a.copy()
        for y in range(a.shape[0]):
            for x in range(a.shape[1]):
                H, s, v = colorsys.rgb_to_hsv(*a[y, x, :3])
                if s > 0.3: h[y, x, :3] = colorsys.hsv_to_rgb(0.597, min(1, s * 1.08), v * 0.98)
        im = Image.fromarray((h * 255).round().astype('uint8'), 'RGBA')
    big = im.resize((im.width * 3, im.height * 3), Image.LANCZOS).rotate(rot, Image.BICUBIC, expand=True) if rot % 90 else im.rotate(rot, expand=True)
    n = 3 if rot % 90 else 1
    im = big.resize((max(1, round(big.width / n * k)), max(1, round(big.height / n * k))), Image.LANCZOS)
    a = np.asarray(im).copy(); a[a[..., 3] == 0] = 0
    S[name] = [im.width, im.height, base64.b64encode(zlib.compress(a.tobytes(), 9)).decode()]
for i, a in enumerate((12, 6, 0, -6, -12)): put('me%d' % i, CAR + 'car_blue_5.png', 0.86, -90 + a, True)
for n, f in (('red', 'car_red_3'), ('black', 'car_black_3'), ('taxi', 'car_yellow_1'), ('green', 'car_green_5'), ('truck', 'car_black_4'), ('van', 'car_red_4')): put(n, CAR + f + '.png', 0.86, -90)
for n, f, k in (('tree', 'tree_large', 0.62), ('bush', 'tree_small', 0.55), ('rock', 'rock1', 0.6), ('barrier', 'barrier_white', 0.8), ('cone', 'cone_straight', 0.8)): put(n, OBJ + f + '.png', k)
put('ship', SP + 'playerShip2_blue.png', 0.72, -90)
put('flame', SP + 'Effects/fire05.png', 1.1, -90)
for n, f, k in (('foe1', 'Enemies/enemyRed1', 0.7), ('foe2', 'Enemies/enemyBlack2', 0.7), ('foe3', 'Enemies/enemyGreen5', 0.75)): put(n, SP + f + '.png', k, -90)
for n, f, k in (('met1', 'Meteors/meteorBrown_big1', 0.95), ('met2', 'Meteors/meteorGrey_big3', 0.9), ('met3', 'Meteors/meteorBrown_med1', 1), ('met4', 'Meteors/meteorGrey_small1', 1)): put(n, SP + f + '.png', k)
put('shot', SP + 'Lasers/laserBlue01.png', 0.8, -90); put('hit', SP + 'Lasers/laserRed01.png', 0.7, -90)
put('shield', SP + 'Effects/shield1.png', 0.85, -90)
put('pstar', SP + 'Power-ups/star_gold.png', 1.25); put('pbolt', SP + 'Power-ups/bolt_gold.png', 1.35); put('pshield', SP + 'Power-ups/shield_gold.png', 1.25)
for n, c in (('B', 'blue'), ('W', 'grey'), ('R', 'red'), ('Y', 'yellow'), ('G', 'green'), ('P', 'purple')): put('br' + n, PZ + 'element_%s_rectangle_glossy.png' % c, 1.42)
put('paddle', PZ + 'paddleBlu.png', 1.7); put('ball', PZ + 'ballGrey.png', 1.15)
p = os.path.join(R, 'apps/hazway_arcade/sprites.js')
open(p, 'w').write("'use strict';\n// Kenney (kenney.nl), CC0; made by tools/bake_arcade.py: name: [width, height, RGBA deflated]\nmodule.exports = " + json.dumps(S, separators=(',', ':')).replace('],', '],\n') + ';\n')
print(len(S), 'pictures', os.path.getsize(p) // 1024, 'KB', {k: v[:2] for k, v in S.items()})
