'use strict';
/**
 * page.js - Hazway Music's centre-screen page, drawn on the kit's canvas screen (kit/runtime/display.js: on the Store's
 * renderer it fills the screen at up to 60 fps and every tap or controller press lands on a target; without the
 * renderer the same drawing goes to the HMI as a picture). Without a cover: Portimao Blue.
 *
 * The page is the playing song's cover, far out of focus; the record comes out of its sleeve while it plays.
 * Three tabs: Now Playing (cover, title, artist, controls, timed lyrics), Playlists (the owner's Spotify playlists, a
 * tap plays one), Spotify (link with a QR code, unlink). Plain Node 8 (the car's 8.16.2).
 */
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const qrcode = require('./qrcode');
const { plain } = require('./nowplaying');
const fonts = require('./kit/fonts');
const mf = require('./musicfonts');
Object.keys(mf).forEach((k) => fonts.add(k, mf[k]));

const W = 1600, H = 520;
const C = {
    bg: '#04060a', glow: '#0a1830', text: '#f0f3f8', dim: '#8a96a8', faint: '#4a5568', line: '#ffffff14',
    blue: '#2973e0', blueHi: '#5a9bff', blueDeep: '#0c2a5e', green: '#3ddc84', warn: '#ffb020', panel: '#0b1018',
};
const TABS = [['now', 'Now Playing'], ['lists', 'Playlists'], ['spotify', 'Spotify']];
const ART = { x: 40, y: 104, s: 360 };      // the cover
const WAVE_N = 152;                         // bars in the wave
const TX = 590, TW = 970;                   // the song and its lyrics, beside the record
const LEAD = 0;             // s: lines show as they are sung (they were 0.15 s early: with CarPlay's own lag, ahead)

Object.assign(themes.THEMES.m_tricolour, { sel: C.blue, selText: '#ffffff', accent2: C.blueHi, bg: C.bg });

/** A filled triangle (the recorder draws convex quads: the last point twice). */
function tri(cv, p, c) { return cv.quad([p[0], p[1], p[2], p[2]], c); }
function clock(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
const lit = { literal: true };
const font = (f, more) => Object.assign({ literal: true, font: f }, more || {});

/** Cut text to width with "...". */
function fit(cv, s, size, f, w) {
    if (cv.textWidth(s, size, font(f)) <= w) return s;
    let t = s;
    while (t.length > 1 && cv.textWidth(t + '...', size, font(f)) > w) t = t.slice(0, -1);
    return t.replace(/\s+$/, '') + '...';
}
/** Words into rows no wider than w (at most max rows, the last cut with "..."). */
function wrap(cv, s, size, f, w, max) {
    const words = String(s).split(' '), rows = [];
    let row = '';
    words.forEach((wd) => {
        const tryRow = row ? row + ' ' + wd : wd;
        if (!row || cv.textWidth(tryRow, size, font(f)) <= w) row = tryRow;
        else { rows.push(row); row = wd; }
    });
    if (row) rows.push(row);
    if (rows.length > max) { const keep = rows.slice(0, max); keep[max - 1] = fit(cv, rows.slice(max - 1).join(' '), size, f, w); return keep; }
    return rows;
}

/** A song's own outline for the wave: loud and quiet passages worked out from its name (0.45 .. 1). */
function outline(name, n) {
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619) >>> 0;
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = (h + 0x9e3779b9) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const slow = Array.from({ length: 14 }, rnd), out = [];
    for (let i = 0; i < n; i++) {
        const p = i / n * 13, k = Math.floor(p), t = p - k, s = slow[k] + (slow[Math.min(13, k + 1)] - slow[k]) * t * t * (3 - 2 * t);
        out.push(0.45 + 0.55 * (0.5 * s + 0.5 * rnd()));
    }
    return out;
}

class Page {
    constructor(app) {
        this.app = app; this.ctx = app.ctx;
        this.tab = 'now';
        this.listPage = 0;
        this.scroll = { idx: -1, from: 0, at: 0 };
        this.toast = null;
        this.dirty = true; this.lastDraw = 0; this.animUntil = 0; this.slowUntil = 0; this.waveUntil = 0; this.wakeAt = 0;
    }
    start() {
        this.loop = this.ctx.loop('MAIN', 15, () => this.render());
        this.ctx.settings.onChange(() => this.kick());
        this.render();
    }
    kick() { this.dirty = true; if (this.loop && this.loop.kick) this.loop.kick(); }
    /** The car's renderer draws this screen (GPU), else pictures to the HMI (software: every frame is costly). */
    gpu() { const d = this.ctx.display; try { return !!(d && d.active && d.active('MAIN')); } catch (e) { return false; } }
    say(text, ms) { this.toast = { text, until: Date.now() + (ms || 3500) }; this.kick(); this.wake(this.toast.until + 20); }

