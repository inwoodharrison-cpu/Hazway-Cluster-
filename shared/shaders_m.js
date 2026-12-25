'use strict';
/**
 * shaders_m.js - Hazway M: the whole design in one cluster-render "effect" layer (GLSL ES 1.00) over three small pictures
 * sent once (hud/art/hazway_m.json, made by tools/art/hazway_m.py). Everything that moves is a uniform, so a frame costs no
 * upload, and what glides (start-up, drive mode, map, colour, night) is played by the display itself (hud.js _glide).
 * The brackets' shape: markwwd/BMW-Apps docs/DESIGN.md (MIT), measured there from photos of the G80 M3's M view.
 *
 *   u_a    revs 0..1 (of 8000), shift lights lit 0..1, flash 0 / 1, brightness 0..1
 *   u_fx   map 0..1 (the brackets out at the sides), Sport Plus 0..1 (wide brackets), side panels 0..1, start-up 0..1
 *   u_col  the outline's colour (0..1)
 *   u_ndl  the needles' feet: fuel x, y, oil x, y (left dial's place); u_t how far round they are (fuel, oil), setup bars' levels
 *   u_hole the map window (x, y, w, h; w 0: none)
 * Straight alpha out: 1 everywhere but over the map. v_uv (0,0) is the top-left.
 */
