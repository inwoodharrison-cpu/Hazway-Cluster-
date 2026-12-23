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
        float w = texture2D(u_wing, vec2(x - 100.0, y - 80.0) / vec2(480.0, 520.0)).r;
        B += (T * w * w + vec3(0.008, 0.009, 0.013) * step(0.02, w)) * side;
        if (!R && abs(x - 340.0) < 49.0 && abs(y - 338.0) < 99.0) {
            vec4 c = texture2D(u_sprite, vec2(260.0 + x - 290.0, y - 238.0) / vec2(360.0, 240.0));
            B = mix(B, c.rgb / max(c.a, 0.01), c.a * side);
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
        vec3 k = c.g < 0.17 ? (R ? vec3(0.22, 0.59, 1.0) : vec3(1.0, 0.18, 0.14)) : (R && c.g > 0.86 ? vec3(1.0, 0.18, 0.14) : vec3(0.94));
        vec3 D = vec3(0.77, 0.80, 0.86) * c.b * (0.08 + 0.62 * step(q, 1.0) * pow(sat(q), 1.6));
        D = mix(D, k, c.r);
        vec2 f = R ? u_ndl.zw : u_ndl.xy, n = normalize(vec2(255.0, 474.0) - f);
        float h, d = seg(vec2(x, y), f - n * 7.0, f + n * 74.0, h), w = mix(4.0, 1.4, h);
        D += vec3(1.0, 0.16, 0.08) * exp(-max(d - w, 0.0) / 5.0) * 0.4 * smoothstep(0.0, 0.05, h);
        D = mix(D, mix(vec3(1.0, 0.27, 0.17), vec3(1.0, 0.77, 0.7), line(d, 0.4)), sat(w - d + 0.5));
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
        float glow = sat((X + 140.0) / 90.0) * exp(min(0.0, X) / (22.0 + 12.0 * fl)) * step(X, 0.0) * lit * ends * (0.34 + 0.45 * fl);
        float U = X / W, body = sat(X - 4.0) * sat(W - X) * ends;
        // below the needle machined metal, above it dark glass with the heat of the needle in its grid
        float low = pow(sat(1.0 - (rp - s) / 0.70), 1.5);
        float metal = (0.106 + 0.62 * low) * (0.34 + 0.66 * pow(sat(1.0 - U), 1.5) + 0.42 * exp(-pow((U - 0.80) / 0.09, 2.0))) * (1.0 + 0.03 * sin(y * 1.5708));
        vec2 g = 3.5 - abs(mod(vec2(x, y), 7.0) - 3.5);
        float heat = pow(sat(1.0 - (s - rp) / 0.26), 1.7) * (0.3 + 0.7 * sat(min(g.x, g.y) - 0.5)) * (1.05 - 0.55 * U);
        vec3 glass = (0.051 + 0.059 * exp(-pow((U - 0.82) / 0.10, 2.0)) + 0.035 * (1.0 - U)) * vec3(0.86, 0.95, 1.25) + vec3(0.80, 0.08, 0.09) * heat;
        vec3 C = mix(glass, metal * (vec3(0.78, 0.815, 0.88) + E * 0.16), on);
        // the shift and red zones, the marks
        C = mix(C, s > 0.875 ? vec3(1.0, 0.165, 0.13) : vec3(1.0, 0.64, 0.08), line(X - 13.0, 3.0) * step(0.79, s));
        float k = floor(s * 16.0 + 0.5), odd = mod(k, 2.0), maj = 1.0 - min(1.0, mod(k, 4.0));
        float len = maj > 0.5 ? 0.50 : odd < 0.5 ? 0.30 : 0.17;
        C = mix(C, maj > 0.5 ? vec3(1.0) : odd < 0.5 ? vec3(0.85) : vec3(0.57), line((s - k / 16.0) * px, maj > 0.5 ? 2.0 : odd < 0.5 ? 1.4 : 0.9) * step(5.0, X) * sat(5.0 + W0 * len * (1.0 + 0.6 * pl) - X));
        B = B * (1.0 - body) + C * body + T * 0.0 + E * glow;
        a = mix(a, 1.0, body);
        float ie = line(X - W, 0.9) * ends; B += vec3(0.59, 0.63, 0.70) * (0.45 + 0.55 * near) * ie; a = max(a, ie);
        float ol = line(X - 1.2, 2.7 + 1.2 * fl) * ends;
        B = mix(B, E * min(1.0, 0.5 + 0.5 * lit) + (1.0 - E) * max(0.28 * near, 0.4 * fl) * exp(-pow((X - 1.2) / 1.1, 2.0)), ol); a = mix(a, 1.0, ol);
        // the needle
        float q = (rp - s) * px, out_ = max(max(-X - 8.0, X - W), 0.0), up_ = min(1.0, rev * 8.0);
        B += vec3(1.0, 0.13, 0.08) * (exp(-abs(q) / 15.0) * 0.62 + exp(-abs(q) / 46.0) * 0.22) * exp(-out_ / 16.0) * up_;
        float bar = sat(6.0 - abs(q)) * sat(X + 9.0) * sat(W - X + 5.0) * up_;
        B = mix(B, vec3(1.0, 0.17, 0.10) + vec3(0.0, 0.70, 0.72) * exp(-pow(q / 2.6, 2.0)), bar); a = mix(a, 1.0, bar);
    }
    // 0 2 4 6 8 on the inner side; the one by the needle is lit
    float n = floor(s * 4.0 + 0.5), nb = n < 0.5 ? 602.5 : n < 1.5 ? 477.75 : n < 2.5 ? 349.75 : n < 3.5 ? 229.75 : 118.0;
    float nx = n < 0.5 ? 675.7 : n < 1.5 ? 638.0 : n < 2.5 ? 610.8 : n < 3.5 ? 666.0 : 725.7;
    vec2 q = vec2(p.x - (R ? 1920.0 - nx + 278.0 * mp : nx - 278.0 * mp), y - ((nb - 360.0) * 1.1 + 357.0));
    if (abs(q.x) < 31.0 && abs(q.y) < 31.0) {
        float g = texture2D(u_num, (q + vec2(32.0 + 64.0 * n, 32.0)) / vec2(320.0, 64.0)).r * sat((rev - n * 0.25) * 8.0);
        B = mix(B, mix(vec3(0.67, 0.72, 0.79), vec3(1.0), sat(1.0 - abs(n * 0.25 - rp) / 0.14)), g); a = max(a, g);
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
    // the H
    vec2 e = p - mix(vec2(960.0, 136.0), vec2(960.0, 64.0), mp); float H = mix(46.0, 29.0, mp);
    if (abs(e.x) < H && abs(e.y) < H + 2.0 && t > 0.0) {
        float sx = e.x + e.y * 0.2, z = abs(e.y) - H, ha = smoothstep(0.05, 0.7, t);
        float bar = sat(H * 0.15 - abs(e.y + e.x * 0.166) + 0.5) * sat(H * 0.29 - abs(sx) + 0.5);
        float up1 = sat(H * 0.17 - abs(abs(sx) - H * 0.46) + 0.5) * sat(0.5 - z);
        B = mix(B, mix(vec3(1.0), vec3(0.69, 0.72, 0.78), pow(sat(e.y / H * 0.77 + 0.23), 1.3)), up1 * ha); B = mix(B, mix(O, BLUE, white), bar * ha); a = max(a, max(up1, bar) * ha);
    }
    // the rule under the gear, or with the map the plate under both
    float mx = abs(p.x - 960.0), c1 = info * sat(1.0 - mp * 2.0), c2 = info * sat(mp * 2.0 - 1.0);
    if (c1 > 0.0 && abs(y - 438.0) < 60.0 && mx < 400.0) {
        float dd = y - 438.0;
        B += T * 0.20 * exp(-pow(mx / 190.0, 2.0)) * (dd > 0.0 ? exp(-dd / 30.0) : exp(dd / 14.0)) * smoothstep(60.0, 30.0, abs(dd)) * c1;
        B = mix(B, vec3(0.93, 0.94, 0.97) * (1.0 - mx / 260.0), line(dd, 0.6) * step(mx, 182.0) * c1);
        float k = mx + dd; B = mix(B, O, sat(4.0 - abs(dd)) * max(sat(mx - 184.0) * sat(222.0 - k), sat(k - 228.0) * sat(235.0 - k)) * c1);
    }
    if (c2 > 0.0 && y > 552.0 && y < 664.0 && mx < 306.0) {
        float cut = (y - 560.0) * sat((602.0 - y) * 0.5), d = mx - (y < 602.0 ? 260.0 + (y - 560.0) : 302.0);
        float in_ = sat(0.5 - d) * sat(y - 559.5) * sat(662.5 - y) * c2;
        B = mix(B, vec3(0.027, 0.035, 0.05), in_ * 0.9); a = max(a, in_ * 0.9);
        float top = sat(y - 558.0) * sat(562.0 - y) * step(mx, 261.0), le = line(d * 0.707, 1.4) * step(560.0, y) * step(y, 602.0);
        float k = max(top * step(160.0, mx), le) * c2; B = mix(B, mix(vec3(0.29, 0.32, 0.38), O, step(160.0, mx)), max(k, top * c2)); a = max(a, max(k, top * c2));
    }
    // night: the picture darker, and as much black over the map
    float br = u_a.w; B = min(B, vec3(1.0)) * br; a = 1.0 - (1.0 - a) * mix(0.35, 1.0, br);
    a = max(a, max(B.r, max(B.g, B.b)));
    gl_FragColor = vec4(B / max(a, 0.001), a);
}
`;
module.exports = { hzm: HZM };