    /**
     * Called every screen refresh (up to 60 times a second on the renderer): a new frame only when something changed
     * or moves (a tap, a new lyric line, a line sliding in, words lighting up, the colour easing), else a few times a
     * second for the progress bar. Drawing every refresh kept the car's processor busy for nothing.
     */
    render() {
        const now = Date.now(), gpu = this.gpu();
        let gap;
        if (this.dirty || (this.wakeAt && now >= this.wakeAt)) gap = 0;
        else if (now < this.animUntil) gap = gpu ? 33 : 160;
        else if (now < this.waveUntil) gap = gpu ? 40 : 400;
        else if (now < this.slowUntil) gap = gpu ? 90 : 400;
        else gap = gpu ? 333 : 1000;
        if (now - this.lastDraw < gap) return null;
        this.dirty = false; this.lastDraw = now; this.wakeAt = 0;
        this.light = !gpu;                // software: no glow
        const cv = this.ctx.canvas(W, H);
        this.draw(cv, now);
        return this.ctx.ui.image('MAIN_GFX', cv);
    }
    /** Draw again by then (ms clock), at the latest. */
    wake(at) { if (at > Date.now() && (!this.wakeAt || at < this.wakeAt)) this.wakeAt = at; }

    /** The whole page on cv (a record.js Recorder, or anything with its drawing calls). */
    draw(cv, now) {
        const a = this.app, bottom = G.pageBottom ? G.pageBottom(cv) : 512;
        cv.clear(C.bg);
        const np0 = a.current(), img0 = np0 ? a.art.forSong(np0) : null;
        this.np = np0; this.img = img0;
        // the cover's colour (Portimao Blue without one), easing over as the song changes
        const want = img0 && img0.tint ? img0.tint : [41, 115, 224];
        const was = this.tint || want, k = 0.12;
        this.tint = [0, 1, 2].map((i) => was[i] + (want[i] - was[i]) * k);
        if (this.tint.some((v, i) => Math.abs(v - want[i]) > 1)) this.animUntil = now + 120;
        const T = this.tint, shade = (f, al) => [T[0] * f, T[1] * f, T[2] * f, al * 255];
        // the page is the cover, far out of focus
        if (img0 && img0.bg) cv.image(img0.bg, 0, 0, W, Math.max(H, bottom + 8));
        else cv.gradientRect(0, 0, W, bottom + 8, [[0, shade(0.42, 1)], [0.55, shade(0.16, 1)], [1, C.bg]]);
        if (this.tab !== 'now') cv.fillRect(0, 0, W, Math.max(H, bottom + 8), '#04060a9c');
        // another cover: the page comes up out of the dark
        const key = img0 ? img0.id + ':' + img0.tint.join() : 'none';
        if (key !== this.artKey) { this.artAt = this.artKey === undefined ? 0 : now; this.artKey = key; }
        const up = Math.min(1, (now - (this.artAt || 0)) / 450);
        if (up < 1 && !this.light) { cv.fillRect(0, 0, W, Math.max(H, bottom + 8), [4, 6, 10, Math.round(230 * (1 - up) * (1 - up))]); this.animUntil = Math.max(this.animUntil, now + 60); }
        const sp = a.spotify;
        G.frame(cv, this.ctx.theme(), [], -1, [
            sp.linked() && a.online() ? { text: 'SPOTIFY', color: C.green } : null,
        ]);
        this.tabs(cv);
        if (this.tab === 'now') this.nowTab(cv, now, bottom);
        else if (this.tab === 'lists') this.listsTab(cv, bottom);
        else this.spotifyTab(cv, now, bottom);
        if (this.toast && now < this.toast.until) {
            const tw = cv.textWidth(this.toast.text, 22, font('mtext')) + 48;
            cv.roundRect(W / 2 - tw / 2, bottom - 58, tw, 44, 22, '#000000d0');
            cv.strokeRoundRect(W / 2 - tw / 2, bottom - 58, tw, 44, 22, 1.5, C.blue);
            cv.text(this.toast.text, W / 2, bottom - 29, 22, C.text, font('mtext', { align: 'center' }));
        }
    }

    /** The cover's colour made light enough to read on the page. */
    hi() { const T = this.tint || [41, 115, 224]; return T.map((v) => Math.min(255, v * 0.55 + 125)).concat(255); }

    tabs(cv) {
        let x = 40;
        TABS.forEach(([id, name]) => {
            const on = this.tab === id, w = cv.textWidth(name, 23, font('mtitle'));
            cv.text(name, x, 74, 23, on ? '#ffffff' : '#ffffff80', font('mtitle'));
            if (on) cv.fillRect(x, 84, w, 3, this.hi());
            cv.target(x - 14, 42, w + 28, 50, () => { this.tab = id; if (id === 'lists' && !this.app.spotify.playlists) this.app.spotify.refreshPlaylists(); this.kick(); }, 'tab:' + id, 12);
            x += w + 44;
        });
    }

