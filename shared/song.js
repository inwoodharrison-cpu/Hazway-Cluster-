'use strict';
/**
 * song.js - which song is playing, from everything the head unit says (Hazway Cluster and Hazway Music).
 *
 * No single source is right on every car:
 *   player  BMW's MediaPlayer, currentItemMetadata: a list of { key, value } with TITLE, ARTIST and ALBUM apart, one for
 *           each source (CarPlay, Android Auto, Bluetooth, USB). The surest, when it is about the song that is on.
 *   lines   HmiMediaState playerMetadata: two lines, each marked TITLE, ARTIST or ALBUM. Many cars send only the artist and
 *           the album over CarPlay, so the album must never be taken for the song.
 *   menu    HmiMediaState mainMenuMetadata, the media tile's texts: "Artist - Song", or the song with the artist under it.
 *
 * Where the sources are: onurciner/roi-cluster (MIT), james10424/idrive7-custom (its notes from a car). Written anew here.
 * Plain Node 8 (the car's 8.16.2).
 */
const PLAYER_IF = 'de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer';
const PLAYERS = ['CarPlayMedia', 'AndroidAutoProjected', 'ExternalDeviceBtA', 'ExternalDeviceBtB', 'ExternalDeviceUsbFrontA', 'ExternalDeviceUsbFrontB'];
const KEYS = { 3: 'TITLE', 5: 'ARTIST', 7: 'ALBUM', 9: 'ALBUM_ARTIST' };
const LINES = { 1: 'ARTIST', 2: 'ALBUM', 3: 'TITLE' };

const clean = (v) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
/** For comparing: letters and digits only, without accents and what is in brackets ("(Remastered)", "[feat. X]"). */
function key(v) {
    let t = clean(v).toLowerCase();
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* no ICU */ }
    const k = t.replace(/[([].*?[)\]]/g, '').replace(/[\s'"’‘“”.,:;!?&+*/\\_-]+/g, '');
    return k || t.replace(/\s+/g, '');
}
const same = (a, b) => { const x = key(a), y = key(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0))); };

/** The first text anywhere in a value ({ stringValue: 'x' }, { type, value: { ... } }, 'x'). */
function textIn(v, depth) {
    if (typeof v === 'string') return clean(v);
    if (!v || typeof v !== 'object' || Buffer.isBuffer(v) || (depth || 0) > 4) return '';
    const ks = Object.keys(v);
    for (let i = 0; i < ks.length; i++) { if (/type|kind|key/i.test(ks[i])) continue; const t = textIn(v[ks[i]], (depth || 0) + 1); if (t) return t; }
    return '';
}
/** The picture's path in a metadata value (the head unit's own copy of the phone's cover), or ''. */
function coverIn(v, depth) {
    if (typeof v === 'string') return /^(file:\/\/)?\/(tmp|var)\/\S.*\.(jpe?g|png)$/i.test(v.trim()) ? v.trim() : '';
    if (!v || typeof v !== 'object' || Buffer.isBuffer(v) || depth > 5) return '';
    const ks = Object.keys(v);
    for (let i = 0; i < ks.length; i++) { const f = coverIn(v[ks[i]], depth + 1); if (f) return f; }
    return '';
}
/** currentItemMetadata, as a list of pairs or a plain object -> { title, artist, album } or null. */
function playerItem(v) {
    const o = {};
    const put = (k, val) => { const n = KEYS[k] || String(k === undefined || k === null ? '' : k).toUpperCase().replace(/^.*(ALBUM_?ARTIST|TITLE|ARTIST|ALBUM)$/, '$1'); if (/^(TITLE|ARTIST|ALBUM|ALBUM_?ARTIST)$/.test(n) && !o[n]) o[n] = textIn(val); };
    const walk = (x, depth) => {
        if (!x || typeof x !== 'object' || Buffer.isBuffer(x) || depth > 4) return;
        if (Array.isArray(x)) {
            x.forEach((e) => {
                if (!e || typeof e !== 'object') return;
                const k = e.key !== undefined ? e.key : e.name !== undefined ? e.name : e.attribute;
                if (typeof k === 'string' || typeof k === 'number') { const r = Object.assign({}, e); delete r.key; delete r.name; delete r.attribute; put(k, r); } else walk(e, depth + 1);
            });
            return;
        }
        Object.keys(x).forEach((k) => { if (typeof x[k] === 'string') { if (/^(title|artist|album)$/i.test(k)) put(k, x[k]); } else walk(x[k], depth + 1); });
    };
    walk(v, 0);
    return o.TITLE ? { title: o.TITLE, artist: o.ARTIST || o.ALBUM_ARTIST || '', album: o.ALBUM || '', cover: coverIn(v, 0) } : null;
}

/** The media tile's texts -> { title, artist } or null. known: texts that are the artist or the album. */
function menuItem(m, artist, album) {
    if (!m || typeof m !== 'object') return null;
    const L = [m.firstLineText, m.secondLineText, m.thirdLineText].map(clean).filter(Boolean);
    if (!L.length || /\b\d+([.,]\d+)?\s*(MHz|kHz)\b/i.test(L.join(' '))) return null;      // the radio
    // "Artist - Song", in either half
    for (let i = 0; i < L.length; i++) {
        const at = L[i].split(/ [-\u2013\u2014] /);
        if (at.length < 2) continue;
        const a = at[0], b = at.slice(1).join(' - '), who = artist || (L[1 - i] || '');
        if (who && same(a, who) && !same(b, who)) return { title: b, artist: a };
        if (who && key(b) === key(who)) return { title: a, artist: b };
    }
    if (artist || album) {
        const t = L.find((x) => !(artist && key(x) === key(artist)) && !(album && key(x) === key(album)) && !(artist && album && same(x, artist + album)));
        // only a tile that is about this song: the artist or album stands in it too
        return t && L.length > 1 && L.some((x) => x !== t && ((artist && same(x, artist)) || (album && same(x, album)))) ? { title: t, artist: artist || '' } : null;
    }
    return null;
}

