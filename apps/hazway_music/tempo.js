'use strict';
/**
 * tempo.js - each song's tempo, and where its beat falls, for the wave on the page.
 *
 * An app on the head unit cannot hear the music. The tempo comes from Deezer's catalogue (free, no account) when the car
 * is online, and is kept on the car; where the beat falls in the song nobody publishes, so a tap on the wave says it: one
 * tap on the beat lines the wave up, four or more in time set the tempo too. Kept for the song, so it is asked only once.
 *   { bpm, at (s: a beat falls here), by: 'deezer' | 'tap', t }
 */
const fs = require('fs');
const path = require('path');
const net = require('./net');
const { baseTitle, firstArtist, sameTitle, sameArtist, keyOf } = require('./lyrics');

const API = 'https://api.deezer.com/';
const DEFAULT_BPM = 104, KEEP = 3000, AGAIN_MS = 7 * 24 * 3600 * 1000, TAPS_END_MS = 2200;

class Tempo {
    constructor(o) {
        this.o = o; this.file = path.join(o.dataDir || '.', 'tempo.json');
        this.map = {}; this.busy = false; this.next = 0; this.taps = [];
        try { const j = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (j && typeof j === 'object') this.map = j; } catch (e) { /* none yet */ }
    }
    key(np) { return keyOf(np.title, np.artist); }
    /** { bpm, at, known } for the song playing. */
    of(np) {
        const r = np && this.map[this.key(np)];
        return r && r.bpm ? { bpm: r.bpm, at: r.at || 0, known: true } : { bpm: DEFAULT_BPM, at: (r && r.at) || 0, known: false };
    }
    _save() {
        const k = Object.keys(this.map);
        if (k.length > KEEP) k.sort((a, b) => (this.map[a].t || 0) - (this.map[b].t || 0)).slice(0, k.length - KEEP).forEach((x) => delete this.map[x]);
        try { fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.map)); fs.renameSync(this.file + '.tmp', this.file); } catch (e) { this.o.log.info('tempo: ' + e.message); }
    }
    /** The song is on: its tempo is looked up when online, else noted for later. */
    want(np) {
        if (!np || !np.title || np.noTitle) return;
        const k = this.key(np), r = this.map[k];
        if (r && (r.bpm || r.title)) return;
        if (r && r.none && Date.now() - r.t < AGAIN_MS) return;
        this.map[k] = { at: (r && r.at) || 0, title: np.title, artist: np.artist, dur: Math.round(np.duration || 0), t: Date.now() };
        this._save();
    }
    /** Called every few seconds while online: one song's tempo at a time, the one playing first. */
    async poll(np) {
        if (this.busy || Date.now() < this.next) return;
        const cur = np && this.map[this.key(np)] && this.map[this.key(np)].title ? this.key(np) : null;
        const k = cur || Object.keys(this.map).find((x) => this.map[x].title);
        if (!k) return;
        this.busy = true;
        const w = this.map[k];
        try {
            const bpm = await this._ask(w);
            const have = this.map[k];
            this.map[k] = have.bpm ? have : bpm ? { bpm, at: have.at || 0, by: 'deezer', t: Date.now() } : { at: have.at || 0, none: true, t: Date.now() };
            this._save();
        } catch (e) { if (!e.offline) this.o.log.info('tempo: ' + (e.message || e)); this.next = Date.now() + 30000; }
        this.busy = false;
    }
    async _get(u) {
        const r = await net.getJson(API + u, { dataDir: this.o.dataDir, userAgent: this.o.userAgent, timeoutMs: 10000 });
        if (r.status !== 200 || !r.json || r.json.error) throw new Error('Deezer ' + r.status);
        return r.json;
    }
    async _ask(w) {
        const j = await this._get('search?limit=10&q=' + encodeURIComponent('artist:"' + firstArtist(w.artist) + '" track:"' + baseTitle(w.title) + '"'));
        const near = (x) => (w.dur && x.duration ? Math.abs(x.duration - w.dur) : 0);
        const hits = (Array.isArray(j.data) ? j.data : []).filter((x) => sameTitle(w.title, x.title) && sameArtist(w.artist, x.artist && x.artist.name)).sort((a, b) => near(a) - near(b)).slice(0, 3);
        for (let i = 0; i < hits.length; i++) {
            const t = await this._get('track/' + hits[i].id), b = Number(t.bpm);      // 0: not known for this release
            if (b >= 40 && b <= 240) return Math.round(b * 100) / 100;
        }
        return 0;
    }

    /** A tap in time with the music, at pos (s in the song). Returns what to say. */
    tap(np, pos, now) {
        const k = this.key(np);
        if (this.tapKey !== k || (this.taps.length && now - this.taps[this.taps.length - 1].now > TAPS_END_MS)) this.taps = [];
        this.tapKey = k; this.taps.push({ now, pos });
        const n = this.taps.length, r = Object.assign({ at: 0 }, this.map[k]);
        let known = r.bpm || 0, off = 0;
        if (n >= 4) {
            // the straight line through the taps: the time from beat to beat
            const x0 = this.taps[0].now, beat = (this.taps[n - 1].now - x0) / (n - 1), mean = this.taps.reduce((a, t) => a + (t.now - x0), 0) / n, mi = (n - 1) / 2;
            let num = 0, den = 0;
            this.taps.forEach((t, i) => { num += (i - mi) * (t.now - x0 - mean); den += (i - mi) * (i - mi); });
            const b = num / den || beat, bpm = 60000 / b;
            // the catalogue's tempo is exact: kept when the taps agree with it (or its half or double)
            const agrees = known && r.by !== 'tap' && [0.5, 1, 2].some((m) => Math.abs(bpm / (known * m) - 1) < 0.05);
            if (!agrees && bpm >= 40 && bpm <= 240) { known = Math.round(bpm * 100) / 100; r.by = 'tap'; delete r.title; delete r.none; }
            off = (mean + (n - 1 - mi) * b + x0 - now) / 1000;                       // where the line puts this last tap
        }
        if (known) r.bpm = known;
        r.at = Math.round((pos + off) * 1000) / 1000; r.t = Date.now();
        this.map[k] = r;
        clearTimeout(this.saveT); this.saveT = setTimeout(() => this._save(), 1500);
        return n >= 4 || (known && n === 1) ? 'On the beat, saved for this song' : known ? 'On the beat' : 'Keep tapping with the beat';
    }
}

module.exports = { Tempo, DEFAULT_BPM };