    /* ---------------- Now Playing ---------------- */
    nowTab(cv, now, bottom) {
        const np = this.np, on = !!(np && np.playing), hi = this.hi();
        // the record comes out of its sleeve while the music plays, and goes back when it stops
        const out = on ? 1 : np ? 0.42 : 0, was = this.out === undefined ? out : this.out;
        this.out = this.light || Math.abs(out - was) < 0.004 ? out : was + (out - was) * 0.16;
        if (this.out !== out) this.animUntil = Math.max(this.animUntil, now + 60);
        if (on && !this.light) this.slowUntil = now + 200;
        if (this.out > 0.02) this.record(cv, ART.x + ART.s / 2 + this.out * (ART.s / 2 - 22), ART.y + ART.s / 2, ART.s / 2 - 10, now, on);
        this.sleeve(cv, this.img);
        // the song: beside its lyrics a heading, without them the whole page
        const L = this.app.lyrics.state, sung = np && !np.noTitle && !this.app.drivingLock() && ((L.status === 'synced' && L.lines.length) || (L.status === 'plain' && L.plain.length));
        if (!np) {
            cv.text('Nothing playing', TX, 270, 64, C.text, font('mtitle'));
            cv.text('Play something on your phone and it shows here.', TX, 324, 27, '#ffffffa8', font('mtext'));
        } else if (sung) {
            cv.text(fit(cv, plain(np.title), 40, 'mtitle', TW - 190), TX, 140, 40, C.text, font('mtitle'));
            cv.text(fit(cv, plain(np.artist), 25, 'mtext', TW - 190), TX, 175, 25, hi, font('mtext'));
            this.lyrics(cv, now, np);
        } else this.big(cv, np, hi, L);
        this.progress(cv, np, hi, now, !sung);
        this.controls(cv, W - 40, 70, np);
    }

    /** No lyrics to show: the song as large as it fits, the artist and the album under it. */
    big(cv, np, hi, L) {
        const t = plain(np.title);
        let size = [96, 84, 72].find((z) => cv.textWidth(t, z, font('mtitle')) <= TW), rows = [t];
        if (!size) { size = [66, 58, 50].find((z) => wrap(cv, t, z, 'mtitle', TW, 9).length <= 2) || 50; rows = wrap(cv, t, size, 'mtitle', TW, 2); }
        const lh = size * 1.04, h = rows.length * lh + 46 + (np.album ? 38 : 0);
        let y = 250 - h / 2 + size * 0.78;
        rows.forEach((r) => { cv.text(r, TX - size * 0.04, y, size, C.text, font('mtitle')); y += lh; });
        y += 34 + size * 0.22 - lh;
        y += 14;
        cv.text(fit(cv, plain(np.artist), 36, 'mtext', TW), TX, y, 36, hi, font('mtext'));
        if (np.album) cv.text(fit(cv, plain(np.album), 26, 'mtext', TW), TX, y + 40, 26, '#ffffff90', font('mtext'));
        const st = L.status, say = this.app.drivingLock() ? 'Lyrics are hidden while driving (Settings)'
            : np.noTitle ? '' : st === 'loading' ? 'Finding the lyrics' : st === 'offline' ? 'Lyrics are saved the next time the car is online'
                : st === 'instrumental' ? 'Instrumental' : st === 'notfound' ? 'No lyrics found for this one' : st === 'error' ? 'Couldn\'t get the lyrics, trying again' : '';
        if (say) cv.text(say, TX, 408, 20, '#ffffff70', font('mtext'));
    }

    /** The cover, or Hazway's own sleeve; its edge catches the light and it throws a shadow on the record. */
    sleeve(cv, img) {
        const { x, y, s } = ART;
        for (let i = 0; i < 14; i++) cv.fillRect(x + s + i * 2, y + 3, 2, s - 6, [0, 0, 0, Math.round(120 * Math.pow(1 - i / 14, 2) * Math.min(1, (this.out || 0) * 3))]);
        if (img) cv.image(img.id, x, y, s, s);
        else {
            cv.gradientRect(x, y, s, s, [[0, '#1d5cc0'], [1, '#081a3c']]);
            this.mark(cv, x + s / 2, y + s / 2, s * 0.25);
        }
        cv.fillRect(x, y, s, 1.5, '#ffffff40'); cv.fillRect(x + s - 1.5, y, 1.5, s, '#ffffff30');
    }

