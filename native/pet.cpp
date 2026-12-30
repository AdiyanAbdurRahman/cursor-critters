// Cursor Critters.exe: the pet on your desktop, the tray icon and the settings, as one small program. It has no browser
// engine and no graphics driver, so it needs under 1% of the memory. src/lib/bake.js prepares the models; behaviour
// follows src/lib/{follower,character,stage}.js, and the look follows src/lib/shaders.js (see paint.h).
// Build: npm run native
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <string.h>
#include <stdlib.h>
#include <ctype.h>
#include <algorithm>
#include <intrin.h>
#include "paint.h"
const float ELEV = 35 * PI / 180, SE = 0.573576436f, CE = 0.819152044f, MIDY = 0.95f, TAP_H = 0.35f;
enum { CAT, DUCK, CHICKEN };
enum { SKIN = 200, COLLAR, JAW, HOUSE };

#pragma pack(push, 1)
const int MAGIC = 0x35544550; struct Head { int magic, size, sp, bones, own, draws, start; V3 hc, hr, neck, beak; float front, lift, half, below; V3 rest[20]; };
struct Draw { int kind, attach, v, nv, i, nt, still; V3 a, b, c, eye; float pat, w; M rel; };
struct Vert { short p[3]; signed char n[3]; unsigned char blot, reg[4], bone[4], wt[4]; }; // things without bones store only p, n and blot
#pragma pack(pop)
struct SV { short x, y; unsigned short z; signed char n[2]; }; // a corner on screen, in 1/16 pixels
static const Head *H; static const Draw *D; static const unsigned char *DATA; static HANDLE file, mapping;
static bool isCat, isDuck; static float U, DPR; // pixels per world unit, screen scale
static const Vert &vert(const Draw &d, int i) { return *(const Vert *)(DATA + d.v + i * (d.attach == SKIN ? 22 : 10)); }
static V3 pos(const Vert &v) { return V3{(float)v.p[0], (float)v.p[1], (float)v.p[2]} * (1 / 8192.f); }

static float poly(const float *q, int n, float x, float y);
#include "app.h"

// ---- where it goes (follower.js) ----
enum Mode { FOLLOW, YAWN, RUN, EXIT, ENTER, ROUTINE, ASLEEP };
enum Act { NONE, AYAWN, KNEAD, PREEN, SCRATCH, WIGGLE, CIRCLE };
struct Ctl { float speed, turn; int rest; bool drag, hasTarget; V3 target; float lookY, lookP, lift; int act; float actP; float dx, dz; };
struct Habit { int k; float len; };
static const Habit ROUTINES[3][3] = {{{CIRCLE, 2.3f}, {KNEAD, 1.9f}}, {{CIRCLE, 1.5f}, {PREEN, 1.6f}, {WIGGLE, .9f}}, {{SCRATCH, 1.6f}, {CIRCLE, 1.5f}, {WIGGLE, .9f}}};
static struct { float x, y, h, vx, vz, idle, queue, held, mt, h0, hl, lx, ly, fx, fy, bx, by; int go, rest, step; Mode mode; bool drag, has, bed, grabbed, love, indoors, hasHl, hasFrom; } F;

// ---- how it stands (character.js) ----
enum { BODY, HEAD, CF0, CP0 = 6, EAR0 = 10, T0 = 12, NBONE = 20 }; enum { NECK = 2, TAIL, L0, L1, BP0, BP1, W0, W1 }; // bone order differs: see order()
struct Bone { V3 p; Q q; V3 s; };
struct Pose { float body[6], head[6], feet[12], tail[4], ear[2], wing[2]; };
static struct { Bone b[NBONE]; M w[NBONE]; float move, run, sit, sleep, drag, ph, t, blink, lag, hop, hopV, land, lookY, lookP, ft, fa, fw, sway, happy, lift, actE, open, mouth, boil, at; int fk, act, side; bool att, hit; V3 tgt, cp; Q cq; M root, spin, collar, jaw; float ink; int straw; } C;
static int order[NBONE]; // our bone number -> bone number in the file
struct Fx { int kind; float t, life, s, grow, rot, g; bool depth; V3 p, v; }; enum { STAR, HEART, ZED, PUFF, STRAW };
static Fx fx[24]; static int nfx; static float zT, dT;

