'use strict';
/**
 * clock.js - where the song is, to a few hundredths of a second, from positions that arrive now and then and a little
 * late (the car's about once a second, often in whole seconds; Spotify's every 2.5 s over the phone's connection).
 *
 * Music plays at one speed, so the clock does too: each position only says how far it is ahead of the wall clock, and as
 * a late or rounded-down one can only be too low, the highest of the last few are the ones to believe. What is left to
 * correct is spread out (never more than 6% faster or slower), so nothing on the page jumps, hurries or runs back. A real
 * jump (a skip, a pause) is followed at once.
 */
class Clock {
    constructor() { this.reset(); }
    reset() { this.obs = []; this.ahead = null; this.shown = null; this.shownAt = 0; }
    /** The song was at pos (s) at t (ms). */
    see(t, pos) {
        const o = pos - t / 1000;
        if (this.ahead !== null && (o > this.ahead + 1.2 || o < this.ahead - 1.8)) this.reset();
        this.obs.push(o);
        if (this.obs.length > 12) this.obs.shift();
        // three in a row well below: it was held up for a moment
        const last = this.obs.slice(-3);
        if (this.ahead !== null && this.obs.length > 3 && last.every((x) => x < this.ahead - 0.3)) this.obs = last;
        const top = this.obs.slice().sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(this.obs.length / 3)));
        this.ahead = top.reduce((a, b) => a + b, 0) / top.length;
    }
    /** The song's position at t (ms), or null before the first. */
    at(t) {
        if (this.ahead === null) return null;
        const goal = t / 1000 + this.ahead;
        if (this.shown === null || t < this.shownAt) { this.shown = goal; this.shownAt = t; return goal; }
        const dt = (t - this.shownAt) / 1000, off = goal - (this.shown + dt);
        if (Math.abs(off) > 0.8 || (this.obs.length <= 2 && Math.abs(off) > 0.05) || dt > 3) this.shown = goal;
        else this.shown += dt + Math.max(-0.06 * dt, Math.min(0.06 * dt, off));
        this.shownAt = t;
        return this.shown;
    }
}
module.exports = { Clock };
