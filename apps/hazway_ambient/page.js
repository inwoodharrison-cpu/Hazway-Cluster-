'use strict';
/**
 * page.js - Hazway Ambient's centre screen, on the kit's canvas (1600 x 520): Colours, Animations, Reactive, Maker,
 * Modes and My looks on the left, and always on the right what is on now: a live picture of both sides of the cabin, the
 * brightness, the speed, save, and BMW's own light. Plain Node 8 (the car's 8.16.2).
 */
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const { FAMILIES, ALL, nameOf } = require('./colours');
const { LOOKS, REACTIVE, PAIRS, make } = require('./looks');
const { FAVS } = require('./control');
const S = require('./scenes');

const W = 1600, H = 520;
const C = { bg: '#04060a', text: '#f0f3f8', dim: '#8a96a8', faint: '#5a6678', blue: '#2973e0', blueHi: '#5a9bff', warn: '#ffb020', tile: '#ffffff0c', line: '#ffffff20' };
const TABS = [['colours', 'Colours'], ['looks', 'Animations'], ['react', 'Reactive'], ['maker', 'Maker'], ['modes', 'Modes'], ['mine', 'My looks']];
const MODES = { night: 'Night', sport: 'Sport', comfort: 'Comfort', eco: 'Eco Pro', adaptive: 'Adaptive', hybrid: 'Hybrid', electric: 'Electric', sportPlus: 'Sport Plus', sportInd: 'Sport Individual', m1: 'M1', m2: 'M2' };
const KIND = { revs: 'Follows the revs', speed: 'Follows your speed', corner: 'Follows the corners', warmup: 'Follows the engine', weather: 'Follows the weather', clock: 'Follows the clock', music: 'Follows the music', cluster: 'Follows the cluster',
    pendulum: 'Pendulum', tide: 'Tide', solid: 'Still', drift: 'Drift', flow: 'Side to side', breathe: 'Breathing', ember: 'Glow', scanner: 'Scanner', heartbeat: 'Heartbeat', chase: 'Swap', party: 'Party', storm: 'Storm' };
const PER_PAGE = 15, L = 40, LW = 1130, PX = 1200, PW = 360;

Object.assign(themes.THEMES.m_tricolour, { sel: C.blue, selText: '#ffffff', accent2: C.blueHi, bg: C.bg });
const f = (font, more) => Object.assign({ literal: true, font }, more || {});
const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const same = (a, b) => !!a && !!b && a.every((v, i) => v === b[i]);

function fit(cv, s, size, font, w) {
    if (cv.textWidth(s, size, f(font)) <= w) return s;
    while (s.length > 1 && cv.textWidth(s + '...', size, f(font)) > w) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '...';
}

class Page {
    constructor(ctx, app) {
        this.ctx = ctx; this.app = app; this.c = app.control;
        this.tab = 'colours'; this.family = 0; this.page = 0; this.part = 'all';
        this.mix = { h: 214, s: 1 };
        this.maker = { pal: [[122, 16, 255], [255, 160, 48]], at: 0, kind: 'flow' };
        this.toast = null; this.dirty = true; this.last = 0; this.del = false;
    }
    start() {
        this.loop = this.ctx.loop('MAIN', 10, () => this.render());
        this.ctx.settings.onChange(() => this.kick());
        this.app.lights.on('change', () => this.kick());
        this.app.ambient.on('change', () => this.kick());
        this.app.others.on('change', () => this.kick());
        this.render();
    }
    kick() { this.dirty = true; if (this.loop && this.loop.kick) this.loop.kick(); }
    say(text) { this.toast = { text, until: Date.now() + 2600 }; this.kick(); }

    /** A new frame on a change, else four a second while an animation runs, else one a second. */
    render() {
        const now = Date.now(), gap = this.dirty ? 0 : S.moves(this.c.target().look) ? 250 : 1000;
        if (now - this.last < gap) return null;
        this.dirty = false; this.last = now;
        const cv = this.ctx.canvas(W, H);
        this.draw(cv, now);
        return this.ctx.ui.image('MAIN_GFX', cv);
    }