// Neon bright: dim and middle tones lifted (near black stays black), colours made stronger; whites stay as they are.
const BRIGHT = `vec3 bright(vec3 c) {
    c = min(c, vec3(1.0)); float m = max(c.r, max(c.g, c.b)); if (m < 0.02) return c;
    c = clamp(mix(vec3(m), c, 1.18), 0.0, 1.0);
    return c * mix(1.0, (1.0 - pow(1.0 - m, 2.7)) / m, smoothstep(0.02, 0.16, m));
}
`;
// The model badge's stripe, thin, in the theme's colour; the lettering over it is a text of the layout, in the dash's
// own figures (font m9_badge). e: the point from the badge's middle.
const EMBLEM = `void emblem(vec2 e, vec3 O, float al, inout vec3 B, inout float a) {
    float off = abs(e.y - 17.0), sx = e.x + e.y - 17.0;
    if (off > 4.0 || abs(e.x) > 52.0) return;
    float bar = sat(1.9 - off) * sat(sx + 43.0) * sat(43.0 - sx) * al;
    B = mix(B, O, bar); a = max(a, bar);
}
`;
const HZM = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D u_wing;
uniform sampler2D u_sprite;
uniform sampler2D u_num;
uniform vec2 u_size;
uniform vec4 u_a;
uniform vec4 u_fx;
uniform vec3 u_col;
uniform vec4 u_ndl;
uniform vec2 u_t;
uniform vec4 u_set;
uniform vec4 u_hole;
float sat(float x) { return clamp(x, 0.0, 1.0); }
${BRIGHT}
${EMBLEM}
float line(float d, float h) { return clamp(h - abs(d) + 0.5, 0.0, 1.0); }
float seg(vec2 p, vec2 a, vec2 b, out float h) { vec2 v = b - a; h = sat(dot(p - a, v) / dot(v, v)); return length(p - a - v * h); }
void main() {
    vec2 p = v_uv * u_size;
    bool R = p.x > 960.0;
    float x = R ? 1920.0 - p.x : p.x, y = p.y, mp = u_fx.x, pl = u_fx.y;
    // the start-up: 3.5 s of light, needles and panels coming up
    float t = u_fx.w * 3.5;
    float rev = smoothstep(0.5, 1.6, t) * 1.12, sweep = smoothstep(0.8, 1.85, t) - smoothstep(1.9, 3.0, t);
    float info = smoothstep(2.1, 3.0, t), side = u_fx.z * info;
    float rp = max(u_a.x * smoothstep(1.9, 3.0, t), sweep), fl = u_a.z;
    vec3 BLUE = vec3(0.18, 0.49, 1.0), O = u_col;
    float white = smoothstep(0.3, 0.85, min(O.r, min(O.g, O.b)));
    vec3 T = mix(O, vec3(0.376, 0.549, 0.843), white), B = vec3(0.0);
    float a = 1.0;                                   // how much of the map is covered

    // the side panels' light, the car and the setup bars
    if (side > 0.0 && x > 100.0 && x < 580.0 && y > 80.0 && y < 600.0) {
        vec2 wq = vec2(x - 100.0, y - 80.0) / vec2(480.0, 520.0), dx = vec2(2.6 / 480.0, 0.0), dy = vec2(0.0, 2.6 / 520.0);
        float w0 = texture2D(u_wing, wq).r;
        float w = max(w0, max(max(texture2D(u_wing, wq + dx).r, texture2D(u_wing, wq - dx).r), max(texture2D(u_wing, wq + dy).r, texture2D(u_wing, wq - dy).r)));
        B += (O * (w * w * 0.95 + w * 0.07) + vec3(0.008, 0.009, 0.013) * step(0.02, w)) * side;
        if (!R && abs(x - 340.0) < 49.0 && abs(y - 338.0) < 99.0) {
            vec4 c = texture2D(u_sprite, vec2(260.0 + x - 290.0, y - 238.0) / vec2(360.0, 240.0));
            vec3 car = c.rgb / max(c.a, 0.01); float paint = sat((car.b - car.r) * 2.5);
            B = mix(B, mix(car, O * (0.25 + car.b) , paint), c.a * side);
        }
        if (R) {
            // three slanted segments under each of the four rows
            float sy = y - 241.0, row = floor(sy / 74.0), ry = sy - row * 74.0;
            if (row > -0.5 && row < 3.5 && ry < 6.0) {
                float bx = p.x - 1456.0 + ry * 0.9 - 5.0, k = floor(bx / 88.0), sx = bx - k * 88.0;
                float lv = row < 0.5 ? u_set.x : row < 1.5 ? u_set.y : row < 2.5 ? u_set.z : u_set.w;
                if (k > -0.5 && k < 2.5) B = mix(B, k < lv - 0.5 ? O : vec3(0.21, 0.235, 0.28), sat(sx + 0.5) * sat(79.5 - sx) * sat(5.8 - ry) * side);
            }
        }
    }
    // the two small dials
    if (info > 0.0 && x > 40.0 && x < 300.0 && y > 420.0 && y < 660.0) {
        vec4 c = texture2D(u_sprite, (vec2(x, y) - vec2(40.0, 420.0)) / vec2(360.0, 240.0));
        float v = R ? u_t.y : u_t.x, q = c.g / max(v, 0.02);
        vec3 k = c.g < 0.17 ? (R ? O : vec3(1.0, 0.18, 0.14)) : (R && c.g > 0.86 ? vec3(1.0, 0.18, 0.14) : mix(O, vec3(1.0), 0.25));
        vec3 D = mix(vec3(0.77, 0.80, 0.86), O, 0.8) * c.b * (0.11 + 0.66 * step(q, 1.0) * pow(sat(q), 1.6));
        D = mix(D, k, c.r);
        vec2 f = R ? u_ndl.zw : u_ndl.xy, n = normalize(vec2(255.0, 474.0) - f);
        float h, d = seg(vec2(x, y), f - n * 7.0, f + n * 74.0, h), w = mix(4.0, 1.4, h);
        D += O * exp(-max(d - w, 0.0) / 5.0) * 0.4 * smoothstep(0.0, 0.05, h);
        D = mix(D, mix(O, vec3(1.0), 0.15 + 0.6 * line(d, 0.4)), sat(w + 0.6 - d + 0.5));
        B = B * (1.0 - 0.6 * sat(c.b * 2.0)) + D * info; 
    }
    // the rev brackets: X runs from the outline inwards, s from 0 rpm (foot) to 8000 (top)
    float yb = (y - 357.0) / 1.1 + 360.0, dy = clamp(yb, 60.0, 660.0) - 360.0, up = step(dy, 0.0), u = min(1.0, abs(dy) / 243.0);
    vec2 ab = mix(vec2(22.0, 0.44), vec2(40.0, 0.70), up);
    float r = sqrt(ab.x * ab.x + ab.y * ab.y * dy * dy), sl = ab.y * ab.y * dy / r, cs = 1.0 / sqrt(1.0 + sl * sl);
    float edge = 960.0 + (540.0 + r - ab.x - 960.0) * 1.1, W0 = (70.0 - 30.0 * pow(u, mix(1.3, 1.5, up))) * 1.1 * cs;
    float X = (x + 278.0 * mp - edge) * cs, W = W0 * (1.0 + 0.45 * pl); X += W - W0;
    float s = 0.480422 + mix(((0.026843 * u - 0.057041) * u - 0.449828) * u, ((-0.060522 * u + 0.132843) * u + 0.446458) * u, up);
    float ends = sat((yb - 117.0) * 1.1 + 0.5) * sat((603.0 - yb) * 1.1 + 0.5) * sat((rev - s) * 14.0);
    float px = 593.6 * cs;                           // rows of pixels a whole scale takes here
    if (mp > 0.0 && u_hole.z > 0.5) {
        float in_ = sat((X - W) / 150.0); in_ = in_ * in_ * (3.0 - 2.0 * in_);
        float see = (0.10 + 0.90 * in_) * (1.0 - 0.88 * smoothstep(560.0, 670.0, y)) * (0.35 + 0.65 * smoothstep(20.0, 130.0, y));
        see *= step(u_hole.x, p.x) * step(p.x, u_hole.x + u_hole.z) * step(u_hole.y, y) * step(y, u_hole.y + u_hole.w);
        a = 1.0 - see * mp;
    }
    if (ends > 0.0 && X > -140.0 && X < W + 80.0) {
        float near = exp(-abs(s - rp) / 0.33), on = step(s, rp);
        float lit = mix((on + (1.0 - on) * 0.42) * (0.55 + 0.45 * near), 1.25, fl);
        vec3 E = mix(O, vec3(1.0, 0.12, 0.09), fl);
        float glow = sat((X + 140.0) / 90.0) * exp(min(0.0, X) / (22.0 + 12.0 * fl)) * step(X, 0.0) * lit * ends * (0.36 + 0.45 * fl);
        float U = X / W, body = sat(X - 4.0) * sat(W - X) * ends;
        // below the needle machined metal, above it dark glass with the heat of the needle in its grid
        float low = pow(sat(1.0 - (rp - s) / 0.70), 1.5);
        float metal = (0.106 + 0.62 * low) * (0.34 + 0.66 * pow(sat(1.0 - U), 1.5) + 0.42 * exp(-pow((U - 0.80) / 0.09, 2.0))) * (1.0 + 0.03 * sin(y * 1.5708));
        vec2 g = 3.5 - abs(mod(vec2(x, y), 7.0) - 3.5);
        float heat = pow(sat(1.0 - (s - rp) / 0.26), 1.7) * (0.3 + 0.7 * sat(min(g.x, g.y) - 0.5)) * (1.05 - 0.55 * U);
        vec3 glass = (0.051 + 0.059 * exp(-pow((U - 0.82) / 0.10, 2.0)) + 0.035 * (1.0 - U)) * vec3(0.86, 0.95, 1.25) + E * 0.55 * heat + E * (0.03 + 0.05 * pow(sat(1.0 - U), 2.0));
        vec3 C = mix(glass, metal * mix(vec3(0.78, 0.815, 0.88), E * 1.15 + 0.12, 0.7) + E * 0.16 * low, on);
        // the shift and red zones, the marks
        C = mix(C, s > 0.875 ? vec3(1.0, 0.165, 0.13) : vec3(1.0, 0.64, 0.08), line(X - 13.0, 3.0) * step(0.79, s));
        float k = floor(s * 16.0 + 0.5), odd = mod(k, 2.0), maj = 1.0 - min(1.0, mod(k, 4.0));
        float len = maj > 0.5 ? 0.50 : odd < 0.5 ? 0.30 : 0.17;
        C = mix(C, maj > 0.5 ? vec3(1.0) : odd < 0.5 ? mix(O, vec3(1.0), 0.45) : O, line((s - k / 16.0) * px, maj > 0.5 ? 2.0 : odd < 0.5 ? 1.4 : 0.9) * step(5.0, X) * sat(5.0 + W0 * len * (1.0 + 0.6 * pl) - X));
        B = B * (1.0 - body) + C * body + T * 0.0 + E * glow;
        a = mix(a, 1.0, body);
        float ie = line(X - W, 2.6) * ends; B = mix(B, E * (0.65 + 0.35 * near), ie); a = max(a, ie);
        float ol = line(X - 3.5, 6.0 + 1.2 * fl) * ends;
        B = mix(B, E * min(1.0, 0.75 + 0.25 * lit) + (1.0 - E) * max(0.5 * near, 0.4 * fl) * exp(-pow((X - 3.5) / 2.0, 2.0)), ol); a = mix(a, 1.0, ol);
        // the needle
        float q = (rp - s) * px, out_ = max(max(-X - 8.0, X - W), 0.0), up_ = min(1.0, rev * 8.0);
        B += E * (exp(-abs(q) / 15.0) * 0.62 + exp(-abs(q) / 46.0) * 0.22) * exp(-out_ / 16.0) * up_;
        float bar = sat(7.0 - abs(q)) * sat(X + 12.0) * sat(W - X + 5.0) * up_;
        B = mix(B, mix(E, vec3(1.0), 0.9 * exp(-pow(q / 2.8, 2.0))), bar); a = mix(a, 1.0, bar);
    }
    // 0 2 4 6 8 on the inner side; the one by the needle is lit
    float n = floor(s * 4.0 + 0.5), nb = n < 0.5 ? 602.5 : n < 1.5 ? 477.75 : n < 2.5 ? 349.75 : n < 3.5 ? 229.75 : 118.0;
    float nx = n < 0.5 ? 675.7 : n < 1.5 ? 638.0 : n < 2.5 ? 610.8 : n < 3.5 ? 666.0 : 725.7;
    vec2 q = vec2(p.x - (R ? 1920.0 - nx + 278.0 * mp : nx - 278.0 * mp), y - ((nb - 360.0) * 1.1 + 357.0));
    if (abs(q.x) < 31.0 && abs(q.y) < 31.0) {
        float g = texture2D(u_num, (q + vec2(32.0 + 64.0 * n, 32.0)) / vec2(320.0, 64.0)).r * sat((rev - n * 0.25) * 8.0);
        B = mix(B, mix(mix(O, vec3(1.0), 0.2), vec3(1.0), sat(1.0 - abs(n * 0.25 - rp) / 0.14)), g); a = max(a, g);
    }
    // the shift lights, from the outside in
    if (y < 100.0 && x > 540.0) {
        float i = floor((x - 606.0) / 34.5), lt = max(u_a.y, smoothstep(0.55, 0.95, sweep)), on = max(step((i + 0.5) / 8.0, lt), fl);
        float yy = y - 37.5 + (x - 606.0) * 0.0464, xx = x - 606.0 - i * 34.5 + yy - 2.0;
        float in_ = sat(xx + 4.0) * sat(27.0 - xx) * sat(4.5 - abs(yy)) * step(-0.5, i) * step(i, 7.5) * smoothstep(0.5, 1.2, t);
        vec3 c = fl > 0.0 ? vec3(1.0, 0.14, 0.11) : i < 3.5 ? vec3(1.0, 0.62, 0.10) : vec3(1.0, 0.28, 0.09);
        B = mix(B, mix(vec3(0.13, 0.095, 0.08), c, on), in_); a = max(a, in_);
        float lx = x < 606.0 ? 606.0 - x : max(0.0, x - 606.0 - 276.0 * max(lt, fl)); B += c * step(0.06, max(lt, fl)) * 0.30 * exp(-(abs(yy) + lx) / 13.0) * smoothstep(100.0, 70.0, y) * smoothstep(0.5, 1.2, t) * (1.0 - in_);
    }
    // the badge
    vec2 e = p - mix(vec2(960.0, 124.0), vec2(960.0, 62.0), mp);
    if (t > 0.0) emblem(e, mix(O, BLUE, white), smoothstep(0.05, 0.7, t), B, a);
    // the rule under the gear, or with the map the plate under both
    float mx = abs(p.x - 960.0), c1 = info * sat(1.0 - mp * 2.0), c2 = info * sat(mp * 2.0 - 1.0);
    if (c1 > 0.0 && abs(y - 438.0) < 60.0 && mx < 400.0) {
        float dd = y - 438.0;
        B += O * 0.22 * exp(-pow(mx / 190.0, 2.0)) * (dd > 0.0 ? exp(-dd / 30.0) : exp(dd / 14.0)) * smoothstep(60.0, 30.0, abs(dd)) * c1;
        B = mix(B, O, line(dd, 2.0) * step(mx, 182.0) * c1);
        float k = mx + dd; B = mix(B, O, sat(6.5 - abs(dd)) * max(sat(mx - 184.0) * sat(222.0 - k), sat(k - 228.0) * sat(235.0 - k)) * c1);
    }
    if (c2 > 0.0 && y > 552.0 && y < 664.0 && mx < 306.0) {
        float cut = (y - 560.0) * sat((602.0 - y) * 0.5), d = mx - (y < 602.0 ? 260.0 + (y - 560.0) : 302.0);
        float in_ = sat(0.5 - d) * sat(y - 559.5) * sat(662.5 - y) * c2;
        B = mix(B, vec3(0.027, 0.035, 0.05), in_ * 0.9); a = max(a, in_ * 0.9);
        float top = sat(y - 558.0) * sat(562.0 - y) * step(mx, 261.0), le = line(d * 0.707, 1.4) * step(560.0, y) * step(y, 602.0);
        float k = max(top * step(160.0, mx), le) * c2; B = mix(B, mix(vec3(0.29, 0.32, 0.38), O, step(160.0, mx)), max(k, top * c2)); a = max(a, max(k, top * c2));
    }
    // night: the picture darker, and as much black over the map
    float br = u_a.w; B = mix(min(B, vec3(1.0)), bright(B), 0.25) * br; a = 1.0 - (1.0 - a) * mix(0.35, 1.0, br);
    a = max(a, max(B.r, max(B.g, B.b)));
    gl_FragColor = vec4(B / max(a, 0.001), a);
}
`;

/* ---- the four others: Neon, GT, Classic, Curve. The same uniforms, and
 *   u_a    revs, shift lights, flash, brightness, as above        u_fx   map, -, side, start-up, as above
 *   u_b    speed 0..1 of the scale, fuel, oil (50..150 C), coolant (50..130 C)
 *   u_c    power, torque, boost, metric 0 / 1 (all 0..1)           u_np   where the scale's numerals stand (left side) ---- */
const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec4 u_a;
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_fx;
uniform vec3 u_col;
uniform vec4 u_hole;
uniform sampler2D u_num;
const vec3 RED = vec3(1.0, 0.13, 0.10), AMB = vec3(1.0, 0.66, 0.10), WH = vec3(0.97, 0.98, 1.0), GREY = vec3(0.67, 0.71, 0.78);
float sat(float x) { return clamp(x, 0.0, 1.0); }
${BRIGHT}
${EMBLEM}
float line(float d, float h) { return clamp(h - abs(d) + 0.5, 0.0, 1.0); }
float sq(float x) { return x * x; }
// a numeral of the scales: n 0..8, row 0 mph, 1 km/h, 2 thousands of revs; q from its middle, k its size
float num(vec2 q, float n, float row, float k) {
    q /= k; if (abs(q.x) > 46.0 || abs(q.y) > 21.0) return 0.0;
    return texture2D(u_num, vec2(48.0 + 96.0 * n + q.x, 22.0 + 44.0 * row + q.y) / vec2(864.0, 132.0)).r;
}
float carbon(vec2 p) {
    vec2 c = floor(p / 6.0), f = fract(p / 6.0);
    return mod(c.x + c.y, 4.0) < 1.5 ? 0.5 + 0.5 * sin(f.x * 3.1416) : 0.35 + 0.3 * sin(f.y * 3.1416);
}
// the badge's stripe (h: unused, each design gives the badge's middle)
void mark(vec2 e, float h, vec3 O, vec3 ink, float al, inout vec3 B, inout float a) {
    emblem(e, O, al, B, a);
}
// the shift lights, from the outside in
void lights(float x, float y, float lt, float fl, float al, inout vec3 B, inout float a) {
    if (y > 100.0 || x < 540.0) return;
    float i = floor((x - 606.0) / 34.5), on = max(step((i + 0.5) / 8.0, lt), fl);
    float yy = y - 37.5 + (x - 606.0) * 0.0464, xx = x - 606.0 - i * 34.5 + yy - 2.0;
    float in_ = sat(xx + 4.0) * sat(27.0 - xx) * sat(4.5 - abs(yy)) * step(-0.5, i) * step(i, 7.5) * al;
    vec3 c = fl > 0.0 ? RED : i < 3.5 ? vec3(1.0, 0.62, 0.10) : vec3(1.0, 0.28, 0.09);
    B = mix(B, mix(vec3(0.13, 0.095, 0.08), c, on), in_); a = max(a, in_);
    float lx = x < 606.0 ? 606.0 - x : max(0.0, x - 606.0 - 276.0 * max(lt, fl));
    B += c * step(0.06, max(lt, fl)) * 0.30 * exp(-(abs(yy) + lx) / 13.0) * smoothstep(100.0, 70.0, y) * al * (1.0 - in_);
}
void show(vec3 B, float a) {
    if (v_uv.y * u_size.y > 660.0 && v_uv.x > 0.71875 && v_uv.x < 0.760417) { gl_FragColor = vec4(0.0); return; }   // BMW's gear letter
    float br = u_a.w; B = bright(B) * br; a = 1.0 - (1.0 - a) * mix(0.35, 1.0, br);
    a = max(a, max(B.r, max(B.g, B.b)));
    gl_FragColor = vec4(B / max(a, 0.001), a);
}
float window(vec2 p) { return step(0.5, u_hole.z) * step(u_hole.x, p.x) * step(p.x, u_hole.x + u_hole.z) * step(u_hole.y, p.y) * step(p.y, u_hole.y + u_hole.w); }
`;
const MAIN = `void main() {
    vec2 p = v_uv * u_size;
    bool R = p.x > 960.0;
    float x = R ? 1920.0 - p.x : p.x, y = p.y, mp = u_fx.x, t = u_fx.w * 3.5, fl = u_a.z;
    float rev = smoothstep(0.5, 1.6, t) * 1.12, sweep = smoothstep(0.8, 1.85, t) - smoothstep(1.9, 3.0, t), info = smoothstep(2.1, 3.0, t);
    float live = smoothstep(1.9, 3.0, t), rp = max(u_a.x * live, sweep), sp = max(u_b.x * live, sweep), lt = max(u_a.y, smoothstep(0.55, 0.95, sweep));
    float white = smoothstep(0.3, 0.85, min(u_col.r, min(u_col.g, u_col.b))), hi = smoothstep(0.05, 0.7, t);
    vec3 O = u_col, T = mix(O, vec3(0.376, 0.549, 0.843), white), BAR = mix(O, vec3(0.18, 0.49, 1.0), white), B = vec3(0.0);
    float a = 1.0;
`;

