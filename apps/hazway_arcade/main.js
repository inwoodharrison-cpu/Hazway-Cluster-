'use strict';
/** Hazway Arcade: three games for the parked car, on the iDrive knob or the touchscreen. Pictures: Kenney (CC0). */
const mgu = require('./kit/mgu');
const parked = require('./kit/parked');
const { Page } = require('./page');

class App {
    constructor(ctx) {
        this.ctx = ctx; this.log = ctx.log;
        try { this.live = !!(ctx.signals && ctx.signals.hasNative && ctx.signals.hasNative()); } catch (e) { this.live = false; }
        this.parked = parked.watch(ctx, ctx.log);
        this.page = new Page(this);
    }
    start() { this.page.start(); }
}
mgu.run({ start(ctx) { try { new App(ctx).start(); } catch (e) { ctx.log.error('Hazway Arcade failed to start: ' + (e && e.stack || e)); } } });