    /** What the driver sees changed; says so when it was the driving mode's look. */
    put(patch) {
        this.app.active();
        const mode = this.c.change(patch);
        if (mode) this.say('Changed for ' + MODES[mode]);
        this.kick();
    }

    draw(cv, now) {
        const bottom = G.pageBottom ? G.pageBottom(cv) : 512, look = this.c.target().look;
        const glow = look ? S.lightAt(look, { part: 'upper', bus: 1 }, now - this.app.lights.t0).rgb : [20, 40, 80];
        cv.clear(C.bg);
        cv.gradientRect(0, 0, W, bottom + 8, [[0, glow.map((v) => v * 0.16).concat([255])], [0.6, glow.map((v) => v * 0.05).concat([255])], [1, C.bg]]);
        G.frame(cv, this.ctx.theme(), [], -1, []);
        let x = L;
        TABS.forEach(([id, name]) => {
            const on = this.tab === id, w = cv.textWidth(name.toUpperCase(), 18, f('bold', { spacing: 2 })) + 40;
            if (on) cv.roundRect(x, 48, w, 38, 19, C.blue); else cv.strokeRoundRect(x, 48, w, 38, 19, 1.5, '#ffffff30');
            cv.text(name.toUpperCase(), x + w / 2, 73, 18, on ? '#ffffff' : C.dim, f('bold', { align: 'center', spacing: 2 }));
            cv.target(x, 44, w, 46, () => { this.tab = id; this.del = false; this.kick(); }, 'tab:' + id, 19);
            x += w + 12;
        });
        ({ colours: this.colours, looks: this.looks, react: this.react, maker: this.make_, modes: this.modes, mine: this.mine })[this.tab].call(this, cv, look);
        this.panel(cv, look, now);
        if (this.toast && now < this.toast.until) {
            const tw = cv.textWidth(this.toast.text, 22, f('label')) + 48;
            cv.roundRect(L + LW / 2 - tw / 2, 452, tw, 44, 22, '#000000e0');
            cv.strokeRoundRect(L + LW / 2 - tw / 2, 452, tw, 44, 22, 1.5, C.blue);
            cv.text(this.toast.text, L + LW / 2, 481, 22, C.text, f('label', { align: 'center' }));
        }
    }

    button(cv, x, y, w, h, text, on, run, key, size) {
        cv.roundRect(x, y, w, h, Math.min(14, h / 2), on ? C.blue : '#ffffff14');
        cv.text(text, x + w / 2, y + h / 2 + (size || 18) * 0.36, size || 18, on ? '#ffffff' : C.text, f('bold', { align: 'center' }));
        cv.target(x, y, w, h, run, key, Math.min(14, h / 2));
    }

    /* ---------------- Colours ---------------- */

    /** A colour picked for the whole car, or for its upper or lower lights. */
    pick(rgb, name) {
        const now = this.c.target().look || this.c.look();
        const u = Object.assign({}, now.upper), l = Object.assign({}, now.lower);
        if (this.part !== 'lower') u.rgb = rgb;
        if (this.part !== 'upper') l.rgb = rgb;
        this.put({ kind: 'solid', name: same(u.rgb, l.rgb) ? name || 'Your own mix' : 'Two-tone', upper: u, lower: l, speed: 2 });
    }

