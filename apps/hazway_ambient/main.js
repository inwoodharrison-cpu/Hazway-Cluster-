'use strict';
/**
 * Hazway Ambient: the cabin's ambient light in 120 colours (and any other), 50 animated looks, ten that follow the
 * car, an animation maker, and a look for each driving mode and the night. It runs from the head unit's start, so the light is on with the app closed.
 *
 *   colours.js / looks.js   the library            scenes.js   what each light shows at a moment
 *   control.js              which look is on       page.js     the centre screen
 *   live.js                 what the reactive looks follow: revs, speed, cornering, temperatures, music, the cluster
 *   lights.js, lin.js       the light modules, written through the body controller (from Ambient config, MIT)
 *   ambient.js              BMW's own ambient light status and the driving mode (from Ambient config, MIT)
 *   link.js, condition.js   the newer kit's diagnostic link, which sends nothing once the car is locked and left
 */
const mgu = require('./kit/mgu');
const { Diag } = require('./link');
const { watchPower, watchCondition } = require('./condition');
const { Ambient } = require('./ambient');
const { Lights } = require('./lights');
const { Control } = require('./control');
const { Others } = require('./others');
const { Page } = require('./page');
const { Live } = require('./live');
const S = require('./scenes');

const FIND_LATER_MS = 5000;          // lights known from an earlier start: read again once the first colour is out
const RETRY_MS = 120000;             // lights that did not answer: asked again this often while the car is in use
const IDLE_MS = 15 * 60000;          // a car that never says its state: not driven nor the app used this long = left
const READ_FAILS = 3;                // light reads that failed this often: the write is tried first (lights.js "Blind")
const TURN = { 1: 'both', 6: 'both', 7: 'left', 8: 'right', 9: 'left', 10: 'right', 12: 'both', 13: 'both', 16: 'both',
    DAUERBLINKEN_LINKS: 'left', TIPPBLINKEN_LINKS: 'left', DAUERBLINKEN_RECHTS: 'right', TIPPBLINKEN_RECHTS: 'right',
    WARNBLINKEN_MANUELL: 'both', CRASH_BLINKEN: 'both', AUFFAHRWARNBLINKEN: 'both', WARNBLINKEN_NACH_GEFAHRENBREMSUNG: 'both' };
const DOOR = { statusDoorSwitchDRD: 'driver front', statusDoorSwitchPSD: 'passenger front', statusDoorSwitchDRDR: 'driver rear',
    statusDoorSwitchPSDR: 'passenger rear' };
const DAY_NIGHT = { TAG: 1, NACHT: 2 };

