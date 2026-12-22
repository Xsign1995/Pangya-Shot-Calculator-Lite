/* ช่วงลูกลอยของช็อตปกติ (ขั้นตอนเดียวกับ simulate ใน PGEngine) ไว้วัดความเร็ว WebAssembly ใน device.js
   clang --target=wasm32 -O3 -msimd128 -nostdlib -Wl,--no-entry -Wl,--export=one -Wl,--export=four -Wl,--export=__heap_base -Wl,--initial-memory=4194304 fly.c -o fly.wasm
   K: windX windZ rsk kc km spinStep targetY · IN: vx vy vz rotS rotC ต่อช็อต · OUT: x z */
typedef float f4 __attribute__((vector_size(16)));
typedef int i4 __attribute__((vector_size(16)));
#include <wasm_simd128.h>
#define STEP 0.02f
#define GM (34.295295715332 * 0.045926999)
void one(const double *K, const double *in, double *out, int n) {
  for (int s = 0; s < n; s++, in += 5, out += 2) {
    double vx = in[0], vy = in[1], vz = in[2], r = in[3], kc = K[3] * in[4], x = 0, y = 0, z = 0; int top = 0;
    for (int i = 0; i < 3000; i++) {
      double L = __builtin_sqrt(vx * vx + vz * vz), k = L > 0 ? kc / L : 0, m = __builtin_sqrt(vx * vx + vy * vy + vz * vz) * 0.00008;
      double fx = -vz * k + K[0] - vx * m, fy = K[2] * r - GM - vy * m, fz = vx * k + K[1] - vz * m;
      double bx = x, by = y, bz = z;
      vx += fx * K[4]; vy += fy * K[4]; vz += fz * K[4]; x += vx * 0.02; y += vy * 0.02; z += vz * 0.02; r -= K[5];
      if (vy < 0) top = 1;
      if (top && y <= K[6]) {
        double d = y != by ? __builtin_fabs((K[6] - by) / (y - by)) * 0.02 : 0.02;
        x = bx + vx * d; z = bz + vz * d; break;
      }
    }
    out[0] = x; out[1] = z;
  }
}
static inline f4 root(f4 v) { return (f4)wasm_f32x4_sqrt((v128_t)v); }
static inline f4 pick(i4 m, f4 a, f4 b) { return (f4)(((i4)a & m) | ((i4)b & ~m)); }
void four(const double *K, const float *in, float *out, int n) {
#define S(v) ((f4){v, v, v, v})
#define G(j) ((f4){in[j], in[5 + j], in[10 + j], in[15 + j]})
  const f4 wx = S((float)K[0]), wz = S((float)K[1]), rk = S((float)K[2]), kk = S((float)K[3]), km = S((float)K[4]), rs = S((float)K[5]), ty = S((float)K[6]), gm = S((float)GM), st = S(STEP), z0 = S(0.f), dr = S(0.00008f);
  for (int s = 0; s < n; s += 4, in += 20, out += 8) {
    f4 vx = G(0), vy = G(1), vz = G(2), r = G(3), kc = kk * G(4), x = z0, y = z0, z = z0, X = z0, Z = z0; i4 top = {0}, done = {0};
    for (int i = 0; i < 3000; i++) {
      f4 L = root(vx * vx + vz * vz), k = kc / L, m = root(vx * vx + vy * vy + vz * vz) * dr;
      f4 fx = wx - vz * k - vx * m, fy = rk * r - gm - vy * m, fz = vx * k + wz - vz * m, by = y, bx = x, bz = z;
      vx += fx * km; vy += fy * km; vz += fz * km; x += vx * st; y += vy * st; z += vz * st; r -= rs;
      top |= vy < z0;
      i4 hit = top & (y <= ty) & ~done;
      if (wasm_v128_any_true((v128_t)hit)) {
        f4 d = (ty - by) / (y - by) * st; d = pick(d < z0, -d, d);
        X = pick(hit, bx + vx * d, X); Z = pick(hit, bz + vz * d, Z); done |= hit;
        if (wasm_i32x4_all_true((v128_t)done)) break;
      }
    }
    for (int j = 0; j < 4; j++) { out[j * 2] = X[j]; out[j * 2 + 1] = Z[j]; }
  }
}