    /** The H: two slanted uprights and a rising crossbar (the cluster's monogram). */
    mark(cv, cx, cy, Hh) {
        const sk = 0.2, sw = Hh * 0.17, gx = Hh * 0.46;
        const up = (ox) => [[cx + ox - sw + Hh * sk, cy - Hh], [cx + ox + sw + Hh * sk, cy - Hh], [cx + ox + sw - Hh * sk, cy + Hh], [cx + ox - sw - Hh * sk, cy + Hh]];
        cv.quad(up(-gx), '#f0f3f8'); cv.quad(up(gx), '#f0f3f8');
        const hb = Hh * 0.17, half = gx - sw, rise = 0.16, P = (px, py) => [cx + px - py * sk, cy + py];
        cv.quad([P(-half, -hb + half * rise), P(half, -hb - half * rise), P(half, hb - half * rise), P(-half, hb + half * rise)], C.blueHi);
    }

    /** The record: pressed in black, a few track gaps, light lying across it, a label in the cover's colour that turns. */
    record(cv, cx, cy, r, now, spin) {
        const T = this.tint, dt = Math.min(200, now - (this.spinAt || now)); this.spinAt = now;
        this.turn = ((this.turn || 0) + (spin ? dt * 0.06 : 0)) % 360;        // a slow turn: calm beside the road
        cv.circle(cx, cy, r, '#08090b');
        cv.arc(cx, cy, r - 1.5, r, 0, 360, '#ffffff26');
        [0.93, 0.86, 0.79, 0.72, 0.65, 0.58, 0.51, 0.44].forEach((k, i) => cv.arc(cx, cy, r * k, r * k + (i % 3 === 1 ? 2.2 : 1), 0, 360, i % 3 === 1 ? '#00000080' : '#ffffff12'));
        // the light: soft wedges either side, swaying a little as the record turns
        const sway = Math.sin(this.turn * Math.PI / 180) * 4;
        [30, 27, 24, 21, 18, 15, 12, 9, 6, 3].forEach((h) => { [62, 242].forEach((at) => cv.arc(cx, cy, r * 0.4, r * 0.97, at + sway - h, at + sway + h, [255, 255, 255, 6])); });
        [24, 20, 16, 12, 8, 4].forEach((h) => cv.arc(cx, cy, r * 0.4, r * 0.97, 118 + sway - h, 118 + sway + h, [T[0], T[1], T[2], 11]));
        const lr = r * 0.36;
        cv.circle(cx, cy, lr, [T[0] * 0.8, T[1] * 0.8, T[2] * 0.8, 255]);
        for (let i = 0; i < 3; i++) cv.arc(cx, cy, lr * 0.62, lr * 0.86, this.turn + i * 120, this.turn + i * 120 + 64, '#ffffff66');
        cv.circle(cx, cy, 5, '#08090b');
    }

    /** The song's position as a steady clock: the car tells it about once a second, not to the beat. */
    songClock(np, now) {
        const c = this.clk, dt = c ? (now - c.now) / 1000 : 0;
        let pos = c && np.playing ? c.pos + dt : np.position;
        const err = np.position - pos;
        if (!c || c.key !== np.title || Math.abs(err) > 1 || !np.playing) pos = np.position; else pos += err * Math.min(1, dt * 0.8);
        this.clk = { key: np.title, now, pos };
        return pos;
    }

