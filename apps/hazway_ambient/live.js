'use strict';
/**
 * live.js - what the reactive looks follow (scenes.js setLive): the engine's revs and temperature, the speed, the
 * cornering, the outside temperature, the song's cover colour (Hazway Music) and the theme on Hazway Cluster.
 * Only listens: nothing is ever sent to the car from here. Every value eased, so the light glides and never flickers.
 */
const fs = require('fs');
const path = require('path');
const S = require('./scenes');

const EVERY_MS = 250;
const MUSIC = '/tmp/hazway-music/now.json', CLUSTER = '/tmp/hazway-cluster/look.json';
const FRESH_MS = 20000;                 // the song's file is written every few seconds while Hazway Music runs
/* Hazway Cluster's designs in light */
const THEMES = {
    hazway: ['#1a62ff', '#0030d8', '#00a2ff'], hazway_track: ['#0050ff', '#ff2000', '#0080ff'],
    hazway_m: ['#2274ff', '#0030d8', '#00a2ff'],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const num = (x, bad) => (typeof x === 'number' && isFinite(x) && x < bad ? x : null);

/** The cluster's colours: Hazway M says its own (it changes with the drive mode), the others have theirs here. White stays white. */
function clusterPalette(c) {
    const k = c && Array.isArray(c.colour) && c.colour.length === 3 && c.colour.every((v) => typeof v === 'number' && v >= 0 && v <= 255) ? c.colour : null;
    if (!k) return (c && THEMES[c.name] ? THEMES[c.name] : THEMES.hazway).map(rgb);
    if (Math.min(k[0], k[1], k[2]) > 200) return [[255, 236, 214], [255, 236, 214], [255, 236, 214]];
    // one steady colour, a little purer than on the screen: LEDs look paler
    const lo = Math.min(k[0], k[1], k[2]) * 0.8, mx = Math.max(k[0], k[1], k[2]) - lo, c1 = k.map((v) => Math.round((v - lo) * 255 / mx));
    return [c1, c1, c1];
}

/** A cover's colour as a palette for the lights: itself at full strength, and its neighbours. */
function musicPalette(t) {
    const mx = Math.max(t[0], t[1], t[2]), mn = Math.min(t[0], t[1], t[2]), d = mx - mn;
    if (!(mx > 0)) return null;
    let h = 0;
    if (d) h = mx === t[0] ? 60 * (((t[1] - t[2]) / d + 6) % 6) : mx === t[1] ? 60 * ((t[2] - t[0]) / d + 2) : 60 * ((t[0] - t[1]) / d + 4);
    const s = d / mx < 0.12 ? 0.15 : Math.min(1, 0.55 + d / mx * 0.6);        // LEDs look paler than a screen
    return [0, 24, -24].map((o) => S.hsv((h + o + 360) % 360, s, 1));
}

function read(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } }

class Live {
    constructor(o) { this.signals = o.signals; this.log = o.log; this.now = { gLat: 0 }; this.eased = {}; this.n = 0; this.files = o.files || [MUSIC, CLUSTER]; }
    start() {
        const w = (iface, fields) => this.signals.watch(iface, '1', fields, this.log).catch((e) => this.log.info('live: ' + iface + ': ' + e));
        w('de.bmw.infotainment.vehicle.CDS', {
            statusEngineSpeed2: (v) => { const x = num(v && v.actualValueRPMEngineCrankshaft, 65535); if (x !== null) this.now.rpm = x * 0.25; },
            statusEngineTemperature: (v) => { const x = num(v && v.temperatureEngineOilDrive, 255) || num(v && v.temperatureEngineDrive, 255); if (x) this.now.engine = x - 48; },
        });
        w('de.bmw.infotainment.vehicle.CDS2', {
            statusLateralAccelerationMassCenter: (v) => { const x = num(v && v.lateralAccelerationCentreOfGravity, 65535); if (x !== null) this.now.gLat = (x * 0.002 - 65) / 9.80665; },
        });
        w('de.bmw.infrastructure.EnvironmentalInformation', {
            ExteriorTemperature: (v) => { const x = num(v && v.temperatureExterior, 255); if (x !== null) this.now.outside = x * 0.5 - 40; },
        });
        this.timer = setInterval(() => this.tick(), EVERY_MS);
        this.tick();
        return this;
    }
    speed(kmh) { this.now.speed = kmh; }
    /** What the cluster last said (the newer of /tmp and its data folder), looked at once a second. */
    dash() {
        const now = Date.now();
        if (now - (this.dashAt || 0) < 900) return this.said;
        this.dashAt = now;
        if (!this.other && this.dataDir && now - (this.scanAt || 0) > 30000) {
            this.scanAt = now;
            try {
                const up = path.resolve(this.dataDir, '..', '..');
                fs.readdirSync(up).forEach((d) => { const f = path.join(up, d, 'data', 'hazway-look.json'); if (fs.existsSync(f)) this.other = f; });
            } catch (e) { /* not allowed: /tmp only */ }
        }
        let best = null;
        [this.files[1], this.other].forEach((f) => { try { const m = f && fs.statSync(f).mtimeMs; if (m && (!best || m > best.m)) best = { f, m }; } catch (e) { /* none */ } });
        const c = best && read(best.f);
        if (c) {
            this.said = c;
            if (c.pick && c.pick !== this.picked) { this.picked = c.pick; if (this.onPick) this.onPick(c.pick); }
        }
        return this.said;
    }
    /** The files only while a look needs them; the values eased toward the car's. */
    tick() {
        const said = this.dash(), need = this.need ? this.need() : null;
        if (!need) return;
        if (this.n++ % 8 === 0) {
            if (need === 'music') { const m = read(this.files[0]); this.music = m && m.playing && m.tint && Date.now() - m.written < FRESH_MS ? musicPalette(m.tint) : null; }
            if (need === 'cluster') this.cluster = clusterPalette(said || this.lastDash);
        }
        const e = this.eased;
        ['rpm', 'speed', 'gLat', 'engine', 'outside'].forEach((k) => { const v = this.now[k]; if (v === undefined) return; e[k] = e[k] === undefined ? v : e[k] + (v - e[k]) * 0.3; });
        S.setLive({ rpm: e.rpm, speed: e.speed, gLat: e.gLat, engine: e.engine, outside: e.outside, music: this.music, cluster: this.cluster });
    }
}
module.exports = { Live, musicPalette, clusterPalette, THEMES };
