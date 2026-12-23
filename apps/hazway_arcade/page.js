'use strict';
/**
 * page.js - Hazway Arcade's screen: the three games to pick from, and the game itself.
 *
 * Controls: the iDrive knob turns to steer, its press is the action, pushed left it pauses; or a finger on the screen.
 * While a game runs it takes both (display.js hands them over); its menus are ordinary buttons of the kit's.
 * Parked only, always: with the car rolling, or its speed not known, nothing plays.
 */
const G = require('./kit/gauges');
const rec = require('./kit/record');
const fonts = require('./kit/fonts');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');
const mf = require('./musicfonts');
const SPR = require('./sprites');
const { Motorway, Space, Bricks, ROAD, BR, W, TOP, BOT } = require('./games');
Object.keys(mf).forEach((k) => fonts.add(k, mf[k]));

const H = 520, IDS = {}, BASE = 0x485b0000;
const font = (f, more) => Object.assign({ literal: true, font: f }, more || {});
const GAMES = [
    { id: 'motorway', name: 'Motorway', make: (r) => new Motorway(r), how: 'Turn the iDrive knob to change lane. Press for nitro.', touch: 'Or touch the lane you want.' },
    { id: 'space', name: 'Deep space', make: (r) => new Space(r), how: 'Turn the iDrive knob to fly up and down. Press for a bomb.', touch: 'Or drag your finger.' },
    { id: 'bricks', name: 'Brick breaker', make: (r) => new Bricks(r), how: 'Turn the iDrive knob to move. Press to launch.', touch: 'Or drag your finger.' },
];
const PLAIN = { me: '#2973e0', red: '#e06018', black: '#444444', taxi: '#ffcc00', green: '#50b030', truck: '#444444', van: '#e06018', br: '#4cc0f0' };
const TILTS = { 1: 'N', 2: 'N', 4: 'E', 5: 'E', 7: 'S', 8: 'S', 10: 'W', 11: 'W' };

class Page {
    constructor(app) {
        this.app = app; this.ctx = app.ctx; this.mode = 'menu'; this.game = null; this.which = 0; this.last = 0; this.dirty = true; this.best = {};
        this.file = path.join(this.ctx.dataDir || '.', 'scores.json');
        try { const j = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (j && typeof j === 'object') this.best = j; } catch (e) { /* none yet */ }
    }
    start() {
        this._input();
        this.loop = this.ctx.loop('MAIN', 30, () => this.render());
        this.render();
    }
    kick() { this.dirty = true; if (this.loop && this.loop.kick) this.loop.kick(); }
    playing() { return this.mode === 'play' && !!this.game && !this.game.over; }
    /** The Store's renderer runs this screen: needed to play (without it the page is a few pictures a second). */
    able() { const d = this.ctx.display; try { return !!(d && d.own && d.own()); } catch (e) { return false; } }

    /** The knob and the finger go to the game while one runs, else to the kit as always. */
    _input() {
        const d = this.ctx.display;
        if (!d || !d._ccu || !d._touch) return;
        const ccu = d._ccu, touch = d._touch;
        d._ccu = (v) => {
            if (!this.playing() || d.sheet) return ccu.call(d, v);
            const k = Number(v.frontRotaryEncoderOperation), pb = Number(v.frontRotaryEncoderPushButton), df = Number(v.frontRotaryEncoderDeflection), L = d.ccuLast;
            d.ccuLast = { k, pb, df };
            if (!L || (pb === 15 && df === 15)) return undefined;
            const c = ((k - L.k + 32768) & 0xffff) - 32768, down = (x) => x === 1 || x === 2, tilt = TILTS[df] && TILTS[L.df] !== TILTS[df] ? TILTS[df] : null;
            if (c && Math.abs(c) <= 64) this.game.knob(this.ctx.settings.get('reverse') ? -c : c);
            if (down(pb) && !down(L.pb)) this.game.press();
            if (tilt === 'W') this.pause(); else if (tilt === 'N') this.game.knob(-1); else if (tilt === 'S') this.game.knob(1);
            return undefined;
        };
        d._touch = (phase, x, y) => {
            const inPage = x >= 0 && x <= W && y >= 0 && y <= H, corner = x > W - 170 && y < 104;      // the pause button is the kit's
            if (!this.playing() || d.sheet || (!this.finger && (!inPage || corner))) return touch.call(d, phase, x, y);
            if (phase === 3) {
                const f = this.finger; this.finger = null;
                if (f && Date.now() - f.t < 260 && Math.abs(x - f.x) < 26 && Math.abs(y - f.y) < 26) {
                    if (this.game instanceof Bricks) this.game.press(); else if (f.last && f.t - f.last < 450) this.game.press();        // a tap launches; two quick ones: nitro, bomb
                    this.tapT = f.t;
                }
                return undefined;
            }
            if (phase === 1 || !this.finger) this.finger = { x, y, t: Date.now(), last: this.tapT };
            this.game.touch(x, Math.min(BOT, Math.max(TOP, y)));
            return undefined;
        };
    }

