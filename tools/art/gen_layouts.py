"""Write the art designs' layouts (apps/hazway_cluster/hud/layouts/): text placed by its font's own height, so a label's
middle is where it is asked to be.     python3 tools/art/gen_layouts.py"""
import json, os
HUD = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'apps', 'hazway_cluster', 'hud')
H = {}
def ch(f):
    if f not in H: H[f] = json.load(open(os.path.join(HUD, 'fonts', f + '.json')))['cellHeight']
    return H[f]
def T(id, x, yc, w, text, font, color='fg', align='left', pack='a', conn=0, z=5, **k):
    d = {'id': id, 'type': 'text', 'class': 'content', 'z': z, 'x': x, 'y': round(yc - ch(font) / 2), 'w': w, 'h': ch(font), 'text': text, 'font': font, 'color': color, 'align': align, 'pack': pack}
    if conn: d['conn'] = conn
    d.update(k); return d
def D(id, x, yc, w, text, font, color='fg', align='center'):
    return {'id': id, 'type': 'digits', 'class': 'content', 'z': 6, 'x': x, 'y': round(yc - ch(font) / 2), 'w': w, 'h': ch(font), 'text': text, 'font': font, 'color': color, 'align': align}
def strip(val, unit):
    W = [{'id': 'strip_cover_l', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 0, 'y': 660, 'w': 1380, 'h': 60, 'color': 'bg', 'stripRow': 'l'}, {'id': 'strip_cover_r', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1460, 'y': 660, 'w': 460, 'h': 60, 'color': 'bg', 'stripRow': 'r'}]
    for id, x, w, t, f, c, al, r in (('time', 120, 148, '{{time}}', val, 'fg', 'right', 'l'), ('ampm', 276, 50, '{{ampmLc}}', unit, 'dim', 'left', 'l'), ('range', 850, 140, '{{range}}', val, 'fg', 'right', 'l'), ('range_u', 998, 60, '{{u:distLc}}', unit, 'dim', 'left', 'l'), ('out', 1640, 116, '{{ambient}}', val, 'fg', 'right', 'r'), ('out_u', 1764, 50, '{{u:temp}}', unit, 'dim', 'left', 'r')):
        d = T('strip_' + id, x, 691, w, t, f, c, al, z=3); d.pop('pack'); d['stripRow'] = r; W.append(d)
    return W
def np_(x, w, y1, y2, f1, f2, c1='fg', c2='accent', align='center', **k):
    a = dict(toggle='!mapUp', ellipsis=True, pack='music', conn=1); a.update(k)
    if a.get('toggle') is None: a.pop('toggle')
    return [T('np_title', x, y1, w, '{{mediaTitle}}', f1, c1, align, fit=[f2], **a), T('np_artist', x, y2, w, '{{mediaLine}}', f2, c2, align, **a)]
def save(name, title, about, art, widgets, hole, **k):
    a = {'id': 'art', 'type': 'hzart', 'class': 'content', 'z': 1, 'x': 0, 'y': 0, 'w': 1920, 'h': 660, 'art': name, 'hole': hole, 'holeWhen': 'mapUp', 'holeInset': 0}; a.update(art)
    d = {'schemaVersion': 2, 'name': title, 'theme': name, '_about': about + ' Made by tools/art/gen_layouts.py.', 'widgets': [a] + widgets}; d.update(k)
    json.dump(d, open(os.path.join(HUD, 'layouts', name + '.json'), 'w'), indent=1, ensure_ascii=False); print(name, len(widgets) + 1)