    /**
     * The wave along the foot of the page: the song's position, moving in its tempo (tempo.js). Each beat starts at the
     * playhead and runs outwards. Its outline is the song's own, always the same for it. Taller beside the big title.
     */
    progress(cv, np, hi, now, tall) {
        const y = 488;
        if (!np || !np.duration) { cv.fillRect(40, y, W - 80, 3, '#ffffff22'); return; }
        const f = font('mtext'), frac = Math.min(1, np.position / np.duration), x0 = 112, x1 = W - 122, xp = x0 + (x1 - x0) * frac;
        cv.text(clock(np.position), 40, y + 8, 21, '#ffffffb8', f); cv.text('-' + clock(np.duration - np.position), W - 40, y + 8, 21, '#ffffffb8', font('mtext', { align: 'right' }));
        const live = this.ctx.settings.get('wave') !== false && !this.light;
        if (!live) {
            cv.fillRect(x0, y - 1, x1 - x0, 3, '#ffffff2c'); cv.fillRect(x0, y - 2, (x1 - x0) * frac, 5, hi); cv.fillRect(xp - 1.5, y - 8, 3, 17, '#ffffff');
            return;
        }
        const pos = this.songClock(np, now), T = this.app.tempo.of(np);
        // it swells as the music starts and settles into a line when it stops
        const want = np.playing ? 1 : 0, was = this.swell === undefined ? want : this.swell;
        this.swell = Math.abs(want - was) < 0.01 ? want : was + (want - was) * 0.14;
        if (np.playing || this.swell !== want) this.waveUntil = now + 200;
        const beat = (pos - T.at) * T.bpm / 60;
        if (this.shapeOf !== np.title + np.artist) { this.shapeOf = np.title + np.artist; this.shape = outline(this.shapeOf, WAVE_N); }
        const step = (x1 - x0) / WAVE_N, up = this.tallK = this.tallK === undefined ? (tall ? 1 : 0) : this.tallK + ((tall ? 1 : 0) - this.tallK) * 0.14;
        for (let i = 0; i < WAVE_N; i++) {
            const x = x0 + (i + 0.5) * step, d = Math.abs(x - xp) / (x1 - x0), b = beat - d * 1.6;      // later further out
            const ph = b - Math.floor(b), n = ((Math.floor(b) % 4) + 4) % 4;
            // a beat: up at once, falling away; the first of the bar strongest, a lighter one between
            const kick = Math.exp(-ph * 2.9) * (n === 0 ? 1 : n === 2 ? 0.92 : 0.82), off = ph > 0.5 ? Math.exp(-(ph - 0.5) * 7) * 0.32 : 0;
            const flow = 0.16 + 0.12 * Math.sin(i * 0.33 - beat * Math.PI * 0.5) + 0.06 * Math.sin(i * 0.81 + beat * Math.PI);
            const near = 1.1 - 0.4 * Math.min(1, d * 1.7);
            const v = Math.min(1, (kick + off) * near + flow) * this.shape[i] * this.swell;
            const room = Math.max(0, Math.min(1, (x - 560) / 160)) * up;                               // clear of the cover
            const hUp = 1.5 + v * (20 + 52 * room), hDn = 1.5 + v * 20;
            cv.fillRect(x - 2, y - hUp, 4, hUp + hDn, x <= xp ? [hi[0], hi[1], hi[2], 255] : [255, 255, 255, 54 + Math.round(70 * v)]);
        }
        cv.fillRect(xp - 1.5, y - 21, 3, 42, '#ffffff');
        if (np.playing && !np.noTitle) cv.target(x0, 466, x1 - x0, 46, () => { const t = Date.now(); this.say(this.app.tempo.tap(np, this.clk ? this.clk.pos + (t - this.clk.now) / 1000 : np.position, t), 2200); this.kick(); }, 'wave', 8);
    }

    /** Play, pause and skip, through Spotify: only when it is linked and online (the car's own buttons always work). */
    controls(cv, xr, cy, np) {
        const sp = this.app.spotify;
        if (!sp.linked() || !this.app.online()) return;
        const cx = xr - 112;
        const btn = (x, r, kind, run, key) => {
            if (kind === 'play') cv.circle(x, cy, r, '#ffffff');
            const c = kind === 'play' ? '#0a0c10' : '#ffffff';
            if (kind === 'play') {
                if (np && np.playing && np.source === 'spotify') { cv.fillRect(x - 9, cy - 11, 6, 22, c); cv.fillRect(x + 3, cy - 11, 6, 22, c); }
                else tri(cv, [[x - 7, cy - 12], [x + 13, cy], [x - 7, cy + 12]], c);
            } else {
                const d = kind === 'next' ? 1 : -1;
                tri(cv, [[x - 11 * d, cy - 13], [x + 8 * d, cy], [x - 11 * d, cy + 13]], c);
                cv.fillRect(d > 0 ? x + 8 : x - 12, cy - 13, 4, 26, c);
            }
            cv.target(x - 38, cy - 34, 76, 68, run, key, 34);
        };
        const go = (fn) => () => {
            if (!sp.linked()) { this.say('Link Spotify (the Spotify tab) to control the music from here'); return; }
            fn().catch((e) => this.say(String(e.message || e)));
        };
        btn(cx - 78, 30, 'prev', go(() => sp.previous()), 'ctl:prev');
        btn(cx, 30, 'play', go(() => sp.playPause()), 'ctl:play');
        btn(cx + 78, 30, 'next', go(() => sp.next()), 'ctl:next');
    }