    /** Why nothing may play now, or ''. */
    barred() {
        const p = this.app.parked;
        if (p.moving()) return 'Park up to play';
        if (p.speed() === null && this.app.live) return 'Waiting for the car to say it is parked';
        return '';
    }
    open(i) { if (this.barred()) return; this.which = i; this.game = GAMES[i].make(); this.mode = 'play'; this.ready = 1.2; this.finger = null; this.kick(); }
    pause() { if (this.mode === 'play' && this.game && !this.game.over) { this.mode = 'pause'; this.kick(); } }
    menu() { this.mode = 'menu'; this.game = null; this.kick(); }
    _score() {
        const g = GAMES[this.which], s = Math.floor(this.game.score);
        this.fresh = s > (this.best[g.id] || 0);
        if (this.fresh) { this.best[g.id] = s; try { fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.best)); fs.renameSync(this.file + '.tmp', this.file); } catch (e) { this.app.log.info('scores: ' + e.message); } }
    }

    render() {
        const now = Date.now(), dt = Math.min(0.05, (now - this.last) / 1000), bar = this.barred();
        if (this.mode === 'play' && (bar || now - this.last > 1500)) { if (this.game && !this.game.over && this.last) { this.mode = 'pause'; this.dirty = true; } }
        if (bar !== this.barWas) { this.barWas = bar; this.dirty = true; }
        const live = this.mode === 'play';
        if (!live && !this.dirty && now - this.last < 1000) return null;
        if (live && now - this.last < 14) return null;
        this.last = now; this.dirty = false;
        if (live) {
            const was = this.game.over;
            if (this.ready > 0) this.ready -= dt; else this.game.step(dt);
            if (this.game.over && !was) { this.endAt = now; this._score(); }
            if (this.game.over && now - this.endAt > 1100) this.mode = 'over';
        }
        const cv = this.ctx.canvas(W, H);
        this.draw(cv);
        return this.ctx.ui.image('MAIN_GFX', cv);
    }

    /** Picture `name` with its middle on x, y, k times its size; plain shapes where the renderer takes no pictures. */
    spr(cv, name, x, y, kx, ky) {
        const s = SPR[name]; if (!s) return;
        const w = s[0] * (kx || 1), h = s[1] * (ky || kx || 1), gpu = this.ctx.display && this.ctx.display.gpu;
        if (gpu && gpu.info && !gpu.info.pixmap) { cv.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.3, PLAIN[name] || PLAIN[name.slice(0, 2)] || '#c8ccd4'); return; }
        if (!IDS[name]) { IDS[name] = BASE + Object.keys(IDS).length + 1; rec.setImage(IDS[name], s[0], s[1], zlib.inflateSync(Buffer.from(s[2], 'base64'))); }
        cv.image(IDS[name], x - w / 2, y - h / 2, w, h);
    }
    txt(cv, s, x, y, size, c, align, f) { cv.text(s, x, y, size, c || '#ffffff', font(f || 'mtitle', align ? { align } : {})); }

    draw(cv) {
        cv.clear('#0a0d14');
        if (this.mode === 'menu') this.drawMenu(cv);
        else {
            const g = this.game, sh = g.shake * g.shake * 9, ox = sh * Math.sin(g.t * 71), oy = sh * Math.cos(g.t * 57);
            this['draw_' + GAMES[this.which].id](cv, g, ox, oy);
            g.bits.forEach((b) => { const k = 1 - b.t / b.d; cv.circle(b.x + ox, b.y + oy, b.r * k + 0.5, G.withAlpha(b.c, Math.min(1, k * 1.6))); });
            g.words.forEach((w) => this.txt(cv, w.text, w.x, w.y, 25, G.withAlpha(w.c, Math.min(1, (0.9 - w.t) * 3)), 'center'));
            this.hud(cv, g);
            if (this.mode === 'pause') this.panel(cv, this.barred() || 'Paused', '', [['Carry on', () => { if (!this.barred()) { this.mode = 'play'; this.ready = 0.8; this.last = Date.now(); this.kick(); } }], ['Start again', () => this.open(this.which)], ['Games', () => this.menu()]]);
            else if (this.mode === 'over') this.panel(cv, this.fresh ? 'New best' : 'Game over', Math.floor(g.score).toLocaleString('en-GB'), [['Play again', () => this.open(this.which)], ['Games', () => this.menu()]]);
            else {
                if (this.ready > 0) { cv.roundRect(W / 2 - 380, 214, 760, 104, 10, '#04060ad8'); this.txt(cv, GAMES[this.which].how, W / 2, 258, 27, '#ffffff', 'center'); this.txt(cv, GAMES[this.which].touch, W / 2, 294, 22, '#ffffffb0', 'center', 'mtext'); }
                cv.roundRect(W - 76, 48, 52, 44, 8, '#04060a90'); cv.fillRect(W - 58, 59, 5, 22, '#ffffff'); cv.fillRect(W - 47, 59, 5, 22, '#ffffff');
                cv.target(W - 160, 40, 160, 62, () => this.pause(), 'pause', 8);
            }
        }
        G.frame(cv, this.ctx.theme(), [], -1, []);
    }

    hud(cv, g) {
        cv.roundRect(24, 48, 188, 44, 8, '#04060a90');
        this.txt(cv, Math.floor(g.score).toLocaleString('en-GB'), 42, 80, 30);
        if (g.lives !== undefined) for (let i = 0; i < g.lives; i++) cv.circle(238 + i * 26, 70, 8, '#ff4a40');
    }

    panel(cv, title, big, keys) {
        cv.fillRect(0, 36, W, H - 36, '#04060ab0');
        this.txt(cv, title, W / 2, big ? 176 : 220, 46, '#ffffff', 'center');
        if (big) { this.txt(cv, big, W / 2, 278, 96, '#ffffff', 'center'); this.txt(cv, 'Best ' + (this.best[GAMES[this.which].id] || 0).toLocaleString('en-GB'), W / 2, 322, 25, '#ffffffa0', 'center', 'mtext'); }
        const w = 236, x0 = W / 2 - (keys.length * (w + 20) - 20) / 2;
        keys.forEach(([t, run], i) => { const x = x0 + i * (w + 20); cv.roundRect(x, 366, w, 66, 10, i ? '#ffffff26' : '#ffffff'); this.txt(cv, t, x + w / 2, 408, 26, i ? '#ffffff' : '#0a0d14', 'center'); cv.target(x, 360, w, 78, run, 'key:' + t, 10); });
    }

    /* ---------------- the games to pick from ---------------- */
    drawMenu(cv) {
        const bar = this.barred() || (this.app.live && !this.able() ? 'The games need the Store\'s Renderer' : '');
        const w = 494, h = 372, y = 104;
        GAMES.forEach((g, i) => {
            const x = 40 + i * (w + 19), ph = 262;
            cv.clip(x, y, w, ph);
            if (i === 0) {
                cv.fillRect(x, y, w, ph, '#2fa35a'); cv.fillRect(x, y + 34, w, ph - 68, '#555c66'); cv.fillRect(x, y + 34, w, 5, '#ffffff'); cv.fillRect(x, y + ph - 39, w, 5, '#ffffff');
                [1, 2].forEach((l) => { for (let k = 0; k < 7; k++) cv.fillRect(x + 14 + k * 78, y + 32 + l * 66, 42, 4, '#ffffffb0'); });
                this.spr(cv, 'me2', x + 130, y + 131, 1); this.spr(cv, 'taxi', x + 330, y + 67, 1); this.spr(cv, 'red', x + 400, y + 195, 1); this.spr(cv, 'truck', x + 150, y + 196, 1); this.spr(cv, 'pstar', x + 270, y + 131, 1); this.spr(cv, 'tree', x + 60, y + 8, 0.8); this.spr(cv, 'tree', x + 420, y + ph - 4, 0.8);
            } else if (i === 1) {
                cv.gradientRect(x, y, w, ph, [[0, '#141a3a'], [1, '#2a1a44']]);
                for (let k = 0; k < 34; k++) cv.circle(x + (k * 137) % w, y + (k * 71) % ph, 1 + (k % 3) * 0.6, '#ffffffa0');
                this.spr(cv, 'flame', x + 66, y + 136, 1); this.spr(cv, 'ship', x + 108, y + 136, 1); this.spr(cv, 'shot', x + 190, y + 136, 1); this.spr(cv, 'shot', x + 276, y + 136, 1);
                this.spr(cv, 'foe1', x + 380, y + 76, 1); this.spr(cv, 'foe1', x + 430, y + 142, 1); this.spr(cv, 'met1', x + 300, y + 212, 1); this.spr(cv, 'met3', x + 226, y + 52, 1);
            } else {
                cv.gradientRect(x, y, w, ph, [[0, '#0e2038'], [1, '#0a1220']]);
                ['WW.WW', 'WWBWW', 'WW.WW'].forEach((r, j) => r.split('').forEach((c, k) => { if (c !== '.') this.spr(cv, 'br' + c, x + 63 + k * 92, y + 40 + j * 46, 1); }));
                this.spr(cv, 'ball', x + 300, y + 192, 1); this.spr(cv, 'paddle', x + 236, y + 236, 0.9);
            }
            cv.noclip();
            cv.fillRect(x - 20, y, 20, ph, '#0a0d14'); cv.fillRect(x + w, y, 20, ph, '#0a0d14');
            cv.fillRect(x, y + ph, w, h - ph, '#171c27');
            this.txt(cv, g.name, x + 24, y + ph + 48, 36); this.txt(cv, 'Best ' + (this.best[g.id] || 0).toLocaleString('en-GB'), x + 24, y + ph + 84, 22, '#ffffffa0', null, 'mtext');
            if (i === 2) { cv.fillRect(0, 36, W, y - 36, '#0a0d14'); this.txt(cv, 'Hazway Arcade', 40, 80, 34); this.txt(cv, bar || 'Parked only', W - 40, 80, 23, bar ? '#ffc04a' : '#ffffff90', 'right', 'mtext'); }
            const px = x + w - 62, py = y + ph + 55; cv.circle(px, py, 32, bar ? '#ffffff20' : '#ffffff'); cv.quad([[px - 9, py - 14], [px + 15, py], [px - 9, py + 14], [px - 9, py + 14]], bar ? '#ffffff60' : '#0a0d14');
            cv.target(x, y, w, h, () => this.open(i), 'game:' + g.id, 4);
        });
    }

    /* ---------------- Motorway ---------------- */
    draw_motorway(cv, g, ox, oy) {
        const ry = ROAD.y + oy, rh = ROAD.lane * ROAD.n, d = g.road || 0;
        cv.fillRect(0, 36, W, H - 36, '#2fa35a');
        for (let k = 0; k < 9; k++) { const x = (((k * 200 - d) % 1800) + 1800) % 1800 - 100; cv.fillRect(x, 36, 100, H - 36, '#2a9a53'); }
        cv.fillRect(0, ry - 12, W, rh + 24, '#8a9099'); cv.fillRect(0, ry - 6, W, rh + 12, '#4e555f'); cv.fillRect(0, ry, W, 4, '#ffffff'); cv.fillRect(0, ry + rh - 4, W, 4, '#ffffff');
        for (let l = 1; l < ROAD.n; l++) for (let k = 0; k < 12; k++) { const x = (((k * 150 - d) % 1800) + 1800) % 1800 - 120; cv.fillRect(x, ry + l * ROAD.lane - 2, 74, 4, '#ffffffa8'); }
        // the verges
        for (let k = 0; k < 12; k++) {
            const span = 2640, x = (((k * 220 - d) % span) + span) % span - 200, n = Math.floor((k * 220 - d) / span), pickd = ((k * 7 + n * 5) % 6 + 6) % 6, name = ['tree', 'bush', 'tree', 'rock', 'bush', 'tree'][pickd];
            this.spr(cv, name, x, 494 + (pickd % 3) * 12 + oy, 1); if (k % 2) this.spr(cv, name === 'rock' ? 'bush' : name, x + 90, 44 - (pickd % 3) * 8 + oy, 0.8);
        }
        g.items.forEach((p) => this.spr(cv, p.s, p.x + ox, p.y + Math.sin(g.t * 6 + p.x * 0.01) * 4 + oy, 1.1));
        g.cars.forEach((c) => { cv.roundRect(c.x - 50 + ox, c.y - 22 + oy, 108, 56, 16, '#00000038'); this.spr(cv, c.s, c.x + ox, c.y + oy, c.fly ? 1 + Math.sin(Math.min(1, c.fly) * 3.1) * 0.35 : 1); });
        if (g.boost) for (let i = 0; i < 3; i++) this.spr(cv, 'flame', g.x - 62 - i * 20 + ox, g.y + (i % 2 ? 12 : -12) + oy, 1.5 - i * 0.2 + 0.2 * Math.sin(g.t * 40 + i), 1.4);
        cv.roundRect(g.x - 46 + ox, g.y - 22 + oy, 100, 56, 16, '#00000040');
        this.spr(cv, 'me' + Math.max(0, Math.min(4, Math.round(2 + g.tilt * 2))), g.x + ox, g.y + oy, 1);
        cv.roundRect(226, 48, 150, 44, 8, '#04060a90'); this.txt(cv, Math.round(g.mph) + ' mph', 301, 79, 25, '#ffffff', 'center');
        cv.roundRect(390, 48, 250, 44, 8, '#04060a90'); this.txt(cv, 'Nitro', 406, 78, 22, g.nitro >= 1 ? '#7cc4ff' : '#ffffffb0');
        cv.roundRect(478, 64, 146, 12, 6, '#ffffff30'); const f = g.boost ? g.boost / 2.6 : g.nitro; if (f > 0.05) cv.roundRect(478, 64, 146 * f, 12, 6, '#3f96ff');
    }

    /* ---------------- Deep space ---------------- */
    draw_space(cv, g, ox, oy) {
        cv.gradientRect(0, 36, W, H - 36, [[0, '#0e1430'], [0.55, '#1a1640'], [1, '#281838']]);
        for (let k = 0; k < 90; k++) { const v = 24 + (k % 4) * 34, x = (((k * 397.3 - g.t * v) % (W + 20)) + W + 20) % (W + 20) - 10; cv.fillRect(x, 40 + (k * 173) % 476, 1.5 + (k % 4) * 0.8, 1.5 + (k % 4) * 0.5, ['#ffffff50', '#ffffff70', '#cfe4ffa0', '#ffffffd0'][k % 4]); }
        g.items.forEach((p) => this.spr(cv, p.s, p.x + ox, p.y + oy, 1.15));
        g.shots.forEach((s) => this.spr(cv, 'shot', s.x + ox, s.y + oy, 1)); g.fire.forEach((s) => this.spr(cv, 'hit', s.x + ox, s.y + oy, 1.1, 1.6));
        g.foes.forEach((f) => { this.spr(cv, f.s, f.x + ox, f.y + oy, f.lit ? 1.08 : 1); });
        if (!g.over && (!g.safe || Math.floor(g.t * 12) % 2)) {
            this.spr(cv, 'flame', g.x - 40 + ox, g.y + oy, 1.1 + 0.3 * Math.sin(g.t * 45), 1.1); this.spr(cv, 'ship', g.x + ox, g.y + oy, 1);
            if (g.guard) this.spr(cv, 'shield', g.x + 6 + ox, g.y + oy, 1);
        }
        if (g.flash) cv.fillRect(0, 36, W, H - 36, [200, 230, 255, Math.round(170 * g.flash)]);
        cv.roundRect(326, 48, 132, 44, 8, '#04060a90'); this.txt(cv, 'Bombs ' + g.bombs, 392, 78, 22, g.bombs ? '#ffffff' : '#ffffff70', 'center');
    }

    /* ---------------- Brick breaker ---------------- */
    draw_bricks(cv, g, ox, oy) {
        cv.gradientRect(0, 36, W, H - 36, [[0, '#12294a'], [1, '#0a1220']]);
        g.bricks.forEach((b) => { this.spr(cv, 'br' + b.c, b.x + ox, b.y + oy, 1); });
        g.items.forEach((p) => this.spr(cv, p.s, p.x + ox, p.y + oy, 1.15));
        this.spr(cv, 'paddle', g.x + ox, g.y + oy, g.w / 177, 1);
        g.balls.forEach((b) => this.spr(cv, 'ball', b.x + ox, b.y + oy, 1));
        cv.roundRect(326, 48, 112, 22, 8, '#04060a00'); this.txt(cv, 'Wall ' + (g.level + 1), 326, 78, 22, '#ffffffb0');
    }
}
module.exports = { Page, GAMES };