save('tourbillon', 'Tourbillon', 'A grand complication: purple guilloche dials, gold hands, the cage turning with the revs.', {'pictures': 'tourbillon_{units}'}, [
    D('speed', 330, 438, 200, '{{speed}}', 't_big'), D('gear', 1390, 438, 200, '{{gearnum}}', 't_big'),
    T('speed_unit', 370, 548, 120, '{{u:speedLc}}', 't_lab', 'dim', 'center', 'left'), T('rpm_unit', 1390, 548, 200, 'rpm x 1000', 't_lab', 'dim', 'center', 'right'),
    T('mode', 860, 112, 200, '{{mode}}', 't_lab', 'dim', 'center', 'mode', 1, toggle='!mapUp'),
    T('fuel_l', 754, 512, 140, 'Fuel', 't_lab', 'dim', 'center', 'mid'), T('oil_l', 1026, 512, 140, 'Oil {{oil}}{{u:temp}}', 't_lab', 'dim', 'center', 'mid'),
] + np_(690, 540, 566, 602, 't_np', 't_nps', demoTag=True) + strip('t_val', 't_val'), [716, 100, 488, 470])

save('turbine', 'Turbine', 'A jet turbine in raw titanium: the fan turns and heats with the revs, sixty lamps round it are the rev counter.', {}, [
    D('speed', 190, 284, 334, '{{speed}}', 'u_big', align='right'), D('gear', 885, 330, 150, '{{gearnum}}', 'u_gear'),
    T('speed_unit', 200, 374, 300, '{{u:speedLc}}', 'u_lab', 'accent', 'right', 'left'),
    T('boost_l', 1404, 214, 120, 'BOOST', 'u_lab', 'dim', 'left', 'right'), T('boost', 1524, 214, 140, '{{boost}}', 'u_val', 'fg', 'right', 'right'), T('boost_u', 1674, 220, 64, '{{u:boost}}', 'u_lab', 'accent', 'left', 'right'),
    T('tq_l', 1404, 281, 120, 'TORQUE', 'u_lab', 'dim', 'left', 'right'), T('tq', 1524, 281, 140, '{{torque}}', 'u_val', 'fg', 'right', 'right'), T('tq_u', 1674, 287, 64, '{{u:torque}}', 'u_lab', 'accent', 'left', 'right'),
    T('pw_l', 1404, 348, 120, 'POWER', 'u_lab', 'dim', 'left', 'right'), T('pw', 1524, 348, 140, '{{power}}', 'u_val', 'fg', 'right', 'right'), T('pw_u', 1674, 354, 64, '{{u:power}}', 'u_lab', 'accent', 'left', 'right'),
    T('mode', 1400, 456, 330, '{{mode}}', 'u_lab', 'accent', 'left', 'low', demoTag=True), T('oil', 1400, 500, 150, 'OIL {{oil}}{{u:temp}}', 'u_lab', 'fg', 'left', 'low'), T('run', 1556, 500, 176, '0-60  {{run}} s', 'u_lab', 'dim', 'right', 'low'),
] + np_(196, 340, 462, 500, 'u_np', 'u_nps', align='left', toggle=None) + strip('u_np', 'u_lab'), [716, 86, 488, 488])

save('viper', 'Viper', "A fighter's head-up display over night-vision mountains: sliding speed and rev tapes, a ladder that banks with the car.", {}, [
    D('speed', 102, 330, 200, '{{speed}}', 'v6_big', align='right'), D('gear', 1617, 330, 200, '{{gearnum}}', 'v6_big'),
    T('speed_unit', 102, 262, 200, '{{u:speed}}', 'v6_lab', 'dim', 'right', 'left'), T('gear_l', 1617, 262, 200, 'GEAR', 'v6_lab', 'dim', 'center', 'right'),
    T('g1', 104, 420, 200, 'TQ  {{torque}}', 'v6_val', 'fg', 'left', 'left'), T('g2', 104, 456, 200, 'BST {{boost}}', 'v6_val', 'fg', 'left', 'left'), T('g3', 104, 492, 200, 'PWR {{power}}', 'v6_val', 'fg', 'left', 'left'),
    T('g4', 1617, 420, 210, 'G {{gSide}}', 'v6_val', 'fg', 'left', 'right'), T('g5', 1617, 456, 210, 'G {{gFwd}}', 'v6_val', 'fg', 'left', 'right'), T('g6', 1617, 492, 210, '{{mode}}', 'v6_lab', 'accent', 'left', 'right'),
    T('fuel_l', 252, 592, 200, 'FUEL', 'v6_lab', 'dim', 'left', 'fuel', 1), T('oil_l', 1468, 592, 200, 'OIL {{oil}}{{u:temp}}', 'v6_lab', 'dim', 'left', 'oil', 1),
] + np_(620, 680, 602, 634, 'v6_val', 'v6_lab', demoTag=True) + strip('v6_val', 'v6_lab'), [580, 80, 760, 480])