static void blend(Pose &p, const Pose &q, float t) { if (t <= .0005f) return; float *a = (float *)&p; const float *b = (const float *)&q; for (int i = 0; i < (int)(sizeof(Pose) / 4); i++) a[i] = mixf(a[i], b[i], t); }
static void foot(float ph, float A, float lift, float &z, float &y) { ph -= floorf(ph); if (ph < .5f) { z = mixf(A, -A, ph * 2); y = 0; } else { z = mixf(-A, A, ss(0, 1, ph * 2 - 1)); y = lift * sinf((ph * 2 - 1) * PI); } }
static V3 R(int b) { return H->rest[order[b]]; }
static V3 bodyPoint(V3 rest) { return rot(C.b[BODY].q, rest - R(BODY)) + C.b[BODY].p; }
static void aim(int b, V3 from, V3 to, float ln) { V3 d = to - from; float L = maxf(len(d), 1e-3f), s = clampf(1 / sqrtf(L / ln), .86f, 1.1f); C.b[b] = {from, between({0, -1, 0}, d * (1 / L)), {s, L / ln, s}}; }
static void emit(int k, V3 p, V3 v, float life, float s, float rt, float grow = 0, float g = 0, bool depth = false) { if (nfx < 24) fx[nfx++] = {k, 0, life, s, grow, rt, g, depth, p, v}; }
static V3 toWorld(V3 p) { float c = cosf(F.h), s = sinf(F.h); return {p.x * c + p.z * s, p.y, -p.x * s + p.z * c}; }
static V3 up(float x, float y) { return {x, y * CE, -y * SE}; } // a direction on screen, in the world
static void hitAt(V3 q) { V3 p = toWorld(q); for (int i = 0; i < 3; i++) { float a = -.5f + i * .9f + rnd() * .4f; V3 u = up(cosf(a), sinf(a)); emit(STAR, p + u * .18f, u * 1.5f, .42f, .26f + rnd() * .12f, 4); } }
static void jump(float v) { if (C.hop <= .01f) C.hopV = v; }
static void placeCollar(float k) {
  V3 n = H->neck, a = bodyPoint(n), b = rot(C.b[HEAD].q, n - R(HEAD)) + C.b[HEAD].p; C.cp = lerp(a, b, k); C.cq = slerp(C.b[BODY].q, C.b[HEAD].q, k);
  if (!isCat) C.cq = slerp(C.cq, C.b[NECK].q, .6f);
}
static void poseCat(const Ctl &c, bool A) {
  float t = C.t, br = sinf(t * 2.1f), ph = C.ph, g = sinf(ph * 2 * PI), z, y; bool lick = false;
  Pose p = {{0, .008f * br, 0, 0, 0, .02f * sinf(t * 1.05f)}, {0, .014f * br, 0, 0, 0, 0}, {0}, {.42f, .26f, .12f * sinf(t * 1.3f), .22f * sinf(t * 1.3f - .8f)}, {0, 0}, {0, 0}};
  if (C.move > .001f) {
    float s2 = sinf(ph * 4 * PI); static const float o[4] = {0, .5f, .56f, .06f}, o2[4] = {0, .1f, .5f, .6f};
    Pose w = {{0, .02f * s2, 0, 0, .05f * g, .05f * g}, {0, .018f * sinf(ph * 4 * PI + 1), .02f, .04f * s2, 0, .03f * g}, {0}, {.75f, .2f, .2f * g, .14f * sinf(ph * 2 * PI - 1)}, {0, 0}, {0, 0}};
    Pose r = {{0, .06f + .075f * sinf(ph * 4 * PI + .6f), 0, .05f + .15f * g, 0, 0}, {0, .02f - .04f * s2, .08f, .1f - .07f * g, 0, 0}, {0}, {.1f + .18f * cosf(ph * 2 * PI), .06f, 0, .1f * g}, {-.45f, 0}, {0, 0}};
    for (int i = 0; i < 4; i++) { foot(ph + o[i], .17f, .13f, z, y); w.feet[i * 3 + 1] = y; w.feet[i * 3 + 2] = z; foot(ph + o2[i], .42f, .22f, z, y); r.feet[i * 3 + 1] = y; r.feet[i * 3 + 2] = z + (i < 2 ? .04f : -.02f); }
    blend(w, r, C.run); blend(p, w, C.move);
  }
  if (C.sit > .001f) blend(p, {{0, -.02f, -.06f, -.62f, 0, 0}, {0, .03f + .016f * br, -.06f, .06f, 0, .06f * sinf(t * .7f)}, {.06f, 0, -.02f, -.06f, 0, -.02f, -.12f, 0, .22f, .12f, 0, .22f}, {.34f, -.03f, .42f, .1f * sinf(t * 1.5f)}, {0, 0}, {0, 0}}, C.sit);
  if (C.sleep > .001f) { float b = sinf(t * 1.5f); blend(p, {{0, -.255f + .014f * b, 0, 0, .12f, .1f}, {.1f, -.43f + .02f * b, .13f, -.12f, .25f, -.14f}, {-.03f, -.01f, .33f, .06f, -.01f, .3f, -.12f, 0, .12f, .12f, 0, .12f}, {-.4f, .02f, .92f, .03f * b}, {-.12f, 0}, {0, 0}}, C.sleep); }
  if (C.fw > 0 && C.fk == 0) { float l = sinf(t * 9); Pose q = p; float h[6] = {.05f, p.head[1] - .05f, .02f, .3f + .07f * l, -.2f, .16f}, f[6] = {0, 0, 0, -.12f, .88f + .03f * l, .62f}; memcpy(q.head, h, 24); memcpy(q.feet, f, 24); blend(p, q, C.fw); lick = true; }
  float E = C.actE, d = C.drag;
  if (E > .01f && C.act == AYAWN) blend(p, {{0, -.07f, -.14f, .34f, 0, 0}, {0, .03f + .02f * sinf(t * 22), .04f, -.62f, 0, .05f}, {-.04f, 0, .36f, .04f, 0, .36f, 0, 0, -.06f, 0, 0, -.06f}, {1, .24f, 0, .16f * sinf(t * 5)}, {-.35f, 0}, {0, 0}}, E);
  if (E > .01f && C.act == KNEAD) { float a = sinf(t * 9); blend(p, {{.03f * a, -.03f, 0, .1f, .04f * a, .05f * a}, {0, -.06f, .04f, .2f, 0, .05f * a}, {.03f, maxf(0, a) * .17f, .16f, -.03f, maxf(0, -a) * .17f, .16f, 0, 0, .03f, 0, 0, .03f}, {.75f, .24f, .1f, .25f * sinf(t * 3)}, {p.ear[0], p.ear[1]}, {0, 0}}, E); }
  if (d > .001f) { float a = sinf(t * 13); Pose q = {{0, -.03f + p.body[1], -.12f, .1f, .09f * a, .05f * a}, {0, -.1f, .06f, .16f, -.05f * a, .06f * sinf(t * 7)}, {0}, {.95f, .2f, .3f * a, .2f * a}, {.12f, 0}, {0, 0}}; memcpy(q.feet, p.feet, sizeof q.feet); blend(p, q, d); }
  float *bb = p.body, reach = 0, strike = 0, lunge = 0; V3 T = C.tgt;
  if (A) {
    float a = C.at; strike = ss(.16f, .42f, a) * ss(1, .6f, a); reach = ss(0, .16f, a) * ss(1, .72f, a); lunge = clampf(T.z - 1.3f, -.35f, 1.7f) * strike;
    bb[3] -= .2f * reach; bb[1] += .05f * reach; bb[2] += lunge + .08f * strike; bb[4] += (C.side ? -1 : 1) * .16f * strike; p.head[3] += .12f * reach; p.ear[0] += .1f * reach; p.tail[0] += .2f * reach;
    if (a > .42f && !C.hit) { C.hit = true; hitAt(T); }
  }
  bb[5] -= C.lag * .035f * C.move; float breathe = 1 + .018f * (C.sleep > .5f ? sinf(t * 1.5f) : br);
  C.b[BODY] = {R(BODY) + V3{bb[0], bb[1], bb[2]}, yxz(bb[3], bb[4], bb[5]), {breathe, breathe, 1}}; float *h = p.head;
  C.b[HEAD] = {bodyPoint(R(HEAD)) + V3{h[0], h[1], h[2] + (d > .01f ? .1f * d : 0)}, yxz(h[3] - .13f * (1 - C.sleep) + C.lookP + bb[3] * .15f, h[4] + C.lookY + C.lag * .06f + bb[4] * .4f, h[5] + bb[5] * .4f - C.lag * .02f), {1, 1, 1}};
  float tw = C.fk == 1 ? C.fw * sinf(t * 26) * .28f : 0, e = p.ear[0];
  C.b[EAR0] = {R(EAR0) - R(HEAD), xyz(e, 0, .05f + tw - e * .3f), {1, 1, 1}}; C.b[EAR0 + 1] = {R(EAR0 + 1) - R(HEAD), xyz(e, 0, -.05f + e * .3f), {1, 1, 1}};
  for (int i = 0; i < 4; i++) {
    V3 r = R(CP0 + i), f = r + V3{p.feet[i * 3], p.feet[i * 3 + 1], p.feet[i * 3 + 2]}; float pitch = p.feet[i * 3 + 1] * 1.6f; bool front = i < 2; f.z += lunge * (front ? .8f : .5f);
    if (front && d > .001f) { f = lerp(f, {T.x + (i ? .12f : -.12f), T.y + .03f * sinf(t * 13 + i * 2), T.z}, d); pitch = mixf(pitch, -.7f, d); }
    if (front && A && C.side == i) { f = lerp(f, {r.x * 1.5f, .98f, .72f + lunge}, reach); f = lerp(f, T, strike * .98f); pitch = mixf(mixf(pitch, -1.1f, reach), -.35f, strike); }
    if (lick && i == 1) pitch = mixf(pitch, -1.1f, C.fw);
    C.b[CP0 + i] = {f, qx(pitch), {1, 1, 1}}; aim(CF0 + i, bodyPoint(R(CF0 + i)), f, .43f);
  }
  float *q = p.tail, flick = C.fk == 2 ? C.fw * sinf(t * 10) * .35f : 0; C.b[T0] = {R(T0) - R(BODY), yxz(q[0] - bb[3], q[2] * .6f - C.lag * .06f, 0), {1, 1, 1}};
  for (int i = 1; i < 5; i++) C.b[T0 + i] = {R(T0 + i) - R(T0 + i - 1), yxz(q[1], q[2] + (q[3] + flick) * sinf(i * .9f + .4f) - C.lag * .05f, 0), {1, 1, 1}};
  C.mouth = maxf(maxf(C.act == AYAWN ? E : 0, d * (.6f + .4f * sinf(t * 9))), maxf(strike, C.run * C.move * .45f)); placeCollar(.42f);
}
static void poseBird(const Ctl &c, bool A) {
  bool duck = isDuck; float t = C.t, br = sinf(t * 2.2f), ph = C.ph;
  Pose p = {{0, .008f * br, 0, 0, 0, .02f * sinf(t * 1.1f)}, {0, .016f * br, 0, 0, 0, 0}, {0}, {0, .05f * sinf(t * 2)}, {0}, {0, 0}};
  if (C.move > .001f) {
    float az, ay, bz, by, g = sinf(ph * 2 * PI), wad = duck ? .17f : .07f, s = fmodf(ph * 2, 1), x = s < 0 ? s + 1 : s, bob = duck ? .03f * sinf(ph * 4 * PI) : (x < .35f ? ss(0, .35f, x) : 1 - (x - .35f) / .65f) * .2f - .06f;
    foot(ph, .19f, .13f, az, ay); foot(ph + .5f, .19f, .13f, bz, by); Pose w = {{.03f * g * (duck ? 1.4f : .6f), .025f * fabsf(cosf(ph * 2 * PI)), 0, .05f, wad * .6f * g, -wad * g}, {.02f * g, 0, bob, 0, 0, wad * .35f * g}, {0, ay, az, 0, by, bz}, {0, .3f * g}, {0}, {.06f, 0}};
    foot(ph, .3f, .24f, az, ay); foot(ph + .5f, .3f, .24f, bz, by); Pose r = {{0, .05f + .08f * fabsf(g), 0, .3f, .07f * g, -.1f * g}, {0, -.02f, .2f + .05f * g, .02f, 0, .05f * g}, {.03f, ay, az, -.03f, by, bz}, {.1f, .1f * g}, {0}, {duck ? .95f : .7f, .4f * sinf(t * 24)}};
    blend(w, r, C.run); blend(p, w, C.move);
  }
  float drop = duck ? -.17f : -.23f;
  if (C.sit > .001f) blend(p, {{0, drop + .008f * br, 0, -.03f, 0, 0}, {0, drop - .05f + .016f * br, -.02f, 0, 0, .05f * sinf(t * .7f)}, {0, 0, .1f, 0, 0, .1f}, {0, .04f * sinf(t * 2)}, {0}, {.05f, 0}}, C.sit);
  if (C.sleep > .001f) { float b = sinf(t * 1.5f); blend(p, {{0, drop - .005f + .012f * b, 0, -.02f, 0, 0}, {duck ? .12f : .1f, drop - (duck ? .3f : .32f) + .018f * b, duck ? -.04f : .02f, -.06f, .35f, .14f}, {0, 0, .04f, 0, 0, .04f}, {0, 0}, {0}, {.1f + .03f * b, 0}}, C.sleep); }
  float K = C.fw, peck = 0, E = C.actE; int k = C.fk, ak = C.act;
  auto with = [&](V3 b, V3 br3, V3 h, V3 hr, float w0, float w1, float t0, float t1, float amt, const float *feet = 0) { Pose q = p; q.body[0] = b.x; q.body[1] = b.y; q.body[2] = b.z; q.body[3] = br3.x; q.body[4] = br3.y; q.body[5] = br3.z; q.head[0] = h.x; q.head[1] = h.y; q.head[2] = h.z; q.head[3] = hr.x; q.head[4] = hr.y; q.head[5] = hr.z; q.wing[0] = w0; q.wing[1] = w1; q.tail[0] = t0; q.tail[1] = t1; if (feet) memcpy(q.feet, feet, 24); blend(p, q, amt); };
  V3 pb = {p.body[0], p.body[1], p.body[2]}, pr = {p.body[3], p.body[4], p.body[5]};
  if (K > 0) {
    if (k == 0 && !duck && C.sit < .3f) peck = K * (.75f + .25f * sinf(t * 15));
    else if (k == 0) with(pb, pr, {.16f, p.head[1] - .12f, -.02f}, {.35f + .1f * sinf(t * 16), 1, 0}, .35f, 0, p.tail[0], p.tail[1], K);
    else if (k == 1) { p.wing[0] += K * .8f; p.wing[1] += K * .45f * sinf(t * 26); p.body[1] += K * .03f; } else { p.tail[1] += K * .6f * sinf(t * 24); p.body[5] += K * .04f * sinf(t * 24); }
  }
  if (E > .01f) {
    float g = sinf(t * 13);
    if (ak == AYAWN) with({0, .05f, -.02f}, {-.26f, 0, 0}, {0, .12f, -.02f}, {-.5f, 0, .04f}, 1.45f, .12f * sinf(t * 20), -.2f, .3f * sinf(t * 18), E);
    if (ak == PREEN) with({0, 0, 0}, {-.05f, .12f, .06f}, {.18f, -.16f + .03f * sinf(t * 15), -.05f}, {.4f + .12f * sinf(t * 15), 1.15f, 0}, .5f, 0, 0, 0, E);
    if (ak == SCRATCH) { float a = maxf(0, g), b = maxf(0, -g), f[6] = {0, a * .16f, .16f - a * .45f, 0, b * .16f, .16f - b * .45f}; with({.04f * g, .03f, 0}, {.3f, .1f * g, .06f * g}, {0, .02f, .05f}, {.15f, 0, 0}, .3f, .1f * g, 0, .2f * g, E, f);
      if (--C.straw < 0 && fabsf(g) > .8f) { C.straw = 7; emit(STRAW, toWorld({g > 0 ? -.2f : .2f, .35f, -.3f}), toWorld({(rnd() - .5f) * 1.6f, 1.5f, -1.3f}), .5f, .32f, 9 * (rnd() - .5f), 0, 5); } }
    if (ak == WIGGLE) { float q = sinf(t * 19); with({.045f * q, duck ? -.1f : -.14f, 0}, {-.03f, .14f * q, .1f * q}, {0, -.12f, -.02f}, {0, 0, -.05f * q}, .42f + .12f * q, 0, 0, .55f * q, E); }
  }
  float d = C.drag, *bb = p.body, strike = 0, reach = 0, lunge = 0; V3 T = C.tgt;
  if (A) {
    float a = C.at; reach = ss(0, .2f, a) * ss(1, .7f, a); strike = ss(.2f, .42f, a) * ss(1, .55f, a); lunge = clampf(T.z - (duck ? 1.45f : 1.3f), -.35f, 1.7f) * strike; if (a > .42f && !C.hit) { C.hit = true; hitAt(T); }
    p.head[2] -= .12f * reach * (1 - strike); p.head[1] += .06f * reach * (1 - strike); bb[3] += -.12f * reach * (1 - strike) + .42f * strike; bb[2] += lunge + .06f * strike; p.wing[0] += reach * (duck ? 1.1f : .8f); p.wing[1] += reach * .3f * sinf(t * 30);
  }
  bb[3] += .5f * peck;
  if (d > .001f) { float g = sinf(t * (duck ? 14 : 24)); bb[3] = mixf(bb[3], .22f, d); bb[2] -= .1f * d; bb[4] += .1f * d * sinf(t * 12); bb[5] += .07f * d * sinf(t * 12); p.wing[0] = mixf(p.wing[0], duck ? 1.2f : 1.35f, d); p.wing[1] = mixf(p.wing[1], .55f * g, d); p.tail[1] += .3f * d * g; bb[1] += (duck ? .02f : .05f) * d * (1 + sinf(t * 24)); }
  bb[5] -= C.lag * .04f * C.move; float breathe = 1 + .016f * br; C.b[BODY] = {R(BODY) + V3{bb[0], bb[1], bb[2]}, yxz(bb[3], bb[4], bb[5]), {breathe, breathe, 1}};
  V3 hp = bodyPoint(R(HEAD)); hp.y = mixf(hp.y, R(HEAD).y + bb[1], .45f); hp.x *= .5f; hp = hp + V3{p.head[0], p.head[1] - bb[1] * maxf(C.sit, C.sleep), p.head[2]};
  float hx = p.head[3] - .1f * (1 - C.sleep) + C.lookP + bb[3] * .25f, hy = p.head[4] + C.lookY + C.lag * .06f; V3 off = H->beak - R(HEAD);
  auto grab = [&](V3 to, float k, float pitch) { hp = lerp(hp, to - rot(qx(pitch), off), k); hx = mixf(hx, pitch, k); hy *= 1 - k; };
  if (strike) grab(T, strike, .55f); if (peck) grab({0, .06f, .95f}, peck, 1); if (d > .001f) grab({T.x, T.y + .04f, T.z}, d, .3f);
  C.b[HEAD] = {hp, yxz(hx, hy, p.head[5]), {1, 1, 1}};
  V3 nb = bodyPoint(R(NECK)), v = hp - nb; float L = maxf(len(v), .01f), ln = R(HEAD).y - R(NECK).y, s = clampf(1 / sqrtf(L / ln), .82f, 1.12f); C.b[NECK] = {nb, between({0, 1, 0}, v * (1 / L)), {s, L / ln, s}};
  for (int i = 0; i < 2; i++) {
    V3 f = R(BP0 + i) + V3{p.feet[i * 3], p.feet[i * 3 + 1], p.feet[i * 3 + 2] + lunge * .85f}; if (d > .01f) f.y += maxf(0, sinf(t * 18 + i * PI)) * .1f * d;
    C.b[BP0 + i] = {f, qx(p.feet[i * 3 + 1] * 2.4f), {1, 1, 1}}; V3 hip = bodyPoint(R(L0 + i)); hip.y = maxf(hip.y, f.y + .06f); aim(L0 + i, hip, f, .35f);
    float w = i ? 1.f : -1.f; C.b[W0 + i] = {R(W0 + i) - R(BODY), yxz(0, -w * .35f * p.wing[0], w * (p.wing[0] + (p.wing[0] > .2f ? p.wing[1] : 0))), {1, 1, 1}};
  }
  C.b[TAIL] = {R(TAIL) - R(BODY), xyz(p.tail[0], p.tail[1], 0), {1, 1, 1}};
  float mo = maxf(maxf(strike > .02f ? (C.at < .42f ? 1 : .35f) : 0, d * .25f), maxf(C.run * C.move * .4f, K > 0 && k == 0 && duck ? .3f : 0)); if (ak == AYAWN) mo = maxf(mo, E); C.mouth = mo;
  V3 o = {0, H->beak.y - .02f, .55f}; Q q = qx(mo * .5f); C.jaw = trs(o - R(HEAD) - rot(q, o), q, {1, 1, 1}); placeCollar(.5f);
}
static void animate(float dt, const Ctl &c) {
  dt = minf(dt, .05f); C.t += dt; if (C.t > 40 * PI) C.t -= 40 * PI; /* a whole number of every sway */ float sp = fabsf(c.speed);
  C.move = damp(C.move, ss(.12f, .6f, sp), 12, dt); C.run = damp(C.run, ss(2.6f, 4.2f, sp), 8, dt); C.sit = damp(C.sit, c.rest == 1, 6, dt); C.sleep = damp(C.sleep, c.rest == 2, c.rest == 2 ? 3.f : 9.f, dt); C.drag = damp(C.drag, c.drag, 14, dt);
  C.ph += dt * (c.speed < 0 ? -1 : 1) * minf(sp / mixf(.62f, isCat ? 1.75f : 1.25f, C.run), mixf(2.6f, 3.7f, C.run)); if (C.ph > 1000) C.ph -= 1000; C.lag = damp(C.lag, clampf(c.turn, -6, 6), 7, dt);
  if (C.hopV || C.hop > 0) { C.hopV -= 15 * dt; C.hop += C.hopV * dt; if (C.hop <= 0) { C.hop = C.hopV = 0; C.land = 1; } } C.land = damp(C.land, 0, 10, dt);
  if (c.hasTarget) C.tgt = lerp(C.tgt, c.target, 1 - expf(-40 * dt));
  bool calm = c.rest < 2 && sp < .1f && !c.drag && !C.att;
  if (!calm) { C.fa = 0; C.ft = 3 + rnd() * 4; } else if ((C.ft -= dt) < 0) { C.fa += dt / (C.fk == 0 ? 2.4f : 1.1f); if (C.fa >= 1) { C.fa = 0; C.ft = 3 + rnd() * 6; C.fk = (int)(rnd() * 3); } }
  C.fw = C.fa > 0 ? ss(0, .18f, C.fa) * ss(1, .82f, C.fa) : 0;
  C.lookY = damp(C.lookY, clampf(c.lookY, -.75f, .75f) * (1 - C.sleep), 9, dt); C.lookP = damp(C.lookP, clampf(c.lookP, -.45f, .45f) * (1 - C.sleep), 9, dt);
  if (c.act) C.act = c.act; C.actE = damp(C.actE, c.act ? ss(0, .16f, c.actP) * ss(1, .86f, c.actP) : 0, 16, dt); if (C.actE > .01f) C.fa = C.fw = 0;
  if (C.att) { C.at += dt / (isCat ? .4f : .36f); if (C.at >= 1) C.att = false; }
  if ((C.blink -= dt) < -.13f) C.blink = 1.6f + rnd() * 3.6f;
  C.open = (C.blink >= 0) * (1 - ss(.3f, .7f, C.sleep)) * (1 - .12f * C.sit) * (1 - C.actE * (C.act == AYAWN ? 1 : C.act == KNEAD ? .45f : 0));
  C.happy = maxf(0, C.happy - dt); C.boil = fmodf(floorf(C.t * (C.sleep > .5f ? 2 : 6)), 64); C.lift = damp(C.lift, c.lift, 9, dt);
  if (isCat) poseCat(c, C.att); else poseBird(c, C.att);
  float q = 1 - .16f * C.land + clampf(C.hopV * .03f, -.08f, .08f), w = 1 / sqrtf(q); C.spin = trs({0, 0, 0}, qy(F.h), {1, 1, 1}); C.root = C.spin * trs({0, C.hop + C.lift, 0}, {0, 0, 0, 1}, {w, q, w});
  int n = H->bones; for (int i = 0; i < n; i++) { int par = -1; if (isCat) par = i == EAR0 || i == EAR0 + 1 ? HEAD : i == T0 ? BODY : i > T0 ? i - 1 : -1; else par = i == TAIL || i >= W0 ? BODY : -1; C.w[i] = (par < 0 ? C.root : C.w[par]) * trs(C.b[i].p, C.b[i].q, C.b[i].s); }
  C.collar = C.root * trs(C.cp, C.cq, {1, 1, 1});
}

