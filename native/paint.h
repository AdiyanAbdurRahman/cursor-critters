// The ink-and-paint look of src/lib/shaders.js, four samples of one pixel at a time.
#pragma once
#include "pet.h"
static const V3 INK = {43 / 255.f, 26 / 255.f, 46 / 255.f};
struct Look { bool fine; int kind; V3 a, b, c, eye; float pat, boil, open, lookX, lookY, mouth; bool happy; V3 hc, hr; };
// how fast d changes across the pixel: the samples sit on a tilted square, sample 0 next to 1 and 2
static __forceinline F4 fw(F4 d) { F4 o = _mm_shuffle_ps(d.v, d.v, 0), p = _mm_shuffle_ps(d.v, d.v, 0x55), q = _mm_shuffle_ps(d.v, d.v, 0xAA); return fabs4(p - o) + fabs4(q - o); }
static __forceinline F4 aa(F4 d) { F4 w = fw(d) * .75f + 1e-5f, t = clamp4(F4(.5f) - d / (w * 2.f)); return t * t * (F4(3.f) - t * 2.f); }
static __forceinline F4 ell(F4 x, F4 y, float rx, F4 ry) { return (len2(x * (1 / rx), y / ry) - 1.f) * fmin(F4(rx), ry); }
static __forceinline F4 arc(F4 x, F4 y, float w, float c, float t) { F4 q = clamp4(x, -w, w); return len2(x - q, y - (q * q - w * w) * c) - t; }
static __forceinline F4 blob(F4 x, F4 y, F4 z, float a, float b, float c) { return len3(x * (1 / a), y * (1 / b), z * (1 / c)) - 1.f; }

