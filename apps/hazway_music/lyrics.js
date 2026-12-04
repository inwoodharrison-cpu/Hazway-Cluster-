'use strict';
/**
 * lyrics.js - timed lyrics for the song playing, from LRCLIB (lrclib.net, a free open lyrics database) and, where
 * LRCLIB has nothing timed, NetEase Cloud Music (a far bigger catalogue, most songs timed line by line). Kept on the
 * head unit afterwards so a song heard before needs no internet.
 *
 *   const L = new Lyrics({ dataDir, log, userAgent });
 *   L.want(title, artist, album, seconds)   // the song changed (or its length became known)
 *   L.state  -> { status, lines, plain, source, key }
 *     status: idle | loading | synced | plain | instrumental | notfound | offline | error
 *     lines:  [{ t: seconds, text }]   (synced)      plain: [text]   (not timed)
 *
 * LRCLIB asks clients to name themselves (User-Agent), to send one request at a time and to honour Retry-After:
 * done here. A song neither has is asked again after a day (they may have added it).
 *
 * Matching: a hit must be the same song (title and an artist agree once "Remastered", "feat." and the like are taken
 * off) and, for timed lyrics, the same length within a few seconds, so a live or radio version's timing isn't used.
 */
const fs = require('fs');
const path = require('path');
const net = require('./net');

const API = 'https://lrclib.net/api/';
const NETEASE = 'https://music.163.com/api/';
const CACHE_VERSION = 3;            // older records are asked again once: word timings came in with 3
const SYNC_TOLERANCE = 4;           // seconds: timed lyrics from a version longer or shorter than this are not used
const NOT_FOUND_RETRY_MS = 24 * 3600 * 1000;
const OFFLINE_RETRY_MS = 15000;
const CACHE_MAX = 3000;             // songs kept on the car (a few KB each): playlists' lyrics fetched ahead fit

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

/**
 * NetEase word-timed lyrics ("yrc") -> [{ t, end, text, words: [{ t, d, text }] }], seconds. A line is
 * "[start,length](wordStart,wordLength,0)word(...)word"; JSON rows (credits) and credit lines are skipped.
 */
