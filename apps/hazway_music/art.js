'use strict';
/**
 * art.js - album art: the picture the phone gave the car (carart.js, no internet), Spotify's JPEG (the ~300 px one) when Spotify is linked, else the cover looked up by title and
 * artist on Deezer (free, no account), so whatever plays through CarPlay shows its real cover. Decoded in plain JS
 * (jpeg.js: jpeg-js, BSD) and handed to the kit as a pixel image (record.js setImage), as Cluster Themes does with its
 * theme pictures. Two kept at a time; a song's cover address is remembered so it is looked up once.
 */
const net = require('./net');
const decode = require('./jpeg');
const carart = require('./carart');
const rec = require('./kit/record');

const BASE = 0x485a0000;            // our image ids ('HZ' + n), clear of the kit's own and Cluster Themes' 'HP'
const SIZE = 300;
const DEEZER = 'https://api.deezer.com/search?limit=10&q=';

class Art {
    constructor(o) { this.o = o; this.cache = []; this.busy = null; this.next = 0; this.listeners = []; this.found = {}; this.finding = null; }
    onChange(fn) { this.listeners.push(fn); }
    /** The cover for what plays: Spotify's when it gave one, else Deezer's for the title and artist. { id, w, h } or null. */
    forSong(np) {
        if (!np) return null;
        const own = this._own(np);
        if (own) return own;
        if (np.art && net.readLease(this.o.dataDir)) return this.get(np.art);
        const key = String(np.artist || '') + '|' + String(np.title || '');
        if (!np.title) return null;
        const f = this.found[key];
        if (f && f.url) return this.get(f.url);
        if (!f && this.finding !== key && net.readLease(this.o.dataDir)) this._find(key, np);
        return null;
    }
    /** The car's own picture for this song, or null (looked for a few times: it is written a moment after the song). */
    _own(np) {
        if (np.source === 'spotify' && !np.since) return null;             // plays somewhere else, not in this car
        const key = String(np.artist || '') + '|' + String(np.title || ''), now = Date.now();
        let o = this.own;
        if (!o || o.key !== key) {
            // the same album: its picture may not be written again
            const keep = o && o.img && np.album && o.album === np.album && o.artist === np.artist ? o : null;
            o = this.own = { key, album: np.album || '', artist: np.artist || '', from: np.since || now, img: keep ? keep.img : null, file: keep ? keep.file : null, at: keep ? keep.at : 0, next: 0, tries: 0, first: !this.owned,
                not: keep || !o ? null : o.file ? o.file + o.at : o.not };        // the song before's picture is not this one's
            this.owned = true;
        }
        const named = carart.safePath(np.cover), told = named && o.named !== np.cover;
        if (!told && (now < o.next || o.tries > 14)) return o.img;
        o.tries++; o.next = now + (o.tries < 8 ? 600 : 3000);
        if (told) { o.named = np.cover; o.tries = 1; }
        let c = null;
        if (named) { try { c = { file: named, at: require('fs').statSync(named).mtime.getTime() }; } catch (e) { /* not there yet */ } }
        // a picture that came with this song (on the first song after starting: one from the last few minutes)
        if (!c && !(named && o.tries < 6)) c = carart.newest(o.from - (o.first ? 10 * 60000 : 4000), this.o.coverDirs);
        if (c && c.file + c.at === o.not) c = null;
        if (c && (c.file !== o.file || c.at !== o.at)) {
            try {
                const j = carart.read(c.file), id = this._put('car:' + c.file + ':' + c.at, j);
                o.img = id; o.file = c.file; o.at = c.at;
                if (!this.toldOwn && this.o.log) { this.toldOwn = true; this.o.log.info('art: from the car, ' + c.file + ' ' + j.width + 'x' + j.height); }
            } catch (e) { if (o.tries === 8 && this.o.log) this.o.log.info('art: ' + c.file + ': ' + (e.message || e)); }
        }
        if (!o.img && o.tries <= 14) { clearTimeout(this.ownTimer); this.ownTimer = setTimeout(() => this.listeners.forEach((fn) => fn()), o.next - now + 20); }
        return o.img;
    }
    /** A decoded picture made ours: { id, w, h, tint }. */
    _put(url, j) {
        const px = scale(j.data, j.width, j.height, SIZE), id = BASE + (this.next++ % 4);
        rec.setImage(id, SIZE, SIZE, Buffer.from(px.buffer));
        const img = { id, w: SIZE, h: SIZE, tint: tintOf(px) };
        this.cache.unshift({ url, img });
        this.cache = this.cache.slice(0, 2);
        return img;
    }
    async _find(key, np) {
        this.finding = key;
        const { baseTitle, firstArtist, sameTitle, sameArtist } = require('./lyrics');
        let url = null;
        try {
            const tries = ['artist:"' + firstArtist(np.artist) + '" track:"' + baseTitle(np.title) + '"', firstArtist(np.artist) + ' ' + baseTitle(np.title)];
            for (let i = 0; i < tries.length && !url; i++) {
                const r = await net.getJson(DEEZER + encodeURIComponent(tries[i]), { dataDir: this.o.dataDir, userAgent: this.o.userAgent, timeoutMs: 10000 });
                const list = r.status === 200 && r.json && Array.isArray(r.json.data) ? r.json.data : [];
                const near = (x) => (np.duration && x.duration ? Math.abs(x.duration - np.duration) : 0);
                const hit = list.filter((x) => x.album && sameTitle(np.title, x.title) && sameArtist(np.artist, x.artist && x.artist.name)).sort((a, b) => near(a) - near(b))[0];
                const c = hit && (hit.album.cover_big || hit.album.cover_medium);
                if (c) url = c.replace(/\/\d+x\d+-/, '/' + SIZE + 'x' + SIZE + '-');
            }
            this.found[key] = { url, at: Date.now() };
        } catch (e) {
            if (!e.offline) this.found[key] = { url: null, at: Date.now() };     // offline: asked again once online
            if (this.o.log) this.o.log.info('art lookup: ' + (e.message || e));
        }
        const keys = Object.keys(this.found);
        if (keys.length > 200) keys.slice(0, keys.length - 200).forEach((k) => delete this.found[k]);
        this.finding = null;
        if (url) this.get(url); else this.listeners.forEach((fn) => fn());
    }
    /** { id, w, h } for url once it is in, else null (and it is fetched). */
    get(url) {
        if (!url) return null;
        const hit = this.cache.find((c) => c.url === url);
        if (hit) return hit.img;
        if (this.busy !== url && !(this.failed && this.failed[url] > Date.now())) this._load(url);
        return null;
    }
    async _load(url) {
        this.busy = url;
        try {
            const r = await net.request(url, { dataDir: this.o.dataDir, userAgent: this.o.userAgent, maxBytes: 600000, timeoutMs: 10000, httpFallback: true });
            if (r.status !== 200) throw new Error('HTTP ' + r.status);
            const j = decode(r.buf, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 2, maxMemoryUsageInMB: 64 });
            this._put(url, j);
            this.listeners.forEach((fn) => fn());
        } catch (e) {
            this.failed = this.failed || {};
            this.failed[url] = Date.now() + 60000;
            if (this.o.log) this.o.log.info('art: ' + (e.message || e));
        }
        this.busy = null;
    }
}

