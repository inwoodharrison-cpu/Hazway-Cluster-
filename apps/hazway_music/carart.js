'use strict';
/**
 * carart.js - the cover of what plays, from the car itself: the phone sends it along with the song, and the head unit keeps
 * it as a file. No internet. The path the player names (COVER_FILE, albumArtPath) comes first, else the newest picture
 * that came in with this song. CarPlay's are JPEG, Android Auto's PNG.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const decodeJpeg = require('./jpeg');

const DIRS = ['/var/cache/mediaramdisk/covers', '/var/cache/projectedmodes'];
const OURS = /^\/(tmp\/mediaramdisk[^/]*|var\/cache\/mediaramdisk|var\/cache\/projectedmodes)\//;
const MAX_BYTES = 6e6;

/** An 8-bit PNG, not interlaced -> { data (RGBA), width, height }. */
function decodePng(b) {
    if (b.length < 33 || b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25], ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
    if (b[24] !== 8 || !ch || b[28] || !w || !h || w * h > 4e6) throw new Error('a PNG of a kind not read here');
    const parts = []; let pal = null, end = false;
    for (let o = 8; o + 12 <= b.length;) {
        const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.slice(o + 8, o + 8 + n);
        if (t === 'IDAT') parts.push(d); else if (t === 'PLTE') pal = d; else if (t === 'IEND') { end = true; break; }
        o += 12 + n;
    }
    if (!end) throw new Error('not all there yet');
    const row = w * ch, raw = zlib.inflateSync(Buffer.concat(parts), { maxOutputLength: (row + 1) * h + 1024 }), out = new Uint8Array(w * h * 4);
    if (raw.length < (row + 1) * h) throw new Error('not all there yet');
    let prev = new Uint8Array(row), cur = new Uint8Array(row);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (row + 1)], s = y * (row + 1) + 1;
        for (let i = 0; i < row; i++) {
            const l = i >= ch ? cur[i - ch] : 0, u = prev[i], c = i >= ch ? prev[i - ch] : 0;
            let p = 0;
            if (f === 1) p = l; else if (f === 2) p = u; else if (f === 3) p = (l + u) >> 1;
            else if (f === 4) { const e = l + u - c, a = Math.abs(e - l), d = Math.abs(e - u), g = Math.abs(e - c); p = a <= d && a <= g ? l : d <= g ? u : c; }
            cur[i] = raw[s + i] + p;
        }
        for (let x = 0; x < w; x++) {
            const i = x * ch, o = (y * w + x) * 4;
            if (type === 3) { const k = cur[i] * 3; out[o] = pal[k]; out[o + 1] = pal[k + 1]; out[o + 2] = pal[k + 2]; }
            else if (ch >= 3) { out[o] = cur[i]; out[o + 1] = cur[i + 1]; out[o + 2] = cur[i + 2]; }
            else out[o] = out[o + 1] = out[o + 2] = cur[i];
            out[o + 3] = 255;
        }
        const t = prev; prev = cur; cur = t;
    }
    return { data: out, width: w, height: h };
}

/** A picture file's bytes -> { data, width, height }. Throws while the car is still writing it. */
function decode(b) {
    if (b[0] === 0x89) return decodePng(b);
    if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('not a picture');
    if (b.lastIndexOf(Buffer.from([0xff, 0xd9])) < b.length - 64) throw new Error('not all there yet');
    return decodeJpeg(b, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 4, maxMemoryUsageInMB: 96 });
}

/** A path the car named, made plain; null when it is not one of its cover folders. */
function safePath(p) {
    const s = String(p || '').replace(/^file:\/\//, '');
    return s && s.indexOf('..') < 0 && OURS.test(s) ? s : null;
}

/** The newest picture written since `since`: { file, at } or null. */
function newest(since, dirs) {
    let best = null;
    (dirs || DIRS).forEach((d) => {
        let names = [];
        try { names = fs.readdirSync(d); } catch (e) { return; }
        names.forEach((n) => {
            if (!/\.(jpe?g|png)$/i.test(n)) return;
            try { const f = path.join(d, n), st = fs.statSync(f), at = st.mtime.getTime(); if (st.isFile() && at >= since && (!best || at > best.at)) best = { file: f, at }; } catch (e) { /* gone */ }
        });
    });
    return best;
}

function read(file) {
    const st = fs.statSync(file);
    if (!st.isFile() || !st.size || st.size > MAX_BYTES) throw new Error('not all there yet');
    return decode(fs.readFileSync(file));
}

module.exports = { newest, read, decode, safePath, DIRS };
