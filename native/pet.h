// Small maths kit for pet.cpp: vectors, rotations, and "four at once" numbers for painting.
#pragma once
#include <math.h>
#include <smmintrin.h>
const float PI = 3.14159265f;
static float clampf(float x, float a = 0, float b = 1) { return x < a ? a : x > b ? b : x; }
static float mixf(float a, float b, float t) { return a + (b - a) * t; }
static float ss(float a, float b, float x) { float t = clampf((x - a) / (b - a)); return t * t * (3 - 2 * t); }
static float damp(float a, float b, float k, float dt) { return mixf(b, a, expf(-k * dt)); }
static float wrap(float a) { return atan2f(sinf(a), cosf(a)); }
static float maxf(float a, float b) { return a > b ? a : b; }
static float minf(float a, float b) { return a < b ? a : b; }
static unsigned seed = 1;
static float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.f; }

struct V3 { float x, y, z; };
static V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static float len(V3 a) { return sqrtf(dot(a, a)); }
static V3 lerp(V3 a, V3 b, float t) { return a + (b - a) * t; }
struct Q { float x, y, z, w; };
static Q operator*(Q a, Q b) { return {a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z}; }
static Q norm(Q q) { float l = 1 / sqrtf(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w); return {q.x * l, q.y * l, q.z * l, q.w * l}; }
static Q qx(float a) { return {sinf(a / 2), 0, 0, cosf(a / 2)}; }
static Q qy(float a) { return {0, sinf(a / 2), 0, cosf(a / 2)}; }
static Q qz(float a) { return {0, 0, sinf(a / 2), cosf(a / 2)}; }
static Q yxz(float x, float y, float z) { return qy(y) * qx(x) * qz(z); }
static Q xyz(float x, float y, float z) { return qx(x) * qy(y) * qz(z); }
static Q between(V3 a, V3 b) { float r = dot(a, b) + 1; if (r < 1e-6f) return {0, 0, 1, 0}; V3 c = cross(a, b); return norm({c.x, c.y, c.z, r}); }
static Q slerp(Q a, Q b, float t) { float c = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w; if (c < 0) { b = {-b.x, -b.y, -b.z, -b.w}; c = -c; } float p = 1 - t, q = t; if (c < 0.9995f) { float h = acosf(c), s = sinf(h); p = sinf(p * h) / s; q = sinf(q * h) / s; } return norm({a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q, a.w * p + b.w * q}); }
static V3 rot(Q q, V3 v) { V3 u = {q.x, q.y, q.z}, t = cross(u, v) * 2; return v + t * q.w + cross(u, t); }

struct M { float a[12]; }; // 3 rows of 4
static M operator*(const M &p, const M &q) { M r; for (int i = 0; i < 3; i++) for (int j = 0; j < 4; j++) r.a[i * 4 + j] = p.a[i * 4] * q.a[j] + p.a[i * 4 + 1] * q.a[4 + j] + p.a[i * 4 + 2] * q.a[8 + j] + (j == 3 ? p.a[i * 4 + 3] : 0); return r; }
static V3 dir(const M &m, V3 v) { return {m.a[0] * v.x + m.a[1] * v.y + m.a[2] * v.z, m.a[4] * v.x + m.a[5] * v.y + m.a[6] * v.z, m.a[8] * v.x + m.a[9] * v.y + m.a[10] * v.z}; }
static V3 pt(const M &m, V3 v) { return dir(m, v) + V3{m.a[3], m.a[7], m.a[11]}; }
static M trs(V3 p, Q q, V3 s) { V3 x = rot(q, {s.x, 0, 0}), y = rot(q, {0, s.y, 0}), z = rot(q, {0, 0, s.z}); return {x.x, y.x, z.x, p.x, x.y, y.y, z.y, p.y, x.z, y.z, z.z, p.z}; }

