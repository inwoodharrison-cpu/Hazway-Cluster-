'use strict';
/**
 * control.js - which look is on: the driver's own, the driving mode's, or the car's own light.
 *
 *   look       the driver's look (scenes.js)          on   the app's light is on (false: BMW's own)
 *   mode_<m>   a driving mode's look, 'original' (BMW's own light in that mode), or null (the driver's look)
 *   favs       up to ten saved looks
 * Settings: follow (looks by driving mode), welcome (the light comes up at each start), nightDim (half as bright at
 * night), keep (on again at each start). The car locked and left (away(true)): every light back to the car and nothing
 * written, so it can sleep; someone back in: the look again.
 * Over the look: turn(side) - with turnGlow that side's door lines blink green with the indicator; doors(open) - with
 * doorRed an open door's line blinks red.
 *
 * From Ambient config by cauliflowermossgrape (MIT, see NOTICE), cut down and changed for Hazway Ambient.
 */
const Looks = require('./looks');
const S = require('./scenes');

const FAVS = 10;
const DEFAULT_LOOK = Looks.make('hazway');
const NIGHT = 0.5;
const GLOW = [0, 230, 60], RED = [255, 0, 0];
/* On one frame, dark the next (the light on at no brightness: black, not the car's own colour). */
const blink = (rgb) => (t, on) => (on ? { rgb, bright: 100 } : { rgb: [0, 0, 0], bright: 0 });
const DOORS = ['driver front', 'driver rear', 'passenger front', 'passenger rear'];
const isFootwell = (l) => !!l && /^Footwell /.test(l.name || '');
/* The lights by a side of the car (x across the cabin picture: the driver's side 0) and by a door. */
const sideOf = (l) => (l.x <= 0.15 ? 'driver' : l.x >= 0.85 ? 'passenger' : null);
const doorOf = (l) => {
    const n = String(l.name || '').toLowerCase(), side = /^driver/.test(n) ? 'driver' : /^passenger/.test(n) ? 'passenger' : null;
    if (!side || n.indexOf('door') < 0) return null;
    if (/ front door/.test(n) || / rear door/.test(n)) return side + (/ front door/.test(n) ? ' front' : ' rear');
    return side + (l.y < 0.5 ? ' front' : ' rear');        // the door's backlit decor: by where it sits
};
/* A door's line light. The turn glow and an open door's red blink only these (one write each a frame, ~2.4 blinks a
 * second on the car against ~0.8 with every light of a side); a car whose side or door has none blinks all of them.
 * Not a line's second strip (a G26's "door line 2"): with both strips a side had twice the writes, so the blink went
 * half as fast and the strips lit visibly one after another (#169). The second strip keeps the look's colour. */
const isLine = (l, both) => (both ? / door line( 2)?$/i : / door line$/i).test(String(l.name || ''));
// both: the second strips too (setting blinkBoth: the whole strip blinks, at half the pace on a G26)
const linesOf = (all, pick, both) => (l) => pick(l) && (isLine(l, both) || !all().some((x) => pick(x) && isLine(x, both)));

const copy = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const valid = (l) => !!l && typeof l === 'object' && !!l.upper && Array.isArray(l.upper.rgb) && !!l.lower && Array.isArray(l.lower.rgb);

class Control {
    constructor(o) {
        this.settings = o.settings; this.lights = o.lights; this.ambient = o.ambient; this.log = o.log;
        this._mode = null; this._sub = null; this._m = null; this._night = false; this._away = false; this._shown = null;
        this._turn = null; this._doors = [];
        this._fw = '';
    }

    look() { const l = this.settings.get('look'); return valid(l) ? copy(l) : copy(DEFAULT_LOOK); }
    on() { return !!this.settings.get('on'); }
    /** (Sport starts out red, until the driver picks something for it) */
    modeLook(m) { const s = this.settings.get('mode_' + m), l = s === undefined && m === 'sport' ? Looks.make('lava') : s; return valid(l) ? copy(l) : null; }
    modeOriginal(m) { return this.settings.get('mode_' + m) === 'original'; }
    favs() { const f = this.settings.get('favs'); return Array.isArray(f) ? f.filter(valid).slice(0, FAVS) : []; }

    /** Whose look counts now: M1 / M2 while on (#347), then Sport's kind (Sport Plus, Sport Individual, #335), each with a
     *  look of its own, else the driving mode. */
    modeKey() { return [this._m, this._sub].find((k) => k && (this.modeLook(k) || this.modeOriginal(k))) || this._mode; }

