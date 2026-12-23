'use strict';
/**
 * scenes.js - what each light shows at a moment. Pure: a look and a light in, { rgb, bright } out.
 *
 * A look: { kind, name, upper: { rgb, bright }, lower: { rgb, bright }, palette: [rgb, ...], speed 1..3 }
 *
 * The car takes about five light commands a second, and one command can set every light on one of its two circuits
 * (on a G20: the passenger side's doors, and the dash with the driver's side). So every animation gives a whole
 * circuit one colour at a time: two commands a frame, about 2.5 frames a second. That is why they are slow colour
 * movements made for that pace, with the two sides of the cabin playing against each other, and not light by light.
 *
 *   solid      still: the upper and the lower lights each their own colour
 *   drift      the whole cabin through the palette
 *   flow       the same, the colour rolling from one side of the cabin to the other
 *   breathe    slowly brighter and dimmer, the next palette colour with each breath
 *   ember      a fire's glow: brightness and colour wander, each side its own way
 *   scanner    the light swings from one side to the other
 *   heartbeat  two beats and a rest                      (lively)
 *   chase      the two sides swap colours                (lively)
 *   party      a new colour every beat                   (lively)
 *   storm      dark clouds, now and then a soft flash    (lively)
 *   welcome    the look coming up, once (then the look)
 *
 * While the car moves the lively ones hold back: the same colours as a slow drift (setMoving). Changes stay under
 * three a second whatever the speed.
 */
const LIVELY = ['heartbeat', 'chase', 'party', 'storm'];
const KINDS = ['solid', 'drift', 'flow', 'breathe', 'ember', 'scanner'].concat(LIVELY);
const PERIOD = { 1: 1.7, 2: 1, 3: 0.6 };
const WELCOME_MS = 3000;

function hsv(h, s, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}
const mix = (a, b, f) => a.map((x, i) => Math.round(x + (b[i] - x) * f));
const hex = (rgb) => '#' + rgb.map((x) => ('0' + Math.max(0, Math.min(255, x | 0)).toString(16)).slice(-2)).join('');
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const wrap = (x, n) => ((x % n) + n) % n;

let moving = false, decorLower = false;
/** The car moves (true) or stands: the lively animations hold back meanwhile. */
function setMoving(v) { moving = !!v; }
function setDecor(v) { decorLower = v === 'lower'; }
const partOf = (light) => (light.part === 'upper' && decorLower && /\bdecor\b/i.test(light.name || '') ? 'lower' : light.part);

const lively = (look) => !!look && LIVELY.indexOf(look.kind) >= 0;
const lasts = (look) => (look && look.kind === 'welcome' ? WELCOME_MS : 0);
const moves = (look) => !!look && look.kind !== 'solid';

/** The palette at x (in colours, wraps), held a little on each colour and eased between them. */
function along(pal, x) {
    const n = pal.length, i = Math.floor(wrap(x, n)), f = wrap(x, 1);
    const e = clamp01((f - 0.2) / 0.8);
    return mix(pal[i], pal[(i + 1) % n], e * e * (3 - 2 * e));
}
/** 0..1, smooth, never quite repeating. */
const wander = (t, k) => 0.5 + 0.25 * Math.sin(t / 830 + k * 2.1) + 0.15 * Math.sin(t / 370 + k * 4.7) + 0.1 * Math.sin(t / 1910 + k);

/** What a light shows: the look, the light ({ part, name, bus, x }), t ms since the look came on. */
function lightAt(look, light, t) {
    const own = look[partOf(light) === 'upper' ? 'upper' : 'lower'] || look.upper;
    const pal = look.palette && look.palette.length ? look.palette : [look.upper.rgb];
    const top = look.upper.bright, k = PERIOD[look.speed] || 1, side = light.bus === 1 ? 1 : 0;
    const out = (rgb, f) => ({ rgb, bright: Math.round(top * clamp01(f)) });
    let kind = look.kind, slow = 1;
    if (moving && lively(look)) { kind = 'drift'; slow = 1.8; }
    switch (kind) {
    case 'drift': return out(along(pal, t / (5000 * k * slow)), 1);
    case 'flow': return out(along(pal, t / (4500 * k) + side * 0.8), 1);
    case 'breathe': {
        const T = 5200 * k, f = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / T);
        return out(pal[Math.floor(t / T) % pal.length], 0.12 + 0.88 * f);
    }
    case 'ember': {
        const a = wander(t / k, side * 3);
        return out(along(pal, wander(t / k / 2.3, side * 5 + 1) * (pal.length - 1)), 0.4 + 0.6 * a);
    }
    case 'scanner': {
        const f = 0.5 + 0.5 * Math.sin(2 * Math.PI * t / (4200 * k) + side * Math.PI);
        return out(along(pal, t / (8400 * k)), 0.08 + 0.92 * f * f);
    }
    case 'heartbeat': {
        const p = wrap(t / k, 3200), c = pal[Math.floor(t / k / 3200) % pal.length];
        return out(c, p < 480 ? 1 : p < 960 ? 0.35 : p < 1440 ? 1 : 1 - 0.85 * clamp01((p - 1440) / 900));
    }
    case 'chase': return out(pal[(Math.floor(t / (1500 * k)) + side) % pal.length], 1);
    // (at the fastest a change every 0.6 s)
    case 'party': return out(pal[(Math.floor(t / (1000 * k)) * (pal.length > 4 ? 3 : 1) + side * 2) % pal.length], 1);
    case 'storm': {
        const p = wrap(t / k + side * 4100, 9700);
        const f = p < 900 ? 1 - p / 900 : 0;
        return { rgb: mix(along(pal, t / 9000), [200, 220, 255], f * 0.8), bright: Math.round(top * (0.4 + 0.45 * f)) };
    }
    case 'welcome': {
        const f = clamp01((t - side * 500) / (WELCOME_MS - 700));
        return out(pal[0], f * f * (3 - 2 * f));
    }
    default: return own;
    }
}

module.exports = { KINDS, LIVELY, lightAt, setDecor, setMoving, partOf, lasts, moves, lively, hsv, hex, mix, along };