struct F4 { __m128 v; F4() {} F4(__m128 a) : v(a) {} F4(float a) : v(_mm_set1_ps(a)) {} };
#define OP(o, f) static __forceinline F4 operator o(F4 a, F4 b) { return f(a.v, b.v); }
OP(+, _mm_add_ps) OP(-, _mm_sub_ps) OP(*, _mm_mul_ps) OP(/, _mm_div_ps) OP(<, _mm_cmplt_ps) OP(>, _mm_cmpgt_ps) OP(&, _mm_and_ps) OP(|, _mm_or_ps)
static __forceinline F4 operator-(F4 a) { return _mm_xor_ps(a.v, _mm_set1_ps(-0.f)); }
static __forceinline F4 fmin(F4 a, F4 b) { return _mm_min_ps(a.v, b.v); }
static __forceinline F4 fmax(F4 a, F4 b) { return _mm_max_ps(a.v, b.v); }
static __forceinline F4 fabs4(F4 a) { return _mm_andnot_ps(_mm_set1_ps(-0.f), a.v); }
static __forceinline F4 flr(F4 a) { return _mm_floor_ps(a.v); }
static __forceinline F4 fract(F4 a) { return a - flr(a); }
static __forceinline F4 sq(F4 a) { return _mm_sqrt_ps(a.v); }
static __forceinline F4 sel(F4 m, F4 a, F4 b) { return _mm_blendv_ps(b.v, a.v, m.v); }
static __forceinline F4 on(F4 m) { return m & F4(1.f); }
static __forceinline bool any(F4 m) { return _mm_movemask_ps(m.v) != 0; }
static __forceinline F4 clamp4(F4 x, F4 a = 0.f, F4 b = 1.f) { return fmin(fmax(x, a), b); }
static __forceinline F4 mix(F4 a, F4 b, F4 t) { return a + (b - a) * t; }
static __forceinline F4 smooth(float a, float b, F4 x) { F4 t = clamp4((x - a) * (1 / (b - a))); return t * t * (F4(3.f) - t * 2.f); }
static F4 sin4(F4 x) { x = x * 0.15915494f; x = x - flr(x + 0.5f); F4 y = x * (F4(8.f) - fabs4(x) * 16.f); return y * (fabs4(y) * 0.225f + 0.775f); }
static F4 cos4(F4 x) { return sin4(x + PI / 2); }
static F4 atan4(F4 y, F4 x) { F4 ax = fabs4(x), ay = fabs4(y), a = fmin(ax, ay) / fmax(fmax(ax, ay), 1e-9f), s = a * a, r = ((s * -0.0464964749f + 0.15931422f) * s - 0.327622764f) * s * a + a; r = sel(ay > ax, F4(PI / 2) - r, r); r = sel(x < 0.f, F4(PI) - r, r); return sel(y < 0.f, -r, r); }
static F4 asin4(F4 x) { return atan4(x, sq(fmax(F4(1.f) - x * x, 0.f))); }
static __forceinline F4 len2(F4 x, F4 y) { return sq(x * x + y * y); }
static __forceinline F4 len3(F4 x, F4 y, F4 z) { return sq(x * x + y * y + z * z); }
static __forceinline F4 hash(F4 x, F4 y, F4 z) { x = fract(x * .1031f); y = fract(y * .1031f); z = fract(z * .1031f); F4 d = x * (z + 31.32f) + y * (y + 31.32f) + z * (x + 31.32f); x = x + d; y = y + d; z = z + d; return fract((x + y) * z); }
static F4 noise(F4 x, F4 y, F4 z) { // hash() at the 8 corners of a cube, sharing what they have in common
  F4 i = flr(x), j = flr(y), k = flr(z), f = x - i, g = y - j, h = z - k; f = f * f * (F4(3.f) - f * 2.f); g = g * g * (F4(3.f) - g * 2.f); h = h * h * (F4(3.f) - h * 2.f);
  F4 x0 = fract(i * .1031f), x1 = fract((i + 1.f) * .1031f), y0 = fract(j * .1031f), y1 = fract((j + 1.f) * .1031f), z0 = fract(k * .1031f), z1 = fract((k + 1.f) * .1031f), v0 = y0 * (y0 + 31.32f), v1 = y1 * (y1 + 31.32f);
  auto layer = [&](F4 z) { F4 a = x0 * z * 2.f + (x0 + z) * 31.32f, b = x1 * z * 2.f + (x1 + z) * 31.32f; auto at = [&](F4 x, F4 y, F4 d) { return fract((x + y + d + d) * (z + d)); }; return mix(mix(at(x0, y0, a + v0), at(x1, y0, b + v0), f), mix(at(x0, y1, a + v1), at(x1, y1, b + v1), f), g); };
  return mix(layer(z0), layer(z1), h);
}
struct C4 { F4 r, g, b; C4() {} C4(F4 x, F4 y, F4 z) : r(x), g(y), b(z) {} C4(float x, float y, float z) : r(x), g(y), b(z) {} C4(V3 c) : r(c.x), g(c.y), b(c.z) {} };
static __forceinline C4 mix(C4 a, C4 b, F4 t) { return {mix(a.r, b.r, t), mix(a.g, b.g, t), mix(a.b, b.b, t)}; }
static __forceinline C4 operator*(C4 a, C4 b) { return {a.r * b.r, a.g * b.g, a.b * b.b}; }
static __forceinline C4 operator*(C4 a, F4 b) { return {a.r * b, a.g * b, a.b * b}; }
