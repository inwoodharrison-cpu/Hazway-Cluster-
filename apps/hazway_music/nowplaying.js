'use strict';
/**
 * nowplaying.js - what the car itself shows as playing (BMW's HmiMediaState, front screen: Spotify or any other app
 * over CarPlay, Android Auto, Bluetooth or USB): title, artist and the track's position.
 *
 * Which text is the song: shared/song.js, the same for Hazway Cluster. trackProgress: elapsed and total (seconds or
 * milliseconds).
 */
const { Song } = require('./song');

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
            if (e / k !== this.elapsed) this.moved = Date.now();
            this.elapsed = e / k; this.total = t / k; this.at = Date.now();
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
        if (id !== this.id) { this.elapsed = 0; this.total = 0; this.moved = 0; this.at = Date.now(); this.id = id; }
        this.title = s.title; this.artist = s.artist; this.album = s.album; this.noTitle = !!s.noTitle;
        if (this.log && (this.named = (this.named || 0) + 1) <= 12) this.log.info('song: "' + s.title + '" by "' + s.artist + '", from ' + (this.song.from || 'nothing'));
        this._changed();
    }

    on() { return !!this.title; }
    /** Playing: the position moved in the last 2.5 s. */
    playing() { return Date.now() - this.moved < 2500; }
    /** The position now, carried on between updates while it plays. null without a length. */
    position() {
        if (!this.total) return null;
        const run = this.playing() ? (Date.now() - this.at) / 1000 : 0;
        return Math.min(this.total, this.elapsed + run);
    }
}

module.exports = { NowPlaying, plain };
