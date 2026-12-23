'use strict';
/**
 * games.js - the three games: rules only, no drawing (page.js draws them), so they can be played by a test.
 * Each: step(dt s), knob(clicks), press(), touch(x, y), and over / score. Plain Node 8.
 */
const W = 1600, TOP = 40, BOT = 520;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hit = (ax, ay, aw, ah, bx, by, bw, bh) => Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;

/** What the games share: sparks, floating words, the shake after a knock. */
class Game {
    constructor(rnd) { this.rnd = rnd || Math.random; this.t = 0; this.score = 0; this.over = false; this.bits = []; this.words = []; this.shake = 0; }
    pick(a) { return a[Math.floor(this.rnd() * a.length) % a.length]; }
    burst(x, y, n, colours, speed) {
        for (let i = 0; i < n; i++) { const a = this.rnd() * 6.283, v = (0.25 + this.rnd() * 0.75) * (speed || 260); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: 0.35 + this.rnd() * 0.45, r: 3 + this.rnd() * 6, c: this.pick(colours) }); }
        if (this.bits.length > 140) this.bits.splice(0, this.bits.length - 140);
    }
    say(text, x, y, c) { this.words.push({ text, x, y, t: 0, c: c || '#ffffff' }); if (this.words.length > 6) this.words.shift(); }
    fx(dt) {
        this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.4);
        this.bits.forEach((b) => { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.2 * dt; b.vy *= 1 - 2.2 * dt; }); this.bits = this.bits.filter((b) => b.t < b.d);
        this.words.forEach((w) => { w.t += dt; w.y -= 46 * dt; }); this.words = this.words.filter((w) => w.t < 0.9);
    }
}