    /** The cabin follows the dash: from a colour or design picked there until a look is picked here. */
    dashOn() { return this.settings.get('matchCluster') !== false && this.settings.get('dashOn') === true; }
    /** A colour or design picked on the cluster (stamp: when; each counts once). */
    dashPick(stamp) {
        if (this.settings.get('matchCluster') === false || this.settings.get('dashPick') === stamp) return;
        this.settings.set('dashPick', stamp);
        this.settings.set('dashOn', true);
        this.settings.set('on', true);
        this.log.info('ambient: a colour picked on the dash, the cabin goes with it');
        this.apply();
    }
    _own() { if (this.settings.get('dashOn') === true) this.settings.set('dashOn', false); }

    /** The look on now (null: the car's colour), and why: 'mode' or 'own'. */
    target() {
        if (this._away) return { look: null, why: 'away' };
        if (!this.on()) return { look: null, why: 'car' };
        if (this._night || this.settings.get('dayOff') !== true) if (this.dashOn()) return { look: Object.assign(copy(Looks.make('r_cluster')), copy(this.settings.get('dashPatch'))), why: 'dash' };
        const key = this.modeKey(), follow = this.settings.get('follow') !== false && key;
        if (follow && this.modeOriginal(key)) return { look: null, why: 'mode' };
        const m = follow ? this.modeLook(key) : null;
        if (m) return { look: m, why: 'mode' };
        // a look of its own for the night; by day only BMW's light, if so set
        if (this._night && this.modeOriginal('night')) return { look: null, why: 'night' };
        const n = this._night ? this.modeLook('night') : null;
        if (n) return { look: n, why: 'night' };
        if (!this._night && this.settings.get('dayOff') === true) return { look: null, why: 'day' };
        if (this._varied) return { look: copy(this._varied), why: 'vary' };
        return { look: this.look(), why: 'own' };
    }

    start() {
        if (this.settings.get('keep') === false) this.settings.set('on', false);
        this._mode = this.ambient ? this.ambient.mode() : null;
        this._sub = this.ambient && this.ambient.variant ? this.ambient.variant() : null;
        this._m = this.ambient && this.ambient.mActive ? this.ambient.mActive() : null;
        this.shuffle();
        this._welcome();
        setInterval(() => {
            const min = Number(this.settings.get('vary'));
            if (min > 0 && !this._away && this.on() && Date.now() - this._variedAt >= min * 60000) { this.shuffle(); this.apply(); }
        }, 15000);
        if (this.ambient) this.ambient.on('change', () => this.mode(this.ambient.mode(), this.ambient.variant ? this.ambient.variant() : null, this.ambient.mActive ? this.ambient.mActive() : null));
    }

    /** The driving mode changed. */
    mode(m, sub, mc) {
        sub = sub || null; mc = mc || null;
        if (m === this._mode && sub === this._sub && mc === this._m) return;
        this._mode = m;
        this._sub = sub;
        this._m = mc;
        this.apply();
    }

    /** The car locked and left (true), or someone back in (false). */
    away(on) {
        on = !!on;
        if (on === this._away) return;
        this._away = on;
        this.log.info('ambient: ' + (on ? 'the car is parked: the car\'s own light' : 'someone is in the car: our colour again'));
        this.signals();
        if (on) { this.apply(); return; }
        this.shuffle();
        this._welcome();
    }
    /** The look coming up (setting welcome, in the style of welcomeStyle), or just the look. */
    _welcome() {
        const t = this.target();
        if (this.settings.get('welcome') && t.look) this._show(Object.assign(copy(t.look), { kind: 'welcome', style: this.settings.get('welcomeStyle') || 'gentle', then: t.look }));
        else this.apply();
    }
    /** Setting vary: another animation (or a saved look) each start ('start') or every so many minutes; never the same twice. */
    shuffle() {
        const v = this.settings.get('vary');
        if (!v || v === 'off') { this._varied = null; return; }
        const was = this._varied && this._varied.name, all = Looks.LOOKS.map((l) => Looks.make(l.id)).concat(this.favs()).filter((l) => l.name !== was);
        this._varied = Object.assign(all[Math.floor(Math.random() * all.length)]);
        this._variedAt = Date.now();
    }

