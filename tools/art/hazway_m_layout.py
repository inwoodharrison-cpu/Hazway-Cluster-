"""Write Hazway M's layout (apps/hazway_cluster/hud/layouts/hazway_m.json): each text's middle is placed by its font's height.
    python3 tools/art/hazway_m_layout.py      (after tools/bake_fonts.py hazway_cluster)"""
import json, os
HUD = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'apps', 'hazway_cluster', 'hud')
FONT = {}
def meta(f):
    if f not in FONT: FONT[f] = json.load(open(os.path.join(HUD, 'fonts', f + '.json')))
    return FONT[f]
def T(id, x, base, w, text, font, color='fg', align='left', pack='a', conn=0, **k):
    """base: the text's baseline"""
    m = meta(font); d = {'id': id, 'type': 'text', 'class': 'content', 'z': 5, 'x': x, 'y': base - m['baseline'], 'w': w, 'h': m['cellHeight'], 'text': text, 'font': font, 'color': color, 'align': align, 'pack': pack}
    if conn: d['conn'] = conn
    d.update(k); return d
def badge(cx, cy, px, py):
    """'M340i' over its stripe (drawn by the shader): its middle, and where it is with the map up"""
    return [T('badge', cx - 90, cy + 4, 180, 'M340i', 'm9_badge', 'fg', 'center', 'mid', when='centre'), T('p_badge', px - 90, py + 4, 180, 'M340i', 'm9_badge', 'fg', 'center', 'plate', when='plate')]
def D(id, cx, cy, w, text, font, conn=0, **k):
    """cy: the middle of its digits"""
    m = meta(font); g = m['glyphs']['4']; h = m['cellHeight']; d = {'id': id, 'type': 'digits', 'class': 'content', 'z': 6, 'x': round(cx - w / 2), 'y': round(cy - h / 2), 'w': w, 'h': h, 'text': text, 'font': font, 'color': 'fg', 'align': 'center', 'shade': [176, 184, 198, 255]}
    if conn: d['conn'] = conn
    d.update(k); return d
W = [{'id': 'art', 'type': 'hzm', 'class': 'content', 'z': 1, 'x': 0, 'y': 0, 'w': 1920, 'h': 660, 'hole': [230, 0, 1460, 646], 'holeWhen': 'mapUp', 'holeInset': 0},
     D('gear', 960, 338, 200, '{{gearnum}}', 'm9_gear', hot=True, when='centre'), D('speed', 960, 512, 300, '{{speed}}', 'm9_speed', when='centre'),
     D('p_gear', 786, 612, 90, '{{gearnum}}', 'm9_pgear', hot=True, when='plate', shade=None), D('p_speed', 960, 612, 220, '{{speed}}', 'm9_pspeed', when='plate')]
W[3].pop('shade')
W += [T('stage', 800, 354, 58, '{{stageD}}', 'm9_stage', 'dim', 'right', 'mid', when='centre'), T('unit', 1088, 508, 80, '{{u:speedLc}}', 'm9_lab', 'dim', 'left', 'mid', when='centre'),
      T('p_unit', 1072, 640, 74, '{{u:speedLc}}', 'm9_lab', 'dim', 'left', 'plate', when='plate'), T('p_stage', 716, 634, 40, '{{stageD}}', 'm9_foot', 'dim', 'right', 'plate', when='plate'),
      T('np_title', 720, 598, 480, '{{mediaTitle}}', 'm9_lab', 'fg', 'center', 'music', 1, ellipsis=True, when='centre'), T('np_artist', 720, 632, 480, '{{mediaLine}}', 'm9_small', 'dim', 'center', 'music', 1, ellipsis=True, when='centre')]
for c, x, al, y in (('FL', 186, 'right', 290), ('FR', 404, 'left', 290), ('RL', 186, 'right', 392), ('RR', 404, 'left', 392)):
    W += [T('p' + c, x, y, 90, '{{tyreP:%s}}' % c, 'm9_val', 'fg', al, 'tyres', 1, when='side'), T('t' + c, x, y + 32, 90, '{{tyreT:%s}}°' % c, 'm9_small', 'dim', al, 'tyres', 1, when='side')]
W += [T('tyre_l', 260, 464, 160, 'Tyres, {{u:pressure}}', 'm9_small', 'dim', 'center', 'tyres', 1, when='side')]
for i, (n, k) in enumerate((('Engine', 'engine'), ('Gearbox', 'gearbox'), ('Steering', 'steering'), ('Chassis', 'chassis'))):
    W += [T('sl_' + k, 1456, 226 + 74 * i, 130, n, 'm9_lab', 'dim', 'left', 'setup', 2, when='side'), T('sv_' + k, 1580, 226 + 74 * i, 138, '{{setupName:%s}}' % k, 'm9_set', 'fg', 'right', 'setup', 2, when='side')]
W += [T('rpm_l', 1356, 634, 120, 'x1000 rpm', 'm9_small', 'dim', 'left', 'rpm', 2, when='side'),
      T('f_e', 206, 650, 30, 'E', 'm9_end', 'fg', 'left', 'fuel', 2, when='info'), T('f_f', 108, 432, 30, 'F', 'm9_end', 'fg', 'left', 'fuel', 2, when='info'), T('f_l', 44, 640, 70, 'Fuel', 'm9_small', 'dim', 'left', 'fuel', 2, when='info'),
      T('o_l', 1664, 650, 50, '50', 'm9_end', 'fg', 'right', 'oil', 2, when='info'), T('o_h', 1754, 432, 60, '150', 'm9_end', 'fg', 'right', 'oil', 2, when='info'), T('o_n', 1796, 640, 80, 'Oil °C', 'm9_small', 'dim', 'right', 'oil', 2, when='info')]
W += badge(960, 124, 960, 62)
W += [{'id': 'strip_cover_l', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 0, 'y': 660, 'w': 1380, 'h': 60, 'color': 'bg', 'stripRow': 'l'}, {'id': 'strip_cover_r', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1460, 'y': 660, 'w': 460, 'h': 60, 'color': 'bg', 'stripRow': 'r'}]
for id, x, w, t, f, c, al, r in (('range', 200, 130, '{{range}} {{u:distLc}}', 'm9_foot', 'fg', 'right', 'l'), ('time', 352, 96, '{{time}}', 'm9_foot', 'fg', 'left', 'l'), ('mode', 840, 240, '{{modeName}}', 'm9_foot', 'fg', 'center', 'l'), ('out', 1490, 150, '{{ambient}} {{u:temp}}', 'm9_foot', 'fg', 'left', 'r')):
    d = T('strip_' + id, x, 701, w, t, f, c, al, when='info'); d.pop('pack'); d['stripRow'] = r; d['z'] = 3; W.append(d)
json.dump({'schemaVersion': 2, 'name': 'Hazway M', 'theme': 'hazway_m', 'mapLive': True, '_about': "Two rev brackets after the M view, in eight colours, with a full-screen map. Made by tools/art/hazway_m_layout.py.", 'widgets': W}, open(os.path.join(HUD, 'layouts', 'hazway_m.json'), 'w'), indent=1, ensure_ascii=False)
print(len(W), 'widgets')