/** Motorway: five lanes, the traffic slower than you. There is always a way through. */
const ROAD = { y: 98, lane: 74, n: 5 };
class Motorway extends Game {
    constructor(rnd) {
        super(rnd);
        this.x = 270; this.lane = 2; this.y = this.laneY(2); this.mph = 80; this.dist = 0; this.nitro = 0.5; this.boost = 0;
        this.cars = []; this.items = []; this.free = 2; this.nextRow = 700; this.combo = 0; this.tilt = 0;
    }
    laneY(i) { return ROAD.y + (i + 0.5) * ROAD.lane; }
    knob(d) { this.lane = clamp(this.lane + (d > 0 ? 1 : -1) * Math.min(2, Math.abs(d)), 0, ROAD.n - 1); }
    touch(x, y) { this.lane = clamp(Math.floor((y - ROAD.y) / ROAD.lane), 0, ROAD.n - 1); }
    press() { if (this.nitro >= 1 && !this.boost) { this.boost = 2.6; this.nitro = 0; this.say('Nitro', this.x + 90, this.y - 76, '#7cc4ff'); } }
    step(dt) {
        this.fx(dt);
        if (this.over) return;
        const cruise = Math.min(178, 80 + this.t * 1.15);
        this.mph += ((this.boost ? cruise + 55 : cruise) - this.mph) * Math.min(1, dt * 2.2);
        this.boost = Math.max(0, this.boost - dt);
        const road = this.mph * 7.2, rel = (this.mph - 46) * 7.2;       // px/s: the road, and the traffic (it drives at 46)
        this.dist += this.mph / 3600 * dt * 1; this.score += dt * this.mph * 0.12;
        const want = this.laneY(this.lane), was = this.y;
        this.y += clamp(want - this.y, -620 * dt, 620 * dt);
        this.tilt += (clamp((want - was) / 34, -1, 1) - this.tilt) * Math.min(1, dt * 12);
        // the next row of traffic: far enough on that a lane change or two always fits before it
        this.nextRow -= rel * dt;
        if (this.nextRow <= 0) {
            const x = W + 120;
            this.free = clamp(this.free + this.pick([-1, 0, 1, 1, -1]), 0, ROAD.n - 1);
            const lanes = [0, 1, 2, 3, 4].filter((l) => l !== this.free), n = Math.min(4, 1 + Math.floor(this.rnd() * (1.6 + this.t / 32)));
            for (let i = 0; i < n; i++) { const l = lanes.splice(Math.floor(this.rnd() * lanes.length) % lanes.length, 1)[0]; this.cars.push({ x: x + this.rnd() * 40, y: this.laneY(l), l, s: this.pick(['red', 'black', 'taxi', 'green', 'truck', 'van']) }); }
            if (this.rnd() < 0.55) this.items.push({ x: x + 20, y: this.laneY(this.free), s: this.rnd() < 0.3 ? 'pbolt' : 'pstar' });
            this.nextRow = Math.max(360, rel * 0.66) + this.rnd() * 110;
        }
        for (const c of this.cars) {
            c.x -= rel * dt;
            if (c.fly) { c.fly += dt; c.x += c.vx * dt; c.y += c.vy * dt; continue; }
            if (hit(this.x, this.y, 88, 44, c.x, c.y, 96, 46)) {
                if (this.boost) { c.fly = 0.01; c.vx = rel + 420; c.vy = (c.y >= this.y ? 1 : -1) * (300 + this.rnd() * 200); this.score += 60; this.say('+60', c.x, c.y - 30, '#ffd23c'); this.burst(c.x, c.y, 12, ['#ffd23c', '#ff8a30', '#ffffff']); this.shake = 0.5; } else {
                    this.over = true; this.shake = 1; this.burst((this.x + c.x) / 2, (this.y + c.y) / 2, 46, ['#ffd23c', '#ff6a20', '#ff3010', '#40464e', '#ffffff'], 460); return;
                }
            } else if (!c.passed && c.x < this.x - 40) {
                c.passed = true;
                const gap = Math.abs(c.y - this.y);
                if (gap < 84) { this.combo = this.t - (this.comboT || -9) < 1.6 ? this.combo + 1 : 1; this.comboT = this.t; const p = 15 * this.combo; this.score += p; this.nitro = Math.min(1, this.nitro + 0.05); if (this.combo > 1) this.say('Close x' + this.combo, this.x + 40, this.y - 44, '#ffffff'); }
            }
        }
        for (const p of this.items) {
            p.x -= rel * dt;
            if (hit(this.x, this.y, 104, 58, p.x, p.y, 36, 36)) { p.got = true; if (p.s === 'pbolt') { this.nitro = Math.min(1, this.nitro + 0.5); this.say(this.nitro >= 1 ? 'Nitro ready' : 'Nitro', p.x, p.y - 26, '#7cc4ff'); } else { this.score += 50; this.say('+50', p.x, p.y - 26, '#ffd23c'); } this.burst(p.x, p.y, 7, ['#ffd23c', '#fff2b0'], 160); }
        }
        this.road = ((this.road || 0) + road * dt) % 100000;
        this.cars = this.cars.filter((c) => c.x > -140 && !(c.fly > 1.4)); this.items = this.items.filter((p) => p.x > -60 && !p.got);
    }
}