static C4 eyes(const Look &L, C4 col, F4 ax, F4 ay, float tx, float ty, float rx, float ry, float big) {
  F4 s = sel(ax < 0.f, -1.f, 1.f), ex = (fabs4(ax) - tx) * cos4(ay), ey = ay - ty; C4 ink(INK);
  if (L.open < .22f || L.happy) return mix(col, ink, aa(arc(ex, ey + (L.happy ? .03f : .05f), rx * .85f, L.happy ? -3.8f : 3.2f, .026f)));
  float qx = rx * (1 + .1f * (1 - L.open)), qy = ry * L.open, k = ry / .2f; col = mix(col, ink, aa(ell(ex, ey, qx + .03f, qy + .03f))); F4 in = aa(ell(ex, ey, qx, qy));
  C4 e(L.eye), c = mix(e, e * F4(.62f), smooth(-.05f, .18f, ey)); c = mix(c, ink, aa(ell(ex - s * (L.lookX * .045f), ey - L.lookY * .04f, rx * big, ry * big * 1.05f)));
  C4 w(1.f, 1.f, 1.f); c = mix(c, w, aa(ell(ex * s + .055f * k - L.lookX * .02f, ey - .075f * k - L.lookY * .02f, .052f * k, .062f * k))); c = mix(c, w, aa(ell(ex * s - .055f * k, ey + .085f * k, .026f * k, .026f * k)));
  return mix(col, c, in);
}
static C4 cat(const Look &L, F4 x, F4 y, F4 z, F4 r0, F4 tl, F4 er, F4 lg, F4 vnz) {
  F4 hd = r0 + er, ux = (x - L.hc.x) * (1 / L.hr.x), uy = (y - L.hc.y) * (1 / L.hr.y), uz = (z - L.hc.z) * (1 / L.hr.z), il = F4(1.f) / len3(ux, uy, uz); ux = ux * il; uy = uy * il; uz = uz * il;
  F4 a = atan4(ux, uz), b = asin4(clamp4(uy, -1.f, 1.f)), n = (int)L.pat && (int)L.pat != 5 ? F4(noise(x * 5.f, y * 5.f, z * 5.f) - .5f) : F4(0.f), n2 = (int)L.pat == 1 || (int)L.pat == 3 ? F4(noise(x * 2.6f + 4.f, y * 2.6f + 4.f, z * 2.6f + 4.f) - .5f) : F4(0.f), ax = fabs4(x), aa1 = fabs4(a);
  C4 c(L.a), B(L.b), W(L.c), ink(INK); F4 H = hd > .5f, nH = hd < .5f, T0 = nH & (tl < .05f); int p = (int)L.pat;
  if (p && p != 5) { c = mix(c, W, aa(blob(x, y - .3f, z - .12f, .33f, .36f, .62f) + n * .12f) & T0); c = mix(c, W, aa(fmin(ell(aa1 - .13f, b + .36f, .22f, .19f), ell(a, b + .5f, .24f, .22f))) & H & (er < .3f)); }
  if (p == 1) {
    F4 hh = H & (er < .45f), t = (tl > .03f), ntl = _mm_andnot_ps(hh.v, t.v), bd = _mm_andnot_ps((hh | t).v, _mm_castsi128_ps(_mm_set1_epi32(-1)));
    F4 st = fmin(ell(a, b - .86f, .06f, .33f), ell(aa1 - .27f + (b - .8f) * .12f, b - .82f, .055f, .22f)); st = fmin(st, fmin(ell(aa1 - 1.28f, b + .02f - (aa1 - 1.28f) * .35f, .24f, .055f), ell(aa1 - 1.3f, b + .27f - (aa1 - 1.3f) * .35f, .2f, .05f)));
    c = mix(c, B, aa(st + n * .03f) & hh); if (any(ntl)) { c = mix(c, B, aa((fabs4(fract(tl * 5.2f + .1f) - .5f) - .17f) * .3f + n * .02f) & ntl); c = mix(c, B, on(tl > .88f) & ntl); }
    if (any(bd)) c = mix(c, B, aa((fabs4(fract((z + .02f + ax * .12f + n2 * .05f) * 3.6f) - .5f) - .17f + smooth(.62f, .42f, y + n * .1f) * .5f) * .3f) & bd);
  } else if (p == 2) {
    c = mix(c, W, aa(ell(a, b - .05f, .09f, .42f)) & H & (er < .3f)); c = mix(c, W, on(y < n * .05f + .17f) & T0); c = mix(c, W, aa(blob(x, y - .72f, z - .62f, .27f, .36f, .3f) + n * .15f) & T0); c = mix(c, W, on(tl > .84f));
  } else if (p == 3) {
    F4 m1 = len3(x - .42f, y - 1.62f, z - .3f) - .42f + n2 * .22f, m2 = len3(x + .36f, y - .86f, z + .38f) - .34f + n2 * .2f, m3 = len3(x + .5f, y - 1.56f, z - .24f) - .4f + n2 * .22f, m4 = len3(x - .34f, y - .8f, z + .02f) - .24f + n2 * .2f, k = sel(H, b > -.32f, F4(1.f) > 0.f);
    c = mix(c, B, aa(fmin(m1, m2)) & k); c = mix(c, C4(INK * .6f + V3{.1f, .08f, .1f}), aa(fmin(m3, m4)) & k); F4 t = tl > .03f; C4 q = mix(C4(L.a), B, on(tl + n * .1f > .45f)); c = mix(c, q, on(t));
  } else if (p == 4) {
    c = mix(C4(L.a), B, aa(blob(x - L.hc.x, y - L.hc.y + .1f, z - L.hc.z - .5f, .5f, .42f, .42f) + n * .16f) & H); c = mix(c, B, on((er > .3f) | (tl > .03f) | (nH & (y < n * .08f + .26f))));
  } else if (p == 5) c = C4(L.a);
  F4 em = (er > .42f) & (uz > 0.f) & (vnz > -.2f) & (z > L.hc.z - .02f);
  if (any(em)) { F4 ex = ax - .4f, ey = y - 1.8f; c = mix(c, C4(1.f, .66f, .68f), aa(fmax(fabs4(ex) * 1.75f + ey * .8f - .13f, -ey - .17f)) & em); }
  F4 fm = H & (uz > 0.f);
  if (any(fm)) {
    C4 f = mix(c, mix(c, C4(1.f, .36f, .42f), .6f), aa(ell(aa1 - .8f, b + .29f, .14f, .08f))); f = eyes(L, f, a, b, .49f, .05f, .215f, .255f, .70f); F4 my = b + .21f;
    if (L.mouth > .1f) { F4 om = ell(a, my + .13f + .03f * L.mouth, .085f, .03f + .085f * L.mouth); f = mix(f, ink, aa(om - .02f)); f = mix(f, C4(.93f, .36f, .4f), aa(om)); }
    f = mix(f, ink, aa(fmin(arc(aa1 - .075f, my + .115f, .075f, 5.f, .018f), fmax(aa1 - .016f, fabs4(my + .06f) - .05f)))); F4 ns = ell(a, my, .07f, .046f); f = mix(f, ink, aa(ns - .018f)); f = mix(f, C4(1.f, .52f, .56f), aa(ns)); c = mix(c, f, on(fm));
  }
  F4 tm = (lg > .5f) & (y < .13f) & (z > sel(z > -.1f, .43f, -.29f)); if (any(tm)) c = mix(c, ink, (aa(fmax(fabs4(fabs4(ax - .23f) - .05f) - .012f, y - .1f)) * .9f) & tm);
  return c;
}
static C4 bird(const Look &L, bool duck, F4 x, F4 y, F4 z, F4 hd) {
  F4 ux = (x - L.hc.x) * (1 / L.hr.x), uy = (y - L.hc.y) * (1 / L.hr.y), uz = (z - L.hc.z) * (1 / L.hr.z), il = F4(1.f) / len3(ux, uy, uz); ux = ux * il; uy = uy * il; uz = uz * il;
  F4 a = atan4(ux, uz), b = asin4(clamp4(uy, -1.f, 1.f)), n = noise(x * 5.f, y * 5.f, z * 5.f) - .5f; C4 c(L.a), B(L.b), W(L.c); int p = (int)L.pat;
  if (duck) {
    F4 belly = aa(blob(x, y - .34f, z - .2f, .42f, .34f, .6f) + n * .1f); if (p < 2) c = mix(c, W, belly);
    if (p == 1) { F4 yy = y - z * .12f; c = mix(c, C4(lerp(L.a * .72f, {.42f, .2f, .16f}, .45f)), aa(blob(x, y - .72f, z - .42f, .44f, .36f, .36f) + n * .08f)); c = mix(c, C4(1.f, 1.f, 1.f), aa(n * .03f + .93f - yy)); c = mix(c, B, aa(n * .03f + 1.f - yy)); }
    if (p == 2) { F4 n2 = noise(x * 2.6f + 4.f, y * 2.6f + 4.f, z * 2.6f + 4.f) - .5f, m = fmin(len3(x - .28f, y - .92f, z + .32f) - .33f, len3(x + .38f, y - .62f, z - .02f) - .26f) + n2 * .2f; c = mix(c, B, aa(fmin(m, len3(x + .16f, y - 1.72f, z - .1f) - .3f + n2 * .16f))); }
    if (p == 3) { c = mix(c, B, aa(F4(.42f) - b + n * .12f) & (hd > .5f)); c = mix(c, B, aa(blob(x, y - .98f, z + .3f, .34f, .3f, .62f) + n * .14f) & (hd < .5f)); }
  } else {
    c = mix(c, W, aa(blob(x, y - .3f, z - .2f, .4f, .3f, .5f) + n * .1f));
    if (p == 1) { F4 gx = x * 5.2f, gy = y * 5.2f, gz = z * 5.2f, d = 9.f; for (int i = 0; i < 8; i++) { F4 kx = flr(gx - .5f) + (float)(i & 1), ky = flr(gy - .5f) + (float)((i >> 1) & 1), kz = flr(gz - .5f) + (float)(i >> 2), r = hash(kx, ky, kz); d = fmin(d, len3(gx - kx - .2f - r * .6f, gy - ky - .2f - hash(kx + 7.f, ky + 7.f, kz + 7.f) * .6f, gz - kz - .2f - hash(kx + 13.f, ky + 13.f, kz + 13.f) * .6f) - .17f - r * .17f); } F4 face = (hd > .5f) & (uz > .35f); c = mix(c, B, _mm_andnot_ps(face.v, aa(d * .2f).v)); }
    if (p == 2) { F4 yy = y - .92f - fabs4(sin4(atan4(x, z - .05f) * 5.f)) * .055f; c = mix(c, B, aa(-yy) & (y < 1.24f) & (hd < .6f)); }
    if (p == 3) { F4 r = y * 6.f, row = flr(r), an = atan4(x, z) * 3.2f + (row - flr(row * .5f) * 2.f) * .5f; c = mix(c, B, aa((fabs4(len2((fract(an) - .5f) * 1.05f, fract(r) - 1.f) - .78f) - .07f) * .12f) & (hd < .45f) & (y < 1.15f)); }
  }
  F4 fm = (hd > .4f) & (uz > 0.f);
  if (any(fm)) { C4 f = mix(c, mix(c, C4(1.f, .4f, .35f), .5f), aa(ell(fabs4(a) - (duck ? .86f : .92f), b + (duck ? .27f : .24f), duck ? .14f : .15f, duck ? .09f : .1f))); f = duck ? eyes(L, f, a, b, .6f, .12f, .165f, .215f, .8f) : eyes(L, f, a, b, .62f, .12f, .18f, .22f, .8f); c = mix(c, f, on(fm)); }
  return c;
}
static C4 thing(const Look &L, F4 x, F4 y, F4 z) {
  C4 a(L.a), b(L.b);
  if (L.kind == 4) { F4 wx = z + .2f, wy = y; F4 f = fmin(arc(wx + .02f, wy + .02f, .13f, -2.f, .014f), fmin(arc(wx + .16f, wy - .05f, .1f, -2.f, .013f), arc(wx + .13f, wy + .13f, .1f, -2.f, .013f))); return mix(a, C4(INK), aa(f) * .85f); }
  if (L.kind == 5) return mix(a, b, on(sin4(y * L.pat + x * 4.f) > 0.f));
  if (L.kind == 6) { F4 gx = fract(x * 7.f) - .5f, gy = fract(y * 7.f) - .5f, gz = fract(z * 7.f) - .5f; return mix(a, b, aa((len3(gx, gy, gz) - .26f) * .14f)); }
  if (L.kind == 7) { F4 r = y * 5.2f, row = flr(r); return mix(a, b, aa((fabs4(len2(fract(z * 2.6f + (row - flr(row * .5f) * 2.f) * .5f) - .5f, fract(r) * .9f - .95f) - .72f) - .085f) * .18f)); }
  if (L.kind == 8) { F4 an = atan4(x, z), w1 = fabs4(fract(an * 4.4f + y * 4.5f + noise(x * 3.f, y * 3.f, z * 3.f) * .7f) - .5f) - .13f, w2 = fabs4(fract(an * 3.7f - y * 5.5f + noise(x * 3.f + 7.f, y * 3.f + 7.f, z * 3.f + 7.f) * .7f) - .5f) - .09f; return mix(mix(a, b, aa(w1 * .2f) * .8f), mix(a, C4(1.f, 1.f, 1.f), .35f), aa(w2 * .2f) * .7f); }
  if (L.kind == 9) return mix(mix(a, b, aa((fabs4(fract(x * 2.6f + .5f) - .5f) - .035f) * .35f)), mix(a, b, .35f), aa((fabs4(fract(x * 7.f + noise(x * 6.f, y * 1.2f, z * 6.f) * 1.4f) - .5f) - .07f) * .14f) * .7f);
  return a;
}
// p: place on the resting body, n: which way it faces (camera space), r: body regions, wob: moving and bl: still texture, vx vy: place on screen
static C4 paint(const Look &L, const F4 p[3], const F4 n[3], const F4 r[4], F4 wob, F4 bl, F4 vx, F4 vy) {
  F4 x = p[0] * 4.f, y = p[1] * 4.f, z = p[2] * 4.f; float k = L.boil * 3;
  F4 qx = p[0], qy = p[1], qz = p[2]; if (L.fine) { /* smaller than a pixel otherwise */ qx = qx + (noise(x + k, y + k, z + k) - .5f) * .014f; qy = qy + (noise(x + 9.f + k, y + 9.f + k, z + 9.f + k) - .5f) * .014f; qz = qz + (noise(x + 19.f, y + 19.f, z + 19.f) - .5f) * .014f; }
  C4 base = L.kind == 1 ? cat(L, qx, qy, qz, r[0], r[1], r[2], r[3], n[2]) : L.kind == 2 || L.kind == 3 ? bird(L, L.kind == 2, qx, qy, qz, r[0]) : thing(L, qx, qy, qz);
  wob = (wob - .5f) * .16f; F4 il = F4(1.f) / (len3(n[0], n[1], n[2]) * 1.0024f + 1e-6f), l = (n[0] * -.36f + n[1] * .62f + n[2] * .70f) * il + wob;
  base = base * (on(bl > .5f) * .05f + .975f);
  C4 sh = base * C4(.74f, .66f, .80f); sh.b = sh.b + .012f; C4 col = mix(sh, base, aa((F4(.02f) - l) * .5f));
  F4 h = fract((vx * .9f + vy) * 9.f + wob * 1.2f), ht = aa((fabs4(h - .5f) - .11f) * .1f) * aa((l - .02f) * .4f) * aa((F4(-.32f) - l) * .4f); col = mix(col, sh * C4(.78f, .72f, .86f), ht * .75f);
  col = mix(col, sh * C4(.84f, .8f, .9f), aa((l + .55f) * .4f)); return mix(col, mix(base, C4(1.f, .99f, .94f), .34f), aa((wob * .3f + .93f - l) * .4f));
}