    /** The lyrics, straight on the page: the line being sung large and white, what comes next under it, fading. */
    lyrics(cv, now, np) {
        const L = this.app.lyrics.state, set = (k) => this.ctx.settings.get(k), timed = L.status === 'synced';
        const src = L.source || 'LRCLIB';
        if (!timed) return this.plainLyrics(cv, now, np, L.plain.filter((x) => x.trim()), src);
        const lines = L.lines, t = (np.position || 0) + (Number(set('lyricsOffset')) || 0);
        let cur = -1;
        this.lyrT = t;
        for (let i = 0; i < lines.length; i++) { if (lines[i].t <= t + LEAD) cur = i; else break; }
        // the next line on time: drawn then, not at the next idle frame
        if (np.playing && lines[cur + 1]) this.wake(now + Math.max(0, (lines[cur + 1].t - LEAD - t) * 1000) + 5);
        if (np.playing && L.words && lines[cur] && lines[cur].words) this.animUntil = now + 150;      // words lighting up
        const large = set('lyricsSize') === 'large', big = large ? 56 : 48, small = large ? 36 : 32;
        // each line takes the rows it needs; the page moves so that the one being sung stands at the same height
        const size = (i) => (i === cur ? big : small), f = font('mtitle');
        const rowsOf = (i) => { const x = plain(lines[i].text); return x ? wrap(cv, x, size(i), 'mtitle', TW - 10, 2) : ['\u00b7 \u00b7 \u00b7']; };
        const tall = (i, n) => n * size(i) * 1.12 + (i === cur ? 26 : 20);
        if (cur !== this.scroll.idx) {
            const step = this.scroll.idx >= 0 && cur === this.scroll.idx + 1;
            this.scroll = { idx: cur, from: step ? small * 1.12 + 40 : 0, at: now };
        }
        const k = Math.min(1, (now - this.scroll.at) / 380), e = Math.pow(1 - k, 3);
        if (k < 1) this.animUntil = Math.max(this.animUntil, this.scroll.at + 400);
        const top = 196, foot = 470, base = 254, shift = this.scroll.from * e;
        const at = (y) => Math.max(0, Math.min(1, (y - top - 4) / 40)) * Math.max(0, Math.min(1, (foot + 26 - y) / 90));      // fading at both ends
        cv.clip(TX - 12, top, TW + 40, foot - top);
        const line = (i, y, rows) => {
            const isCur = i === cur, sz = size(i);
            if (isCur && L.words && lines[i].words && lines[i].words.length) { this.wordLine(cv, lines[i].words, y, sz); return; }
            rows.forEach((r, j) => {
                const ry = y + j * sz * 1.12, al = isCur ? 1 - 0.45 * e : 0.5 * at(ry);
                if (al > 0.02) cv.text(r, TX, ry, sz, [255, 255, 255, Math.round(255 * al)], f);
            });
        };
        let y = base + shift;
        if (cur >= 0) { const r = rowsOf(cur); line(cur, y, r); y += tall(cur, r.length); }
        for (let i = cur + 1; i < lines.length && y < foot + 30; i++) { const r = rowsOf(i); line(i, y, r); y += tall(i, r.length); }
        // the line just sung, on its way out
        if (cur > 0 && e > 0.02 && this.scroll.from) { const r = fit(cv, plain(lines[cur - 1].text), small, 'mtitle', TW - 10); const py = base - 54 + shift; if (r) cv.text(r, TX, py, small, [255, 255, 255, Math.round(150 * e * e)], f); }
        cv.noclip();
        // the timing, and where the lyrics are from
        const off = Number(set('lyricsOffset')) || 0, xr = W - 40, bw = 48;
        [['-', -0.25, xr - 170], ['+', 0.25, xr - bw]].forEach(([c, dv, x]) => {
            cv.roundRect(x, 110, bw, 38, 19, '#ffffff1e');
            cv.fillRect(x + bw / 2 - 8, 127.5, 16, 3, '#ffffff'); if (c === '+') cv.fillRect(x + bw / 2 - 1.5, 121, 3, 16, '#ffffff');
            cv.target(x - 8, 102, bw + 16, 54, () => this.ctx.settings.set('lyricsOffset', Math.max(-3, Math.min(3, Math.round((off + dv) * 4) / 4))), 'off:' + c, 19);
        });
        cv.text((off > 0 ? '+' : '') + off.toFixed(2).replace(/0$/, '') + ' s', xr - 85, 136, 20, '#ffffffc0', font('mtext', { align: 'center' }));
        cv.text(src, xr, 175, 16, '#ffffff66', font('mtext', { align: 'right' }));
    }

    /** Not timed: the lyrics as a page that moves on with the song, every line the same (no guessed "now" line). */
    plainLyrics(cv, now, np, lines, src) {
        const size = this.ctx.settings.get('lyricsSize') === 'large' ? 34 : 29, rowH = size + 18, show = Math.floor(262 / rowH);
        const frac = np.duration ? Math.min(1, Math.max(0, np.position / np.duration)) : 0;
        const first = Math.max(0, Math.min(lines.length - show, Math.round(frac * lines.length) - 2));
        for (let i = 0; i < show && first + i < lines.length; i++) cv.text(fit(cv, plain(lines[first + i]), size, 'mtext', TW), TX, 234 + i * rowH, size, '#ffffffd8', font('mtext'));
        cv.text(src + ', not timed', W - 40, 175, 16, '#ffffff66', font('mtext', { align: 'right' }));
    }