// Neon: one tube of light round each side, after BMW's own Live Cockpit shape; everything in one colour. The outline is
// three arcs and two straight ends (fitted to 2 px), so its distance and length are exact at every pixel.
const NEON = HEAD + `uniform vec2 u_np[9];
void arc(vec2 p, vec2 c, float r, float a0, float a1, float s0, inout float d, inout float s) {
    vec2 q = p - c; float an = atan(q.y, q.x); if (an < 0.0) an += 6.28319;
    float e = r - length(q);
    if (an >= a0 && an <= a1 && abs(e) < abs(d)) { d = e; s = s0 + (an - a0) * r; }
}
` + MAIN + `
    vec2 q = vec2(x, y); float d = 1000.0, s = 0.0;
    if (x > 429.593) { d = 641.0 - y; s = 429.593 - x; }
    arc(q, vec2(429.593, 160.993), 480.007, 1.5708, 2.00955, 0.0, d, s);
    arc(q, vec2(321.029, 392.345), 224.449, 2.00955, 3.7336, 210.604, d, s);
    arc(q, vec2(517.435, 524.421), 461.133, 3.7336, 4.59196, 597.565, d, s);
    vec2 u = q - vec2(462.036, 66.627), dir = vec2(0.992757, -0.120137);
    float al = dot(u, dir), e = dir.x * u.y - dir.y * u.x;
    if (al > 0.0 && abs(e) < abs(d)) { d = e; s = 993.385 + al; }
    float V = (s + 22.407) / 1285.8, v = R ? rp : sp, ends = sat((744.0 - x) / 90.0) * sat((rev - V) * 14.0);
    vec3 N = mix(O, RED, min(1.0, fl * 3.0)), Z = R ? mix(N, RED, sat((V - 0.862) / 0.026)) : N;
    if (mp > 0.0) {                                   // the map between them, its edges melting away
        vec2 m = min(vec2(p.x - 690.0, y - 100.0), vec2(1230.0 - p.x, 610.0 - y)) / 50.0; float w = sat(min(m.x, m.y));
        a = 1.0 - w * w * (3.0 - 2.0 * w) * mp * window(p);
    }
    if (ends > 0.0) {
        float on = step(V, v) * step(0.0, V), tail = pow(sat(1.0 - (v - V) / 0.75), 1.3), in_ = step(0.0, d);
        // light falling inwards off the tube, in fine rings, brightest just behind the needle
        float fill = (exp(-d / 46.0) * (0.20 + 0.70 * tail) * on + exp(-d / 26.0) * 0.10 * (1.0 - on)) * (0.84 + 0.16 * sin(d * 0.9)) * sat((720.0 - x) / 140.0);
        B += N * fill * in_ * ends;
        B += Z * (exp(d / 18.0) * 0.36 * (1.0 - in_) * smoothstep(660.0, 646.0, y) + exp(-abs(d) / 60.0) * (0.07 + 0.12 * fl)) * ends;
        float tube = line(d, 5.4) * ends, near = exp(-abs(V - v) / 0.12) * step(0.0, V);
        B = mix(B, Z * (0.74 + 0.26 * max(on, fl)) , tube) + (vec3(1.0) - Z) * exp(-sq(d / 2.3)) * ends * (0.42 + 0.34 * near);
        B += N * 0.30 * line(d - 13.0, 0.6) * ends;   // a hairline inside it
        // marks: 8 long, 8 half, 16 short
        float k = floor(V * 32.0 + 0.5), m4 = mod(k, 4.0), len = m4 < 0.5 ? 30.0 : mod(k, 2.0) < 0.5 ? 20.0 : 12.0, ws = m4 < 0.5 ? 2.0 : mod(k, 2.0) < 0.5 ? 1.4 : 0.9;
        float hot = R ? step(27.5, k) : 0.0, tk = line((V - k / 32.0) * 1285.8 * (1.0 - d / 420.0), ws) * sat(d - 17.0) * sat(17.0 + len - d) * step(-0.01, V) * step(V, 1.004) * ends;
        B = mix(B, hot > 0.5 ? vec3(1.0, 0.25, 0.2) : m4 < 0.5 ? WH : mix(N, vec3(1.0), 0.4), tk);
        // the needle: a white bar through the tube
        float qn = (V - v) * 1285.8 * (1.0 - max(d, 0.0) / 420.0), up = min(1.0, rev * 8.0);
        B += N * exp(-abs(qn) / 12.0) * exp(-max(max(d - 38.0, -9.0 - d), 0.0) / 8.0) * 0.8 * up;
        B = mix(B, WH, sat(3.7 - abs(qn)) * sat(44.0 - d) * sat(d + 10.0) * up);
    }
    if (d > 20.0 && d < 110.0) for (int i = 0; i < 9; i++) {
        float n = float(i), f = n * 0.125; vec2 c = u_np[i]; vec2 g = vec2(p.x - (R ? 1920.0 - c.x : c.x), y - c.y);
        float ink = num(g, n, R ? 2.0 : u_c.w, R ? 1.0 : 0.86) * sat((rev - f) * 8.0);
        B = mix(B, R && i > 6 ? vec3(1.0, 0.27, 0.23) : mix(mix(N, vec3(1.0), 0.28), WH, sat(1.4 - abs(f - v) * 10.0)), ink);
    }
    // fuel and oil: a thinner tube round the outside
    vec2 o = q - vec2(321.029, 392.345); float oa = atan(o.y, o.x), od = length(o) - 284.0;
    if (oa < 0.0) oa += 6.28319;
    if (abs(od) < 20.0 && oa > 2.10 && oa < 3.0) {
        float f = (oa - 2.15) / 0.80, g = R ? u_b.z : u_b.y, cap = sat((oa - 2.15) * 284.0) * sat((2.95 - oa) * 284.0);
        vec3 c = !R && g < 0.12 ? RED : N;
        B = mix(B, c * (f < g ? 1.0 : 0.22), line(od, 2.8) * cap * info); B += c * exp(-abs(od) / 6.0) * 0.25 * step(f, g) * cap * info;
        B = mix(B, WH, sat(7.0 - length(vec2(od, (f - g) * 227.0))) * info);
    }
    // the line each big figure stands on
    if (abs(y - 404.0) < 12.0 && x > 250.0 && x < 690.0) {
        float f = sat((x - 316.0) / 364.0); B = mix(B, N * min(1.0, f * 1.6), line(y - 404.0, 1.1) * step(316.0, x) * step(x, 680.0) * info);
        float sx = x + (y - 404.0) * 1.0; B = mix(B, N, max(line(y - 401.0, 1.6) , line(y - 408.0, 1.6)) * sat(sx - 258.0) * sat(298.0 - sx) * info);
    }
    // its shift lights: six a side in the gap at the top, running in to the middle
    if (y < 60.0 && x > 764.0) {
        float i = floor((x - 776.0) / 25.0), on = max(step((i + 0.5) / 6.0, lt), fl), xx = x - 776.0 - i * 25.0;
        float in_ = sat(xx + 0.5) * sat(19.5 - xx) * line(y - 30.0, 3.0) * step(-0.5, i) * step(i, 5.5) * smoothstep(0.5, 1.2, t);
        vec3 c = fl > 0.0 ? RED : i < 2.5 ? N : AMB; B = mix(B, mix(vec3(0.09), c, on), in_); a = max(a, in_);
        B += c * on * exp(-abs(y - 30.0) / 6.0) * 0.25 * step(776.0, x) * step(x, 924.0) * (1.0 - in_) * step(0.05, max(lt, fl));
    }
    float hm = mix(66.0, 29.0, mp); vec2 hc = vec2(960.0, mix(300.0, 64.0, mp));
    B += T * 0.10 * exp(-length((p - hc) / vec2(1.7, 1.0)) / 60.0) * info * (1.0 - mp);
    mark(p - hc, hm, BAR, WH, hi, B, a);
    show(B, a);
}
`;