class Song {
    constructor() { this.lines = null; this.menu = null; this.players = {}; this.from = ''; }
    static ours(v) { return !!v && typeof v === 'object' && (v.sink === undefined || v.sink === 0 || v.sink === 'FRONT'); }
    setLines(v) { if (Song.ours(v)) this.lines = v; }
    setMenu(v) { if (Song.ours(v)) this.menu = v; }
    setPlayer(inst, v) { const p = playerItem(v); if (p) { p.at = Date.now(); this.players[inst] = p; } else delete this.players[inst]; }

    /** What tells one song from the next: the screen's own texts. */
    id() { const v = this.lines || {}; return [v.firstLineText, v.secondLineText, v.threeRowText, v.trackId].map(clean).join('|'); }
    /** The screen names an artist (not only an album). */
    hasArtist() { const v = this.lines || {}; return [v.firstLineType, v.secondLineType].some((t) => (LINES[t] || String(t || '').toUpperCase()) === 'ARTIST'); }

    /** { title, artist, album } of the song on now ('' where nobody says). */
    now() {
        const v = this.lines || {}, typeOf = (t) => LINES[t] || String(t || '').toUpperCase();
        const L = [[clean(v.firstLineText), typeOf(v.firstLineType)], [clean(v.secondLineText), typeOf(v.secondLineType)]].filter((l) => l[0]);
        const of = (k) => (L.find((l) => l[1] === k) || [''])[0], free = L.filter((l) => ['TITLE', 'ARTIST', 'ALBUM'].indexOf(l[1]) < 0).map((l) => l[0]);
        let title = of('TITLE'), artist = of('ARTIST'), album = of('ALBUM');
        const rows = !L.length && v.threeRowText ? String(v.threeRowText).split(/[\r\n]+/).map(clean).filter(Boolean) : [];
        // a player that is about this song: one of its texts stands in what the screen shows
        const shown = L.map((l) => l[0]).concat(rows), score = (p) => shown.filter((s) => same(s, p.title) || same(s, p.artist) || same(s, p.album)).length;
        const list = Object.keys(this.players).map((k) => Object.assign({ inst: k, s: score(this.players[k]) }, this.players[k])).filter((p) => p.s > 0).sort((a, b) => b.s - a.s || b.at - a.at);
        const p = list[0];
        // the screen's own title, unless it is this player's artist or album under the wrong name
        if (p && !(title && !same(title, p.title) && !same(title, p.artist) && !same(title, p.album))) { this.from = 'player ' + p.inst; return { title: p.title, artist: p.artist || artist, album: p.album || album, cover: p.cover || '' }; }
        const m = menuItem(this.menu, artist || (title && free[0]) || '', album);
        if (title) { this.from = 'lines'; return { title, artist: artist || free[0] || (m && m.artist) || '', album }; }
        if (artist || album) {
            if (m) { this.from = 'menu'; return { title: m.title, artist: artist || m.artist, album }; }
            if (free.length) { this.from = 'lines'; return { title: free[0], artist, album }; }
            // nobody says the song: who it is by, and what it is from (never the album as if it were the song)
            this.from = 'no title'; return { title: artist || album, artist: artist ? album : '', album, noTitle: true };
        }
        if (free.length) {
            const two = menuItem(this.menu, free[0], ''), other = free[1] ? menuItem(this.menu, free[1], '') : null;
            if (free[1] && two && same(two.title, free[1])) { this.from = 'menu'; return { title: free[1], artist: free[0], album: '' }; }
            if (free[1] && other && same(other.title, free[0])) { this.from = 'menu'; return { title: free[0], artist: free[1], album: '' }; }
            this.from = 'lines'; return { title: free[0], artist: free[1] || '', album: '' };
        }
        this.from = rows.length ? 'rows' : '';
        return { title: rows[0] || '', artist: rows[1] || '', album: rows[2] || '' };
    }

    /** Listens to the phone's players; cb() when one says something new. After the car's own signals (later: ms). */
    listen(signals, log, cb, later) {
        setTimeout(() => {
            let cfg = null;
            try { cfg = signals.loadConfig ? signals.loadConfig(PLAYER_IF) : null; } catch (e) { if (log) log.info('song: this unit has no media player service'); return; }
            // the unit's own list of players where its config has one, else the names known from other cars
            const ins = cfg && cfg.instances, all = (Array.isArray(ins) ? ins.map((x) => (x && typeof x === 'object' ? x.name || x.instance || x.id : x)) : ins && typeof ins === 'object' ? Object.keys(ins) : [])
                .map(String).filter((x) => /carplay|android|projected|bluetooth|usb|externaldevice/i.test(x));
            const list = all.length ? all.slice(0, 10) : PLAYERS;
            if (log) log.info('song: listening to ' + list.join(', '));
            list.forEach((inst) => {
                Promise.resolve(signals.watch(PLAYER_IF, inst, { currentItemMetadata: (v) => { this.setPlayer(inst, v); cb(); } }, null)).catch(() => { /* not on this car */ });
            });
        }, later === undefined ? 6000 : later);
    }
}

module.exports = { Song, PLAYER_IF, playerItem, menuItem, same, key };
