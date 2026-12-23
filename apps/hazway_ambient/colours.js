'use strict';
/**
 * colours.js - the colour library: 12 families of 10 named colours. A colour is a hue (0-360) and how full it is (0-1):
 * the lights have their own brightness, so there are no dark versions, only different ones.
 */
const { hsv } = require('./scenes');

const F = [
    ['Portimao', [['Hazway Blue', 214, 1], ['Portimao', 210, 0.9], ['Deep Portimao', 220, 1], ['Electric', 205, 1], ['Steel Blue', 212, 0.65],
        ['Cobalt', 224, 1], ['Track Blue', 217, 0.85], ['Daybreak', 208, 0.55], ['Azure', 202, 0.9], ['Frost Blue', 206, 0.4]]],
    ['Blue', [['Royal Blue', 228, 1], ['Pure Blue', 240, 1], ['Sapphire', 234, 1], ['Midnight', 244, 1], ['Denim', 226, 0.7],
        ['Cornflower', 230, 0.6], ['Sky', 198, 0.75], ['Baby Blue', 200, 0.5], ['Ultramarine', 248, 1], ['Glacier', 196, 0.35]]],
    ['Cyan', [['Cyan', 180, 1], ['Lagoon', 186, 1], ['Turquoise', 174, 1], ['Pool', 190, 0.9], ['Teal', 177, 0.85],
        ['Arctic', 184, 0.5], ['Caribbean', 170, 1], ['Aqua Mist', 180, 0.4], ['Reef', 193, 1], ['Seafoam', 164, 0.6]]],
    ['Green', [['Pure Green', 120, 1], ['Emerald', 140, 1], ['Lime', 90, 1], ['Mint', 152, 0.65], ['Forest', 130, 1],
        ['Toxic', 105, 1], ['Spring', 150, 1], ['Jade', 158, 1], ['Apple', 98, 0.8], ['Pistachio', 95, 0.5]]],
    ['Yellow', [['Yellow', 58, 1], ['Lemon', 62, 0.9], ['Citrus', 68, 1], ['Sunflower', 50, 1], ['Canary', 55, 0.8],
        ['Neon Yellow', 72, 1], ['Buttercup', 52, 0.7], ['Champagne', 46, 0.4], ['Honey', 44, 0.95], ['Chartreuse', 80, 1]]],
    ['Gold', [['Gold', 42, 1], ['Dubai Gold', 38, 1], ['Amber', 34, 1], ['Sand', 36, 0.5], ['Desert', 30, 0.75],
        ['Whisky', 32, 1], ['Rose Gold', 14, 0.5], ['Bronze', 28, 0.9], ['Marigold', 40, 0.9], ['Candlelight', 30, 0.6]]],
    ['Orange', [['Orange', 24, 1], ['Tangerine', 20, 1], ['Burnt Orange', 16, 1], ['Lava Orange', 12, 1], ['Peach', 22, 0.55],
        ['Mango', 28, 1], ['Copper', 18, 0.8], ['Apricot', 26, 0.65], ['Sunset', 10, 0.95], ['Coral', 8, 0.7]]],
    ['Red', [['Pure Red', 0, 1], ['Race Red', 3, 1], ['Crimson', 350, 1], ['Scarlet', 6, 1], ['Ruby', 345, 1],
        ['Cherry', 354, 1], ['Brick', 5, 0.85], ['Salmon', 4, 0.6], ['Blood Orange', 9, 1], ['Rosso', 357, 0.95]]],
    ['Pink', [['Hot Pink', 330, 1], ['Miami Pink', 322, 1], ['Rose', 340, 0.85], ['Bubblegum', 326, 0.6], ['Raspberry', 338, 1],
        ['Blossom', 335, 0.45], ['Flamingo', 344, 0.7], ['Neon Pink', 316, 1], ['Blush', 346, 0.4], ['Candy', 328, 0.75]]],
    ['Magenta', [['Magenta', 300, 1], ['Fuchsia', 308, 1], ['Orchid', 298, 0.7], ['Berry', 312, 1], ['Synthwave', 304, 0.9],
        ['Mauve', 294, 0.5], ['Plum', 296, 1], ['Lipstick', 318, 0.9], ['Neon Orchid', 290, 1], ['Pink Haze', 306, 0.5]]],
    ['Violet', [['Violet', 270, 1], ['Purple', 280, 1], ['Indigo', 252, 1], ['Lavender', 262, 0.5], ['Amethyst', 274, 0.75],
        ['Royal Purple', 266, 1], ['Grape', 286, 1], ['Lilac', 278, 0.45], ['Ultraviolet', 258, 1], ['Iris', 256, 0.7]]],
    ['White', [['Pure White', 0, 0], ['Ice White', 210, 0.18], ['Cool White', 200, 0.1], ['Moonlight', 225, 0.25], ['Pearl', 40, 0.12],
        ['Warm White', 32, 0.35], ['Ivory', 44, 0.22], ['Soft Rose', 345, 0.2], ['Mint White', 155, 0.2], ['Lilac White', 270, 0.2]]],
];
const FAMILIES = F.map(([name, list]) => ({ name, colours: list.map(([n, h, s]) => ({ name: n, rgb: hsv(h, s, 1) })) }));
const ALL = FAMILIES.reduce((a, f) => a.concat(f.colours), []);
/** The library's name for a colour, or null. */
const nameOf = (rgb) => { const c = ALL.find((x) => x.rgb.every((v, i) => v === rgb[i])); return c ? c.name : null; };

module.exports = { FAMILIES, ALL, nameOf };