// GT: a big rev ring over honeycomb mesh, in the manner of today's fast German estates; its light turns amber, then red, towards the shift. With the map the ring runs to the left and the map takes the rest.
const GT = HEAD + `uniform sampler2D u_wing;
// honeycomb: 1 on a cell's walls, less on its lower lip
float honey(vec2 p) {
    const vec2 r = vec2(20.785, 36.0); vec2 a = mod(p + r * 0.5, r) - r * 0.5, b = mod(p, r) - r * 0.5, g = dot(a, a) < dot(b, b) ? a : b;
    float e = 10.392 - max(abs(g.x), abs(g.x) * 0.5 + abs(g.y) * 0.866);
    return max(sat(1.4 - e), 0.55 * sat(1.0 - abs(e - 2.2) / 1.2) * sat(g.y / 12.0));
}
void bar(vec2 p, float y0, float v, vec3 O, inout vec3 B, float al) {
    float ry = p.y - y0; if (ry < -5.0 || ry > 13.0) return;
    float bx = p.x - 255.0 + ry * 0.71, in_ = sat(bx + 0.5) * sat(309.5 - bx) * sat(ry + 0.5) * sat(7.5 - ry), f = bx / 309.0;
    B = mix(B, f < v ? O * mix(0.25, 1.0, pow(sat(f / max(v, 0.02)), 0.8)) : vec3(0.18, 0.20, 0.25), in_ * al);
    B = mix(B, WH, line(bx - 309.0 * v, 2.4) * sat(ry + 4.5) * sat(11.5 - ry) * al);
}
void column(vec2 p, float cx, float v, vec3 c, float ok, inout vec3 B, float al) {
    float dx = abs(p.x - cx); if (dx > 28.0) return;
    float y = p.y, box = sat(15.5 - dx) * sat(y - 225.5) * sat(476.5 - y), hole = sat(13.5 - dx) * sat(y - 227.0) * sat(475.0 - y);
    B = mix(B, vec3(0.30, 0.33, 0.39), box * al); B = mix(B, vec3(0.04, 0.047, 0.066), hole * al);
    float top = 472.0 - 242.0 * v;
    B = mix(B, c * mix(0.28, 1.0, pow(sat((472.0 - y) / max(472.0 - top, 1.0)), 0.8)), sat(10.5 - dx) * sat(y - top) * sat(472.0 - y) * al);
    B = mix(B, WH, sat(13.0 - dx) * line(y - top, 2.0) * al);
    B = mix(B, vec3(0.43, 0.86, 0.55), line(dx - 22.0, 1.4) * sat(14.0 - abs(y - 338.0)) * ok * al);
}
` + MAIN + `
    vec3 N = mix(mix(O, AMB, smoothstep(0.45, 0.75, u_a.y) * 0.85), RED, max(min(1.0, fl * 3.0), smoothstep(0.85, 1.0, u_a.y) * 0.7)); float side = info * sat(1.0 - mp * 2.5);
    if (side > 0.0) {
        if (x > 100.0 && x < 580.0 && y > 80.0 && y < 600.0) { float w = texture2D(u_wing, vec2(x - 100.0, y - 80.0) / vec2(480.0, 520.0)).r; B += (T * w * w + vec3(0.008, 0.009, 0.013) * step(0.02, w)) * side; }
        if (!R) { bar(p, 258.0, u_c.x, O, B, side); bar(p, 358.0, u_c.y, O, B, side); bar(p, 458.0, u_c.z, O, B, side); }
        else { vec3 M = vec3(0.89, 0.91, 0.96); column(p, 1440.0, u_b.w, M, 1.0, B, side); column(p, 1552.0, u_b.z, M, 1.0, B, side); column(p, 1664.0, u_b.y, u_b.y < 0.12 ? RED : O, 0.0, B, side); }
    }
    vec2 c = mix(vec2(960.0, 350.0), vec2(352.0, 344.0), mp); float sc = mix(1.0, 0.84, mp);
    if (mp > 0.0) { float w = sat((length(p - c) / sc - 306.0) / 130.0) * smoothstep(420.0, 620.0, p.x) * sat((1690.0 - p.x) / 120.0) * (1.0 - 0.9 * smoothstep(570.0, 650.0, y)) * (0.3 + 0.7 * smoothstep(20.0, 120.0, y)); a = 1.0 - w * mp * window(p); }
    vec2 q = (p - c) / sc; float d = length(q);
    if (d < 370.0) {
        float an = degrees(atan(-q.y, q.x)), V = mod(222.0 - an, 360.0) / 264.0; if (V > 1.18) V -= 360.0 / 264.0;
        float in_ = step(0.0, V) * step(V, 1.0), on = in_ * step(V, rp), tail = pow(sat(1.0 - (rp - V) / 0.8), 1.4), near = exp(-abs(V - rp) / 0.10), show_ = sat((rev - V) * 14.0);
        a = max(a, sat(302.0 - d)); B *= 1.0 - sat((330.0 - d) / 40.0);
        float r = d / 296.0, spoke = 0.72 + 0.28 * sin(V * 845.0);
        float hc = honey(q), fan = on * pow(sat((r - 0.36) / 0.5), 1.7) * step(r, 0.865) * (0.10 + 0.62 * tail) * (0.34 + 0.18 * spoke + 1.05 * hc);
        B += vec3(0.62, 0.66, 0.75) * hc * smoothstep(0.30, 0.86, r) * step(r, 0.865) * (0.07 + 0.05 * in_) * info;
        B += N * fan * 0.85 + vec3(0.24) * fan * sat((r - 0.7) / 0.16) * near;
        B += vec3(0.6, 0.65, 0.75) * in_ * (1.0 - on) * sq(sat((r - 0.5) / 0.36)) * step(r, 0.865) * 0.045;
        // the channel in dark glass with the light in it, a machined bezel round it
        float ch = line(d - 274.0, 17.0) * in_ * show_, tt = (d - 257.0) / 34.0, prof = 0.55 + 0.45 * sin(sat(tt) * 3.1416) + 0.35 * exp(-sq((tt - 0.72) / 0.10));
        vec3 zc = V > 0.875 ? RED : V > 0.79 ? AMB : N, dark = V > 0.79 ? zc * 1.6 : vec3(0.47, 0.51, 0.59);
        B = mix(B, prof * (on > 0.5 ? zc * (0.5 + 0.5 * max(tail, fl)) : dark * 0.10), ch); B += (vec3(1.0) - N) * ch * on * exp(-sq((tt - 0.5) / 0.12)) * (0.12 + 0.25 * near);
        float la = radians(an), bz = line(d - 298.0, 4.0) * step(-0.02, V) * step(V, 1.02) * min(1.0, rev * 2.0);
        B = mix(B, vec3(0.84, 0.87, 0.93) * (0.32 + 0.5 * sat(sin(la) * 0.7 + cos(la * 2.0 + 0.6) * 0.3) + 0.35 * exp(-sq((d - 297.0) / 1.2))), bz);
        B += N * (exp(-max(d - 301.0, 0.0) / 17.0) * step(301.0, d) * (0.22 + 0.35 * near + 0.3 * fl) + exp(-max(256.0 - d, 0.0) / 12.0) * step(d, 257.0) * 0.25) * on;
        // marks and numerals
        float k = floor(V * 40.0 + 0.5), mj = 1.0 - min(1.0, mod(k, 5.0)); vec3 mc = k > 34.5 ? vec3(1.0, 0.27, 0.23) : k > 31.5 ? vec3(1.0, 0.74, 0.24) : WH;
        B = mix(B, mc * mix(0.55, 1.0, mj), line((V - k / 40.0) * 4.6077 * d, mix(0.9, 1.7, mj)) * sat(256.0 - d) * sat(d - mix(249.0, 240.0, mj)) * step(-0.01, V) * step(V, 1.01) * show_);
        float n = clamp(floor(V * 8.0 + 0.5), 0.0, 8.0), na = radians(222.0 - 33.0 * n), nk = n > 6.5 ? 1.0 : 0.0;
        B = mix(B, nk > 0.5 ? vec3(1.0, 0.27, 0.23) : mix(GREY, WH, sat(1.4 - abs(n * 0.125 - rp) * 10.0)), num(q - vec2(cos(na), -sin(na)) * 215.0, n, 2.0, 0.95) * show_);
        float qn = (V - rp) * 4.6077 * d, wn = 4.6 * clamp((d - 150.0) / 150.0, 0.25, 1.0), up = min(1.0, rev * 8.0);
        B += N * exp(-abs(qn) / 11.0) * sat((d - 150.0) / 60.0) * exp(-max(d - 302.0, 0.0) / 9.0) * 0.6 * up;
        B = mix(B, vec3(1.0, 0.98, 0.955), sat(wn - abs(qn) + 0.5) * sat(d - 168.0) * sat(305.0 - d) * up);
        float dy = q.y - 100.0; B += T * exp(-sq(q.x / 170.0)) * (dy > 0.0 ? exp(-dy / 26.0) : exp(dy / 12.0)) * 0.18 * info;
        B = mix(B, vec3(0.93, 0.94, 0.97) * (1.0 - abs(q.x) / 210.0), line(dy, 0.6) * step(abs(q.x), 150.0) * info);
    }
    lights(x, y, lt, fl, smoothstep(0.5, 1.2, t) * (1.0 - mp), B, a);
    mark(p - mix(vec2(960.0, 624.0), vec2(352.0, 560.0), mp), mix(19.0, 17.0, mp), BAR, WH, hi, B, a);
    show(B, a);
}
`;

