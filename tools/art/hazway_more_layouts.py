"""The layouts of Hazway Neon, GT, Classic and Curve (hud/layouts/hazway_<name>.json).
    python3 tools/art/hazway_more_layouts.py      (after tools/bake_fonts.py hazway_cluster)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hazway_m_layout import T, D, HUD, meta, badge
SOFT = [176, 184, 198, 255]
def art(name, h=660): return {'id': 'art', 'type': 'hzm', 'design': name, 'class': 'content', 'z': 1, 'x': 0, 'y': 0, 'w': 1920, 'h': h, 'hole': [230, 0, 1460, 646], 'holeWhen': 'mapUp', 'holeInset': 0}
def right(d, x): d['align'] = 'right'; d['x'] = x - d['w']; return d
def foot(mode=True):
    W = [{'id': 'strip_cover_l', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 0, 'y': 660, 'w': 1380, 'h': 60, 'color': 'bg', 'stripRow': 'l'}, {'id': 'strip_cover_r', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1460, 'y': 660, 'w': 460, 'h': 60, 'color': 'bg', 'stripRow': 'r'}]
    for id, x, w, t, al, r in (('range', 200, 130, '{{range}} {{u:distLc}}', 'right', 'l'), ('time', 352, 96, '{{time}}', 'left', 'l')) + ((('mode', 840, 240, '{{modeName}}', 'center', 'l'),) if mode else ()) + (('out', 1490, 150, '{{ambient}} {{u:temp}}', 'left', 'r'),):
        d = T('strip_' + id, x, 701, w, t, 'm9_foot', 'fg', al, when='info'); d.pop('pack'); d['stripRow'] = r; d['z'] = 3; W.append(d)
    return W
def song(x, w, y1, y2, al='center', when='centre', **k): return [T('np_title', x, y1, w, '{{mediaTitle}}', 'm9_lab', 'fg', al, 'music', 1, ellipsis=True, when=when, **k), T('np_artist', x, y2, w, '{{mediaLine}}', 'm9_small', 'dim', al, 'music', 1, ellipsis=True, when=when, **k)]
def save(n, title, about, W):
    W = W + badge(*{'neon': (960, 300, 960, 64), 'gt': (960, 624, 352, 560), 'classic': (652, 428, 268, 426), 'curve': (960, 160, 960, 76), 'toolkit': (960, 58, 960, 58)}[n])
    json.dump({'schemaVersion': 2, 'name': 'Hazway ' + title, 'theme': 'hazway_' + n, 'mapLive': True, '_about': about + ' Made by tools/art/hazway_more_layouts.py.', 'widgets': W}, open(os.path.join(HUD, 'layouts', 'hazway_%s.json' % n), 'w'), indent=1, ensure_ascii=False); print(n, len(W))
DIM = dict(tint=.72, tintTo=.25)
save('neon', 'Neon', 'One glowing outline round each side, everything in one colour.', [art('neon'),
    right(D('speed', 0, 340, 330, '{{speed}}', 'm9_big', when='info', shade='tint'), 668), D('gear', 1392, 340, 170, '{{gearnum}}', 'm9_big', hot=True, when='info', shade='tint'),
    T('stage', 1244, 374, 60, '{{stageD}}', 'm9_stage', 'dim', 'left', 'r', when='info', **DIM), T('unit', 556, 440, 120, '{{u:speedLc}}', 'm9_lab', 'dim', 'right', 'l', when='info', **DIM), T('mode', 1244, 440, 200, '{{modeName}}', 'm9_lab', 'dim', 'left', 'r', when='info', **DIM),
    T('e', 174, 664, 30, 'E', 'm9_end', 'dim', 'left', 'fl', 2, when='info', **DIM), T('f', 28, 432, 30, 'F', 'm9_end', 'dim', 'left', 'fl', 2, when='info', **DIM), T('o1', 1706, 664, 40, '50', 'm9_end', 'dim', 'right', 'ol', 2, when='info', **DIM), T('o2', 1836, 432, 60, '150', 'm9_end', 'dim', 'right', 'ol', 2, when='info', **DIM),
    ] + song(720, 480, 440, 476) + foot(False))
W = [art('gt'), D('gear', 960, 336, 200, '{{gearnum}}', 'm9_gear', hot=True, when='centre'), D('speed', 960, 502, 240, '{{speed}}', 'm9_pspeed', when='centre'), T('unit', 910, 572, 100, '{{u:speedLc}}', 'm9_lab', 'dim', 'center', 'mid', when='centre'), T('stage', 800, 362, 50, '{{stageD}}', 'm9_stage', 'dim', 'right', 'mid', when='centre'),
     D('p_speed', 352, 336, 230, '{{speed}}', 'm9_speed', when='plate'), T('p_unit', 302, 406, 100, '{{u:speedLc}}', 'm9_lab', 'dim', 'center', 'plate', when='plate'), D('p_gear', 352, 482, 90, '{{gearnum}}', 'm9_pgear', hot=True, when='plate')]
for i, (n, v, u) in enumerate((('Power', '{{power}}', '{{u:power}}'), ('Torque', '{{torqueNm}}', 'Nm'), ('Boost', '{{boost}}', '{{u:boostLc}}'))):
    y = 244 + 100 * i; W += [T('l%d' % i, 250, y, 110, n, 'm9_lab', 'dim', 'left', 'left', 1, when='side'), T('v%d' % i, 392, y, 120, v, 'm9_val', 'fg', 'right', 'left', 1, when='side'), T('u%d' % i, 520, y, 44, u, 'm9_small', 'dim', 'right', 'left', 1, when='side')]
for n, x, v in (('Water', 1440, '{{coolant}}°'), ('Oil', 1552, '{{oil}}°'), ('Fuel', 1664, '{{fuelPct}}%')): W += [T('c' + n, x - 50, 204, 100, v, 'm9_foot', 'fg', 'center', 'right', 2, when='side'), T('n' + n, x - 50, 512, 100, n, 'm9_small', 'dim', 'center', 'right', 2, when='side')]
save('gt', 'GT', 'A big rev ring with its colour in brushed spokes; torque, power and boost beside it.', W + song(250, 312, 520, 552, 'left', 'side') + foot())
A = dict(tint=1)
save('classic', 'Classic', "Round dials in polished rings after BMW's of the nineties, over a lit panel.", [art('classic', 720),
    T('unit', 592, 486, 120, '{{u:speedLc}}', 'm9_small', 'fg', 'center', 'dl', when='centre'), T('rpm_l', 1208, 452, 120, 'x1000 rpm', 'm9_small', 'fg', 'center', 'dr', when='centre'),
    T('f_l', 176, 526, 80, 'Fuel', 'm9_small', 'fg', 'center', 'fu', 2, when='side'), T('o_l', 1664, 526, 80, 'Oil', 'm9_small', 'fg', 'center', 'oi', 2, when='side'), T('f_e', 144, 466, 24, 'E', 'm9_end', 'fg', 'center', 'fu', 2, when='side'), T('f_f', 262, 466, 24, 'F', 'm9_end', 'fg', 'center', 'fu', 2, when='side'), T('o_c', 1632, 466, 24, 'C', 'm9_small', 'fg', 'center', 'oi', 2, when='side'), T('o_h', 1752, 466, 24, 'H', 'm9_small', 'fg', 'center', 'oi', 2, when='side'),
    T('time', 578, 671, 126, '{{time}}', 'm9_lcd', 'fg', 'left', 'lcd', 1, when='info', **A),
    T('range', 740, 671, 94, '{{range}}', 'm9_lcd', 'fg', 'right', 'lcd', 1, when='info', showWhen='!media', **A), T('range_u', 842, 671, 40, '{{u:distLc}}', 'm9_lcdw', 'fg', 'left', 'lcd', 1, when='info', showWhen='!media', **A),
    T('oil', 916, 671, 94, '{{oil}}', 'm9_lcd', 'fg', 'right', 'lcd', 1, when='info', showWhen='!media', **A), T('oil_u', 1018, 671, 80, '{{u:temp}} oil', 'm9_lcdw', 'fg', 'left', 'lcd', 1, when='info', showWhen='!media', **A),
    T('np_title', 736, 671, 360, '{{mediaTitle}}', 'm9_lcdw', 'fg', 'left', 'lcd2', 2, ellipsis=True, when='info', showWhen='media', **A),
    T('mode', 1106, 671, 158, '{{modeName}}', 'm9_lcdw', 'fg', 'right', 'lcd', 1, when='info', **A),
    D('gear', 1318, 653, 76, '{{stageD}}{{gearnum}}', 'm9_lcdg', hot=True, when='info', tint=1, shade=None), T('out', 1490, 701, 150, '{{ambient}} {{u:temp}}', 'm9_foot', 'fg', 'left', 'out', when='info')])
save('curve', 'Curve', 'Two long blades of light at the edges and a road at night between them.', [art('curve'),
    D('speed', 452, 300, 320, '{{speed}}', 'm9_big', when='info'), D('gear', 1468, 300, 320, '{{stageD}}{{gearnum}}', 'm9_big', hot=True, when='info'), T('unit', 392, 404, 120, '{{u:speedLc}}', 'm9_foot', 'dim', 'center', 'l', when='info'), T('mode', 1348, 404, 240, '{{modeName}}', 'm9_foot', 'dim', 'center', 'r', when='info'),
    T('fl', 340, 488, 70, 'Fuel', 'm9_lab', 'dim', 'left', 'fu', 1, when='info'), T('fv', 420, 488, 144, '{{range}} {{u:distLc}}', 'm9_lab', 'fg', 'right', 'fu', 1, when='info'), T('ol', 1356, 488, 70, 'Oil', 'm9_lab', 'dim', 'left', 'oi', 1, when='info'), T('ov', 1436, 488, 144, '{{oil}} {{u:temp}}', 'm9_lab', 'fg', 'right', 'oi', 1, when='info'),
    ] + song(720, 480, 246, 278) + [w for w in foot(False) if w['id'] != 'strip_range'])
mid = lambda f: meta(f)['cellHeight'] - meta(f)['baseline']
def M(id, cx, cy, w, text, font, *a, **k):      # a text by the middle of its small letters or figures
    h = {'m9_foot': 11, 'm9_lab': 10, 'm9_small': 9, 'tk_num': 6, 'tk_run': 10}[font]; return T(id, round(cx - w / 2), round(cy + h), w, text, font, *a, **k)
W = [art('toolkit'), D('speed', 886, 391, 380, '{{speed}}', 'tk_speed', when='centre', shade=None), D('gear', 1156, 397, 96, '{{gearnum}}', 'tk_gear', hot=True, tint=1, when='centre', shade=None),
     M('unit', 886, 497, 120, '{{u:speedLc}}', 'm9_lab', 'dim', 'center', 'mid', when='centre'), M('gear_l', 1156, 497, 80, 'Gear', 'm9_lab', 'dim', 'center', 'mid', when='centre'),
     M('run_l', 845, 590, 170, '{{runLabelLc}}', 'm9_lab', 'dim', 'center', 'run', 1, when='centre'), M('run', 1076, 592, 150, '{{run}} s', 'tk_run', 'fg', 'center', 'run', 1, when='centre'),
     M('boost_l', 573, 606, 130, 'Boost {{u:boostLc}}', 'm9_small', 'fg', 'center', 'bl', 1, when='centre'), M('boost_t', 663, 280, 44, '{{boostTop}}', 'tk_num', 'fg', 'center', 'bl', 1, when='centre'),
     M('tyre_l', 1602, 606, 130, 'Tyres {{u:pressure}}', 'm9_small', 'fg', 'center', 'tyres', 2, when='info'),
     D('p_speed', 900, 592, 200, '{{speed}}', 'm9_pgear', when='plate', shade=None), M('p_unit', 1030, 598, 70, '{{u:speedLc}}', 'm9_lab', 'dim', 'left', 'plate', when='plate'), D('p_gear', 1136, 592, 70, '{{gearnum}}', 'm9_pgear', hot=True, tint=1, when='plate', shade=None)]
for c, x, y in (('FL', 1567, 349), ('FR', 1650, 349), ('RL', 1564, 448), ('RR', 1648, 448)): W.append(M('p' + c, x, y, 48, '{{tyreP:%s}}' % c, 'tk_num', 'fg', 'center', 'tyres', 2, when='info'))
W[0].update(hole=[502, 234, 926, 390], reads='fuel boost')
save('toolkit', 'Toolkit', 'A milled tray of instruments in 3D: rev lights, a ball for the g, boost and fuel in glass, turning tyres and the 0-60 clock.', W + foot())
for n in ('classic', 'toolkit'):
    p = os.path.join(HUD, 'layouts', 'hazway_%s.json' % n); d = json.load(open(p))
    for w in d['widgets']:
        if w.get('shade', 1) is None: w.pop('shade')
    json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)