    colours(cv, look) {
        const names = FAMILIES.map((x) => x.name).concat(['Two-tone', 'Mix']);
        names.forEach((n, i) => {
            const col = i % 2, row = Math.floor(i / 2), mix = i === FAMILIES.length + 1, two = i === FAMILIES.length;
            const x = L + col * 134, y = 102 + row * 57, w = 126, on = i === this.family;
            cv.roundRect(x, y, w, 49, 12, on ? '#ffffff26' : C.tile);
            if (on) cv.strokeRoundRect(x, y, w, 49, 12, 2, C.blueHi);
            if (mix) for (let k = 0; k < 6; k++) cv.circle(x + 14 + k * 5, y + 25, 6, S.hsv(k * 60, 1, 1));
            else if (two) { cv.circle(x + 16, y + 21, 7, [122, 16, 255]); cv.circle(x + 23, y + 29, 7, [255, 160, 48]); }
            else cv.circle(x + 20, y + 25, 9, FAMILIES[i].colours[0].rgb);
            cv.text(n, x + (mix ? 52 : 36), y + 31, 18, on ? '#ffffff' : C.text, f('bold'));
            cv.target(x, y, w, 49, () => { this.family = i; this.kick(); }, 'fam:' + i, 12);
        });
        const gx = L + 290, gw = LW - 290;
        [['all', 'Whole car'], ['upper', 'Upper lights'], ['lower', 'Lower lights']].forEach(([id, n], i) =>
            this.button(cv, gx + i * (gw / 3), 102, gw / 3 - 10, 44, n, this.part === id, () => { this.part = id; this.kick(); }, 'part:' + id));
        if (this.family === FAMILIES.length + 1) return this.mixer(cv, gx, gw);
        if (this.family === FAMILIES.length) return this.pairs(cv, look, gx, gw);
        const cur = look && look.kind === 'solid' ? (this.part === 'lower' ? look.lower.rgb : look.upper.rgb) : null;
        FAMILIES[this.family].colours.forEach((c, i) => {
            const w = gw / 5, x = gx + (i % 5) * w, y = 162 + Math.floor(i / 5) * 168;
            cv.roundRect(x, y, w - 10, 156, 16, c.rgb);
            if (same(cur, c.rgb)) { cv.strokeRoundRect(x - 4, y - 4, w - 2, 164, 19, 3, '#ffffff'); }
            const dark = luma(c.rgb) > 120;
            cv.text(fit(cv, c.name, 17, 'bold', w - 30), x + 12, y + 142, 17, dark ? '#05070b' : '#ffffff', f('bold'));
            cv.target(x, y, w - 10, 156, () => this.pick(c.rgb, c.name), 'col:' + c.name, 16);
        });
    }

    /** Two-tone: the upper lights one colour, the lower ones another. */
    pairs(cv, look, gx, gw) {
        PAIRS.forEach((p, i) => {
            const w = gw / 5, x = gx + (i % 5) * w, y = 162 + Math.floor(i / 5) * 168, now = this.c.target().look, br = now ? now.upper.bright : 90;
            cv.roundRect(x, y, w - 10, 156, 16, p.lower);
            cv.roundRect(x, y, w - 10, 78, 16, p.upper); cv.fillRect(x, y + 60, w - 10, 18, p.upper);
            if (look && look.kind === 'solid' && same(look.upper.rgb, p.upper) && same(look.lower.rgb, p.lower)) cv.strokeRoundRect(x - 4, y - 4, w - 2, 164, 19, 3, '#ffffff');
            cv.text(fit(cv, p.name, 16, 'bold', w - 30), x + 12, y + 142, 16, luma(p.lower) > 100 ? '#05070b' : '#ffffff', f('bold'));
            cv.target(x, y, w - 10, 156, () => this.put({ kind: 'solid', name: p.name, speed: 2, upper: { rgb: p.upper, bright: br }, lower: { rgb: p.lower, bright: br } }), 'pair:' + i, 16);
        });
    }