// Classic: round dials in polished rings, after BMW's instruments of the nineties; the lamp behind them in any colour.
const CLASSIC = HEAD + `uniform sampler2D u_face;
void needle(vec2 q, float v, float len, float w, float hub, bool small, vec3 L, inout vec3 B) {
    float an = radians(small ? 205.0 - 230.0 * v : 225.0 - 270.0 * v); vec2 u = vec2(cos(an), -sin(an));
    vec2 s = q - vec2(6.0, 11.0) * w / 6.4; float al = dot(s, u), ac = dot(s, vec2(-u.y, u.x)), hw = w * (1.0 - 0.62 * sat(al / len));
    B *= 1.0 - 0.7 * sat((hw + 6.0 - abs(ac)) / 12.0) * sat((al + len * 0.2) / 10.0) * sat((len - al) / 10.0);
    al = dot(q, u); ac = dot(q, vec2(-u.y, u.x)); hw = w * (1.0 - 0.62 * sat(al / len));
    float in_ = sat(al + len * 0.22) * sat(len - al); B += L * exp(-max(abs(ac) - hw, 0.0) / (w * 1.6)) * 0.30 * in_;
    B = mix(B, (ac < 0.0 ? L : L * 0.80) + (vec3(1.0) - L) * 0.55 * exp(-sq(ac / 1.1)), sat(hw - abs(ac) + 0.5) * in_);
    float d = length(q), tt = d / hub, la = atan(-q.y, q.x);
    B *= 1.0 - 0.55 * sq(sat(1.0 - (length(q - vec2(3.0, 7.0)) - hub) / 14.0)) * step(hub, d);
    float cap = tt > 0.86 ? 0.12 + 0.37 * sq(sat(sin(la - 0.4))) : 0.067 + 0.118 * sat(sin(la + 0.3) * tt);
    B = mix(B, vec3(cap, cap * 1.02, cap * 1.07), sat(hub - d + 0.5));
}
` + MAIN + `
    vec3 L = mix(O, RED, min(1.0, fl * 3.0)), IV = mix(vec3(1.0, 0.94, 0.82), mix(O, vec3(1.0), 0.45), 0.55 - 0.55 * white);
    B = vec3(1.0, 1.02, 1.08) * ((15.0 - 9.0 * min(1.2, length((p - vec2(960.0, 250.0)) / vec2(1100.0, 520.0)))) + (carbon(p) - 0.6) * 3.2) / 255.0 * smoothstep(0.0, 0.5, t);
    vec2 c = vec2(mix(652.0, 268.0, mp), mix(316.0, 330.0, mp)), q = vec2(x, y); float k = mix(1.0, 0.86, mp), lamp = smoothstep(0.7, 1.5, t);
    if (mp > 0.0) { float w = sat((length(q - c) / k - 262.0) / 110.0) * smoothstep(300.0, 520.0, x) * (1.0 - 0.95 * smoothstep(540.0, 606.0, y)) * (0.25 + 0.75 * smoothstep(20.0, 120.0, y)); a = 1.0 - w * mp * window(p); }
    // the two small dials: fuel, oil
    vec2 s = q - vec2(216.0, 430.0); float sd = length(s), sa = sat(1.0 - mp * 2.5);
    if (sd < 178.0 && sa > 0.0) {
        float f = texture2D(u_face, vec2(596.0 + 180.0 + s.x, 180.0 + s.y) / vec2(956.0, 596.0)).r; B = mix(B, f * f * vec3(0.95, 0.985, 1.06), smoothstep(178.0, 160.0, sd) * sa * smoothstep(0.2, 0.9, t));
        float V = (205.0 - degrees(atan(-s.y, R ? -s.x : s.x))) / 230.0; if (V > 1.3) V -= 360.0 / 230.0;
        float n = floor(V * 8.0 + 0.5), mj = mod(n, 4.0) < 0.5 ? 1.0 : 0.0;
        B += L * exp(-sq((sd - 96.0) / 26.0)) * 0.10 * lamp * sa * step(sd, 128.0);
        B = mix(B, RED, line(sd - 101.5, 3.5) * (R ? step(0.86, V) : step(V, 0.12)) * step(0.0, V) * step(V, 1.0) * sa * lamp);
        B = mix(B, IV, line((V - n / 8.0) * 4.014 * sd, mix(0.9, 2.0, mj)) * sat(105.5 - sd) * sat(sd - mix(95.0, 86.0, mj)) * step(-0.02, V) * step(V, 1.02) * lamp * sa);
        if (sd < 130.0) { vec3 D = B; needle(R ? vec2(-s.x, s.y) : s, max((R ? u_b.z : u_b.y) * live, sweep), 93.0, 4.6, 19.0, true, L, D); B = mix(B, D, sa); }
    }
    // the two big ones: speed, revs
    vec2 e = (p - vec2(R ? 1920.0 - c.x : c.x, c.y)) / k; float d = length(e);
    if (d < 296.0) {
        float f = texture2D(u_face, vec2(298.0 + (R ? -e.x : e.x), 298.0 + e.y) / vec2(956.0, 596.0)).r, m = smoothstep(296.0, 276.0, d);
        B = mix(B, f * f * vec3(0.95, 0.985, 1.06), m * smoothstep(0.2, 0.9, t)); a = max(a, sat(254.0 - d));
        float v = R ? rp : sp, V = (225.0 - degrees(atan(-e.y, e.x))) / 270.0; if (V > 1.17) V -= 360.0 / 270.0;
        // the lamp's light on the face behind the figures, stronger round the needle
        B += L * exp(-sq((d - 172.0) / 42.0)) * (0.055 + 0.10 * exp(-abs(V - v) / 0.10)) * lamp * step(d, 234.0) * (1.0 + 2.0 * fl);
        float w = R ? 40.0 : 32.0, n = floor(V * w + 0.5), st = R ? 5.0 : 4.0, mj = mod(n, st) < 0.5 ? 1.0 : 0.0, hf = !R && mod(n, 2.0) < 0.5 ? 1.0 : 0.0;
        float in_ = step(-0.01, V) * step(V, 1.01) * lamp * sat((rev - V) * 14.0);
        if (R) B = mix(B, V > 0.875 ? RED : AMB, line(d - 220.0, 5.0) * step(0.8125, V) * step(V, 1.0) * lamp);
        float mk = line((V - n / w) * 4.7124 * d, mj > 0.5 ? 2.5 : hf > 0.5 ? 1.3 : 0.9) * sat(225.5 - d) * sat(d - (mj > 0.5 ? 198.0 : hf > 0.5 ? 208.0 : 213.0)) * in_;
        n = clamp(floor(V * 8.0 + 0.5), 0.0, 8.0); float na = radians(225.0 - 33.75 * n), ink = num(e - vec2(cos(na), -sin(na)) * (R ? 165.0 : 168.0), n, R ? 2.0 : u_c.w, R ? 1.0 : 0.86) * lamp * sat((rev - n * 0.125) * 8.0);
        B = mix(B, IV, max(mk, ink));
        if (!R) mark(e - vec2(0.0, 112.0), 22.0, BAR, IV, lamp, B, a);
        if (d < 240.0) needle(e, v, 210.0, 6.4, 30.0, false, L, B);
        // glass over it: one soft reflection
        B += vec3(0.050, 0.053, 0.058) * sat((232.0 - d) / 3.0) * sat((length(e - vec2(R ? -40.0 : 40.0, 250.0)) - 330.0) / 26.0) * sat(-e.y / 230.0);
    }
    // the lit panel's glass
    vec2 b = abs(p - vec2(960.0, 653.0)) - vec2(412.0, 41.0) + 9.0; float bd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 9.0;
    if (bd < 1.0) { float o = sat(0.5 - bd), i = sat(-2.5 - bd); B = mix(B, vec3(0.18, 0.196, 0.227), o); B = mix(B, vec3(0.012), sat(-0.5 - bd)); B = mix(B, L * (0.075 - 0.02 * step(2.0, mod(y, 3.0))), i * lamp); a = max(a, o); }
    lights(x, y, lt, fl, smoothstep(0.5, 1.2, t), B, a);
    show(B, a);
}
`;