static void walkTo(float x, float y, float dt, float mx, bool back, Ctl &c, float &d) {
  float tx = (x - F.x) / U, tz = (y - F.y) / U / SE; d = maxf(sqrtf(tx * tx + tz * tz), 1e-4f); float v = minf(clampf(d * 3.6f, .9f, mx), d / dt), k = 1 - expf(-14 * dt);
  F.vx += ((tx / d) * v - F.vx) * k; F.vz += ((tz / d) * v - F.vz) * k; c.dx = F.vx * dt; c.dz = F.vz * dt; F.x += c.dx * U; F.y += c.dz * U * SE;
  c.turn = clampf(wrap((back ? .3f : atan2f(F.vx, F.vz)) - F.h) * 11, -13, 13); F.h = wrap(F.h + c.turn * dt); c.speed = sqrtf(F.vx * F.vx + F.vz * F.vz) * (back ? -1 : 1);
}
static void bedtime(float dt, Ctl &c) {
  F.mt += dt; float t = F.mt, d; auto next = [](Mode m) { F.mode = m; F.mt = 0; F.step = 0; }; float fy = F.by + H->front * U * SE, fast = 24 * O.speed * maxf(1, 50 / O.size); F.rest = 0;
  if (F.mode == YAWN) { F.vx = F.vz = 0; c.turn = wrap(clampf(F.h, -.85f, .85f) - F.h) * 4; F.h += c.turn * dt; if (t > 1.6f) next(F.bed ? RUN : ROUTINE); c.act = AYAWN; c.actP = minf(1, t / 1.6f); }
  else if (F.mode == RUN || F.mode == EXIT) { bool out = F.mode == EXIT; walkTo(F.bx, fy, dt, out ? 9 : minf(fast, 16 * maxf(1, 50 / O.size)), false, c, d); if (d < .1f || (out && t > .6f)) { if (out) next(FOLLOW); else if (isCat) next(ROUTINE); else { next(ENTER); F.indoors = true; jump(3.4f); } } }
  else if (F.mode == ENTER) { F.indoors = true; walkTo(F.bx, F.by, dt, isCat ? 1.7f : 3.4f, isCat, c, d); if (d < .07f) { F.vx = F.vz = 0; next(isCat ? ASLEEP : ROUTINE); } }
  else if (F.mode == ROUTINE) {
    F.vx = F.vz = 0; Habit b = ROUTINES[H->sp][F.step]; float p = minf(1, t / b.len); if (t <= dt * 1.5f) F.h0 = F.h; if (t >= b.len) { F.mt = 0; if (++F.step >= (isCat ? 2 : 3)) next(isCat && F.bed ? ENTER : ASLEEP); }
    if (b.k != CIRCLE) { c.turn = wrap(.3f - F.h) * 7; F.h = wrap(F.h + c.turn * dt); c.act = b.k; c.actP = p; }
    else { float h = F.h0 + (wrap(.3f - F.h0) + 2 * PI * (isCat ? 2 : 1)) * p * p * (3 - 2 * p), w = (h - (F.hasHl ? F.hl : F.h0)) / dt, r = isCat ? .3f : .08f; F.hasHl = p < 1; F.hl = h; F.h = wrap(h); c.dx = sinf(h) * w * r * dt; c.dz = cosf(h) * w * r * dt; F.x += c.dx * U; F.y += c.dz * U * SE; c.speed = 1.3f * minf(1, w / 2); c.turn = w * .5f; }
  } else { F.rest = 2; c.turn = wrap(.3f - F.h) * 3; F.h = wrap(F.h + c.turn * dt); }
  c.rest = F.rest; c.lift = F.bed && F.indoors ? H->lift : 0;
}
static void homeAt() { POINT p = {(LONG)F.x, (LONG)F.y}; MONITORINFO m = {sizeof m}; GetMonitorInfoW(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST), &m); F.bx = m.rcWork.left + H->half * U + 12 * DPR; F.by = m.rcWork.bottom - H->below * SE * U - 5 * DPR; }
static Ctl follow(float dt, float cx, float cy, bool down, bool clicked) {
  Ctl c = {0}; float tx = (cx - F.x) / U, tz = ((cy - F.y) / U + TAP_H * CE) / SE, dist = maxf(sqrtf(tx * tx + tz * tz), 1e-4f), dr = atan2f(tx, tz), un = maxf(0, -tz / dist); un *= un;
  float moved = F.has ? hypotf(cx - F.lx, cy - F.ly) / DPR : 0; F.has = true; F.lx = cx; F.ly = cy;
  if (clicked) { F.queue = .2f; F.fx = cx; F.fy = cy; F.hasFrom = true; F.held = 0; }
  if (down) { F.held += dt; if (!F.drag && F.held > .12f && F.hasFrom && hypotf(cx - F.fx, cy - F.fy) > 7 * DPR) F.drag = true; }
  else { if (F.drag) { F.drag = false; if (F.grabbed) { C.happy = 1.1f; F.love = true; } F.grabbed = false; } F.held = 0; }
  if (moved > 1.5f || clicked || down) { if (F.mode != FOLLOW && F.mode != EXIT) { jump(2.6f); F.mode = F.bed && isCat && F.indoors ? EXIT : FOLLOW; F.mt = 0; F.indoors = false; } F.idle = 0; F.rest = 0; } else if (!F.go && F.mode == FOLLOW) F.idle += dt;
  if (F.mode == FOLLOW) { F.rest = F.idle > O.restAfter; if (F.idle > O.restAfter * 2 + 4) { F.mode = YAWN; F.mt = 0; F.bed = O.home; if (F.bed) homeAt(); } }
  if (F.mode != FOLLOW) { bedtime(dt, c); return c; }
  float Rr = F.drag ? 1.05f + un : 1.35f + O.gap + 1.55f * un, err = dist - Rr;
  if (!F.go) { if (err > (F.drag ? .12f : .45f)) F.go = 1; else if (err < -.65f && !F.drag) F.go = -1; } else if (F.go > 0 ? err < .05f : err > -.08f) F.go = 0;
  float v = 0, cap = 24 * O.speed * maxf(1, 50 / O.size); if (F.go > 0) v = clampf(err * (F.drag ? 9 : 3.3f), .8f, cap * (F.drag ? 1.8f : 1)); else if (F.go < 0) v = -1.5f;
  float k = 1 - expf(-(F.drag ? 22 : 10) * dt); F.vx += ((tx / dist) * v - F.vx) * k; F.vz += ((tz / dist) * v - F.vz) * k; c.dx = F.vx * dt; c.dz = F.vz * dt; F.x += c.dx * U; F.y += c.dz * U * SE;
  float sp = sqrtf(F.vx * F.vx + F.vz * F.vz); bool fwd = F.go >= 0; float want = sp > .5f && fwd && !F.drag ? atan2f(F.vx, F.vz) : dr; if (F.rest) want = clampf(wrap(dr), -.85f, .85f);
  c.turn = clampf(wrap(want - F.h) * (F.rest ? 2.5f : 11), -13, 13); F.h = wrap(F.h + c.turn * dt); float reach = minf(dist, Rr + .5f), a = wrap(dr - F.h); c.target = {sinf(a) * reach, TAP_H, cosf(a) * reach}; c.hasTarget = true;
  if (F.queue > 0) { F.queue -= dt; if (!F.drag && err < .9f && fabsf(a) < .9f) { C.att = true; C.at = 0; C.hit = false; C.side ^= 1; C.tgt = c.target; F.queue = 0; } if (F.drag) F.queue = 0; }
  F.grabbed = F.drag && (F.grabbed || err < .9f); c.speed = fwd ? sp : -sp; c.rest = F.rest; c.drag = F.grabbed && err < 1.6f; c.lookY = a; c.lookP = sp > .5f ? 0 : clampf(.12f - .1f * (dist - 1.3f), -.1f, .2f); return c;
}
static void effects(float dt, const Ctl &c) { // stage.js tick()
  if (C.sleep > .7f && (zT -= dt) < 0) { zT = 1.5f; V3 h = {C.w[HEAD].a[3], C.w[HEAD].a[7], C.w[HEAD].a[11]}; emit(ZED, h + V3{.45f, .7f, 0}, {.16f, .36f, 0}, 2.3f, .34f, .25f, .5f); }
  if (C.run > .6f && C.move > .5f && (dT -= dt) < 0) { dT = .13f; emit(PUFF, toWorld({(rnd() - .5f) * .5f, .12f, -.75f}), {0, .5f, 0}, .38f, .32f, 2, .5f, 0, true); }
  if (F.love) { F.love = false; emit(HEART, {0, 2.3f, 0}, {.1f, .5f, 0}, 1.1f, .42f, 0); }
  int n = 0; for (int i = 0; i < nfx; i++) { Fx f = fx[i]; f.t += dt; if (f.t >= f.life) continue; f.p = f.p + f.v * dt; f.v.y -= f.g * dt; f.p.x -= c.dx; f.p.z -= c.dz; fx[n++] = f; } nfx = n;
}