    /** Any colour: the hue along a bar (tap it, or a degree at a time), and how full it is. */
    mixer(cv, x, w) {
        const m = this.mix, rgb = S.hsv(m.h, m.s, 1), use = () => { this.pick(S.hsv(m.h, m.s, 1), nameOf(S.hsv(m.h, m.s, 1))); };
        cv.roundRect(x, 162, 200, 324, 18, rgb);
        cv.text(Math.round(m.h) + '°', x + 100, 470, 24, luma(rgb) > 120 ? '#05070b' : '#ffffff', f('bold', { align: 'center' }));
        const bx = x + 230, bw = w - 240, n = 48;
        const bar = (y, title, colour, at, set, step, key) => {
            cv.text(title, bx, y + 16, 18, C.dim, f('bold'));
            for (let i = 0; i < n; i++) {
                cv.fillRect(bx + bw * i / n, y + 30, bw / n + 1, 56, colour((i + 0.5) / n));
                cv.target(bx + bw * i / n, y + 26, bw / n, 64, () => { set((i + 0.5) / n); use(); }, key + i, 4);
            }
            const px = bx + bw * Math.max(0, Math.min(1, at));
            cv.roundRect(px - 5, y + 24, 10, 68, 5, '#ffffff');
            cv.strokeRoundRect(px - 5, y + 24, 10, 68, 5, 2, '#000000');
            this.button(cv, bx + bw - 130, y - 6, 60, 32, '-', false, () => { step(-1); use(); }, key + '-', 24);
            this.button(cv, bx + bw - 60, y - 6, 60, 32, '+', false, () => { step(1); use(); }, key + '+', 24);
        };
        bar(178, 'Colour', (p) => S.hsv(p * 360, m.s, 1), m.h / 360, (p) => { m.h = Math.round(p * 360); }, (d) => { m.h = (m.h + d * 3 + 360) % 360; }, 'hue');
        bar(330, 'Softer to fuller', (p) => S.hsv(m.h, p, 1), m.s, (p) => { m.s = p > 0.97 ? 1 : p; }, (d) => { m.s = Math.max(0, Math.min(1, m.s + d * 0.05)); }, 'sat');
    }

    /* ---------------- Animations ---------------- */

    strip(cv, x, y, w, h, pal, r) {
        cv.roundRect(x, y, w, h, r, pal[0]);
        pal.forEach((c, i) => { if (i) cv.fillRect(x + w * i / pal.length, y, w / pal.length - (i === pal.length - 1 ? r : 0), h, c); });
        cv.roundRect(x + w - 2 * r, y, 2 * r, h, r, pal[pal.length - 1]);
    }

    looks(cv, look) {
        const w = LW / 5, pages = Math.ceil(LOOKS.length / PER_PAGE);
        LOOKS.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((l, i) => {
            const x = L + (i % 5) * w, y = 102 + Math.floor(i / 5) * 114, on = !!look && look.id === l.id;
            cv.roundRect(x, y, w - 10, 104, 16, on ? '#ffffff26' : C.tile);
            if (on) cv.strokeRoundRect(x, y, w - 10, 104, 16, 2.5, C.blueHi);
            this.strip(cv, x + 14, y + 14, w - 38, 26, l.palette, 8);
            cv.text(fit(cv, l.name, 21, 'bold', w - 38), x + 14, y + 68, 21, C.text, f('bold'));
            cv.text(KIND[l.kind] + (S.lively(l) ? ' · calm on the move' : ''), x + 14, y + 90, 14, C.dim, f('label'));
            cv.target(x, y, w - 10, 104, () => { const now = this.c.target().look; this.put(make(l.id, now ? now.upper.bright : 90)); }, 'look:' + l.id, 16);
        });
        for (let p = 0; p < pages; p++) this.button(cv, L + LW / 2 - pages * 65 + p * 130, 450, 120, 42, (p * PER_PAGE + 1) + ' - ' + Math.min(LOOKS.length, (p + 1) * PER_PAGE), p === this.page, () => { this.page = p; this.kick(); }, 'page:' + p);
    }

    /* ---------------- Reactive ---------------- */

    react(cv, look) {
        const w = LW / 2;
        REACTIVE.forEach((l, i) => {
            const x = L + (i % 2) * w, y = 102 + Math.floor(i / 2) * 78, on = !!look && look.id === l.id;
            cv.roundRect(x, y, w - 10, 70, 16, on ? '#ffffff26' : C.tile);
            if (on) cv.strokeRoundRect(x, y, w - 10, 70, 16, 2.5, C.blueHi);
            this.strip(cv, x + 14, y + 16, 110, 38, l.palette, 8);
            cv.text(l.name, x + 140, y + 31, 21, C.text, f('bold'));
            cv.text(fit(cv, l.about, 15, 'label', w - 170), x + 140, y + 54, 15, C.dim, f('label'));
            cv.target(x, y, w - 10, 70, () => { const now = this.c.target().look; this.put(make(l.id, now ? now.upper.bright : 90)); }, 'look:' + l.id, 16);
        });
    }

