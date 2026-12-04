'use strict';
/**
 * art.js - album art: Spotify's JPEG (the ~300 px one), decoded in plain JS (jpeg.js: jpeg-js, BSD) and handed to the
 * kit as a pixel image (record.js setImage), as Cluster Themes does with its theme pictures. Two kept at a time.
 */
const net = require('./net');
const decode = require('./jpeg');
const rec = require('./kit/record');

const BASE = 0x485a0000;            // our image ids ('HZ' + n), clear of the kit's own and Cluster Themes' 'HP'
const SIZE = 256;

class Art {
    constructor(o) { this.o = o; this.cache = []; this.busy = null; this.next = 0; this.listeners = []; }
    onChange(fn) { this.listeners.push(fn); }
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
            const r = await net.request(url, { dataDir: this.o.dataDir, userAgent: this.o.userAgent, maxBytes: 600000, timeoutMs: 10000 });
            if (r.status !== 200) throw new Error('HTTP ' + r.status);
            const j = decode(r.buf, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 2, maxMemoryUsageInMB: 64 });
            const px = scale(j.data, j.width, j.height, SIZE);
            const id = BASE + (this.next++ % 4);
            rec.setImage(id, SIZE, SIZE, Buffer.from(px.buffer));
            this.cache.unshift({ url, img: { id, w: SIZE, h: SIZE } });
            this.cache = this.cache.slice(0, 2);
            this.listeners.forEach((fn) => fn());
        } catch (e) {
            this.failed = this.failed || {};
            this.failed[url] = Date.now() + 60000;
            if (this.o.log) this.o.log.info('art: ' + (e.message || e));
        }
        this.busy = null;
    }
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

module.exports = { Art, scale };
