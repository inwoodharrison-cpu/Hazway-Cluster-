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
    // 1.1
    ['tourbillon', 'Tourbillon', 'pendulum', ['#7a10ff', '#ffa830'], 1],
    ['afterburner', 'Afterburner', 'ember', ['#ff3000', '#ff8000', '#4060ff'], 3],
    ['nightvision', 'Night Vision', 'tide', ['#00ff30', '#30ff10', '#00d850'], 2],
    ['redsun', 'Red Sun', 'pendulum', ['#ff1800', '#ffc890'], 1],
    ['arcade', 'Desert Arcade', 'flow', ['#00e0c0', '#ff9a60', '#ffd080', '#00a0c0'], 2],
    ['lagoon', 'Lagoon', 'tide', ['#00ffd0', '#00a0ff', '#00ffa0'], 1],
    ['northsea', 'North Sea', 'tide', ['#0040a0', '#0080ff', '#60c0ff'], 1],
    ['velvet', 'Velvet', 'tide', ['#c00060', '#8000a0', '#ff0050'], 1],
    ['fireice', 'Fire and Ice', 'pendulum', ['#ff3000', '#20a0ff'], 2],
    ['watermelon', 'Watermelon', 'pendulum', ['#ff2050', '#20ff40'], 1],
    ['grapefizz', 'Grape Fizz', 'pendulum', ['#8000ff', '#ff40d0', '#4000ff', '#ff0090'], 2],
    ['bluehour', 'Blue Hour', 'drift', ['#0020a0', '#4030ff', '#ff6080', '#2040ff'], 1],
    ['jungle', 'Jungle', 'ember', ['#00ff20', '#80ff00', '#00c060'], 1],
    ['sandstorm', 'Sandstorm', 'ember', ['#ffb060', '#ff8020', '#ffd090'], 1],
    ['monsoon', 'Monsoon', 'storm', ['#003060', '#0060a0', '#004050'], 1],
    ['neonrain', 'Neon Rain', 'flow', ['#00ffff', '#ff00ff', '#0080ff', '#ff0080'], 3],
    ['candle', 'Candlelight', 'ember', ['#ff7010', '#ff9030'], 3],
    ['prism', 'Prism', 'chase', ['#ff0040', '#ffc000', '#00ff80', '#00a0ff', '#a000ff'], 1],
    ['hyperspace', 'Hyperspace', 'scanner', ['#80b0ff', '#4000ff', '#ffffff'], 3],
    ['championship', 'Championship', 'scanner', ['#ffa800', '#ffe0a0'], 2],
];
const R = [
    // id, name, kind, palette, speed, what it does
    ['r_revs', 'Rev Glow', 'revs', ['#0040ff', '#00c0ff', '#ffb000', '#ff2000', '#ff0000'], 2, 'Blue at idle, red as the revs climb'],
    ['r_revs2', 'Rev Heat', 'revs', ['#500000', '#ff1000', '#ff6000', '#ffd060'], 2, 'Metal heating up with the revs'],
    ['r_speed', 'Speed Shift', 'speed', ['#00ff60', '#00d0ff', '#4030ff', '#ff00c0', '#ff0020'], 2, 'A new colour as you go faster'],
    ['r_corner', 'Corner Lean', 'corner', ['#1a62ff', '#00d0ff', '#ffffff'], 2, 'The side you lean on lights up'],
    ['r_corner2', 'Corner Fire', 'corner', ['#ff1000', '#ff8000', '#ffe080'], 2, 'The same, in fire'],
    ['r_warm', 'Engine Warm-up', 'warmup', ['#0040ff', '#00b0ff', '#a060ff', '#ff4000'], 2, 'Ice blue cold, orange when the oil is ready'],
    ['r_weather', 'Weather', 'weather', ['#4060ff', '#00c0ff', '#00ff90', '#ffc000', '#ff3000'], 2, 'Cold blue to desert red, by the outside temperature'],
    ['r_clock', 'Time of Day', 'clock', ['#2000a0', '#3010c0', '#ff7040', '#ffe0b0', '#ffffff', '#ffd080', '#ff4000', '#8000c0', '#2000a0'], 2, 'Sunrise to midnight, by the clock'],
    ['r_music', 'Album Colours', 'music', ['#1a62ff', '#00a2ff', '#6040ff'], 2, 'The cover playing in Hazway Music'],
    ['r_cluster', 'Match My Cluster', 'cluster', ['#1a62ff', '#0030d8', '#00a2ff'], 2, 'The colours of your Hazway Cluster theme'],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const list = (a) => a.map(([id, name, kind, pal, speed, about]) => ({ id, name, kind, palette: pal.map(rgb), speed, about }));
const LOOKS = list(L), REACTIVE = list(R);
/** Two-tone: [name, the upper lights, the lower lights] */
const PAIRS = [['Purple and Gold', '#7a10ff', '#ffa030'], ['Blue and Red', '#0040ff', '#ff0010'], ['Teal and Coral', '#00e0c0', '#ff5040'], ['Red and White', '#ff0000', '#ffe8d0'], ['Ice and Navy', '#a0e0ff', '#0020c0'],
    ['Pink and Cyan', '#ff2090', '#00e0ff'], ['Lime and Violet', '#80ff00', '#7000ff'], ['Amber and Teal', '#ff9000', '#00b0a0'], ['Rose and Cream', '#ff4080', '#ffc890'], ['Green and Gold', '#00c840', '#ffb020']]
    .map(([name, u, l]) => ({ name, upper: rgb(u), lower: rgb(l) }));

function make(id, bright) {
    const l = LOOKS.concat(REACTIVE).find((x) => x.id === id);
    if (!l) return null;
    const c = { rgb: l.palette[0], bright: bright || 90 };
    return { kind: l.kind, id: l.id, name: l.name, palette: l.palette.map((p) => p.slice()), speed: l.speed, upper: c, lower: Object.assign({}, c) };
}
module.exports = { LOOKS, REACTIVE, PAIRS, make };
