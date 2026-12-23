'use strict';
/** looks.js - the ready-made animated looks. make(id) gives a look for scenes.js. */
const L = [
    // id, name, kind, palette, speed
    ['hazway', 'Hazway', 'flow', ['#1a62ff', '#0030d8', '#00a2ff', '#0a48ff'], 2],
    ['aurora', 'Aurora', 'flow', ['#00ff6a', '#00ffc8', '#0090ff', '#8a2bff'], 1],
    ['ocean', 'Ocean', 'flow', ['#0030ff', '#0098ff', '#00ffe0', '#0064ff'], 1],
    ['sunset', 'Sunset', 'drift', ['#ff7a00', '#ff2a00', '#ff0070', '#8a00ff'], 1],
    ['dubai', 'Dubai Nights', 'flow', ['#ffb000', '#ff6a00', '#a000ff', '#ff0090'], 2],
    ['synth', 'Synthwave', 'flow', ['#ff00c8', '#7a00ff', '#0040ff', '#ff0080'], 2],
    ['tokyo', 'Tokyo', 'scanner', ['#ff0070', '#00d8ff', '#a000ff'], 2],
    ['miami', 'Miami', 'flow', ['#ff2090', '#00ffe0'], 2],
    ['galaxy', 'Galaxy', 'drift', ['#2000ff', '#7000ff', '#c800ff', '#0050ff'], 1],
    ['lava', 'Lava', 'ember', ['#ff0000', '#ff3000', '#ff7800'], 2],
    ['campfire', 'Campfire', 'ember', ['#ff4800', '#ff7a10', '#ffa020'], 2],
    ['icecave', 'Ice Cave', 'ember', ['#40a0ff', '#80e0ff', '#c0f0ff'], 1],
    ['rainbow', 'Rainbow', 'drift', ['#ff0000', '#ff8000', '#ffe000', '#00ff30', '#00e0ff', '#0040ff', '#a000ff', '#ff0090'], 2],
    ['rainbowroll', 'Rainbow Roll', 'flow', ['#ff0000', '#ffa000', '#60ff00', '#00ffa0', '#00a0ff', '#4000ff', '#e000ff'], 2],
    ['tricolour', 'Tricolour', 'flow', ['#30a8ff', '#0020ff', '#ff0010'], 2],
    ['cottoncandy', 'Cotton Candy', 'drift', ['#ff60b8', '#60c8ff', '#c080ff'], 1],
    ['forest', 'Forest', 'flow', ['#00ff20', '#50ff00', '#00d870'], 1],
    ['toxic', 'Toxic', 'breathe', ['#60ff00', '#b0ff00'], 2],
    ['goldrush', 'Gold Rush', 'flow', ['#ffa000', '#ffd040', '#ff7000'], 1],
    ['peacock', 'Peacock', 'flow', ['#00ffa8', '#0070ff', '#6000ff', '#00d0ff'], 1],
    ['blossom', 'Blossom', 'breathe', ['#ff4090', '#ff80b0', '#ff60d0'], 1],
    ['deepbreath', 'Deep Breath', 'breathe', ['#0040ff', '#00a0ff'], 1],
    ['festive', 'Festive', 'chase', ['#ff0000', '#00ff20', '#ffb000'], 1],
    ['redpulse', 'Red Pulse', 'breathe', ['#ff0000', '#ff1800'], 3],
    ['bluescan', 'Blue Scanner', 'scanner', ['#0060ff', '#00a0ff'], 2],
    ['redscan', 'Red Scanner', 'scanner', ['#ff0000'], 2],
    ['heartbeat', 'Heartbeat', 'heartbeat', ['#ff0020'], 2],
    ['chase', 'Hot and Cold', 'chase', ['#0050ff', '#ff2000'], 2],
    ['party', 'Party', 'party', ['#ff0000', '#0040ff', '#00ff30', '#ff00d0', '#ffc000', '#00ffe0', '#8000ff'], 2],
    ['storm', 'Thunderstorm', 'storm', ['#1000c0', '#2020ff', '#3000a0'], 2],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const LOOKS = L.map(([id, name, kind, pal, speed]) => ({ id, name, kind, palette: pal.map(rgb), speed }));

function make(id, bright) {
    const l = LOOKS.find((x) => x.id === id);
    if (!l) return null;
    const c = { rgb: l.palette[0], bright: bright || 90 };
    return { kind: l.kind, id: l.id, name: l.name, palette: l.palette.map((p) => p.slice()), speed: l.speed, upper: c, lower: Object.assign({}, c) };
}
module.exports = { LOOKS, make };