    /** The turn signals: 'left', 'right', 'both' (hazards) or null. */
    turn(side) { this._turn = side || null; this.signals(); }
    /** The doors open: some of DOORS. */
    doors(open) { this._doors = (open || []).filter((d) => DOORS.indexOf(d) >= 0); this.signals(); }
    /** The turn signal's glow and the open doors' red, as the settings and the car say now. */
    signals() {
        const rhd = this.settings.get('drive') === 'rhd', side = (s) => (s === 'left') !== rhd ? 'driver' : 'passenger';
        // only over a still look: an animation colours a whole circuit with one command, and a few lights of their own
        // would make every frame one command a light (seconds, not a blink)
        const still = !S.moves(this.target().look);
        const turn = this.settings.get('turnGlow') === true && still && !this._away ? this._turn : null;
        const sides = turn === 'both' ? ['driver', 'passenger'] : turn ? [side(turn)] : [];
        const all = () => this.lights.lights || [];
        const both = this.settings.get('blinkBoth') === true;
        const key = sides.join() + (both ? '+2' : '');
        if (key !== this._glow) {
            this._glow = key;
            this.lights.overlay('turn', sides.length ? linesOf(all, (l) => sides.indexOf(sideOf(l)) >= 0, both) : null, blink(GLOW));
        }
        this._footwell(still);
        const doors = this.settings.get('doorRed') === true && still && !this._away ? this._doors.slice() : [];
        if (doors.join() + (both ? '+2' : '') !== this._red) {
            this._red = doors.join() + (both ? '+2' : '');
            this.lights.overlay('doors', doors.length ? linesOf(all, (l) => doors.indexOf(doorOf(l)) >= 0, both) : null, blink(RED));
        }
    }

    /**
     * The footwell lights have a second, bright white LED the body module switches on for an open door or the reading
     * light; our colour, written again every 40 s, covers it (#275). Setting footwellDoor (on by default): with a door
     * open the footwell lights are the car's, so its white shows, and ours again once the doors are shut. Still looks
     * only, as above.
     */
    _footwell(still) {
        const want = still && this.settings.get('footwellDoor') !== false && this._doors.length > 0 ? 'door' : '';
        if (want === this._fw) return;
        this._fw = want;
        this.lights.carOwn('footwell', want ? isFootwell : null);
    }
    /** The car's day / night (statusDayNightChangeOver); null: not said yet. Setting nightDim: half as bright. */
    night(on) {
        if (on != null && !!on !== this._night) { this._night = !!on; this.apply(); }
        this.lights.dim(this._night && this.settings.get('nightDim') !== false ? Number(this.settings.get('nightLevel')) / 100 || NIGHT : 1);
    }

    apply() {
        const t = this.target();
        this.signals();
        if (t.look) this._show(t.look); else { this._shown = null; this.lights.carColour(); }
    }

    _show(scene) {
        const key = JSON.stringify(scene);
        if (key === this._shown && this.lights.scene) return;
        this._shown = key;
        this.lights.show(scene);
    }

    /** By hand: change the driver's look (a part of it) and put it on. */
    setLook(patch) {
        this._own();
        const l = patch.kind ? copy(patch) : Object.assign(this.look(), copy(patch));
        this.settings.set('look', l);
        if (!this.on()) this.settings.set('on', true);
        this.apply();
        return l;
    }

    /** What the driver sees now, changed (patch) or replaced: the driving mode's look when that is the one on -> its mode, else null. */
    change(patch) {
        let t = this.target();
        if (t.why === 'dash') {
            // only how bright: still the dash's colour. Another colour or animation: that, and no longer the dash's
            const same = (k) => !patch[k] || !patch[k].rgb || patch[k].rgb.join() === t.look[k].rgb.join();
            if (!patch.kind && same('upper') && same('lower')) {
                this.settings.set('dashPatch', Object.assign({}, this.settings.get('dashPatch'), copy(patch))); this.apply(); return null;
            }
            this._own(); t = this.target();
        }
        if (t.why === 'vary') {              // picked by hand: that, and no more shuffling
            const l = patch.kind ? patch : Object.assign(t.look, copy(patch));
            this._varied = null; this.settings.set('vary', 'off'); this.setLook(l); return null;
        }
        if (t.why === 'day') this.settings.set('dayOff', false);
        if (t.why !== 'mode' && t.why !== 'night') { this.setLook(patch); return null; }
        const key = t.why === 'night' ? 'night' : this.modeKey();
        this.setModeLook(key, patch.kind ? patch : Object.assign(t.look || this.look(), copy(patch)));
        return key;
    }

    carColour() { this._own(); this.settings.set('on', false); this.apply(); }

    /** A driving mode's look; 'original': BMW's original colour; null: nothing picked. */
    setModeLook(m, look) { this._own(); this.settings.set('mode_' + m, look === 'original' ? look : look ? copy(look) : null); this.apply(); }

    /** Saves the look in the first free place (all taken: instead of the oldest). */
    saveFav() {
        const f = this.favs();
        f.push(this.target().look || this.look());
        while (f.length > FAVS) f.shift();
        this.settings.set('favs', f);
        return f.length - 1;
    }
    useFav(i) { const f = this.favs()[i]; if (f) this.setLook(f); }
    dropFav(i) { const f = this.favs(); f.splice(i, 1); this.settings.set('favs', f); }
}

module.exports = { Control, DEFAULT_LOOK, FAVS, NIGHT, DOORS, GLOW, RED, sideOf, doorOf };