    /**
     * The line being sung, word by word: words sung so far white, the one being sung filling in, the rest dim. Up to
     * two rows, the first on y.
     */
    wordLine(cv, words, y, size) {
        const f = font('mtitle'), t = this.lyrT || 0, maxW = TW - 10;
        const ws = words.map((w) => ({ w, s: plain(w.text) })).filter((x) => x.s);
        const rows = [[]];
        let rowW = 0;
        const space = cv.textWidth(' ', size, f);
        ws.forEach((x) => {
            x.width = cv.textWidth(x.s, size, f);
            const add = (rows[rows.length - 1].length ? space : 0) + x.width;
            if (rows[rows.length - 1].length && rowW + add > maxW && rows.length < 2) { rows.push([]); rowW = 0; }
            rows[rows.length - 1].push(x);
            rowW += (rows[rows.length - 1].length > 1 ? space : 0) + x.width;
        });
        rows.forEach((row, j) => {
            let x = TX;
            row.forEach((it) => {
                const k = it.w.d > 0 ? Math.max(0, Math.min(1, (t - it.w.t) / it.w.d)) : (t >= it.w.t ? 1 : 0);
                cv.text(it.s, x, y + j * size * 1.12, size, [255, 255, 255, Math.round((0.42 + 0.58 * k) * 255)], f);
                x += it.width + space;
            });
        });
    }

    /* ---------------- Playlists ---------------- */
    listsTab(cv, bottom) {
        const sp = this.app.spotify;
        if (!sp.linked()) return this.center(cv, 'Link Spotify to see your playlists', 'Open the Spotify tab and scan the code with your phone.', () => { this.tab = 'spotify'; this.kick(); }, 'Link Spotify');
        const all = sp.playlists;
        if (!all) return this.center(cv, 'Loading your playlists...');
        if (!all.length) return this.center(cv, 'No playlists yet', 'Playlists you make or follow in Spotify show here.');
        const cols = 3, rows = 5, per = cols * rows, pages = Math.max(1, Math.ceil(all.length / per));
        this.listPage = Math.min(this.listPage, pages - 1);
        const items = all.slice(this.listPage * per, this.listPage * per + per);
        const x0 = 40, y0 = 104, cw = 492, ch = 62, gap = 12;
        items.forEach((p, i) => {
            const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (cw + gap), y = y0 + r * (ch + 7);
            cv.roundRect(x, y, cw, ch, 8, '#ffffff17');
                        tri(cv, [[x + 26, y + 20], [x + 45, y + ch / 2], [x + 26, y + ch - 20]], this.hi());
            cv.text(fit(cv, plain(p.name) || 'Playlist', 22, 'mtitle', cw - ch - 24), x + ch + 6, y + 28, 22, C.text, font('mtitle'));
            const sub = (p.count ? p.count + ' songs' : '') + (p.owner ? (p.count ? ' · ' : '') + plain(p.owner) : '');
            cv.text(fit(cv, sub, 17, 'mtext', cw - ch - 24), x + ch + 6, y + 50, 17, C.dim, font('mtext'));
            cv.target(x, y, cw, ch, () => {
                sp.playContext(p.uri).then(() => { this.say('Playing ' + plain(p.name)); this.tab = 'now'; this.kick(); }).catch((e) => this.say(String(e.message || e)));
            }, 'pl:' + p.uri, 14);
        });
        if (pages > 1) {
            const y = 496;
            cv.text('Page ' + (this.listPage + 1) + ' of ' + pages, W / 2, y, 18, C.dim, font('mtext', { align: 'center' }));
            [['Previous', -1, W / 2 - 250], ['Next', 1, W / 2 + 130]].forEach(([s, d, x]) => {
                const can = this.listPage + d >= 0 && this.listPage + d < pages;
                cv.roundRect(x, y - 26, 120, 36, 18, can ? '#ffffff14' : '#ffffff06');
                cv.text(s, x + 60, y - 2, 18, can ? C.text : C.faint, font('mtitle', { align: 'center' }));
                if (can) cv.target(x, y - 30, 120, 44, () => { this.listPage += d; this.kick(); }, 'page:' + s, 18);
            });
        }
        cv.text('Refresh', W - 40, 73, 16, C.dim, font('mtext', { align: 'right' }));
        cv.target(W - 120, 50, 90, 36, () => { sp.refreshPlaylists(); this.say('Updating your playlists'); }, 'pl:refresh', 10);
    }