    /* ---------------- Maker: an animation of your own ---------------- */

    make_(cv) {
        const m = this.maker, max = 5, n = m.pal.length;
        const use = () => { const now = this.c.target().look, c = { rgb: m.pal[0], bright: now ? now.upper.bright : 90 };
            this.put({ kind: m.kind, name: 'My animation', palette: m.pal.map((p) => p.slice()), speed: now && now.speed || 2, upper: c, lower: Object.assign({}, c) }); };
        cv.text('1  Colours, in order', L, 122, 18, C.dim, f('bold'));
        const w = 150;
        for (let i = 0; i < Math.min(max, n + 1); i++) {
            const x = L + i * w, p = m.pal[i];
            if (!p) {
                cv.strokeRoundRect(x, 134, w - 10, 62, 16, 1.5, '#ffffff40');
                cv.text('+ Add', x + (w - 10) / 2, 172, 20, C.blueHi, f('bold', { align: 'center' }));
                cv.target(x, 134, w - 10, 62, () => { m.pal.push(S.hsv((i * 77 + 200) % 360, 1, 1)); m.at = i; use(); }, 'mk:add', 16);
                continue;
            }
            cv.roundRect(x, 134, w - 10, 62, 16, p);
            if (i === m.at) cv.strokeRoundRect(x - 4, 130, w - 2, 70, 19, 3, '#ffffff');
            cv.target(x, 134, w - 10, 62, () => { m.at = i; this.kick(); }, 'mk:slot' + i, 16);
        }
        if (n > 2) this.button(cv, L + LW - 170, 142, 160, 46, 'Remove', false, () => { m.pal.splice(m.at, 1); m.at = Math.max(0, m.at - 1); use(); }, 'mk:del', 18);
        cv.text('2  Change the picked one', L, 226, 18, C.dim, f('bold'));
        for (let r = 0; r < 2; r++) for (let i = 0; i < 20; i++) {
            const c = r && i > 17 ? (i === 18 ? [255, 200, 140] : [255, 255, 255]) : S.hsv(i * 18, r ? 0.55 : 1, 1), cw = (LW - 10) / 20, x = L + i * cw, y = 238 + r * 56;
            cv.roundRect(x, y, cw - 6, 50, 10, c);
            if (same(c, m.pal[m.at])) cv.strokeRoundRect(x - 2, y - 2, cw - 2, 54, 12, 3, '#ffffff');
            cv.target(x, y, cw - 6, 50, () => { m.pal[m.at] = c; use(); }, 'mk:c' + r + '.' + i, 10);
        }
        cv.text('3  Movement', L, 376, 18, C.dim, f('bold'));
        ['drift', 'flow', 'pendulum', 'tide', 'breathe', 'ember', 'scanner', 'heartbeat', 'chase', 'party', 'storm', 'revs', 'speed', 'corner'].forEach((k, i) =>
            this.button(cv, L + (i % 7) * (LW / 7), 388 + Math.floor(i / 7) * 54, LW / 7 - 10, 46, { revs: 'With revs', speed: 'With speed', corner: 'In corners' }[k] || KIND[k], m.kind === k, () => { m.kind = k; use(); }, 'mk:k' + k, 17));
    }

    /* ---------------- Driving modes ---------------- */

