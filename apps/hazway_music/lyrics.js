'use strict';
/**
 * lyrics.js - timed lyrics for the song playing, from LRCLIB (lrclib.net, a free open lyrics database), kept on the
 * head unit afterwards so a song heard before needs no internet.
 *
 *   const L = new Lyrics({ dataDir, log, userAgent });
 *   L.want(title, artist, album, seconds)   // the song changed (or its length became known)
 *   L.state  -> { status, lines, plain, source, key }
 *     status: idle | loading | synced | plain | instrumental | notfound | offline | error
 *     lines:  [{ t: seconds, text }]   (synced)      plain: [text]   (not timed)
 *
 * LRCLIB asks clients to name themselves (User-Agent), to send one request at a time and to honour Retry-After:
 * done here. A song LRCLIB doesn't have is asked again after a day (its crawler may have added it).
 */
const fs = require('fs');
const path = require('path');
const net = require('./net');

const API = 'https://lrclib.net/api/';
const NOT_FOUND_RETRY_MS = 24 * 3600 * 1000;
const OFFLINE_RETRY_MS = 15000;
const CACHE_MAX = 600;

/** LRC text -> [{ t, text }] by time. Lines with several stamps appear at each; metadata tags are skipped. */
function parseLrc(lrc) {
    const out = [];
    let offset = 0;
    String(lrc || '').split(/\r?\n/).forEach((row) => {
        const off = /^\[offset:\s*([+-]?\d+)\s*\]/i.exec(row);
        if (off) { offset = Number(off[1]) / 1000; return; }
        const stamps = [];
        let rest = row, m;
        const re = /^\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/;
        while ((m = re.exec(rest))) {
            stamps.push(Number(m[1]) * 60 + Number(m[2].replace(':', '.')));
            rest = rest.slice(m[0].length);
        }
        if (!stamps.length) return;
        const text = rest.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim();   // word stamps (enhanced LRC)
        stamps.forEach((t) => out.push({ t: Math.max(0, t - offset), text }));
    });
    out.sort((a, b) => a.t - b.t);
    return out;
}

/** The title without the parts that differ between services: "- Remastered 2011", "(feat. X)", "[Live]". */
function baseTitle(t) {
    return String(t || '').replace(/\s+-\s+.*(remaster|version|edit|mix|live|mono|stereo|radio|explicit|feat\.?|with ).*$/i, '')
        .replace(/\s*[([](feat\.?|ft\.?|with|from|remaster|live|explicit|radio|deluxe)[^)\]]*[)\]]/ig, '').trim();
}
function firstArtist(a) { return String(a || '').split(/\s*(?:,|&|;| x | feat\.? | ft\.? | and )\s*/i)[0].trim(); }
function keyOf(title, artist) {
    return (String(artist) + '|' + String(title)).toLowerCase().replace(/[^a-z0-9|]+/g, '').slice(0, 120);
}

class Lyrics {
    constructor(o) {
        this.dataDir = o.dataDir; this.log = o.log; this.userAgent = o.userAgent;
        this.dir = path.join(o.dataDir || '.', 'lyrics');
        try { fs.mkdirSync(this.dir); } catch (e) { /* there */ }
        this.state = { status: 'idle', lines: [], plain: [], key: null };
        this.want_ = null;
        this.busy = false;
        this.waitUntil = 0;
        this.listeners = [];
        this.retryTimer = null;
    }
    onChange(fn) { this.listeners.push(fn); }
    _set(s) { this.state = s; this.listeners.forEach((fn) => { try { fn(s); } catch (e) { this.log.error(e); } }); }

    /** The song to show: looked up (cache first) unless it is the one already shown or on its way. */
    want(title, artist, album, seconds) {
        if (!title) { this.want_ = null; this._set({ status: 'idle', lines: [], plain: [], key: null }); return; }
        const key = keyOf(title, artist);
        const dur = seconds > 0 ? Math.round(seconds) : 0;
        if (this.want_ && this.want_.key === key && (this.want_.dur || !dur)) return;
        const had = this.want_ && this.want_.key === key && ['synced', 'plain', 'instrumental'].indexOf(this.state.status) >= 0;
        this.want_ = { key, title, artist, album, dur };
        if (had) return;      // only the length came in: what we have stays
        const cached = this._read(key);
        if (cached && (cached.status !== 'notfound' || Date.now() - cached.at < NOT_FOUND_RETRY_MS)) {
            this._set(this._state(key, cached));
            return;
        }
        this._set({ status: 'loading', lines: [], plain: [], key });
        this._next();
    }

