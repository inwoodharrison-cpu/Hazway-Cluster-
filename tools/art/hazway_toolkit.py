"""Hazway Toolkit's pictures for the car: apps/hazway_cluster/hud/art/hazway_toolkit.json (shared/shaders_m.js TOOLKIT reads them).

    HI=1 CLIP=1 C=yellow python3 tools/art/toolkit/scene.py     (Blender's bpy: renders tk/*.npy, linear light)
    python3 tools/art/hazway_toolkit.py <folder tk>

The tray is modelled in 3D and rendered in separate pieces, each only once: the metal with nothing coloured (u_tray), what
takes the theme's colour (u_acc, half size), and the parts that move (u_parts). The shader puts them together, so every
colour comes from one set, and the wheels, ball, plunger, fuel and rev lights are live. All R8, square roots of the light.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hazway_m import tex, ROOT
import cv2, numpy as np
D = sys.argv[1]; F = np.float32; L = lambda n: np.load(os.path.join(D, n + '.npy')).astype(F); rng = np.random.default_rng(3)
g = lambda a: a @ np.array([.2126, .7152, .0722][::-1], F)          # b, g, r
enc = lambda a, k: np.sqrt(np.clip(a / k, 0, 1)) * 255 + rng.uniform(-.5, .5, a.shape)
N, W = L('N'), L('W'); X0, Y0, X1, Y1 = 108, 88, 1812, 640
tray = g(N)[Y0:Y1, X0:X1]; acc = np.maximum(g(W) - g(N), 0); acc *= np.clip((acc - .004) / .03, 0, 1)
m = np.zeros_like(acc)                                              # only the lights, the glasses' caps and the axles take the colour
for x0, y0, x1, y1 in ((270, 128, 1650, 200), (500, 222, 645, 566), (1262, 222, 1408, 566), (1560, 282, 1640, 345), (1555, 460, 1640, 520)): m[y0:y1, x0:x1] = 1
acc = cv2.GaussianBlur(m, (0, 0), 2) * acc
P = np.zeros((532, 704), F); put = lambda a, x, y: P.__setitem__((slice(y, y + a.shape[0]), slice(x, x + a.shape[1])), a)
lit = enc(np.maximum(g(L('lit')) - g(N), 0), 8.0); put(lit[118:210, 260:962], 0, 0); put(lit[118:210, 958:1660], 0, 92)      # the lit row, in two halves
f0, f1 = g(L('full0_b')), g(L('full1_b')); put(enc(f0, 1.5)[220:565, 513:629], 0, 186); put(enc(np.maximum(f1 - f0, 0), 2.0)[220:565, 513:629], 117, 186)
fu = L('full0_f')[220:565, 1278:1394]; mid = fu[150:200, 60:70].reshape(-1, 3).mean(0); print('petrol, linear b g r', mid); put(enc(np.maximum(fu[..., 2] - N[220:565, 1278:1394, 2], 0), 1.5), 234, 186)
put(enc(g(L('mid_b')), 1.5)[358:404, 513:629], 351, 186)
# the ball: its own light inside its edge; outside, how much it darkens or lights the dish round it
b = g(L('ball')); n = g(N); cy, cx = 397, 341; R = 80; yy, xx = np.mgrid[-R:R, -R:R].astype(F); r = np.hypot(xx, yy)
q = b[cy - R:cy + R, cx - R:cx + R]; ratio = cv2.GaussianBlur(q / np.maximum(n[cy - R:cy + R, cx - R:cx + R], .01), (0, 0), 1.5); fade = np.clip((R - 2 - r) / 24, 0, 1); ratio = 1 + (ratio - 1) * fade
put(np.where(r < 27, enc(q, 1.5), np.clip(ratio / 2, 0, 1) * 255), 351, 234)
put(cv2.resize(enc(g(L('drum')), .5)[205:591, 1420:1800], (190, 193), interpolation=cv2.INTER_AREA), 512, 186)
# one pitch of tread: across, from the tyre's middle to its edge (0..0.30); down, round it (one pitch, wrapped 2 px)
S = 8; h, w = 64, 64; f, qq = np.mgrid[0:h * S, 0:w * S].astype(F); f = (f + .5) / (h * S); qq = (qq + .5) / (w * S) * .30; T = np.full(f.shape, .05, F)
def block(q0, q1, a, d):
    e = np.minimum(np.minimum(qq - q0, q1 - qq) / .010, np.minimum(np.mod(f - a, 1), d - np.mod(f - a, 1)) / .035); top = np.mod(f - a, 1) < d * .5
    k = np.clip(e, 0, 1); lip = np.clip(1 - np.abs(e - 1) / .8, 0, 1) * (np.mod(f - a, 1) < d) * (e > 0); T[:] = np.where(e > 0, k * 1.0 + lip * np.where(top, .45, -.30) + (1 - k) * .1, T)
block(.125, .302, 0, .66); block(.010, .095, .42, .70)
T = cv2.resize(T, (w, h), interpolation=cv2.INTER_AREA); T = np.vstack([T[-2:], T, T[:2]]); put(enc(T, 1.6), 512, 384)
out = os.path.join(ROOT, 'apps', 'hazway_cluster', 'hud', 'art', 'hazway_toolkit.json')
t = [tex('u_tray', enc(tray, 1.5), 'r8'), tex('u_acc', enc(cv2.resize(acc[Y0:Y1, X0:X1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), 2.0), 'r8'), tex('u_parts', P, 'r8')]
json.dump({'textures': t}, open(out, 'w'), separators=(',', ':')); print(os.path.getsize(out) // 1024, 'KB file,', sum(a['w'] * a['h'] for a in t) // 1024, 'KB sent')
cv2.imwrite('/tmp/br/parts.png', np.clip(P, 0, 255).astype(np.uint8))