// Curve: two long blades of light at the edges and a road at night between them; with the map the road makes way.
const CURVE = HEAD + `uniform vec2 u_np[9];
` + MAIN + `
    float v = R ? rp : sp, yy = clamp(y, 60.0, 660.0) - 352.0, g = sqrt(1.0 - sq(yy / 530.0)), sl = yy / 280900.0 * 846.0 / max(g, 0.2);
    float d = (x - 960.0 + 846.0 * g) / sqrt(1.0 + sl * sl), V = (604.0 - y) / 484.0, show_ = sat(484.0 * V + 2.5) * sat(484.0 * (1.0 - V) + 2.5) * sat((rev - V) * 14.0);
    vec3 N = mix(O, RED, min(1.0, fl * 3.0)), Z = R && V > 0.875 ? RED : N;
    if (mp > 0.0) { float w = smoothstep(610.0, 740.0, x) * (1.0 - 0.9 * smoothstep(560.0, 650.0, y)) * (0.25 + 0.75 * smoothstep(20.0, 120.0, y)); a = 1.0 - w * mp * window(p); }
    // the road: asphalt under the lights, marks running towards you
    float rd = (1.0 - mp) * info, f = (y - 336.0) / 310.0;
    if (rd > 0.0) {
        float hx = (p.x - 960.0) / 330.0; B += T * (exp(-abs(y - 336.0) / 7.0) * exp(-hx * hx) * 0.32 + step(y, 336.0) * exp(-(336.0 - y) / 60.0) * exp(-sq((p.x - 960.0) / 300.0)) * 0.11) * rd;
        if (f > 0.0 && f < 1.03) {
            float hw = 20.0 + 500.0 * f, uu = (p.x - 960.0) / hw, fd = sat((655.0 - y) / 90.0) * rd, ax = abs(p.x - 960.0);
            B += vec3(0.9, 0.97, 1.1) * step(abs(uu), 1.0) * f * (0.040 + 0.030 * exp(-sq(uu / 0.35))) * fd;
            B += T * step(abs(uu), 0.97) * f * 0.05 * fd;
            B += WH * 0.82 * sat(0.012 * hw - abs(ax - 0.97 * hw) + 0.6) * clamp(f * 1.5, 0.1, 1.0) * fd + T * exp(-abs(ax - 0.97 * hw) / (3.0 + 14.0 * f)) * f * 0.14 * fd;
            float dash = step(fract(1.15 / max(f, 0.015) + u_c.z), 0.45);
            B += WH * 0.78 * sat(0.009 * hw - abs(ax - 0.33 * hw) + 0.6) * dash * clamp(f * 1.7, 0.15, 1.0) * fd;
        }
    }
    if (show_ > 0.0 && d > -110.0 && d < 90.0) {
        float near = exp(-abs(V - v) / 0.2), on = step(V, v), tail = pow(sat(1.0 - (v - V) / 0.75), 1.4), U = d / 46.0, body = sat(d - 4.0) * sat(46.0 - d) * show_;
        float prof = 0.30 + 0.70 * pow(sat(1.0 - U), 1.3) + 0.45 * exp(-sq((U - 0.82) / 0.08));
        vec3 C = on > 0.5 ? (vec3(0.90, 0.96, 1.05) * (0.043 + 0.194 * tail) * (1.0 + 0.03 * sin(y * 1.5708)) + N * tail * 0.62) * prof
            : (0.047 + 0.063 * exp(-sq((U - 0.84) / 0.10)) + 0.035 * (1.0 - U)) * vec3(0.86, 0.95, 1.2) + (R && V > 0.875 ? RED * (1.0 - U) * 0.42 : vec3(0.0));
        B = B * (1.0 - body) + C * body;
        B += Z * exp(min(0.0, d) / (24.0 + 10.0 * fl)) * step(d, 0.0) * sat((d + 110.0) / 70.0) * mix(0.35, 1.0, max(on, fl)) * (0.5 + 0.5 * near) * show_ * (0.36 + 0.4 * fl);
        B = mix(B, Z * mix(0.5, 1.0, on) * (0.6 + 0.4 * near) + (vec3(1.0) - Z) * 0.35 * near * exp(-sq((d - 1.2) / 1.1)), line(d - 1.2, 3.0) * show_);
        B += vec3(0.47, 0.51, 0.57) * line(d - 46.0, 0.9) * (0.4 + 0.6 * near) * show_;
        float k = floor(V * 32.0 + 0.5), m4 = mod(k, 4.0), h2 = mod(k, 2.0);
        B = mix(B, R && k > 27.5 ? vec3(1.0, 0.35, 0.31) : m4 < 0.5 ? vec3(1.0) : h2 < 0.5 ? vec3(0.85) : vec3(0.55), line((V - k / 32.0) * 484.0, m4 < 0.5 ? 1.8 : h2 < 0.5 ? 1.2 : 0.8) * sat(d - 6.5) * sat((m4 < 0.5 ? 31.0 : h2 < 0.5 ? 21.0 : 15.0) - d) * show_);
        float qn = (V - v) * 484.0, up = min(1.0, rev * 8.0), o = max(max(-d - 8.0, d - 46.0), 0.0);
        B += N * (exp(-abs(qn) / 13.0) * 0.55 + exp(-abs(qn) / 44.0) * 0.18) * exp(-o / 16.0) * up;
        B = mix(B, mix(N, vec3(1.0), 0.68), sat(5.0 - abs(qn)) * sat(d + 9.0) * sat(52.0 - d) * up);
    }
    if (d > 40.0 && d < 190.0) for (int i = 0; i < 9; i++) {
        float n = float(i), nf = n * 0.125; vec2 c = u_np[i]; c.x -= R ? 26.0 : 0.0;
        B = mix(B, R && i > 6 ? vec3(1.0, 0.31, 0.27) : mix(GREY, WH, sat(1.4 - abs(nf - v) * 10.0)), num(vec2(p.x - (R ? 1920.0 - c.x : c.x), y - c.y), n, R ? 2.0 : u_c.w, R ? 0.88 : 0.76) * sat((rev - nf) * 8.0));
    }
    // fuel and oil under the figures
    if (y > 492.0 && y < 516.0 && x > 330.0 && x < 580.0) {
        float bx = p.x - (R ? 1356.0 : 340.0) + (y - 502.0) * 0.66 - 4.0, vv = R ? u_b.z : u_b.y; vec3 c = !R && vv < 0.12 ? RED : O;
        B = mix(B, bx < 224.0 * vv ? c : vec3(0.18, 0.20, 0.25), sat(bx + 0.5) * sat(224.5 - bx) * line(y - 505.0, 3.0) * info);
        B = mix(B, WH, line(bx - 224.0 * vv, 2.4) * line(y - 505.0, 6.0) * info);
    }
    lights(x, y, lt, fl, smoothstep(0.5, 1.2, t), B, a);
    mark(p - vec2(960.0, mix(160.0, 76.0, mp)), mix(40.0, 25.0, mp), BAR, WH, hi, B, a);
    show(B, a);
}
`;
/* ---- Toolkit: a milled tray of instruments, modelled in 3D and rendered in pieces (tools/art/hazway_toolkit.py). The same uniforms, and
 *   u_c    fuel 0..1, over the rev lights: 0 the theme's colour .. 1 red (the shift), the scales' red zone from (0..1), -
 *   u_d    the ball (g to the right, g down), boost 0..1 of its glass, how far the front wheels are turned (radians, near edge to the right)
 *   u_ph   how far the tyres have rolled, in pitches of tread
 * The light is added up linear and only then taken to the screen, as the render was. ---- */