save('touge', 'Touge', 'A Japanese woodblock of the mountain pass: one brush stroke round the red sun is the rev counter, petals blow past with the speed.', {'phaseM': 420, 'idle': 0.02}, [
    D('speed', 100, 288, 440, '{{speed}}', 'k_big', align='right'), D('gear', 790, 312, 340, '{{gearnum}}', 'k_gear', align='center'),
    T('speed_unit', 246, 168, 100, '{{u:speedLc}}', 'k_lab', 'fg', 'left', 'left'), T('mode', 352, 168, 190, '{{mode}}', 'k_lab', 'dim', 'right', 'left'),
    T('oil', 1480, 226, 250, '{{oil}}', 'k_val', 'fg', 'right', 'right'), T('oil_u', 1738, 230, 60, '{{u:temp}}', 'k_lab', 'accent', 'left', 'right'),
    T('boost', 1480, 302, 250, '{{boost}}', 'k_val', 'fg', 'right', 'right'), T('boost_u', 1738, 306, 60, '{{u:boost}}', 'k_lab', 'accent', 'left', 'right'),
    T('range', 1480, 378, 250, '{{range}}', 'k_val', 'fg', 'right', 'right'), T('range_u', 1738, 382, 60, '{{u:distLc}}', 'k_lab', 'accent', 'left', 'right'),
] + np_(650, 620, 590, 620, 'k_np', 'k_nps', 'ink', 'ink', demoTag=True) + strip('k_np', 'k_lab'), [680, 40, 560, 510])

save('arcade', 'Arcade', 'A 16-bit desert racer: the road runs with the speed and bends with the g, the car brakes when you do.', {'phaseM': 9}, [
    D('speed', 192, 162, 288, '{{speed}}', 'a_big', align='right'), D('gear', 1470, 162, 96, '{{gearnum}}', 'a_big'),
    T('speed_unit', 492, 188, 84, '{{u:speedLc}}', 'a_lab', 'accent', 'left', 'left'),
    T('gear_l', 1356, 162, 108, 'GEAR', 'a_val', 'accent', 'left', 'right'), T('boost_l', 1590, 140, 140, 'BOOST', 'a_lab', 'dim', 'left', 'right'), T('boost', 1590, 178, 140, '{{boost}}', 'a_val', 'fg', 'left', 'right'),
    T('fuel_l', 96, 543, 130, 'FUEL', 'a_val', 'accent', 'left', 'low'), T('oil_l', 96, 581, 130, 'OIL', 'a_val', 'accent', 'left', 'low'), T('oil', 246, 581, 260, '{{oil}}{{u:temp}}', 'a_val', 'fg', 'left', 'low'),
    T('run_l', 96, 619, 140, '0-60', 'a_val', 'accent', 'left', 'low'), T('run', 246, 619, 260, '{{run}}', 'a_val', 'fg', 'left', 'low'),
    T('mode', 1412, 619, 420, '{{mode}}', 'a_lab', 'accent', 'left', 'song', 1),
] + np_(1412, 420, 540, 574, 'a_val', 'a_lab', c2='dim', align='left', pack='song', toggle=None, demoTag=True) + strip('a_val', 'a_lab'), [600, 60, 720, 400])