async function background(bg) {
    const { settings, signals, log } = bg;
    const ambient = new Ambient({ settings, signals, log });
    ambient.inventory('finding');
    await ambient.start();
    const diag = await new Diag(signals, log).init();
    diag.quiet = true; diag.busyLog = false;
    S.setDecor(settings.get('decorWith'));
    S.setDrive(settings.get('drive'));
    const fails = () => Number(settings.get('lightsReadFails')) || 0;
    const lights = new Lights({ diag, log, known: settings.get('lightsKnown'), writeFirst: fails() >= READ_FAILS });
    const control = new Control({ settings, lights, ambient, log });
    ambient.allowed = () => !control._away && !lights.held;
    // BMW's own ambient light switched off in its menu: ours off too, until it is on again
    const sync = () => lights.block(ambient.lightBlocked);
    ambient.on('change', sync);
    sync();
    control.start();
    const live = new Live({ signals, log });
    live.dataDir = bg.dataDir; live.lastDash = settings.get('dashSaid');
    live.onPick = (stamp) => { settings.set('dashSaid', live.said); control.dashPick(stamp); };
    live.need = () => { const l = control.target().look; return l && S.REACT.indexOf(l.kind) >= 0 ? l.kind : null; };
    live.start();
    lights.on('change', () => ambient.inventory(lights.state));
    lights.on('found', (l) => settings.set('lightsKnown', l));

    let retry = null;
    const again = () => { clearTimeout(retry); retry = setTimeout(() => { if (control._away) again(); else find(); }, RETRY_MS); };
    const find = () => (control._away ? again() : lights.find().then((l) => {
        if (l.length && !lights.blind && !lights.readFail) { if (fails()) settings.set('lightsReadFails', 0); }
        else if (!l.length && lights.readFail && !control._away) {
            settings.set('lightsReadFails', fails() + 1);
            if (fails() >= READ_FAILS) lights.writeFirst = true;
        }
        clearTimeout(retry);
        if (!l.length || lights.retryProbe) again();
    }, (e) => { log.warn('lights: ' + e); again(); }));
    setTimeout(find, lights.lights.length ? FIND_LATER_MS : 0);

    const quiet = (what) => (e) => log.warn(what + ': ' + (e && e.message || e));
    signals.watch('de.bmw.infotainment.vehicle.Vehicle', '1', {
        statusDayNightChangeOver: (v) => {
            const x = v && typeof v === 'object' ? v.dayNightChangeOver : v, c = typeof x === 'string' ? DAY_NIGHT[x] : x;
            if (c === 1 || c === 2) control.night(c === 2);
        },
    }, log).catch(quiet('day / night'));

    // locked and left, or the head unit off with the ignition off: the lights go back to the car, so it can sleep
    let state, off = false, activeT = Date.now();
    const awayNow = () => control.away((state !== undefined && state <= 3) || (off && !(state >= 7)));
    watchPower(signals, log, (on) => { off = !on; awayNow(); });
    watchCondition(signals, log, (n) => { state = n; awayNow(); });
    const active = () => { activeT = Date.now(); if (state === undefined && !off && control._away) control.away(false); };
    setInterval(() => {
        if (state !== undefined || control._away || Date.now() - activeT <= IDLE_MS) return;
        log.info('no vehicle state from the car, not driven or used for 15 min: parked');
        control.away(true);
    }, 30000);

    // moving: the lively animations hold back (scenes.js)
    let moving = false;
    signals.watch('de.bmw.infotainment.vehicle.Vehicle2', '1', {
        statusCarSpeed2: (v) => {
            const k = v && v.speedVehicleCentreOfGravity;
            if (typeof k !== 'number' || k === 65535) return;
            const kmh = k * 0.015625;
            live.speed(kmh);
            if (kmh > 1) active();
            const m = moving ? kmh > 1 : kmh > 5;
            if (m !== moving) { moving = m; S.setMoving(m); lights.emit('change'); }
        },
    }, log).catch(quiet('speed'));

    signals.watch('de.bmw.body.Light', '1', {
        StatusFunctionsIndicators: (v) => control.turn(TURN[v && typeof v === 'object' ? v.activeFunctionIndicateDirection : v]),
    }, log).catch(quiet('indicators'));
    signals.watch('de.bmw.body.DoorsWindowsRoofMirrors', '1', {
        CentralLockingSystemAndPanelStatus: (v) => control.doors(Object.keys(DOOR).filter((k) => v && (v[k] === 1 || /_OFFEN$/.test(String(v[k])))).map((k) => DOOR[k])),
    }, log).catch(quiet('doors'));

    settings.onChange((key) => {
        if (key === 'nightDim' || key === 'nightLevel') control.night(null);
        if (key === 'drive') S.setDrive(settings.get('drive'));
        if (key === 'vary') { control.shuffle(); control.apply(); }
        if (key === 'dayOff') control.apply();
        if (key === 'decorWith') { S.setDecor(settings.get('decorWith')); lights.redraw(); }
        if (key === 'follow' || key === 'matchCluster') control.apply();
        if (['turnGlow', 'doorRed', 'drive', 'footwellDoor'].indexOf(key) >= 0) control.signals();
    });

    // another app writing the same lights: IterioDev's Comfort tool is seen, and ours stands aside while its light is on
    const others = new Others({ log }).start();
    const beside = () => lights.hold('comfort', others.comfort);
    others.on('change', beside);
    beside();

    return { ambient, lights, control, live, others, active, find, moving: () => moving };
}

mgu.run({
    background,
    async start(ctx) {
        const app = ctx.background || await background(ctx);
        new Page(ctx, app).start();
    },
});