    /* ---------------- Spotify ---------------- */
    spotifyTab(cv, now, bottom) {
        const sp = this.app.spotify;
        const lx = 40, tw = 760;
        if (sp.status === 'pairing' && sp.pair) {
            const qx = 1050, qy = 100, qs = 380;
            this.qr(cv, sp.pair.url, qx, qy, qs);
            cv.text('Link your Spotify', lx, 136, 34, C.text, font('mtitle'));
            const steps = ['1  Scan this code with your phone\'s camera.', '2  Sign in to Spotify on the page that opens and tap Agree.',
                '3  This screen changes by itself once it is linked.'];
            steps.forEach((s, i) => cv.text(s, lx, 196 + i * 42, 24, C.text, font('mtext')));
            const left = Math.max(0, Math.round((sp.pair.until - now) / 1000));
            cv.text('The code works for ' + Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2) + ' more.', lx, 346, 20, C.dim, font('mtext'));
            if (sp.why) wrap(cv, sp.why, 20, 'mtext', tw, 2).forEach((r, i) => cv.text(r, lx, 382 + i * 28, 20, C.warn, font('mtext')));
            this.button(cv, lx, 440, 'Cancel', () => sp.cancelPairing(), false);
            return;
        }
        if (sp.linked()) {
            cv.text('Spotify is linked', lx, 136, 34, C.text, font('mtitle'));
            if (sp.t.name) cv.text('Signed in as ' + plain(sp.t.name), lx, 178, 24, this.hi(), font('mtext'));
            const lines = ['The buttons on Now Playing play, pause and skip on your phone.',
                'Playlists starts any of your playlists.', 'Spotify Premium is needed for the buttons.'];
            let y = 226;
            lines.forEach((s) => wrap(cv, s, 21, 'mtext', 1100, 2).forEach((r) => { cv.text(r, lx, y, 21, C.dim, font('mtext')); y += 30; }));
            if (sp.why) cv.text(fit(cv, sp.why, 20, 'mtext', 1200), lx, y + 14, 20, C.warn, font('mtext'));
            this.button(cv, lx, 440, 'Unlink Spotify', () => { sp.unlink(); this.say('Spotify unlinked'); }, false);
            return;
        }
        cv.text('Link your Spotify', lx, 136, 34, C.text, font('mtitle'));
        const lines = ['See the album art, play, pause and skip, and start your playlists from here. Spotify keeps playing on your phone through CarPlay as now.',
            'You scan a code with your phone and sign in there: nothing to type on the car. Needs Spotify Premium and the car online.'];
        let y = 186;
        lines.forEach((s) => wrap(cv, s, 22, 'mtext', 1150, 3).forEach((r) => { cv.text(r, lx, y, 22, C.dim, font('mtext')); y += 32; }));
        y += 8;
        if (sp.why) { cv.text(fit(cv, sp.why, 20, 'mtext', 1200), lx, y, 20, C.warn, font('mtext')); y += 30; }
        if (!sp.configured()) cv.text('Not set up yet: the Spotify app ID is missing from app.json (config.spotify).', lx, y, 20, C.warn, font('mtext'));
        else this.button(cv, lx, 440, 'Link Spotify', () => sp.startPairing(), true);
    }

    qr(cv, text, x, y, size) {
        if (this.qrText !== text) {
            const q = qrcode(0, 'M'); q.addData(text); q.make();
            this.qrCode = q; this.qrText = text;
        }
        const q = this.qrCode, n = q.getModuleCount(), quiet = 3, m = Math.floor(size / (n + 2 * quiet));
        const s = m * (n + 2 * quiet), ox = x + (size - s) / 2, oy = y + (size - s) / 2;
        cv.roundRect(ox - 6, oy - 6, s + 12, s + 12, 12, '#ffffff');
        for (let r = 0; r < n; r++) {
            let run = -1;
            for (let c = 0; c <= n; c++) {
                const dark = c < n && q.isDark(r, c);
                if (dark && run < 0) run = c;
                if (!dark && run >= 0) { cv.fillRect(ox + (quiet + run) * m, oy + (quiet + r) * m, (c - run) * m, m, '#000000'); run = -1; }
            }
        }
    }

    button(cv, x, y, label, run, primary) {
        const w = cv.textWidth(label, 22, font('mtitle')) + 56;
        cv.roundRect(x, y, w, 50, 25, primary ? '#ffffff' : '#ffffff22');
        cv.text(label, x + w / 2, y + 33, 22, primary ? '#0a0c10' : '#ffffff', font('mtitle', { align: 'center' }));
        cv.target(x, y - 4, w, 58, () => { run(); this.kick(); }, 'btn:' + label, 25);
    }

    center(cv, title, sub, run, label) {
        cv.text(title, W / 2, 250, 30, C.text, font('mtitle', { align: 'center' }));
        if (sub) cv.text(sub, W / 2, 292, 21, C.dim, font('mtext', { align: 'center' }));
        if (run) {
            const w = cv.textWidth(label, 22, font('mtitle')) + 56;
            this.button(cv, W / 2 - w / 2, 330, label, run, true);
        }
    }
}

module.exports = { Page, W, H };