    modes(cv) {
        const set = this.ctx.settings, follow = set.get('follow') !== false;
        cv.text('Tap Own look beside a mode, or Night: whatever you pick then stays with it.', L, 126, 19, C.dim, f('label'));
        this.button(cv, L + LW - 200, 100, 190, 42, follow ? 'Follow modes: on' : 'Follow modes: off', follow, () => set.set('follow', !follow), 'follow', 17);
        const rows = this.app.ambient.modes().slice(0, 5).concat(['night']), h = Math.min(84, 330 / rows.length), t = this.c.target().why, on = t === 'night' ? 'night' : this.c.modeKey();
        rows.forEach((m, i) => {
            const y = 160 + i * h, l = this.c.modeLook(m), own = this.c.modeOriginal(m);
            cv.roundRect(L, y, LW - 10, h - 8, 14, m === on ? '#ffffff1c' : C.tile);
            if (m === on) cv.strokeRoundRect(L, y, LW - 10, h - 8, 14, 2, C.blueHi);
            const my = y + (h - 8) / 2;
            cv.text(MODES[m] + (m === on ? '  · now' : ''), L + 20, my + 8, 23, C.text, f('bold'));
            if (l) this.strip(cv, L + 290, my - 13, 110, 26, l.kind === 'solid' ? [l.upper.rgb, l.lower.rgb] : l.palette, 8);
            cv.text(l ? fit(cv, l.name || 'Your look', 19, 'label', 150) : own ? 'BMW\'s own light' : m === 'night' ? 'As by day' : 'The usual look', L + (l ? 416 : 290), my + 7, 19, l || own ? C.text : C.dim, f('label'));
            const bh = Math.min(48, h - 20), by = my - bh / 2;
            this.button(cv, L + 590, by, 180, bh, 'Own look', !!l, () => { this.c.setModeLook(m, this.c.target().look || this.c.look()); this.say(MODES[m] + ' has its own look now'); }, 'keep:' + m, 17);
            this.button(cv, L + 780, by, 150, bh, 'BMW\'s own', own, () => { this.c.setModeLook(m, 'original'); this.kick(); }, 'bmw:' + m, 17);
            this.button(cv, L + 940, by, 160, bh, 'As usual', !l && !own, () => { this.c.setModeLook(m, null); this.kick(); }, 'usual:' + m, 17);
        });
    }

    /* ---------------- My looks ---------------- */

    mine(cv, look) {
        const favs = this.c.favs(), w = LW / 5, cur = look ? JSON.stringify(look) : '';
        for (let i = 0; i < FAVS; i++) {
            const x = L + (i % 5) * w, y = 102 + Math.floor(i / 5) * 168, l = favs[i];
            if (!l) {
                cv.strokeRoundRect(x, y, w - 10, 158, 16, 1.5, C.line);
                if (i === favs.length) {
                    cv.text('+ Save', x + (w - 10) / 2, y + 76, 22, C.blueHi, f('bold', { align: 'center' }));
                    cv.text('what is on now', x + (w - 10) / 2, y + 102, 16, C.dim, f('label', { align: 'center' }));
                    cv.target(x, y, w - 10, 158, () => { this.c.saveFav(); this.say('Saved'); }, 'fav:add', 16);
                }
                continue;
            }
            const on = JSON.stringify(l) === cur;
            cv.roundRect(x, y, w - 10, 158, 16, on ? '#ffffff26' : C.tile);
            if (on) cv.strokeRoundRect(x, y, w - 10, 158, 16, 2.5, C.blueHi);
            this.strip(cv, x + 14, y + 14, w - 38, 70, l.kind === 'solid' ? [l.upper.rgb, l.lower.rgb] : l.palette, 10);
            cv.text(this.del ? 'Remove' : fit(cv, l.name || 'Your look', 20, 'bold', w - 38), x + 14, y + 116, 20, this.del ? C.warn : C.text, f('bold'));
            cv.text(KIND[l.kind] + ' · ' + l.upper.bright + '%', x + 14, y + 140, 15, C.dim, f('label'));
            cv.target(x, y, w - 10, 158, () => { if (this.del) { this.c.dropFav(i); this.del = false; this.kick(); } else this.put(l); }, 'fav:' + i, 16);
        }
        if (favs.length) this.button(cv, L + LW - 200, 452, 190, 40, this.del ? 'Done' : 'Remove one', this.del, () => { this.del = !this.del; this.kick(); }, 'fav:del', 17);
    }

    /* ---------------- what is on now ---------------- */

    note() {
        const li = this.app.lights, a = this.app;
        if (a.others.comfort) return 'Standing aside: the Comfort tool runs the lights';
        if (a.ambient.lightBlocked) return 'BMW\'s ambient light is off in its menu';
        if (li.state === 'finding') return 'Looking for the car\'s lights...';
        if (li.state === 'none') return 'The car\'s lights do not answer yet';
        if (li.error) return 'The car is not taking colours right now';
        return null;
    }