/** The cover's main colour, for the page behind it: an average that favours vivid pixels over greys, blacks and whites. */
function tintOf(px) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < px.length; i += 16) {
        const R = px[i], G = px[i + 1], B = px[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B);
        const w = (mx - mn) / 255 * (mx > 30 ? 1 : 0.1) + 0.02;      // saturation, dark pixels count little
        r += R * w; g += G * w; b += B * w; n += w;
    }
    r /= n; g /= n; b /= n;
    // brightened to a usable glow: the strongest channel at 200
    const k = 200 / Math.max(1, r, g, b);
    return [Math.round(Math.min(255, r * k)), Math.round(Math.min(255, g * k)), Math.round(Math.min(255, b * k))];
}

/** A square crop of RGBA w x h, box-filtered to n x n, opaque. */
function scale(src, w, h, n) {
    const s = Math.min(w, h), ox = (w - s) >> 1, oy = (h - s) >> 1;
    const out = new Uint8Array(n * n * 4), f = s / n;
    for (let y = 0; y < n; y++) {
        const y0 = oy + Math.floor(y * f), y1 = Math.max(y0 + 1, oy + Math.floor((y + 1) * f));
        for (let x = 0; x < n; x++) {
            const x0 = ox + Math.floor(x * f), x1 = Math.max(x0 + 1, ox + Math.floor((x + 1) * f));
            let r = 0, g = 0, b = 0, c = 0;
            for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * w + xx) * 4; r += src[i]; g += src[i + 1]; b += src[i + 2]; c++; }
            const o = (y * n + x) * 4;
            out[o] = r / c; out[o + 1] = g / c; out[o + 2] = b / c; out[o + 3] = 255;
        }
    }
    return out;
}

module.exports = { Art, scale, tintOf };
