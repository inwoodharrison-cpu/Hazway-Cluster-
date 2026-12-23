'use strict';
/**
 * shaders_art.js - the Hazway art designs: one cluster-render "effect" layer each (GLSL ES 1.00) over a picture sent
 * once (hud/art/<name>.json, made by tools/art/), so what moves is only uniforms. Shared uniforms (hud.js "hzart"):
 *   u_a  revs 0..1 (of 8000), speed 0..1 (of 200 mph / 320 km/h), fuel 0..1, oil 0..1 (50..150 C)
 *   u_b  red zone from (revs 0..1), shift zone from, shift light lit 0..1, flash 0 / 1
 *   u_c  spin 0..1 (a whole turn, faster with the revs), road 0..1 (one cycle a "phaseM" metres), boost 0..1, torque 0..1
 *   u_d  g to the side, g forward, start-up 0..1, moving at start-up 0 / 1
 *   u_hole, u_holeR  the map window
 * Textures: u_luma (R8, full size: the brightness) with u_chroma (small RGBA: the colour) give a full-colour picture for
 * a quarter of its pixels' bytes. v_uv (0,0) is the top-left.
 */
const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D u_luma;
uniform vec2 u_size;
uniform vec4 u_a;
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_d;
uniform vec4 u_hole;
uniform float u_holeR;
float sat(float x) { return clamp(x, 0.0, 1.0); }
float cov(float d) { return clamp(0.5 - d, 0.0, 1.0); }
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
vec2 rot(vec2 p, float a) { float s = sin(a), c = cos(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void show(vec3 c, vec2 p) {
    float a = 1.0;
    if (u_hole.z > 0.5) {
        vec2 h = u_hole.zw * 0.5;
        a = clamp(box(p - u_hole.xy - h, h - vec2(u_holeR)) - u_holeR + 0.5, 0.0, 1.0);
    }
    gl_FragColor = vec4(c * smoothstep(0.0, 0.3, u_d.z), a);
}
`;
const PIC = `uniform sampler2D u_chroma;
vec3 pic(vec2 p) { vec2 uv = p / u_size; return texture2D(u_luma, uv).r * texture2D(u_chroma, uv).rgb; }
`;

// Tourbillon: two guilloche dials, gold hands with their shadows, and the cage turning in the middle.
const TOURBILLON = HEAD + PIC + `
// a faceted hand from its centre: ang in turns of the 270 degree scale
vec3 hand(vec3 c, vec2 q, float v, float len, float w, vec3 gold) {
    float a = radians(225.0 - 270.0 * v);
    vec2 d = vec2(cos(a), -sin(a)), n = vec2(-d.y, d.x);
    vec2 s = q - vec2(4.0, 7.0);
    float x = dot(s, d), y = dot(s, n);
    float half_ = w * min(sat((len - x) / (len * 0.82)), sat((x + len * 0.24) / (len * 0.42)));
    c *= 1.0 - 0.6 * smoothstep(3.5, -3.0, abs(y) - half_) * step(-len * 0.24, x) * step(x, len);
    x = dot(q, d); y = dot(q, n);
    half_ = w * min(sat((len - x) / (len * 0.82)), sat((x + len * 0.24) / (len * 0.42)));
    float on = cov(abs(y) - half_) * step(-len * 0.24, x) * step(x, len);
    // two facets catch the light in turn as the hand moves
    float f = y > 0.0 ? dot(n, vec2(-0.55, -0.83)) : dot(-n, vec2(-0.55, -0.83));
    vec3 g = gold * (0.62 + 0.5 * f) + vec3(1.0, 0.86, 0.6) * pow(sat(f), 6.0) * 0.6;
    return mix(c, g, on);
}
vec3 hub(vec3 c, vec2 q, float r, vec3 gold) {
    float d = length(q);
    c *= 1.0 - 0.5 * smoothstep(r + 7.0, r - 2.0, length(q - vec2(3.0, 5.0)));
    c = mix(c, gold * (0.75 + 0.5 * dot(q / r, vec2(-0.5, -0.8))), cov(d - r));
    return mix(c, vec3(0.55, 0.02, 0.2) + vec3(1.0, 0.7, 0.8) * smoothstep(3.0, 0.0, length(q - vec2(-2.0, -3.0))), cov(d - r * 0.42));
}
void main() {
    vec2 p = v_uv * u_size, e = p - vec2(960.0, 292.0);
    const vec3 GOLD = vec3(0.98, 0.70, 0.33);
    vec3 c = dot(e, e) < 15376.0 ? pic(vec2(960.0, 292.0) + rot(e, -6.28318 * u_c.x)) : pic(p);
    bool right = p.x > 960.0;
    vec2 q = p - vec2(right ? 1490.0 : 430.0, 340.0);
    float r = length(q);
    if (r < 262.0) {
        float v = right ? u_a.x : u_a.y;
        // a line of light under the numerals follows the hand
        float t = (225.0 - degrees(atan(-q.y, q.x))) / 270.0;
        if (t > 1.17) t -= 1.33333;
        float ln = exp(-pow((r - 183.0) / 3.2, 2.0)) * step(0.0, t) * smoothstep(v + 0.004, v - 0.004, t);
        vec3 lc = right && t > u_b.x ? vec3(1.0, 0.1, 0.35) : mix(vec3(0.55, 0.2, 1.0), vec3(1.0, 0.72, 0.35), sat(t / max(v, 0.05)));
        c += lc * ln * 1.3;
        if (right) c += vec3(0.75, 0.0, 0.22) * u_b.w * smoothstep(180.0, 60.0, r) * 0.8;
        c = hand(c, q, v, 226.0, 8.5, GOLD);
        c = hub(c, q, 17.0, GOLD);
    } else if (r < 292.0 && u_b.z > 0.0) {
        c += vec3(1.0, 0.55, 0.2) * u_b.z * (0.35 + u_b.w) * exp(-pow((r - 275.0) / 9.0, 2.0)) * 0.5;
    }
    // the two little retrograde hands: fuel, oil
    vec2 s = p - vec2(right ? 1096.0 : 824.0, 532.0);
    if (dot(s, s) < 9000.0 && s.y < 6.0) {
        float a = radians(150.0 - 120.0 * sat(right ? u_a.w : u_a.z));
        vec2 d = vec2(cos(a), -sin(a));
        float x = dot(s, d), y = abs(dot(s, vec2(-d.y, d.x)));
        c = mix(c, GOLD * 1.1, cov(y - 2.6 * sat((86.0 - x) / 60.0)) * step(38.0, x) * step(x, 84.0));
    }
    show(c, p);
}
`;

// Turbine: the fan turns with the revs and glows from behind, sixty slots round it are the rev counter.
const TURBINE = HEAD + PIC + `
void main() {
    vec2 p = v_uv * u_size, q = p - vec2(960.0, 330.0);
    float r = length(q), rev = u_a.x, heat = rev * rev;
    vec3 c;
    if (r > 97.0 && r < 243.0) {
        // 24 blades alike: turned by up to one blade, smeared a little more the faster it goes
        float step_ = 6.28318 / 24.0, a = fract(u_c.x * 24.0) * step_, sm = 0.05 * rev;
        vec2 o = vec2(960.0, 330.0);
        c = (pic(o + rot(q, -a)) + pic(o + rot(q, -a - sm)) + pic(o + rot(q, -a + sm))) / 3.0;
        float l = dot(c, vec3(0.33)), t = (r - 97.0) / 146.0;
        // titanium takes colour with the heat: straw, violet at the roots
        c *= mix(vec3(1.0), mix(vec3(1.25, 0.72, 0.95), vec3(1.2, 0.95, 0.7), t), heat * 0.8) * 1.25;
        c += vec3(1.0, 0.30, 0.04) * (0.10 + 1.25 * heat + 0.5 * u_c.z) * (1.0 - t * 0.75) * smoothstep(0.42, 0.0, l);
        c += vec3(1.0, 0.75, 0.35) * u_b.w * 0.6 * (1.0 - t);
    } else {
        c = pic(p);
        c += vec3(1.0, 0.28, 0.03) * heat * 0.35 * exp(-abs(r - 250.0) / 16.0);
        if (abs(r - 278.0) < 26.0) {
            float t = (225.0 - degrees(atan(-q.y, q.x))) / 270.0;
            if (t > 1.17) t -= 1.33333;
            if (t > 0.0 && t < 1.0) {
                float i = floor(t * 60.0), f = (i + 0.5) / 60.0;
                vec3 col = f >= u_b.x ? vec3(1.0, 0.06, 0.03) : mix(vec3(1.0, 0.30, 0.03), vec3(1.0, 0.80, 0.45), smoothstep(0.35, u_b.y, f));
                if (u_b.w > 0.5) col = vec3(1.0, 0.95, 0.85);
                float on = max(step(f, rev), u_b.w);
                float y = abs(fract(t * 60.0) - 0.5) * 4.712 / 60.0 * r;
                float slot = cov(y - 5.0) * cov(abs(r - 278.0) - 11.5);
                c = mix(c, f >= u_b.x ? vec3(0.16, 0.015, 0.01) : c, slot * (1.0 - on));
                c = mix(c, col, slot * on) + col * on * 0.28 * exp(-abs(r - 278.0) / 9.0) * (1.0 - slot);
            }
        }
    }
    // fuel and oil: lamps in the outer slots
    float mx = abs(p.x - 960.0);
    if (mx > 822.0 && mx < 868.0 && p.y > 326.0 && p.y < 564.0) {
        float v = p.x < 960.0 ? u_a.z : u_a.w, t = (558.0 - p.y) / 226.0, f = (floor(t * 14.0) + 0.5) / 14.0;
        float y = abs(fract(t * 14.0) - 0.5) * 16.1;
        float lamp = cov(abs(mx - 845.0) - 9.5) * cov(y - 5.6);
        bool warn = p.x < 960.0 ? v < 0.12 : f > 0.85;
        vec3 col = warn ? vec3(1.0, 0.08, 0.04) : (p.x > 960.0 && v < 0.25 ? vec3(0.75, 0.86, 1.0) : vec3(1.0, 0.45, 0.10));
        c = mix(c, col * (f < v ? 1.0 : 0.09), lamp) + col * step(f, v) * 0.10 * smoothstep(23.0, 9.0, abs(mx - 845.0));
    }
    // the shift light: a bar of fire along both brows, running in to the fan
    if (u_b.z > 0.0 && p.y < 330.0 && mx > 262.0 && mx < 900.0) {
        float yb = mx < 400.0 ? 74.0 + (400.0 - mx) * 0.24 : (mx < 712.0 ? 74.0 + (mx - 400.0) * 0.155 : (mx < 850.0 ? 122.0 + (mx - 712.0) * 0.55 : 198.0 + (mx - 850.0) * 1.95));
        float on = max(step(900.0 - 640.0 * u_b.z, mx), u_b.w);
        c += mix(vec3(1.0, 0.32, 0.03), vec3(1.0, 0.9, 0.75), u_b.w) * on * exp(-pow((p.y - yb) / 5.0, 2.0)) * 1.1;
    }
    show(c, p);
}
`;

// Viper: night-vision mountains behind a jet's head-up symbols; the speed and rev tapes slide (their numbers are a
// picture, u_tape), the ladder and the flight-path mark follow the car's g.
const VIPER = HEAD + `
uniform sampler2D u_tape;
uniform float u_tapeLen;   // px for the speed scale's full mark: 60 px every 10 mph or km/h
float ln(float d, float w) { return cov(abs(d) - w); }
void main() {
    vec2 p = v_uv * u_size, m = p - vec2(960.0, 330.0);
    float roll = clamp(u_d.x, -1.0, 1.0) * 0.16, pit = clamp(u_d.y, -1.0, 1.0) * 26.0;
    vec2 t = rot(m, roll * 0.35) * 0.93 + vec2(960.0, 330.0 - pit * 0.5);
    float l = texture2D(u_luma, t / u_size).r;
    float grain = fract(sin(dot(floor(p * 0.5), vec2(12.9898, 78.233)) + u_c.x * 91.7) * 43758.5453);
    float v = l * (0.86 + 0.28 * grain) * (0.88 + 0.12 * step(0.5, fract(p.y * 0.25)));
    float vig = 1.0 - 0.62 * smoothstep(0.35, 1.05, length(m / vec2(1050.0, 420.0)));
    vec3 c = vec3(0.05, 0.62, 0.16) * v * v * vig * 0.92;
    float g = 0.0, hot = 0.0;                 // the symbols' light
    float mx = abs(m.x);
    // tapes: 60 px a step; the picture is 128 px wide a side, 0 at its foot
    if (mx > 508.0 && mx < 652.0 && abs(m.y) < 196.0) {
        bool sp = m.x < 0.0;
        float x = sp ? m.x + 636.0 : m.x - 508.0;
        float y = (sp ? 1990.0 - u_a.y * u_tapeLen : 1990.0 - u_a.x * 960.0) + m.y;
        if (x > 0.0 && x < 128.0 && y > 0.0 && y < 2040.0) g += texture2D(u_tape, vec2((sp ? x : x + 128.0) / 256.0, y / 2048.0)).r * smoothstep(196.0, 150.0, abs(m.y)) * max(smoothstep(30.0, 52.0, abs(m.y)), sp ? step(98.0, x) : step(x, 30.0));
        float ed = sp ? m.x + 508.0 : m.x - 508.0;
        g += ln(ed, 0.9) * 0.7;
        // the revs' red zone, as a thick edge
        if (!sp) { float at = u_a.x - m.y / 960.0; hot += step(u_b.x, at) * step(at, 1.0) * cov(abs(ed - 5.0) - 3.0); }
    }
    // the frames round the two numbers, with their pointers
    vec2 b = vec2(mx - 757.0, m.y);
    g += ln(max(box(b, vec2(103.0, 50.0)), 0.0), 1.1) * step(0.5, abs(box(b, vec2(103.0, 50.0))) + 1.0) * step(-0.5, box(b, vec2(103.0, 50.0)));
    if (mx > 634.0 && mx < 656.0) g += ln(abs(m.y) - (mx - 636.0) * 0.9, 1.2);
    if (mx < 330.0 && abs(m.y) < 270.0) {
        // the pitch ladder
        vec2 q = rot(m, roll) + vec2(0.0, pit);
        float ax = abs(q.x), rung = floor(q.y / 74.0 + 0.5), ry = q.y - rung * 74.0;
        float inside = smoothstep(250.0, 200.0, abs(m.y));
        if (abs(rung) < 3.5) {
            float half_ = rung == 0.0 ? 300.0 : 150.0;
            float dash = rung > 0.5 ? step(fract(ax / 26.0), 0.6) : 1.0;
            g += ln(ry, 1.0) * step(66.0, ax) * step(ax, half_) * dash * inside;
            if (rung != 0.0) g += ln(ax - 150.0, 1.0) * step(0.0, rung > 0.0 ? -ry : ry) * step(abs(ry), 13.0) * inside;
        }
        // the flight-path mark
        vec2 f = m - vec2(clamp(u_d.x, -1.2, 1.2) * 110.0, -clamp(u_d.y, -1.2, 1.2) * 60.0);
        float fr = length(f);
        g += ln(fr - 13.0, 1.4) + ln(f.y, 1.1) * step(13.0, abs(f.x)) * step(abs(f.x), 34.0) + ln(f.x, 1.1) * step(13.0, -f.y) * step(-f.y, 26.0);
        // the lock: brackets close in on the middle as the shift point nears, a solid box when it is there
        if (u_b.z > 0.0) {
            float k = mix(230.0, 74.0, u_b.z), d = max(mx, abs(m.y) * 1.15) - k;
            float corner = step(k * 0.62, min(mx, abs(m.y) * 1.15) + (u_b.w > 0.5 ? 400.0 : 0.0));
            hot += ln(d, u_b.w > 0.5 ? 4.0 : 2.2) * corner;
        }
    }
    // the lamp row on top fills from both ends; fuel and oil as two short scales at the foot of the tapes
    if (abs(p.y - 46.0) < 9.0 && mx < 420.0) {
        float i = floor((420.0 - mx) / 30.0), x = abs(fract((420.0 - mx) / 30.0) - 0.5) * 30.0;
        float in_ = cov(x - 11.0) * cov(abs(p.y - 46.0) - 6.0), rim = in_ - cov(x - 9.4) * cov(abs(p.y - 46.0) - 4.4);
        float on = max(step((i + 0.5) / 14.0, u_b.z), u_b.w);
        g += rim * 0.6; if (i > 9.5) hot += in_ * on; else g += in_ * on;
    }
    if (abs(p.y - 566.0) < 9.0 && mx > 508.0 && mx < 708.0) {
        float x = (708.0 - mx) / 200.0; if (m.x > 0.0) x = 1.0 - x;
        float val = m.x < 0.0 ? u_a.z : u_a.w;
        g += ln(p.y - 572.0, 0.8) + cov(abs(p.y - 565.0) - 3.5) * step(x, val) + step(abs(fract(x * 4.0 + 0.5) - 0.5) * 50.0, 1.0) * step(p.y, 573.0) * step(560.0, p.y);
    }
    g = min(g, 1.0);
    c = mix(c, vec3(0.32, 1.0, 0.42), g * 0.96);
    c = mix(c, u_b.w > 0.5 ? vec3(0.92, 1.0, 0.9) : vec3(0.75, 1.0, 0.25), min(hot, 1.0));
    show(c, p);
}
`;

// Touge: a woodblock print; one loaded brush stroke round the sun is the rev counter, petals drift by with the road.
const TOUGE = HEAD + PIC + `
uniform sampler2D u_brush;
void main() {
    vec2 p = v_uv * u_size, q = p - vec2(960.0, 318.0);
    const vec3 CREAM = vec3(0.955, 0.875, 0.735), RED = vec3(0.86, 0.17, 0.075), INK = vec3(0.03, 0.024, 0.024);
    vec3 c = pic(p);
    float r = length(q);
    // at the shift point the print flips: a cream sun
    if (u_b.w > 0.5 && r < 286.0) c = mix(c, CREAM * (0.75 + 0.25 * c.r), smoothstep(0.35, 0.6, c.r - c.b));
    if (r > 226.0 && r < 312.0) {
        // from the lower left, clockwise
        float t = fract((degrees(atan(q.x, -q.y)) + 158.0) / 360.0) * 360.0 / 316.0;
        float v = u_a.x;
        if (t < 1.0 && p.y < 560.0) {
            float br = texture2D(u_brush, vec2(t * 0.86, (r - 229.0) / 80.0)).r;
            // the front edge is the brush's own: the streaks end one by one
            float front = smoothstep(v + 0.012, v - 0.018, t + (br - 0.5) * 0.02);
            vec3 ink = t > u_b.x ? vec3(0.98, 0.62, 0.10) : CREAM;
            if (u_b.w > 0.5) ink = RED;
            c = mix(c, ink, br * front);
            // pencil marks at the thousands
            float th = abs(fract(t * 8.0 + 0.5) - 0.5) / 8.0 * 5.515 * r;
            c = mix(c, t < v ? INK : CREAM, cov(th - 1.6) * cov(abs(r - 303.0) - 7.0) * 0.9);
        }
    }
    // petals
    for (int i = 0; i < 9; i++) {
        float n = float(i), h = fract(n * 0.618 + 0.13), k = fract(u_c.y + h);
        vec2 o = vec2(1980.0 - 2100.0 * fract(k + h * 0.37), 60.0 + 470.0 * h + 60.0 * sin(k * 12.0 + n * 2.0));
        vec2 e = p - o;
        if (abs(e.x) + abs(e.y) < 20.0) {
            e = rot(e, k * 21.0 + n);
            e.x *= 1.0 + 0.8 * abs(sin(k * 17.0 + n));
            float d = length(vec2(e.x * 1.7, e.y)) - 9.0 + 3.0 * smoothstep(4.0, 0.0, abs(e.x)) * step(4.0, e.y);
            c = mix(c, h > 0.55 ? RED : CREAM, cov(d));
        }
    }
    // fuel: a brushed line under its readout; the shift lamps along the ribbon's foot
    if (abs(p.y - 408.0) < 4.0 && p.x > 1372.0 && p.x < 1790.0) c = mix(c, u_a.z < 0.12 ? RED : CREAM, cov(abs(p.y - 408.0) - 2.2) * step(p.x, 1372.0 + 418.0 * u_a.z));
    if (u_b.z > 0.0 && abs(p.y - 26.0) < 9.0 && abs(q.x) > 330.0 && abs(q.x) < 640.0) {
        float x = (640.0 - abs(q.x)) / 310.0, f = (floor(x * 10.0) + 0.5) / 10.0;
        c = mix(c, u_b.w > 0.5 ? CREAM : RED, step(f, u_b.z) * cov(length(vec2((fract(x * 10.0) - 0.5) * 31.0, p.y - 26.0)) - 7.0));
    }
    show(c, p);
}
`;

// Arcade: a 16-bit desert racer, 6 px to a pixel: the road runs with the speed and bends with the g, the car brakes.
const ARCADE = HEAD + `
vec4 px(vec2 cell) { return texture2D(u_luma, (cell + 0.5) / vec2(320.0, 192.0)); }
void main() {
    vec2 p = v_uv * u_size, g = floor(p / 6.0);
    float lat = clamp(u_d.x, -1.0, 1.0), row = g.y - 62.0;
    vec4 pn = px(g), far = px(vec2(clamp(g.x + floor(lat * 5.0 * step(g.y, 69.0) + 0.5), 0.0, 319.0), g.y));
    vec3 c = far.a < 0.99 ? pn.rgb : far.rgb;  // the skyline slides behind the panels, not with them
    bool panel = pn.a < 0.99;                 // the picture marks its panels
    if (panel) c = pn.rgb;
    float road = 0.0;
    if (row > 5.5 && !panel) {
        float z = 46.0 / row, k = row / 48.0;
        float mid = 160.0 + floor(lat * (1.0 - k) * (1.0 - k) * 46.0), hw = 3.0 + row * 1.55, dx = abs(g.x - mid + 0.5);
        float band = step(0.5, fract(z * 1.6 + u_c.y)), thin = step(0.5, fract(z * 3.2 + u_c.y * 2.0));
        c = mix(vec3(0.918, 0.710, 0.455), vec3(0.965, 0.780, 0.530), band);
        if (dx < hw * 1.13) c = mix(vec3(0.94, 0.35, 0.35), vec3(1.0, 0.94, 0.80), thin);
        if (dx < hw) c = mix(vec3(0.27, 0.31, 0.36), vec3(0.31, 0.35, 0.40), band);
        if (dx > hw * 0.93 && dx < hw * 0.97) c = vec3(1.0, 0.94, 0.80);
        if (abs(dx - hw * 0.32) < max(0.6, hw * 0.018)) c = mix(c, vec3(1.0, 0.94, 0.80), band);
        // the car
        vec2 s = g - vec2(130.0 + floor(lat * 7.0 + 0.5), 78.0 - step(0.5, fract(u_c.y * 3.0)) * step(0.01, u_a.y));
        vec2 sh = (s - vec2(30.0, 28.5)) / vec2(31.0, 2.6);
        if (dot(sh, sh) < 1.0) c *= 0.45;
        if (s.x >= 0.0 && s.x < 60.0 && s.y >= 0.0 && s.y < 30.0) {
            vec4 car = px(s + vec2(u_d.y < -0.12 ? 66.0 : 2.0, 114.0));
            if (car.a > 0.5) c = car.rgb;
        }
    }
    c *= panel ? 1.0 : 0.86;
    // the rev counter: 30 blocks over the road
    vec2 b = g - vec2(100.0, 5.0);
    if (b.x >= -2.0 && b.x < 122.0 && b.y >= -2.0 && b.y < 9.0) {
        c = vec3(0.043, 0.098, 0.157);
        if (b.x < -1.0 || b.x >= 121.0 || b.y < -1.0 || b.y >= 8.0) c = vec3(1.0, 0.94, 0.80);
        float i = floor(b.x / 4.0), f = (i + 0.5) / 30.0;
        if (b.x >= 0.0 && b.x < 120.0 && b.y >= 0.0 && b.y < 7.0 && mod(b.x, 4.0) < 3.0) {
            vec3 on = f >= u_b.x ? vec3(1.0, 0.20, 0.25) : (f >= u_b.y ? vec3(1.0, 0.85, 0.35) : vec3(0.20, 0.85, 0.72));
            if (b.y < 1.0) on = mix(on, vec3(1.0), 0.5);
            if (u_b.w > 0.5) on = vec3(1.0, 0.97, 0.88);
            c = f < u_a.x || u_b.w > 0.5 ? on : vec3(0.10, 0.19, 0.27);
        }
    }
    // shift lamps: a row of dots under it
    if (g.y >= 16.0 && g.y < 19.0 && abs(g.x - 159.5) < 60.0 && u_b.z > 0.0) {
        float d = 60.0 - abs(g.x - 159.5), i = floor(d / 6.0);
        if (mod(d, 6.0) < 3.0 && ((i + 0.5) / 10.0 < u_b.z || u_b.w > 0.5)) c = u_b.w > 0.5 ? vec3(1.0, 0.2, 0.25) : vec3(1.0, 0.85, 0.35);
    }
    // fuel: ten blocks on its panel
    vec2 f = g - vec2(41.0, 89.0);
    if (f.x >= 0.0 && f.x < 40.0 && f.y >= 0.0 && f.y < 3.0 && mod(f.x, 4.0) < 3.0)
        c = (floor(f.x / 4.0) + 0.5) / 10.0 < u_a.z ? (u_a.z < 0.12 ? vec3(1.0, 0.2, 0.25) : vec3(0.20, 0.85, 0.72)) : vec3(0.10, 0.19, 0.27);
    show(c, p);
}
`;

module.exports = { art_tourbillon: TOURBILLON, art_turbine: TURBINE, art_viper: VIPER, art_touge: TOUGE, art_arcade: ARCADE };