    panel(cv, look, now) {
        const c = this.c, on = c.on(), set = this.ctx.settings;
        cv.roundRect(PX, 48, PW, 452, 20, '#ffffff0a');
        cv.strokeRoundRect(PX, 48, PW, 452, 20, 1, C.line);
        const t = now - this.app.lights.t0;
        // both sides of the cabin: the upper line and the lower glow
        [0, 1].forEach((bus) => {
            const x = PX + 24 + bus * 164, w = 148;
            ['upper', 'lower'].forEach((part, k) => {
                const v = look ? S.lightAt(look, { part, bus, name: '' }, t) : { rgb: [60, 70, 90], bright: 40 };
                const a = 0.15 + 0.85 * v.bright / 100, y = 72 + k * 38;
                cv.roundRect(x, y, w, k ? 22 : 30, k ? 11 : 10, v.rgb.concat([Math.round(255 * a)]));
            });
        });
        const why = c.target().why, name = look ? look.name || nameOf(look.upper.rgb) || 'Your look' : 'BMW\'s own light';
        cv.text(fit(cv, name, 26, 'bold', PW - 48), PX + 24, 170, 26, C.text, f('bold'));
        const sub = this.note() || (look ? KIND[look.kind] + (why === 'mode' ? ' · ' + MODES[c.modeKey()] : why === 'night' ? ' · Night' : why === 'vary' ? ' · Shuffle' : why === 'dash' ? ' · From your dash' : '') : 'Pick a colour or animation');
        cv.text(fit(cv, sub, 16, 'label', PW - 48), PX + 24, 194, 16, this.note() ? C.warn : C.dim, f('label'));
        if (look) {
            const b = look.upper.bright;
            const step = (d) => () => { const n = Math.max(5, Math.min(100, Math.round((b + d) / 10) * 10)); this.put({ upper: Object.assign({}, look.upper, { bright: n }), lower: Object.assign({}, look.lower, { bright: n }) }); };
            cv.text('Brightness', PX + 24, 232, 17, C.dim, f('bold'));
            this.button(cv, PX + 24, 242, 72, 48, '-', false, step(-10), 'br-', 28);
            for (let i = 0; i < 10; i++) cv.roundRect(PX + 110 + i * 14, 254, 10, 24, 4, i < b / 10 ? C.blue : '#ffffff18');
            this.button(cv, PX + PW - 96, 242, 72, 48, '+', false, step(10), 'br+', 28);
            if (S.moves(look) && S.REACT.slice(0, 6).indexOf(look.kind) < 0) {
                cv.text('Speed', PX + 24, 322, 17, C.dim, f('bold'));
                [[1, 'Slow'], [2, 'Normal'], [3, 'Fast']].forEach(([n, s], i) => this.button(cv, PX + 24 + i * 106, 332, 100, 44, s, look.speed === n, () => this.put({ speed: n }), 'speed:' + n, 17));
            }
            this.button(cv, PX + 24, 392, PW - 48, 40, 'Surprise me', false, () => this.surprise(), 'surprise', 17);
        }
        this.button(cv, PX + 24, 442, PW - 48, 46, on ? 'Back to BMW\'s own light' : 'Turn Hazway light on', !on, () => {
            this.app.active();
            if (on) c.carColour(); else { set.set('on', true); c.apply(); }
            this.kick();
        }, 'onoff', 18);
    }

    surprise() {
        const now = this.c.target().look, br = now ? now.upper.bright : 90;
        if (Math.random() < 0.7) { const l = LOOKS.filter((x) => !now || x.id !== now.id); this.put(make(l[Math.floor(Math.random() * l.length)].id, br)); return; }
        const x = ALL[Math.floor(Math.random() * ALL.length)];
        this.put({ kind: 'solid', name: x.name, speed: 2, upper: { rgb: x.rgb, bright: br }, lower: { rgb: x.rgb, bright: br } });
    }
}

module.exports = { Page };