/** Deep space: waves and meteors from the right, three lives. */
class Space extends Game {
    constructor(rnd) {
        super(rnd);
        this.x = 170; this.y = this.goal = 280; this.lives = 3; this.safe = 1.5; this.guard = 0; this.triple = 0; this.bombs = 1; this.wait = 0; this.next = 1; this.wave = 0;
        this.shots = []; this.foes = []; this.fire = []; this.items = []; this.bombAt = 1500; this.flash = 0;
    }
    knob(d) { this.goal = clamp(this.goal + d * 52, TOP + 46, BOT - 46); }
    touch(x, y) { this.goal = clamp(y, TOP + 46, BOT - 46); }
    press() { if (!this.bombs) return; this.bombs--; this.flash = 1; this.shake = 0.7; this.foes.forEach((f) => { if (f.x < W + 40) this.kill(f); }); this.fire = []; }
    kill(f) { f.dead = true; this.score += f.pts; this.burst(f.x, f.y, f.pts > 40 ? 18 : 11, f.rock ? ['#a8866a', '#7c5f48', '#d8c0a8'] : ['#ffd23c', '#ff6a20', '#ffffff'], 300); if (this.rnd() < (f.rock ? 0.05 : 0.09)) this.items.push({ x: f.x, y: f.y, s: this.rnd() < 0.55 ? 'pbolt' : 'pshield' }); }
    step(dt) {
        this.fx(dt); this.flash = Math.max(0, this.flash - dt * 2.5);
        if (this.over) return;
        const hard = Math.min(1, this.t / 110);
        this.score += dt * 4;
        this.y += clamp(this.goal - this.y, -780 * dt, 780 * dt); this.safe = Math.max(0, this.safe - dt); this.guard = Math.max(0, this.guard - dt); this.triple = Math.max(0, this.triple - dt);
        if (this.score >= this.bombAt) { this.bombAt += 1500; if (this.bombs < 3) { this.bombs++; this.say('+1 bomb', this.x + 90, this.y - 40, '#7cc4ff'); } }
        this.wait -= dt;
        if (this.wait <= 0) { this.wait = 0.24; (this.triple ? [-0.2, 0, 0.2] : [0]).forEach((a) => this.shots.push({ x: this.x + 44, y: this.y, vy: a * 1100 })); }
        this.next -= dt;
        if (this.next <= 0) {
            const rock = this.rnd() < 0.5;
            if (rock) { const n = 1 + Math.floor(this.rnd() * (2 + hard * 3)); for (let i = 0; i < n; i++) { const s = this.pick(['met1', 'met2', 'met3', 'met4']), big = s < 'met3'; this.foes.push({ rock: true, s, x: W + 60 + this.rnd() * 320, y: TOP + 40 + this.rnd() * 400, vx: -(190 + this.rnd() * 170 + hard * 190), vy: (this.rnd() - 0.5) * 70, hp: big ? 3 : 1, pts: big ? 25 : 10, r: big ? 36 : s === 'met3' ? 19 : 12 }); } } else {
                this.wave++;
                const k = this.pick([0, 1, 2]), y = TOP + 120 + this.rnd() * 240, n = 3 + Math.floor(hard * 3);
                for (let i = 0; i < n; i++) this.foes.push({ s: 'foe' + (k + 1), x: W + 60 + i * 92, y, y0: y, ph: i * 0.55, amp: k === 0 ? 100 : k === 1 ? 45 : 0, vx: -(210 + hard * 130 + k * 25), hp: k === 1 ? 2 : 1, pts: 20 + k * 15, r: 28, gun: k > 0 ? 1.2 + this.rnd() * 2.4 : 1e9, dive: k === 2 });
            }
            this.next = 2.1 - hard * 1.15 + this.rnd() * 0.7;
        }
        for (const f of this.foes) {
            f.x += f.vx * dt;
            if (f.rock) { f.y += f.vy * dt; if (f.y < TOP + 24 || f.y > BOT - 24) f.vy *= -1; } else {
                if (f.dive) f.y0 += clamp(this.y - f.y0, -70 * dt, 70 * dt);
                f.y = clamp(f.y0 + Math.sin(this.t * 2.2 + f.ph) * f.amp, TOP + 34, BOT - 34);
                f.gun -= dt; if (f.gun <= 0 && f.x < W && f.x > 620) { f.gun = 2.6 + this.rnd() * 2; this.fire.push({ x: f.x - 30, y: f.y, vx: -(430 + hard * 170), vy: clamp((this.y - f.y) * 0.35, -90, 90) }); }
            }
            for (const s of this.shots) if (!s.dead && !f.dead && f.x < W + 20 && Math.abs(s.x - f.x) < f.r + 22 && Math.abs(s.y - f.y) < f.r + 5) { s.dead = true; f.hp--; f.lit = 0.08; if (f.hp <= 0) this.kill(f); else this.burst(s.x, s.y, 3, ['#9ad8ff', '#ffffff'], 120); }
            if (f.lit) f.lit = Math.max(0, f.lit - dt);
            if (!f.dead && Math.abs(f.x - this.x) < f.r + 20 && Math.abs(f.y - this.y) < f.r + 24) { this.kill(f); this.hurt(); }
        }
        for (const s of this.shots) { s.x += 1150 * dt; s.y += (s.vy || 0) * dt; }
        for (const b of this.fire) { b.x += b.vx * dt; b.y += b.vy * dt; if (Math.abs(b.x - this.x) < 34 && Math.abs(b.y - this.y) < 26) { b.dead = true; this.hurt(); } }
        for (const p of this.items) { p.x -= 170 * dt; if (Math.abs(p.x - this.x) < 56 && Math.abs(p.y - this.y) < 58) { p.dead = true; this.score += 25; if (p.s === 'pbolt') { this.triple = 9; this.say('Triple shot', this.x + 90, this.y - 40, '#ffd23c'); } else { this.guard = 8; this.say('Shield', this.x + 90, this.y - 40, '#7cc4ff'); } } }
        const on = (o) => !o.dead && o.x > -90 && o.x < W + 900;
        this.foes = this.foes.filter(on); this.shots = this.shots.filter((s) => !s.dead && s.x < W + 40); this.fire = this.fire.filter(on); this.items = this.items.filter(on);
    }
    hurt() {
        if (this.over || this.safe) return;
        if (this.guard) { this.guard = 0; this.safe = 1; this.shake = 0.3; return; }
        this.lives--; this.safe = 2; this.shake = 0.9; this.triple = 0;
        this.burst(this.x, this.y, 26, ['#ffd23c', '#ff6a20', '#ffffff'], 340);
        if (this.lives <= 0) this.over = true;
    }
}