const TOOLKIT = HEAD.replace('uniform sampler2D u_num;', 'uniform sampler2D u_tray;\nuniform sampler2D u_acc;\nuniform sampler2D u_parts;\nuniform vec4 u_d;\nuniform vec3 u_ph;')
    .replace(/\/\/ a numeral of the scales[\s\S]*?(?=\/\/ the badge's stripe)/, '').replace(/\/\/ the shift lights, from the outside in[\s\S]*?(?=void show)/, '').replace(/void show[\s\S]*?(?=float window)/, '') + `
float part(vec2 q) { float v = texture2D(u_parts, q / vec2(704.0, 532.0)).r; return v * v; }
// one tyre: c its middle (px), k how the view leans there (across, up), st its steering; the light on it, or -1 beside it
float tyre(vec2 p, vec2 c, vec2 k, float st, float inside) {
    vec2 u = vec2(p.x - c.x, c.y - p.y) / 98.0;
    if (abs(u.x) > 0.52 || abs(u.y) > 0.76) return -1.0;
    float t = -sqrt(max(0.497 - u.y * u.y, 0.0)), z = u.y + k.y * t, h = 0.497 - z * z;
    if (h < 0.0) return -1.0;
    t = -sqrt(h); if (inside < 0.5 && t > -0.47) return -1.0;   // behind the metal
    float sn = sin(st), cs = cos(st), y = (t + u.x * sn) / (cs - k.x * sn), q = u.x * cs + y * (k.x * cs + sn), aq = abs(q);
    if (aq > 0.315) {                                // past the tread: the side wall, where it can be seen
        float ed = 0.315 * sign(q), ys = (ed - u.x * cs) / (k.x * cs + sn), ts = -u.x * sn + ys * (cs - k.x * sn);
        return inside > 0.5 && ts * ts + z * z < 0.47 ? 0.0035 : -1.0;
    }
    float f = fract((atan(-z, -t) - 1.05 * aq) / 0.448799 + u_ph.x);
    float tr = part(vec2(512.5 + min(aq / 0.30, 1.0) * 62.0, 386.0 + f * 64.0)) * 1.6;
    float dr = part(vec2(512.0, 186.0) + (p - vec2(1420.0, 205.0)) * 0.5) * 0.5;
    float far = smoothstep(0.30, 0.06, -t);          // where the tread turns away it blurs into one tone
    return 1.75 * dr * mix(tr, 0.62, far) * smoothstep(0.320, 0.290, aq) + 0.004;
}
` + MAIN + `
    // yellow as paint and as light is warmer than the screen's own; reds keep their colour by being lit less hard
    float ye = sat((O.r + O.g - 1.7 - 3.0 * O.b) * 6.0); vec3 L = vec3(0.0), C = O * O * O * vec3(1.0, 1.0 - 0.16 * ye, 1.0), PT = C * vec3(0.95, 1.0 - 0.20 * ye, 1.0), RL = vec3(1.0, 0.012, 0.02), Z = mix(RL, vec3(0.85, 0.93, 1.0), step(0.55, C.r) * step(C.g + C.b, 0.25));
    vec2 q = (p - vec2(108.0, 88.0)) / vec2(1704.0, 552.0);
    float wake = smoothstep(0.0, 0.7, t);
    if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
        float n = texture2D(u_tray, q).r, c = texture2D(u_acc, q).r; n = n * n * 1.5; c = c * c * 2.0;
        vec3 M = PT;
        if (p.y < 214.0 && p.x > 255.0 && p.x < 1665.0 && p.y > 122.0) {
            // the rev lights, thirty-two of 250 rpm each; the last four in red
            float k = (p.x - 324.08) / 41.027, i = clamp(floor(k + 0.5), 0.0, 31.0), on = sat(rp * 32.0 - i);
            float fr = step(0.01, fl); M = mix(i > 27.5 ? Z : C, RL, fr); float w = mix(0.42, 0.92, smoothstep(0.2, 0.7, dot(M, vec3(0.21, 0.72, 0.07))));
            if (p.y < 203.0) L += M * part(p - (p.x < 960.0 ? vec2(260.0, 118.0) : vec2(958.0, 26.0))) * 8.0 * max(on, fl) * w; M = mix(i > 27.5 ? Z : PT, RL, fr);
        }
        L += M * c;
        if (p.x < 500.0) {
            // the dish: two rings, and the ball with its shade
            vec2 a1 = (p - vec2(345.5, 393.9)) / vec2(41.1, 40.7), a2 = (p - vec2(342.5, 395.6)) / vec2(83.6, 82.8);
            float rg = max(line((length(a1) - 1.0) * 41.0, 0.9), line((length(a2) - 1.0) * 83.0, 0.9));
            L += PT * rg * (0.42 + 0.8 * n); n *= 1.0 - 0.8 * rg;
            vec2 b = p - vec2(341.0 + 83.3 * u_d.x, 397.0 + 86.5 * u_d.y); float r = length(b);
            if (r < 78.0) {
                float v = texture2D(u_parts, (b + vec2(431.0, 314.0)) / vec2(704.0, 532.0)).r, in_ = sat(26.5 - r);
                n = mix(n * v * 2.0, v * v * 1.5, in_); L *= 1.0 - in_;
                if (r > 25.5 && r < 27.5) n = min(n, 0.05);
            }
        } else if (p.x > 514.0 && p.x < 627.0 && p.y > 220.0 && p.y < 558.0) {
            // boost: the colour up to the plunger, the plunger, above it its rod
            float lv = 511.5 - 228.5 * max(u_d.z, 0.35 * sweep); vec2 g = p - vec2(513.0, 34.0);
            if (p.y > lv) { n = part(g) * 1.5; L = C * part(g + vec2(117.0, 0.0)) * 2.0; }
            float yy = p.y - lv + 397.3;
            if (yy > 360.0 && p.y < lv && abs(p.x - 573.0) < 38.0) n = part(vec2(351.0 + p.x - 513.0, 186.0 + yy - 358.0)) * 1.5;
        } else if (p.x > 1280.0 && p.x < 1392.0 && p.y > 220.0 && p.y < 512.0) {
            float lv = 511.5 - 228.5 * u_c.x * live; vec3 petrol = u_c.x < 0.12 ? vec3(1.0, 0.03, 0.02) : vec3(1.0, 0.40, 0.030);
            float v = part(p - vec2(1044.0, 34.0)) * 1.5 * step(272.0, p.y);
            float e = (p.x - 1335.0) / 34.0, top = lv + 4.0 * sqrt(max(1.0 - e * e, 0.0));
            if (p.y > lv - 1.0) L += petrol * v * (1.0 + 0.6 * step(p.y, top) * step(abs(e), 1.0));
        } else if (p.x > 1425.0) {
            if (p.y < 224.0) { float d7 = step(p.x, 1470.0) + step(1600.0, p.x) * step(p.x, 1634.0); if (d7 > 0.0 && p.y > 202.0) { float ink = smoothstep(0.22, 0.6, n); L += Z * ink; n *= 1.0 - ink; } }
            // the tyres, in wells darkened by them
            vec2 w = vec2(p.x > 1600.0 ? 1.0 : 0.0, p.y > 390.0 ? 1.0 : 0.0), m = vec2(mix(1481.7, 1712.4, w.x), mix(302.0, 480.1, w.y)); m.x += w.y * mix(-3.4, -5.0, w.x) + 1.8;
            vec2 e = abs(p - vec2(mix(1493.0, 1727.5, w.x) - w.y * mix(6.0, 9.5, w.x), mix(306.0, 487.0, w.y))) - vec2(46.5, 78.5); float o = max(e.x, e.y); n *= mix(0.12, 1.0, sat(o / 5.0 + 0.6));
            float v = tyre(p, m, vec2(mix(0.195, 0.281, w.x), mix(-0.105, -0.172, w.y)), w.y > 0.5 ? 0.0 : u_d.w, step(o, 0.0));
            if (v >= 0.0) { n = v; L = vec3(0.0); }
        }
        L += vec3(0.985, 0.998, 1.03) * n;
    }
    // the map in the tray's middle: the opening's milled edge, and a bar along its foot for the speed and gear
    if (mp > 0.0) {
        vec2 h = abs(p - vec2(965.0, 429.0)) - vec2(463.0, 195.0); float d = max(max(h.x, h.y), (h.x + h.y + 22.0) * 0.7071);
        float in_ = sat(0.5 - d) * mp, bar = sat(p.y - 556.0) * sat(290.0 - abs(p.x - 965.0) + (p.y - 624.0) * 0.6);
        L = mix(L, vec3(0.004), in_); L += vec3(0.75) * line(d + 1.0, 1.4) * mp * (p.y < 429.0 ? 0.5 : 1.0);
        a = 1.0 - in_ * (1.0 - bar * 0.92) * window(p) * sat(-d - 2.0);
        L = mix(L, C * 0.9, line(p.y - 556.0, 1.2) * sat(250.0 - abs(p.x - 965.0)) * mp);
    }
    // to the screen: straight to 0.7, then rolling off; very bright light goes towards white
    L *= wake * u_a.w; float pk = max(L.r, max(L.g, L.b)); L += (pk - L) * clamp((pk - 2.2) / 14.0, 0.0, 0.75);
    L = mix(L, 0.7 + 0.3 * (1.0 - exp(-(L - 0.7) / 0.45)), step(0.7, L)); B = pow(max(L, 0.0), vec3(0.4545));
    vec2 e = p - vec2(960.0, 58.0); emblem(e, O, hi, B, a);
    a = max(a, 0.0); gl_FragColor = vec4(min(B, 1.0), a);
}
`;
module.exports = { hzm: HZM, hzm_neon: NEON, hzm_gt: GT, hzm_classic: CLASSIC, hzm_curve: CURVE, hzm_toolkit: TOOLKIT };