// ---- drawing: a few rows at a time, so the working memory stays tiny ----
const int ROWS = 4; struct Sample { float z[4]; unsigned id[4]; };
struct Buf { void *p; size_t n; void *get(size_t k) { if (k > n || k * 2 < n) { if (p) VirtualFree(p, 0, MEM_RELEASE); n = (k + 4095) & ~(size_t)4095; p = VirtualAlloc(0, n, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE); } return p; } };
static Buf corners, band, planes, bins, wobble;
struct Scene { bool pet, house; float hx, hz, hs; }; // the home, seen from the character
struct Win { HWND w; HDC dc; HBITMAP bmp; DWORD *px; int n, bw, bh, x0, y0, x1, y1; } pet, home; // n: the whole view; bw x bh: the stored picture, only the part from (x0, y0) that has something in it
static bool hold(Win &w, int a, int b);
static const float SX[4] = {-.125f, .375f, -.375f, .125f}, SY[4] = {-.375f, -.125f, .125f, .375f};
static M place(const Draw &d, const Scene &s) {
  if (d.attach == HOUSE) return trs({s.hx, 0, s.hz}, {0, 0, 0, 1}, {s.hs, s.hs, s.hs}) * d.rel; if (d.attach == COLLAR) return C.collar * d.rel; if (d.attach == JAW) return C.w[HEAD] * C.jaw * d.rel;
  int b = 0; while (order[b] != d.attach) b++; return C.w[b] * d.rel;
}
// a corner on screen: where it is, how near, and which way it faces
static __forceinline void corner(SV &o, __m128 p, __m128 n, __m128 at, __m128 k) { // p, n: x y z. Same view as the studio, from 35 degrees up
  __m128 y = _mm_shuffle_ps(p, p, 0x55), z = _mm_shuffle_ps(p, p, 0xAA), v = _mm_add_ps(_mm_mul_ps(_mm_blend_ps(_mm_setzero_ps(), p, 1), k), _mm_add_ps(at, _mm_add_ps(_mm_mul_ps(y, _mm_setr_ps(0, -CE * U * 16, SE * 4096, 0)), _mm_mul_ps(z, _mm_setr_ps(0, SE * U * 16, CE * 4096, 0)))));
  __m128i q = _mm_cvtps_epi32(_mm_min_ps(_mm_max_ps(v, _mm_setr_ps(-32000, -32000, 0, 0)), _mm_setr_ps(32000, 32000, 65535, 0))); o.x = (short)_mm_cvtsi128_si32(q); o.y = (short)_mm_extract_epi16(q, 2); o.z = (unsigned short)_mm_extract_epi16(q, 4);
  __m128 d = _mm_dp_ps(n, n, 0x7F), l = _mm_mul_ps(_mm_set1_ps(127), _mm_rsqrt_ps(_mm_max_ps(d, _mm_set1_ps(1e-12f)))); n = _mm_mul_ps(n, l); __m128 m = _mm_add_ps(_mm_mul_ps(_mm_shuffle_ps(n, n, 0x54), _mm_setr_ps(1, CE, 0, 0)), _mm_mul_ps(_mm_shuffle_ps(n, n, 0xAA), _mm_setr_ps(0, -SE, 0, 0)));
  __m128i e = _mm_cvttps_epi32(_mm_min_ps(_mm_max_ps(m, _mm_set1_ps(-127)), _mm_set1_ps(127))); o.n[0] = (signed char)_mm_cvtsi128_si32(e); o.n[1] = (signed char)_mm_extract_epi16(e, 2);
}
static void project(const Draw &d, const Scene &s, SV *body, SV *line, const unsigned char *wob, float cx, float cy) {
  M m[NBONE]; __m128 c[NBONE][4]; bool skin = d.attach == SKIN; int nb = skin ? H->bones : 1; if (skin) for (int i = 0; i < H->bones; i++) m[order[i]] = C.w[i] * trs(R(i) * -1, {0, 0, 0, 1}, {1, 1, 1}); else m[0] = place(d, s);
  for (int i = 0; i < nb; i++) for (int j = 0; j < 4; j++) c[i][j] = _mm_setr_ps(m[i].a[j], m[i].a[4 + j], m[i].a[8 + j], 0); // columns
  float w = d.w * (d.still ? s.hs : C.ink); __m128 at = _mm_setr_ps(cx * 16, (cy + MIDY * CE * U) * 16, (8 - MIDY * SE) * 4096, 0), k = _mm_setr_ps(U * 16, 0, 0, 0), un = _mm_set1_ps(1 / 8192.f);
  for (int i = 0; i < d.nv; i++) {
    const Vert &v = vert(d, i); __m128i raw = _mm_loadl_epi64((const __m128i *)v.p); __m128 p = _mm_mul_ps(_mm_cvtepi32_ps(_mm_cvtepi16_epi32(raw)), un), n = _mm_cvtepi32_ps(_mm_cvtepi8_epi32(_mm_cvtsi32_si128(*(const int *)v.n))), t[4];
    if (skin && v.wt[0] != 255) { float sum = 0; for (int j = 0; j < 4; j++) sum += v.wt[j]; for (int e = 0; e < 4; e++) t[e] = _mm_setzero_ps(); for (int j = 0; j < 4; j++) if (v.wt[j]) { const __m128 *b = c[v.bone[j]], f = _mm_set1_ps(v.wt[j] / sum); for (int e = 0; e < 4; e++) t[e] = _mm_add_ps(t[e], _mm_mul_ps(b[e], f)); } }
    else { const __m128 *b = c[skin ? v.bone[0] : 0]; for (int e = 0; e < 4; e++) t[e] = b[e]; }
    auto turn = [&](__m128 q) { return _mm_add_ps(_mm_mul_ps(t[0], _mm_shuffle_ps(q, q, 0)), _mm_add_ps(_mm_mul_ps(t[1], _mm_shuffle_ps(q, q, 0x55)), _mm_mul_ps(t[2], _mm_shuffle_ps(q, q, 0xAA)))); };
    __m128 g = turn(n), q = _mm_add_ps(turn(p), t[3]); corner(body[i], q, g, at, k); if (!line) continue;
    __m128 l = _mm_rsqrt_ps(_mm_max_ps(_mm_dp_ps(g, g, 0x7F), _mm_set1_ps(1e-12f))); corner(line[i], _mm_add_ps(q, _mm_mul_ps(g, _mm_mul_ps(l, _mm_set1_ps(w * (.62f + .8f / 255 * wob[i * 2]))))), g, at, k);
  }
}
// Two bytes per corner: how much the ink line swells there, and how the shading wobbles. They change 6 times a second at
// most, so they are kept in between.
static const unsigned char *swell(int first, int last, int total) {
  static struct { const Head *h; int first, last; float boil; } was; int cap = (int)wobble.n; unsigned char *o = (unsigned char *)wobble.get(total * 2); if (was.h == H && was.first == first && was.last == last && was.boil == C.boil && cap == (int)wobble.n) return o;
  bool all = was.h != H || was.first != first || was.last != last || cap != (int)wobble.n; was = {H, first, last, C.boil}; unsigned char *q = o;
  for (int k = first; k < last; k++) { const Draw &d = D[k]; if (!d.still || all) { float b = d.still ? 0 : C.boil * 7.3f, e = d.still ? 0 : C.boil * 2;
      for (int i = 0; i < d.nv; i += 4) { float x[4], y[4], z[4], f[4], g[4]; for (int j = 0; j < 4; j++) { V3 p = pos(vert(d, std::min(i + j, d.nv - 1))); x[j] = p.x; y[j] = p.y; z[j] = p.z; } F4 X = _mm_loadu_ps(x), Y = _mm_loadu_ps(y), Z = _mm_loadu_ps(z); _mm_storeu_ps(f, noise(X * 3.1f + b, Y * 3.1f + b, Z * 3.1f + b).v); _mm_storeu_ps(g, noise(X * 4.5f + e, Y * 4.5f + e, Z * 4.5f + e).v); for (int j = 0; j < 4 && i + j < d.nv; j++) { q[(i + j) * 2] = (unsigned char)(f[j] * 255 + .5f); q[(i + j) * 2 + 1] = (unsigned char)(g[j] * 255 + .5f); } } }
    q += d.nv * 2; }
  return o;
}
static __forceinline __m128 facing(const SV &v) { return _mm_setr_ps(v.n[0], v.n[1], sqrtf(maxf(0, 16129.f - v.n[0] * v.n[0] - v.n[1] * v.n[1])), 0); } // what is drawn faces us, so z is never negative
struct Part { const Draw *d; SV *v; bool line; const unsigned char *wob; };
// does a triangle face the right way, and does it reach any of the points we look at? Those are every 4 units, at 2, 6, 10...
static __forceinline bool seen(const SV *a, const SV *b, const SV *c, bool line, bool both, int &lo) {
  int area = (b->x - a->x) * (c->y - a->y) - (c->x - a->x) * (b->y - a->y); if (!area || (!both && (area > 0) != line)) return false;
  int y0 = std::min(a->y, std::min(b->y, c->y)), y1 = std::max(a->y, std::max(b->y, c->y)), x0 = std::min(a->x, std::min(b->x, c->x)), x1 = std::max(a->x, std::max(b->x, c->x)); lo = y0; return y0 + 1 >> 2 <= y1 - 2 >> 2 && x0 + 1 >> 2 <= x1 - 2 >> 2;
}
static __forceinline int raster(const Part &p, unsigned tag, int t, Sample *buf, int X0, int X1, int Y1, int y0) { // returns its lowest row
  const unsigned short *ix = (const unsigned short *)(DATA + p.d->i) + t * 3; const SV *a = p.v + ix[0], *b = p.v + ix[1], *c = p.v + ix[2]; int mn = std::min(a->y, std::min(b->y, c->y)), mx = std::max(a->y, std::max(b->y, c->y)), area = (b->x - a->x) * (c->y - a->y) - (c->x - a->x) * (b->y - a->y); if (area < 0) { std::swap(b, c); area = -area; }
  int x0 = std::max(X0, std::min(a->x, std::min(b->x, c->x)) + 1 >> 4), x1 = std::min(X1 - 1, std::max(a->x, std::max(b->x, c->x)) - 2 >> 4), r0 = std::max(y0, mn + 1 >> 4), r1 = std::min(std::min(Y1, y0 + ROWS) - 1, mx - 2 >> 4), low = mx - 2 >> 4; if (x0 > x1) return low;
  const __m128 sx = _mm_setr_ps(-2, 6, -6, 2), sy = _mm_setr_ps(-6, -2, 2, 6), zero = _mm_setzero_ps(); __m128 id = _mm_castsi128_ps(_mm_set1_epi32(tag | t)); F4 za = (float)a->z, zb, zc; { float ia = 1.f / area; zb = (b->z - a->z) * ia; zc = (c->z - a->z) * ia; }
  float bcx = (float)(c->x - b->x), bcy = (float)(c->y - b->y), cax = (float)(a->x - c->x), cay = (float)(a->y - c->y), abx = (float)(b->x - a->x), aby = (float)(b->y - a->y), px = x0 * 16 + 8.f; F4 da = bcy * 16, db = cay * 16, dc = aby * 16;
  F4 ka = F4(sy) * bcx - F4(sx) * bcy, kb = F4(sy) * cax - F4(sx) * cay, kc = F4(sy) * abx - F4(sx) * aby;
  for (int y = r0; y <= r1; y++) { float py = y * 16 + 8.f; Sample *s = buf + (y - y0) * (X1 - X0) + x0 - X0; F4 ea = ka + ((py - b->y) * bcx - (px - b->x) * bcy), eb = kb + ((py - c->y) * cax - (px - c->x) * cay), ec = kc + ((py - a->y) * abx - (px - a->x) * aby);
    for (int x = x0; x <= x1; x++, s++, ea = ea - da, eb = eb - db, ec = ec - dc) {
      __m128 in = _mm_cmpge_ps(_mm_min_ps(ea.v, _mm_min_ps(eb.v, ec.v)), zero); if (!_mm_movemask_ps(in)) continue; F4 z = eb * zb + ec * zc + za; __m128 old = _mm_loadu_ps(s->z); in = _mm_and_ps(in, _mm_cmpgt_ps(z.v, old)); _mm_storeu_ps(s->z, _mm_blendv_ps(old, z.v, in)); _mm_storeu_ps((float *)s->id, _mm_blendv_ps(_mm_loadu_ps((float *)s->id), id, in)); } }
  return low;
}
static V3 shade(const Part *parts, const Sample &s, int x, int y, int n, float cx, float cy, int &count) {
  V3 sum = {0, 0, 0}; int todo = 0; for (int i = 0; i < 4; i++) if (s.id[i] != ~0u) todo |= 1 << i; count = __popcnt(todo);
  while (todo) {
    unsigned long f; _BitScanForward(&f, todo); unsigned pi = s.id[f] >> 20; int m = 0; for (int i = 0; i < 4; i++) if ((todo >> i & 1) && s.id[i] >> 20 == pi) m |= 1 << i; todo &= ~m; const Part &P = parts[pi]; const Draw &d = *P.d;
    if (P.line || d.kind == 100) { sum = sum + INK * (float)__popcnt(m); continue; }
    __m128 g[4], u[4], e[4]; alignas(16) float vx[4], vy[4], wo[4], bl[4]; const float un = 1 / 8192.f; bool skin = d.attach == SKIN; if (!skin) e[0] = e[1] = e[2] = e[3] = _mm_setzero_ps();
    for (int i = 0; i < 4; i++) { // where on the body each of the four points is
      unsigned t = s.id[m >> i & 1 ? i : f] & 0xFFFFF; const unsigned short *ix = (const unsigned short *)(DATA + d.i) + t * 3; const SV *a = P.v + ix[0], *b = P.v + ix[1], *c = P.v + ix[2]; const Vert &A = vert(d, ix[0]), &B = vert(d, ix[1]), &Cc = vert(d, ix[2]);
      float qx = (x + .5f + SX[i]) * 16, qy = (y + .5f + SY[i]) * 16, ar = 1.f / ((b->x - a->x) * (c->y - a->y) - (c->x - a->x) * (b->y - a->y)), wb = ((qx - a->x) * (c->y - a->y) - (c->x - a->x) * (qy - a->y)) * ar, wc = ((b->x - a->x) * (qy - a->y) - (qx - a->x) * (b->y - a->y)) * ar, wa = 1 - wb - wc; __m128 Wa = _mm_set1_ps(wa), Wb = _mm_set1_ps(wb), Wc = _mm_set1_ps(wc);
      auto mixed = [&](__m128i a, __m128i b, __m128i c) { return _mm_add_ps(_mm_mul_ps(_mm_cvtepi32_ps(a), Wa), _mm_add_ps(_mm_mul_ps(_mm_cvtepi32_ps(b), Wb), _mm_mul_ps(_mm_cvtepi32_ps(c), Wc))); }; auto at = [](const Vert &v) { return _mm_cvtepi16_epi32(_mm_loadl_epi64((const __m128i *)v.p)); }; auto reg = [](const Vert &v) { return _mm_cvtepu8_epi32(_mm_cvtsi32_si128(*(const int *)v.reg)); };
      g[i] = _mm_mul_ps(mixed(at(A), at(B), at(Cc)), _mm_set1_ps(un)); if (skin) e[i] = _mm_mul_ps(mixed(reg(A), reg(B), reg(Cc)), _mm_set1_ps(1 / 255.f));
      u[i] = _mm_mul_ps(_mm_add_ps(_mm_mul_ps(facing(*a), Wa), _mm_add_ps(_mm_mul_ps(facing(*b), Wb), _mm_mul_ps(facing(*c), Wc))), _mm_set1_ps(1 / 127.f));
      wo[i] = (P.wob[ix[0] * 2 + 1] * wa + P.wob[ix[1] * 2 + 1] * wb + P.wob[ix[2] * 2 + 1] * wc) * (1 / 255.f); bl[i] = (A.blot * wa + B.blot * wb + Cc.blot * wc) * (1 / 255.f); vx[i] = (qx / 16 - cx) / U; vy[i] = (cy - qy / 16) / U;
    }
    _MM_TRANSPOSE4_PS(g[0], g[1], g[2], g[3]); _MM_TRANSPOSE4_PS(u[0], u[1], u[2], u[3]); _MM_TRANSPOSE4_PS(e[0], e[1], e[2], e[3]);
    Look L = {U > 60, d.kind, d.a, d.b, d.c, d.eye, d.pat, d.still ? 0 : C.boil, C.open, clampf(C.lookY * 1.3f + C.lag * .05f, -1, 1), clampf(-C.lookP * 2, -1, 1), clampf(C.mouth), C.happy > 0 && C.sleep < .3f, H->hc, H->hr};
    F4 fp[3] = {g[0], g[1], g[2]}, fn[3] = {u[0], u[1], u[2]}, fr[4] = {e[0], e[1], e[2], e[3]}; C4 q = paint(L, fp, fn, fr, F4(_mm_load_ps(wo)), F4(_mm_load_ps(bl)), F4(_mm_load_ps(vx)), F4(_mm_load_ps(vy))); alignas(16) float o[3][4]; _mm_store_ps(o[0], q.r.v); _mm_store_ps(o[1], q.g.v); _mm_store_ps(o[2], q.b.v); for (int i = 0; i < 4; i++) if (m >> i & 1) sum = sum + V3{clampf(o[0][i]), clampf(o[1][i]), clampf(o[2][i])};
  }
  return sum;
}
// little drawings, as distances to their outline (units of stage.js glyph())
static const signed char ZPT[] = {-32, -36, 34, -36, 34, -16, -4, 18, 34, 18, 34, 38, -36, 38, -36, 20, 4, -16, -32, -16};
static float poly(const float *q, int n, float x, float y) { float d = 1e9f, s = 1; for (int i = 0, j = n - 1; i < n; j = i++) { float ex = q[j * 2] - q[i * 2], ey = q[j * 2 + 1] - q[i * 2 + 1], wx = x - q[i * 2], wy = y - q[i * 2 + 1], k = clampf((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * k, by = wy - ey * k; d = minf(d, bx * bx + by * by); bool a = y >= q[i * 2 + 1], b = y < q[j * 2 + 1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * sqrtf(d); }
static float glyph(int k, float x, float y) {
  if (k == PUFF) return minf(hypotf(x + 20, y - 8) - 24, minf(hypotf(x - 20, y - 10) - 22, hypotf(x, y + 12) - 26)); static float pts[4][48]; static int cnt[4]; int s = k == STRAW ? 3 : k; float *q = pts[s]; int &n = cnt[s];
  if (!n) { auto put = [&](float a, float b) { q[n * 2] = a; q[n * 2 + 1] = b; n++; };
    if (k == STAR) for (int i = 0; i < 10; i++) { float r = i % 2 ? 21.f : 48.f, a = i * PI / 5 - PI / 2; put(cosf(a) * r, sinf(a) * r); } if (k == ZED) for (int i = 0; i < 10; i++) put(ZPT[i * 2], ZPT[i * 2 + 1]);
    if (k == HEART) for (int h = 0; h < 2; h++) for (int i = 0; i < 8; i++) { float t = i / 8.f, u = 1 - t, a = 3 * u * u * t, b = 3 * u * t * t; if (!h) put(-62 * a - 40 * b, 42 * u * u * u - 2 * a - 50 * b - 20 * t * t * t); else put(40 * a + 62 * b, -20 * u * u * u - 50 * a - 2 * b + 42 * t * t * t); }
    if (k == STRAW) { for (int i = 0; i < 7; i++) { float t = i / 6.f, u = 1 - t; put(-44 * u * u + 44 * t * t, 20 * u * u - 60 * u * t - 22 * t * t); } for (int i = 0; i < 7; i++) { float t = i / 6.f, u = 1 - t; put(44 * u * u + 8 * u * t - 38 * t * t, -8 * u * u - 24 * u * t + 32 * t * t); } } }
  return poly(q, n, x, y);
}
static const V3 FILL[5] = {{1, 210 / 255.f, 62 / 255.f}, {1, 107 / 255.f, 134 / 255.f}, {143 / 255.f, 208 / 255.f, 1}, {1, 1, 1}, {245 / 255.f, 207 / 255.f, 98 / 255.f}};
struct Shade { float x, z, c, s, a, b, k; }; // a soft oval on the floor
static __forceinline void shadow(const Shade &q, float X, float Z, float &al) { float dx = X - q.x, dz = Z - q.z, lx = (dx * q.c - dz * q.s) * q.a, lz = (dx * q.s + dz * q.c) * q.b, d = lx * lx + lz * lz; if (d >= 1) return; float t = minf((1 - sqrtf(d)) * (1 / .55f), 1), k = q.k * t * t * (3 - 2 * t); al = k + al * (1 - k); }

static void draw(Win &w, const Scene &s, float cx, float cy) {
  int n = w.n, first = s.pet ? 0 : H->own, last = s.house ? H->draws : H->own, total = 0; Part part[40]; int np = 0;
  for (int i = first; i < last; i++) total += D[i].nv * (D[i].w > 0 ? 2 : 1); SV *sv = (SV *)corners.get(total * sizeof(SV)); int lines = 0, tris = 0, top = n, bot = 0; for (int i = first; i < last; i++) lines += D[i].nv; const unsigned char *wob = swell(first, last, lines);
  for (int i = first; i < last; i++) { SV *b = sv; sv += D[i].nv; SV *l = 0; if (D[i].w > 0) { l = sv; sv += D[i].nv; } project(D[i], s, b, l, wob, cx, cy); part[np++] = {&D[i], b, false, wob}; tris += D[i].nt; if (l) { part[np++] = {&D[i], l, true, wob}; tris += D[i].nt; } wob += D[i].nv * 2; }
  struct { float x, y, c, s, k, z; } g[24]; for (int i = 0; i < nfx; i++) { const Fx &f = fx[i]; float k = f.t / f.life, pop = minf(1, k * 7) * (k > .7f ? (1 - k) / .3f : 1), sz = maxf(.001f, f.s * (1 + f.grow * k) * pop), a = f.rot * (k - .5f) * .6f; g[i] = {cx + f.p.x * U, cy - ((f.p.y - MIDY) * CE - f.p.z * SE) * U, cosf(a), sinf(a), sz * U / 128, ((f.p.y - MIDY) * SE + f.p.z * CE + 8) * 4096}; }
  // only the part that has something in it: the shapes, their paper border, shadows and little drawings
  float rad = U * .075f * (C.ink); int rr = (int)ceilf(rad), L = n * 16, Rt = 0, T = n * 16, Bt = 0; for (int i = 0; i < np; i++) for (int k = 0; k < part[i].d->nv; k++) { const SV &v = part[i].v[k]; L = std::min(L, (int)v.x); Rt = std::max(Rt, (int)v.x); T = std::min(T, (int)v.y); Bt = std::max(Bt, (int)v.y); }
  float fl = L / 16.f - rr - 2, fr = Rt / 16.f + rr + 3, ft = T / 16.f - rr - 2, fb = Bt / 16.f + rr + 3; auto grow = [&](float x, float y, float a, float b) { fl = minf(fl, x - a); fr = maxf(fr, x + a); ft = minf(ft, y - b); fb = maxf(fb, y + b); };
  if (s.pet) { V3 b = toWorld({0, 0, C.b[BODY].p.z}); grow(cx + (b.x + .06f) * U, cy + (MIDY * CE + b.z * SE) * U, 1.05f * U, .62f * U); for (int i = 0; i < nfx; i++) grow(g[i].x, g[i].y, 80 * g[i].k + 1, 80 * g[i].k + 1); } if (s.house) grow(cx + (s.hx + .08f) * U, cy + (MIDY * CE + s.hz * SE) * U, 1.66f * s.hs * U, .9f * s.hs * U);
  int X0 = std::max(0, (int)fl & ~7), X1 = std::min(n, (int)fr + 8 & ~7), Y0 = std::max(0, (int)ft & ~7), Y1 = std::min(n, (int)fb + 8 & ~7), wd = X1 - X0, ht = Y1 - Y0; w.x0 = X0; w.x1 = X1; w.y0 = Y0; w.y1 = Y1; if (wd <= 0 || ht <= 0 || !hold(w, wd, ht)) { w.x1 = X0; return; }
  Sample *buf = (Sample *)band.get(wd * ROWS * sizeof(Sample)); unsigned char *al = (unsigned char *)planes.get(wd * ht * 2), *fat = al + wd * ht; memset(al, 0, wd * ht * 2);
  // every triangle that shows waits in the list of the first strip it touches, then moves on to the next until it ends
  // 4 bytes each: which triangle of its part, and the next in the list. The parts follow each other, so the place in the list tells the part.
  int strips = (ht + ROWS - 1) / ROWS; const unsigned END = 65535; unsigned short *head = (unsigned short *)bins.get(strips * 2 + tris * 4), *wait = head + strips; unsigned used = 0; memset(head, 255, strips * 2);
  unsigned end[40]; // where each part's stretch of the list stops
  for (int i = np - 1; i >= 0; i--) { const unsigned short *ix = (const unsigned short *)(DATA + part[i].d->i); const SV *v = part[i].v; bool line = part[i].line, both = part[i].d->kind == 100; for (int t = 0, e = part[i].d->nt, lo; t < e; t++, ix += 3) if (seen(v + ix[0], v + ix[1], v + ix[2], line, both, lo)) { int b = std::max(0, (lo + 1 >> 4) - Y0) / ROWS; if (b < strips && used < END) { wait[used * 2] = (unsigned short)t; wait[used * 2 + 1] = head[b]; head[b] = (unsigned short)used++; } } end[i] = used; }
  for (int y0 = Y0, strip = 0; y0 < Y1; y0 += ROWS, strip++) {
    for (int i = 0; i < wd * ROWS; i++) { _mm_storeu_ps(buf[i].z, _mm_set1_ps(-1)); _mm_storeu_si128((__m128i *)buf[i].id, _mm_set1_epi32(-1)); }
    unsigned pi = 0; for (unsigned k = head[strip], after; k != END; k = after) { while (k >= end[pi]) pi--; while (pi + 1 < (unsigned)np && k < end[pi + 1]) pi++; after = wait[k * 2 + 1]; if (raster(part[pi], pi << 20, wait[k * 2], buf, X0, X1, Y1, y0) >= y0 + ROWS && strip + 1 < strips) { wait[k * 2 + 1] = head[strip + 1]; head[strip + 1] = (unsigned short)k; } }
    for (int y = y0; y < std::min(Y1, y0 + ROWS); y++) for (int x = X0; x < X1; x++) {
      const Sample &sm = buf[(y - y0) * wd + x - X0]; int cnt; V3 c = shade(part, sm, x, y, n, cx, cy, cnt) * .25f; float a = cnt * .25f;
      if (s.pet) for (int i = 0; i < nfx; i++) { float dx = x + .5f - g[i].x, dy = y + .5f - g[i].y, k = g[i].k; if (fabsf(dx) > 80 * k || fabsf(dy) > 80 * k || k < 1e-4f) continue; int kd = fx[i].kind; float d = glyph(kd, (dx * g[i].c - dy * g[i].s) / k, (dx * g[i].s + dy * g[i].c) / k), e = clampf(.5f - (d - (kd == PUFF || kd == STRAW ? 7 : 9)) * k), f = clampf(.5f - d * k); if (e <= 0) continue; if (fx[i].depth) { int hid = 0; for (int j = 0; j < 4; j++) hid += sm.z[j] > g[i].z; e *= 1 - hid * .25f; } c = c * (1 - e) + lerp(INK, FILL[kd], f) * e; a = e + a * (1 - e); }
      if (a > 0) { al[(y - Y0) * wd + x - X0] = (unsigned char)(a * 255 + .5f); top = std::min(top, y - Y0); bot = std::max(bot, y - Y0); } w.px[(y - Y0) * w.bw + x - X0] = (DWORD)(c.x * 255 + .5f) << 16 | (DWORD)(c.y * 255 + .5f) << 8 | (DWORD)(c.z * 255 + .5f);
    }
  }
  if (O.border) for (int j = -rr; j <= rr; j++) for (int i = -rr; i <= rr; i++) { // paper: the shape, grown by rad
    float k = clampf(rad + .5f - sqrtf((float)(i * i + j * j))); if (k <= 0) continue; __m128i kk = _mm_set1_epi16((short)(k * 256)), z = _mm_setzero_si128(); int x0 = std::max(0, -i), x1 = wd - std::max(0, i);
    for (int y = std::max(std::max(0, top - rr), -j); y < std::min(std::min(ht, bot + rr + 1), ht - j); y++) { unsigned char *o = fat + y * wd, *a = al + (y + j) * wd + i; int x = x0; for (; x + 16 <= x1; x += 16) { __m128i v = _mm_loadu_si128((__m128i *)(a + x)); if (k < 1) v = _mm_packus_epi16(_mm_srli_epi16(_mm_mullo_epi16(_mm_unpacklo_epi8(v, z), kk), 8), _mm_srli_epi16(_mm_mullo_epi16(_mm_unpackhi_epi8(v, z), kk), 8)); _mm_storeu_si128((__m128i *)(o + x), _mm_max_epu8(_mm_loadu_si128((__m128i *)(o + x)), v)); } for (; x < x1; x++) o[x] = std::max(o[x], (unsigned char)(a[x] * k)); } }
  float ox = .18f * rad, oy = -.42f * rad, h = 1 - minf(.5f, C.hop * .5f); int ix = (int)floorf(ox), iy = (int)floorf(oy); float tx = ox - ix, ty = oy - iy; V3 sh = toWorld({0, 0, C.b[BODY].p.z + (isCat ? .02f : .05f)}); sh.x += .06f;
  auto F8 = [&](int x, int y) { x -= X0; y -= Y0; return x < 0 || y < 0 || x >= wd || y >= ht ? 0.f : (float)fat[y * wd + x]; };
  Shade own = {sh.x, sh.z, cosf(F.h), sinf(F.h), 1 / ((isCat ? .62f : .6f) * h), 1 / ((isCat ? .92f : .72f) * h), .36f * h}, mat = {s.hx + .08f, s.hz - .05f, 1, 0, 1 / (1.62f * s.hs), 1 / (1.5f * s.hs), .34f};
  for (int y = Y0; y < Y1; y++) for (int x = X0; x < X1; x++) {
    float dark = 0, X = (x + .5f - cx) / U, Z = -((cy - y - .5f) / U + MIDY * CE) / SE; if (s.pet) shadow(own, X, Z, dark); if (s.house) shadow(mat, X, Z, dark);
    DWORD &o = w.px[(y - Y0) * w.bw + x - X0]; V3 c = V3{.09f, .05f, .16f} * dark; float a = dark;
    auto over = [&](V3 q, float k) { c = c * (1 - k) + q; a = a * (1 - k) + k; };
    if (O.border) { float d = F8(x, y) / 255, e = (mixf(mixf(F8(x + ix, y + iy), F8(x + ix + 1, y + iy), tx), mixf(F8(x + ix, y + iy + 1), F8(x + ix + 1, y + iy + 1), tx), ty)) / 255; V3 p = lerp(V3{.66f, .67f, .76f} * e, V3{d, d, d}, d); if (d > 0 || e > 0) over(p, mixf(e, d, d)); }
    float k = al[(y - Y0) * wd + x - X0] / 255.f; if (k > 0) over(V3{(float)(o >> 16 & 255), (float)(o >> 8 & 255), (float)(o & 255)} * (1 / 255.f), k);
    if (a <= 0) o = 0; else o = (DWORD)(minf(a, 1) * 255 + .5f) << 24 | (DWORD)(clampf(c.x, 0, a) * 255 + .5f) << 16 | (DWORD)(clampf(c.y, 0, a) * 255 + .5f) << 8 | (DWORD)(clampf(c.z, 0, a) * 255 + .5f);
  }
}
#include "pet-window.h"
