'use strict';
/**
 * nowplaying.js - what the car itself shows as playing (BMW's HmiMediaState, front screen: Spotify or any other app
 * over CarPlay, Android Auto, Bluetooth or USB): title, artist and the track's position.
 *
 * Which text is the song: shared/song.js, the same for Hazway Cluster. trackProgress: elapsed and total (seconds or
 * milliseconds).
 */
const { Song } = require('./song');
const { Clock } = require('./clock');

function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }

/** The text in letters the kit's fonts have: accents dropped, curly quotes and dashes made plain. */
function plain(v) {
    let t = String(v || '');
    try { t = t.normalize('NFD'); } catch (e) { /* no ICU */ }
    return t.replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
        .replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
}

class NowPlaying {
    constructor(log) {
        this.log = log;
        this.title = ''; this.artist = ''; this.album = '';
        this.elapsed = 0; this.total = 0; this.at = 0; this.moved = 0;
        this.clock = new Clock(); this.steps = []; this.held = false;     // the time between the car's positions, the last few
        this.logged = {}; this.song = new Song(); this.noTitle = false; this.id = '';
        this.cover = ''; this.coverId = null; this.since = 0;        // the cover file the car names, and since when this song is on
        this.listeners = [];
    }
    onChange(fn) { this.listeners.push(fn); }
    _changed() { this.listeners.forEach((fn) => { try { fn(this); } catch (e) { if (this.log) this.log.error(e); } }); }

    feed(kind, v) {
        if (!v || typeof v !== 'object') return;
        if (v.sink !== undefined && v.sink !== 0 && v.sink !== 'FRONT') return;
        this.logged[kind] = (this.logged[kind] || 0) + 1;
        if (this.logged[kind] <= 4 && this.log) { this.log.info('media ' + kind + ': ' + JSON.stringify(v).slice(0, 300)); }
        if (kind === 'meta') { this.song.setLines(v); this.name(); } else if (kind === 'menu') { this.song.setMenu(v); this.name(); } else {
            const e = Number(v.elapsed), t = Number(v.total);
            if (!isFinite(e) || !isFinite(t) || v.hasProgress === false) { this.total = 0; return; }
            const k = t > 10800 ? 1000 : 1;      // a total over 3 hours in seconds is unlikely: milliseconds
            const was = this.total;
            const now = Date.now(), pos = e / k;
            this.total = t / k;
            if (pos !== this.elapsed || !this.at) {
                // the same position told again says nothing new: only a changed one sets the clock
                const step = (now - this.moved) / 1000, ran = this.at && !this.held && Math.abs(pos - this.elapsed - step) < 1.1 && step < 15;
                if (ran && step > 0.05) { this.steps.push(step); if (this.steps.length > 7) this.steps.shift(); }
                if (!ran) this.clock.reset();               // a new song, a skip, or on again after a pause
                this.moved = now; this.elapsed = pos; this.at = now; this.held = false;
                this.clock.see(now, pos);
            } else if (now - this.moved > this._step() * 1300 + 400) this.held = true;      // told again and not moving: paused
            if (!was && this.total) this._changed();       // the length is known now: lyrics can be looked up by it
        }
    }

    /** The song's name again, after any source said something. */
    name() {
        const s = this.song.now(), id = this.song.id();
        const cover = s.cover || '', newCover = cover !== this.cover;
        this.cover = cover;
        if (id !== this.coverId) { this.coverId = id; this.since = Date.now(); }
        if (newCover && s.title === this.title && s.artist === this.artist) { this._changed(); return; }
        if (s.title === this.title && s.artist === this.artist) return;
        // a new song starts its clock again; a better name for the same one does not
        if (id !== this.id) { this.elapsed = 0; this.total = 0; this.moved = 0; this.at = 0; this.id = id; this.clock.reset(); this.held = false; }
        this.title = s.title; this.artist = s.artist; this.album = s.album; this.noTitle = !!s.noTitle;
        if (this.log && (this.named = (this.named || 0) + 1) <= 12) this.log.info('song: "' + s.title + '" by "' + s.artist + '", from ' + (this.song.from || 'nothing'));
        this._changed();
    }

    on() { return !!this.title; }
    /** How often the car tells the position, s (some every second, some every few). */
    _step() { const x = this.steps.slice().sort((a, b) => a - b); return x.length >= 2 ? x[x.length >> 1] : 1; }
    /** Playing: the position moved lately, for how often it is told. */
    playing(now) { return !this.held && (now || Date.now()) - this.moved < Math.max(this.steps.length < 2 ? 7000 : 2500, this._step() * 1800 + 300); }
    /** The position now, carried on between updates while it plays. null without a length. */
    position() {
        if (!this.total) return null;
        const p = this.playing() ? this.clock.at(Date.now()) : null;
        return Math.max(0, Math.min(this.total, p === null ? this.elapsed : p));
    }
}

module.exports = { NowPlaying, plain };
