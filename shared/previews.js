'use strict';
/**
 * previews.js - the theme pictures the settings page shows (page.js). Made on the bench by
 * tools/previews.py into hud/previews/<layout>.json ({ big, small }: w, h, z = base64 of the deflated
 * RGBA rows), packed with the rest of hud/ by the build. Each one is inflated on first use and handed to
 * the kit as a pixel image (record.js setImage): the renderer gets it once as a pixmap (renderd.js).
 */
const zlib = require('zlib');
const data = require('./hud_data');
const rec = require('./kit/record');

const BASE = 0x48500000;            // our image ids ('HP' + n): clear of the kit's own
const cache = Object.create(null);
let next = 0;

/** { id, w, h } of layout `name`'s picture ('big' or 'small'), or null when there is none. */
function get(name, size) {
    const key = name + ':' + size;
    if (cache[key] !== undefined) return cache[key];
    let out = null;
    try {
        const p = (data.json('previews/' + name + '.json') || {})[size];
        if (p && p.z) {
            const px = zlib.inflateSync(Buffer.from(p.z, 'base64'));
            if (px.length === p.w * p.h * 4) {
                const id = BASE + next++;
                rec.setImage(id, p.w, p.h, px);
                out = { id, w: p.w, h: p.h };
            }
        }
    } catch (e) { out = null; }
    cache[key] = out;
    return out;
}

/**
 * A drawn design's picture (made in blue) in another colour: every bluish pixel keeps its light and how strong its colour is.
 * keep: [x0, y0, x1, y1] parts (0..1 of the picture) left as they are (Hazway M's blue car). Made once per colour, then kept.
 */
function tinted(name, size, rgb, keep) {
    const key = name + ':' + size + ':' + rgb.join();
    if (cache[key] !== undefined) return cache[key];
    let out = null;
    try {
        const p = (data.json('previews/' + name + '.json') || {})[size], px = zlib.inflateSync(Buffer.from(p.z, 'base64')), T = Math.max(rgb[0], rgb[1], rgb[2]);
        const kx0 = keep ? keep[0] * p.w : -1, ky0 = keep ? keep[1] * p.h : -1, kx1 = keep ? keep[2] * p.w : -1, ky1 = keep ? keep[3] * p.h : -1;
        for (let y = 0, i = 0; y < p.h; y++) for (let x = 0; x < p.w; x++, i += 4) {
            const r = px[i], g = px[i + 1], b = px[i + 2], lo = Math.min(r, g, b);
            if (b - lo < 6 || b < g || b < r || r > g + 12 || (x > kx0 && x < kx1 && y > ky0 && y < ky1)) continue;
            const s = Math.min(1, (b - lo) / b / 0.87);          // how blue: 1 the pure colour, 0 white
            for (let k = 0; k < 3; k++) px[i + k] = Math.round(b * (1 - s + s * rgb[k] / T));
        }
        const id = BASE + next++;
        rec.setImage(id, p.w, p.h, px);
        out = { id, w: p.w, h: p.h };
    } catch (e) { out = null; }
    cache[key] = out;
    return out;
}

module.exports = { get, tinted };