    _state(key, rec) {
        return { status: rec.status, lines: rec.synced ? parseLrc(rec.synced) : [], plain: rec.plain ? String(rec.plain).split(/\r?\n/) : [], key, cached: true };
    }

    async _next() {
        if (this.busy || !this.want_) return;
        const w = this.want_;
        const wait = this.waitUntil - Date.now();
        if (wait > 0) { clearTimeout(this.retryTimer); this.retryTimer = setTimeout(() => this._next(), wait); return; }
        this.busy = true;
        let rec = null;
        try {
            rec = await this._fetch(w);
        } catch (e) {
            if (e.retryAfter) this.waitUntil = Date.now() + e.retryAfter * 1000 + Math.random() * 1000;
            if (this.want_ === w) {
                this._set({ status: e.offline ? 'offline' : 'error', lines: [], plain: [], key: w.key, why: String(e.message || e) });
                this.log.info('lyrics: ' + (e.offline ? 'offline' : 'error ' + (e.message || e)));
                clearTimeout(this.retryTimer);
                this.retryTimer = setTimeout(() => { if (this.want_ === w) this._next(); }, e.offline ? OFFLINE_RETRY_MS : 60000);
            }
        }
        this.busy = false;
        this.waitUntil = Math.max(this.waitUntil, Date.now() + 400);    // LRCLIB: one at a time, a short gap
        if (rec) {
            this._write(w.key, rec);
            if (this.want_ && this.want_.key === w.key) this._set(this._state(w.key, rec));
        }
        if (this.want_ && this.want_ !== w && this.state.status === 'loading') this._next();
    }

    async _get(url) {
        const r = await net.getJson(url, { dataDir: this.dataDir, userAgent: this.userAgent, timeoutMs: 12000 });
        if (r.status === 429) { const e = new Error('busy (429)'); e.retryAfter = r.retryAfter || 10; throw e; }
        return r;
    }

    async _fetch(w) {
        const q = (o) => Object.keys(o).filter((k) => o[k]).map((k) => k + '=' + encodeURIComponent(o[k])).join('&');
        // 1. exact: title, artist, album and the length (LRCLIB matches it within 2 s)
        let hit = null;
        if (w.dur) {
            const r = await this._get(API + 'get?' + q({ track_name: w.title, artist_name: w.artist, album_name: w.album, duration: w.dur }));
            if (r.status === 200 && r.json) hit = r.json;
        }
        // 2. search: the plain title and first artist, the closest length with timed lyrics first
        if (!hit) {
            const r = await this._get(API + 'search?' + q({ track_name: baseTitle(w.title), artist_name: firstArtist(w.artist) }));
            const list = r.status === 200 && Array.isArray(r.json) ? r.json : [];
            const near = (x) => (w.dur && x.duration ? Math.abs(x.duration - w.dur) : 0);
            const ok = list.filter((x) => !w.dur || !x.duration || near(x) <= 6);
            ok.sort((a, b) => (b.syncedLyrics ? 1 : 0) - (a.syncedLyrics ? 1 : 0) || near(a) - near(b));
            hit = ok[0] || null;
        }
        if (!hit) { this.log.info('lyrics: not found: ' + w.artist + ' - ' + w.title); return { status: 'notfound', at: Date.now() }; }
        if (hit.instrumental) return { status: 'instrumental', at: Date.now() };
        if (hit.syncedLyrics) return { status: 'synced', synced: hit.syncedLyrics, plain: hit.plainLyrics || '', at: Date.now(), id: hit.id };
        if (hit.plainLyrics) return { status: 'plain', plain: hit.plainLyrics, at: Date.now(), id: hit.id };
        return { status: 'notfound', at: Date.now() };
    }

    _file(key) { return path.join(this.dir, key.replace(/\|/g, '__') + '.json'); }
    _read(key) { try { return JSON.parse(fs.readFileSync(this._file(key), 'utf8')); } catch (e) { return null; } }
    _write(key, rec) {
        try {
            fs.writeFileSync(this._file(key), JSON.stringify(rec));
            const files = fs.readdirSync(this.dir);
            if (files.length > CACHE_MAX) {
                files.map((f) => ({ f, t: fs.statSync(path.join(this.dir, f)).mtime.getTime() })).sort((a, b) => a.t - b.t)
                    .slice(0, files.length - CACHE_MAX).forEach((x) => { try { fs.unlinkSync(path.join(this.dir, x.f)); } catch (e) { /* gone */ } });
            }
        } catch (e) { this.log.warn('lyrics cache: ' + e.message); }
    }
}

module.exports = { Lyrics, parseLrc, baseTitle, firstArtist, keyOf };