function parseYrc(yrc) {
    const out = [];
    String(yrc || '').split(/\r?\n/).forEach((row) => {
        const head = /^\[(\d+),(\d+)\]/.exec(row);
        if (!head) return;
        const words = [];
        const re = /\((\d+),(\d+),\d+\)([^(]*)/g;
        let m;
        while ((m = re.exec(row.slice(head[0].length)))) words.push({ t: Number(m[1]) / 1000, d: Number(m[2]) / 1000, text: m[3] });
        const text = words.map((w) => w.text).join('').replace(/\s+/g, ' ').trim();
        if (!text || /^[^:：]{1,24}\s*[:：]\s*\S/.test(text)) return;
        out.push({ t: Number(head[1]) / 1000, end: (Number(head[1]) + Number(head[2])) / 1000, text, words });
    });
    out.sort((a, b) => a.t - b.t);
    return out;
}

/** The title without the parts that differ between services: "- Remastered 2011", "(feat. X)", "[Live]". */
function baseTitle(t) {
    return String(t || '').replace(/\s+[-–—]\s+.*(remaster|version|edit|mix|live|mono|stereo|radio|explicit|clean|acoustic|demo|single|bonus|feat\.?|ft\.|with |from |sped|slowed).*$/i, '')
        .replace(/\s*[([](feat\.?|ft\.?|with|from|prod\.?|remaster|live|explicit|clean|radio|deluxe|bonus|single|album|original|edit|version|mono|stereo|sped|slowed)[^)\]]*[)\]]/ig, '')
        .replace(/\s+(feat\.?|ft\.)\s.*$/i, '').trim() || String(t || '').trim();
}
/** Letters and digits only, lower case, accents dropped: for comparing names from different services. */
function norm(v) {
    let t = String(v || '').toLowerCase();
    try { t = t.normalize('NFD'); } catch (e) { /* no ICU */ }
    return t.replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9\u00c0-\uffff]+/g, '');
}
/** The same song title? Equal once cleaned, or one wholly inside the other (a subtitle one service leaves off). */
function sameTitle(a, b) {
    const x = norm(baseTitle(a)), y = norm(baseTitle(b));
    if (!x || !y) return false;
    return x === y || (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0));
}
/** Does any of the candidate's artists match any of ours? (a list as text, or names) */
function sameArtist(ours, theirs) {
    const split = (a) => (Array.isArray(a) ? a : String(a || '').split(/\s+[-–—•·|]\s+/)[0].split(/\s*(?:,|&|;| x | feat\.? | ft\.? | and | with )\s*/i)).map(norm).filter(Boolean);
    const A = split(ours), B = split(theirs);
    if (!A.length || !B.length) return !A.length;          // we know no artist: the title decides
    return A.some((x) => B.some((y) => x === y || (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0))));
}
/** NetEase's timed lyrics begin with credit lines ("作词 : ...", "Producer : ..."): taken off. */
function dropCredits(lrc) {
    return String(lrc || '').split(/\r?\n/).filter((row) => {
        const text = row.replace(/^(\[[^\]]*\])+/, '').trim();
        return !/^[^:：]{1,24}\s*[:：]\s*\S/.test(text) || /^\d/.test(text);
    }).join('\n');
}
function hasStamps(lrc) { return /\[\d{1,3}:\d{1,2}/.test(String(lrc || '')); }
/** The first artist: a list cut at "," "&" "feat." and the like, and an "Artist - Album" line (some cars) cut at the dash. */
function firstArtist(a) { return String(a || '').split(/\s+[-–—•·|]\s+/)[0].split(/\s*(?:,|&|;| x | feat\.? | ft\.? | and | with )\s*/i)[0].trim(); }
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

    /**
     * Songs to fetch ahead (a playlist's): looked up one by one, slowly, only while nothing is wanted now, into the
     * cache, so they show without internet later. [{ title, artist, album, seconds }]
     */
    prefetch(songs) {
        this.ahead = this.ahead || [];
        const seen = new Set(this.ahead.map((x) => x.key));
        (songs || []).forEach((x) => {
            if (!x || !x.title) return;
            const key = keyOf(x.title, x.artist);
            if (seen.has(key)) return;
            const c = this._read(key);
            if (c && (c.v || 1) >= CACHE_VERSION && (c.status !== 'notfound' || Date.now() - c.at < NOT_FOUND_RETRY_MS)) return;
            seen.add(key);
            this.ahead.push({ key, title: x.title, artist: x.artist, album: x.album, dur: x.seconds > 0 ? Math.round(x.seconds) : 0 });
        });
        if (this.ahead.length && !this.aheadTimer) this.aheadTimer = setTimeout(() => this._ahead(), 3000);
    }
    async _ahead() {
        this.aheadTimer = null;
        if (!this.ahead || !this.ahead.length) return;
        const later = (ms) => { this.aheadTimer = setTimeout(() => this._ahead(), ms); };
        if (this.busy || Date.now() < this.waitUntil || (this.want_ && this.state.status === 'loading')) return later(2000);
        const w = this.ahead.shift();
        this.busy = true;
        try {
            const rec = await this._fetch(w);
            rec.v = CACHE_VERSION;
            this._write(w.key, rec);
        } catch (e) {
            if (e.retryAfter) this.waitUntil = Date.now() + e.retryAfter * 1000;
            if (e.offline || e.retryAfter) this.ahead.unshift(w);       // tried again later
        }
        this.busy = false;
        this.waitUntil = Math.max(this.waitUntil, Date.now() + 400);
        if (this.want_ && this.state.status === 'loading') this._next();
        later(2500);                                                     // gently: about 20 songs a minute
    }
    aheadLeft() { return this.ahead ? this.ahead.length : 0; }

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
        const stale = cached && cached.status !== 'instrumental' && (cached.v || 1) < CACHE_VERSION;
        if (cached && !stale && (cached.status !== 'notfound' || Date.now() - cached.at < NOT_FOUND_RETRY_MS)) {
            this._set(this._state(key, cached));
            return;
        }
        this._set({ status: 'loading', lines: [], plain: [], key });
        this._next();
    }

    _state(key, rec) {
        return { status: rec.status, lines: rec.yrc ? parseYrc(rec.yrc) : rec.synced ? parseLrc(rec.synced) : [], words: !!rec.yrc, plain: rec.plain ? String(rec.plain).split(/\r?\n/) : [], key, cached: true, source: rec.source || 'LRCLIB' };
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
        this.waitUntil = Math.max(this.waitUntil, Date.now() + 400);    // one at a time, a short gap
        if (rec) {
            rec.v = CACHE_VERSION;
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

    /**
     * Both sources, the best kept: NetEase's word-timed lyrics (same song, same length) first, as they time every word;
     * else LRCLIB's timed lines; else NetEase's timed lines; else plain text from either.
     */
    async _fetch(w) {
        let lr = null, ne = null;
        try { lr = await this._lrclib(w); } catch (e) { if (e.offline) throw e; this.log.info('lyrics: LRCLIB ' + (e.message || e)); }
        if (lr && lr.status === 'instrumental') return lr;
        try { ne = await this._netease(w); } catch (e) { if (e.offline) throw e; this.log.info('lyrics: NetEase ' + (e.message || e)); }
        if (ne && ne.status === 'synced' && ne.yrc) return ne;
        if (lr && lr.status === 'synced') return lr;
        if (ne && ne.status === 'synced') return ne;
        if (lr) return lr;
        if (ne) return ne;
        this.log.info('lyrics: not found: ' + w.artist + ' - ' + w.title);
        return { status: 'notfound', at: Date.now() };
    }

    async _lrclib(w) {
        const q = (o) => Object.keys(o).filter((k) => o[k]).map((k) => k + '=' + encodeURIComponent(o[k])).join('&');
        const near = (x) => (w.dur && x.duration ? Math.abs(x.duration - w.dur) : 0);
        // 1. exact: title, artist, album and the length (LRCLIB matches it within 2 s)
        let hit = null;
        if (w.dur) {
            const r = await this._get(API + 'get?' + q({ track_name: w.title, artist_name: w.artist, album_name: w.album, duration: w.dur }));
            if (r.status === 200 && r.json && (r.json.syncedLyrics || r.json.plainLyrics || r.json.instrumental)) hit = r.json;
        }
        // 2. search: by title and first artist, then as free text; only the same song, the closest length, timed first
        if (!hit || !hit.syncedLyrics) {
            const tries = [
                q({ track_name: baseTitle(w.title), artist_name: firstArtist(w.artist) }),
                q({ q: (firstArtist(w.artist) + ' ' + baseTitle(w.title)).trim() }),
            ];
            let list = [];
            for (let i = 0; i < tries.length; i++) {
                const r = await this._get(API + 'search?' + tries[i]);
                const got = r.status === 200 && Array.isArray(r.json) ? r.json : [];
                list = list.concat(got.filter((x) => sameTitle(w.title, x.trackName || x.name) && sameArtist(w.artist, x.artistName)));
                if (list.some((x) => x.syncedLyrics && (!w.dur || !x.duration || near(x) <= SYNC_TOLERANCE))) break;
            }
            const timed = list.filter((x) => x.syncedLyrics && (!w.dur || !x.duration || near(x) <= SYNC_TOLERANCE)).sort((a, b) => near(a) - near(b));
            const any = list.filter((x) => x.plainLyrics || x.instrumental).sort((a, b) => near(a) - near(b));
            hit = timed[0] || hit || any[0] || null;
        }
        if (!hit) return null;
        if (hit.instrumental) return { status: 'instrumental', at: Date.now(), source: 'LRCLIB' };
        if (hit.syncedLyrics) return { status: 'synced', synced: hit.syncedLyrics, plain: hit.plainLyrics || '', at: Date.now(), id: hit.id, source: 'LRCLIB' };
        if (hit.plainLyrics) return { status: 'plain', plain: hit.plainLyrics, at: Date.now(), id: hit.id, source: 'LRCLIB' };
        return null;
    }

    /** NetEase Cloud Music: search the song, take the same one at the closest length, then its timed lyrics. */
    async _netease(w) {
        const term = (firstArtist(w.artist) + ' ' + baseTitle(w.title)).trim();
        const r = await this._get(NETEASE + 'search/get?type=1&limit=20&s=' + encodeURIComponent(term));
        const songs = r.status === 200 && r.json && r.json.result && Array.isArray(r.json.result.songs) ? r.json.result.songs : [];
        const near = (x) => (w.dur && x.duration ? Math.abs(x.duration / 1000 - w.dur) : 0);
        const live = /\b(live|instrumental|karaoke|remix|cover|acoustic|sped up|slowed)\b/i;
        const ours = live.test(w.title);
        const same = songs.filter((x) => sameTitle(w.title, x.name) && sameArtist(w.artist, (x.artists || []).map((a) => a.name))
            && (ours || !live.test(x.name)));
        same.sort((a, b) => near(a) - near(b));
        for (let i = 0; i < Math.min(3, same.length); i++) {
            const s = same[i];
            const timedOk = !w.dur || !s.duration || near(s) <= SYNC_TOLERANCE;
            const l = await this._get(NETEASE + 'song/lyric/v1?lv=1&yv=1&id=' + encodeURIComponent(s.id));
            const j = l.status === 200 && l.json ? l.json : null;
            if (!j) continue;
            if (j.nolyric || j.pureMusic) return { status: 'instrumental', at: Date.now(), source: 'NetEase' };
            const lrc = j.lrc && j.lrc.lyric ? dropCredits(j.lrc.lyric) : '';
            const lines = parseLrc(lrc).filter((x) => x.text);
            if (!lines.length) continue;
            const yrc = j.yrc && j.yrc.lyric && parseYrc(j.yrc.lyric).length >= Math.max(3, lines.length * 0.6) ? j.yrc.lyric : '';
            if (timedOk && hasStamps(lrc)) return { status: 'synced', synced: lrc, yrc, plain: lines.map((x) => x.text).join('\n'), at: Date.now(), id: s.id, source: 'NetEase' };
            return { status: 'plain', plain: lines.map((x) => x.text).join('\n'), at: Date.now(), id: s.id, source: 'NetEase' };
        }
        return null;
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

module.exports = { Lyrics, parseLrc, parseYrc, baseTitle, firstArtist, keyOf, norm, sameTitle, sameArtist, dropCredits };