/** Brick breaker. The walls: B W R Y G P a brick of that colour, . none. The first is the H. */
const BR = { w: 93, h: 47, x: (W - 15 * 93) / 2, y: 74 };
const WALLS = [
    ['....WW...WW....', '....WW...WW....', '....WWBBBWW....', '....WW...WW....', '....WW...WW....'],
    ['RRRRRRRRRRRRRRR', 'YYYYYYYYYYYYYYY', 'GGGGGGGGGGGGGGG', 'BBBBBBBBBBBBBBB'],
    ['B.B.B.B.B.B.B.B', '.W.W.W.W.W.W.W.', 'B.B.B.B.B.B.B.B', '.W.W.W.W.W.W.W.', 'B.B.B.B.B.B.B.B'],
    ['.......R.......', '.....RRRRR.....', '...YYYYYYYYY...', '.....RRRRR.....', '.......R.......'],
    ['PPPPP.....PPPPP', 'P...P.BBB.P...P', 'P.Y.P.BYB.P.Y.P', 'P...P.BBB.P...P', 'PPPPP.....PPPPP'],
    ['BBBBBBBBBBBBBBB', 'B.............B', 'B.RRRRRRRRRRR.B', 'B.............B', 'BBBB.BBBBB.BBBB'],
];
class Bricks extends Game {
    constructor(rnd) { super(rnd); this.x = this.goal = W / 2; this.y = 484; this.lives = 3; this.level = 0; this.wide = 0; this.items = []; this.build(); }
    get w() { return this.wide ? 262 : 176; }
    build() {
        const p = WALLS[this.level % WALLS.length]; this.bricks = [];
        p.forEach((row, r) => row.split('').forEach((c, i) => { if (c !== '.') this.bricks.push({ x: BR.x + (i + 0.5) * BR.w, y: BR.y + (r + 0.5) * BR.h, c }); }));
        this.items = []; this.serve();
    }
    speed() { return Math.min(860, 520 + this.level * 45 + (this.since || 0) * 3); }
    serve() { this.balls = [{ x: this.x, y: this.y - 34, held: true, a: 0, vx: 0, vy: 0 }]; this.since = 0; }
    knob(d) { this.goal = clamp(this.goal + d * 96, this.w / 2 + 12, W - this.w / 2 - 12); }
    touch(x) { this.goal = clamp(x, this.w / 2 + 12, W - this.w / 2 - 12); }
    press() { this.balls.forEach((b) => { if (b.held) { b.held = false; const a = (this.rnd() - 0.5) * 0.9, v = this.speed(); b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v; } }); }
    step(dt) {
        this.fx(dt);
        if (this.over) return;
        this.wide = Math.max(0, this.wide - dt); this.since += dt;
        this.x += clamp(this.goal - this.x, -1900 * dt, 1900 * dt); this.x = clamp(this.x, this.w / 2 + 8, W - this.w / 2 - 8);
        for (const b of this.balls) {
            if (b.held) { b.x = this.x; b.y = this.y - 34; continue; }
            const v = this.speed(), k = v / Math.max(1, Math.hypot(b.vx, b.vy)); b.vx *= k; b.vy *= k;
            // small steps: never through a brick
            const n = Math.ceil(v * dt / 9), h = dt / n;
            for (let i = 0; i < n; i++) {
                b.x += b.vx * h; b.y += b.vy * h;
                if (b.x < 14) { b.x = 14; b.vx = Math.abs(b.vx); } else if (b.x > W - 14) { b.x = W - 14; b.vx = -Math.abs(b.vx); }
                if (b.y < TOP + 14) { b.y = TOP + 14; b.vy = Math.abs(b.vy); }
                if (b.vy > 0 && b.y > this.y - 32 && b.y < this.y + 12 && Math.abs(b.x - this.x) < this.w / 2 + 12) { const o = clamp((b.x - this.x) / (this.w / 2), -1, 1), a = o * 1.05; b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v; b.y = this.y - 32; this.run = 0; }
                const q = this.bricks.find((r) => !r.dead && Math.abs(b.x - r.x) < BR.w / 2 + 11 && Math.abs(b.y - r.y) < BR.h / 2 + 11);
                if (q) {
                    const px = BR.w / 2 + 11 - Math.abs(b.x - q.x), py = BR.h / 2 + 11 - Math.abs(b.y - q.y);
                    if (px < py) b.vx = Math.abs(b.vx) * (b.x < q.x ? -1 : 1); else b.vy = Math.abs(b.vy) * (b.y < q.y ? -1 : 1);
                    // never a flat path that takes for ever to come down
                    if (Math.abs(b.vy) < v * 0.22) b.vy = v * 0.22 * (b.vy < 0 ? -1 : 1);
                    q.dead = true; this.run = (this.run || 0) + 1; const p = 10 * Math.min(8, this.run); this.score += p; if (this.run > 2) this.say('+' + p, q.x, q.y, '#ffffff');
                    this.burst(q.x, q.y, 8, { B: ['#4cc0f0', '#bfe8fb'], W: ['#e8e8e8', '#ffffff'], R: ['#f03838', '#ff9a90'], Y: ['#ffcc00', '#fff0a0'], G: ['#9fd030', '#d8f090'], P: ['#8a5aa8', '#c8a0e0'] }[q.c], 220);
                    if (this.rnd() < 0.11) this.items.push({ x: q.x, y: q.y, s: this.rnd() < 0.5 ? 'pstar' : 'pbolt' });
                }
            }
            if (b.y > BOT + 30) b.dead = true;
        }
        this.bricks = this.bricks.filter((q) => !q.dead);
        for (const p of this.items) { p.y += 210 * dt; if (p.y > this.y - 40 && p.y < this.y + 20 && Math.abs(p.x - this.x) < this.w / 2 + 16) { p.dead = true; this.score += 50; if (p.s === 'pstar') { this.wide = 12; this.say('Wide', this.x, this.y - 50, '#ffd23c'); } else { const b = this.balls.find((z) => !z.held && !z.dead); if (b) [-0.5, 0.5].forEach((a) => { const c = Math.cos(a), s = Math.sin(a); this.balls.push({ x: b.x, y: b.y, vx: b.vx * c - b.vy * s, vy: b.vx * s + b.vy * c }); }); this.say('Three balls', this.x, this.y - 50, '#7cc4ff'); } } }
        this.items = this.items.filter((p) => !p.dead && p.y < BOT + 30);
        this.balls = this.balls.filter((b) => !b.dead);
        if (!this.bricks.length) { this.level++; this.score += 250; this.build(); this.say('Wall ' + (this.level + 1), W / 2, 380, '#ffffff'); return; }
        if (!this.balls.length) { this.lives--; this.shake = 0.6; if (this.lives <= 0) this.over = true; else this.serve(); }
    }
}
module.exports = { Motorway, Space, Bricks, ROAD, BR, W, TOP, BOT, clamp };
