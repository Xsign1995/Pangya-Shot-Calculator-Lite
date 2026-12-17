/* ลูกหลังตกพื้น และความลาดของกรีนตามแนวพัตต์ จากแผนที่ (คำนวณอย่างเดียว)
   ความฝืดกับการเด้งเป็นค่าของพื้นแต่ละชนิดในแผนที่ การไหลใช้สูตรเดียวกับพัตต์ · วิธีเด้งและผลของสปินเป็นแบบประมาณ ไม่ใช่สูตรของเกม */
const PGRoll = (() => {
  const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, G = 34.295295715332, PULL = 1.1, DT = 0.02, LOSS = 0.65, SPIN = 20, SOFT = 4;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const near = (h, x, z, y) => { let r = null; for (const s of h.at(x, z)) if (!r || Math.abs(s.y - y) < Math.abs(r.y - y)) r = s; return r; };
  const gone = k => k === "water" || k === "outOfBounds";

  // path จาก PGEngine ไปทาง phi · spin -1 ถึง 1 (+ = แบ็ก) · คืน { from, rest, kind, time } พิกัดในแผนที่ หรือ null = ไม่แตะพื้น
  function run(S, path, phi, spin, shot) {
    const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD), b = S.ball, h = S.hole;
    const P = [b, ...path.map(([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] - (z * s + x * c) * Y])];
    let p = null, v = null, n = null;
    for (let i = 2; i < P.length && !n; i++) {
      const e = h.hit(P[i - 1], P[i]);
      if (i < P.length - 1 || !v) v = add(P[i], P[i - 1], -1).map(q => q / (3 * DT)); // จุดในเส้นทางห่างกัน 3 ก้าว
      if (!e || Math.hypot(e.p[0] - b[0], e.p[2] - b[2]) < 3 * Y) continue;
      if (shot === 3 && Math.abs(P[i][1] - b[1]) < 0.01 && Math.abs(e.n[1]) > 0.94) continue;
      p = e.p; n = e.n;
    }
    if (!v) return null;
    if (!n) p = P[P.length - 1];
    const way = Math.hypot(v[0], v[2]) || 1, back = [-v[0] / way, 0, -v[2] / way];
    let w = spin * SPIN, from = n && p, air = true; // w = ความเร็วผิวลูกจากสปิน
    for (let t = 0; t < 40; t += DT) {
      if (air) {
        if (!n) {
          const q = add(p, v, DT), e = h.hit(p, q);
          if (!e) { p = q; v[1] -= G * DT; if (p[1] < b[1] - 900) return null; continue; }
          p = e.p; n = e.n; from = from || p;
        }
        if (n[1] < 0) n = n.map(q => -q);
        const g = near(h, p[0], p[2], p[1]), kind = h.ground(p[0], p[2], p[1] + 0.5);
        if (!g || gone(kind)) return { from, rest: p, kind, time: t };
        const vn = dot(v, n);
        if (vn < 0) {
          // เด้ง: ความเร็วตามพื้นเหลือเท่าไรขึ้นกับความฝืด (LOSS ปรับให้เหล็กไม่ใส่สปินเด้งต่อราว 10 หลาบนกรีนตามคู่มือผู้เล่น)
          const T = add(v, n, -vn), N = add(T.map(q => q * Math.max(0, 1 - LOSS * Math.sqrt(g.kind[1] / 0.18))), add(back, n, -dot(back, n)), w * 0.5), up = -vn * g.kind[2];
          w *= 0.5;
          if (up < SOFT) { v = N; air = false; } else v = add(N, n, up);
        }
        p = add(p, n, 0.01); n = null;
        continue;
      }
      const g = near(h, p[0], p[2], p[1]), kind = h.ground(p[0], p[2], p[1] + 0.5);
      if (!g || gone(kind)) return { from, rest: p, kind, time: t };
      const k = g.n[1] < 0 ? g.n.map(q => -q) : g.n, fr = g.kind[1] * G * k[1], a = [PULL * G * k[0] * k[1], 0, PULL * G * k[2] * k[1]], sp = Math.hypot(v[0], v[2]);
      if (sp <= fr * DT * 1.5) { if (Math.hypot(a[0], a[2]) <= fr) return { from, rest: p, kind, time: t }; v = [a[0] * DT, 0, a[2] * DT]; }
      else v = [v[0] + (a[0] - v[0] / sp * fr) * DT, 0, v[2] + (a[2] - v[2] / sp * fr) * DT];
      const x = p[0] + v[0] * DT, z = p[2] + v[2] * DT, f = near(h, x, z, p[1]);
      if (!f) return { from, rest: p, kind: "outOfBounds", time: t };
      if (p[1] - f.y > 0.4 + Math.hypot(v[0], v[2]) * DT) { v[1] = 0; p = [x, p[1], z]; air = true; n = null; } else p = [x, f.y, z];
    }
    return { from, rest: p, kind: h.ground(p[0], p[2], p[1] + 0.5), time: 40 };
  }

  // จุดในแผนที่เทียบแนวธง: ไกล + = เลยธง, ขวา + (หลา)
  function local(S, p) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), dx = p[0] - S.pin[0], dz = p[2] - S.pin[2];
    return { far: (dx * c - dz * s) / Y, right: (-dx * s - dz * c) / Y };
  }

  // หาจุดตกที่ทำให้ลูกไปหยุดที่ธง · aim(ระยะ, สูง, หมุนจากแนวธง) = คำนวณช็อตไปจุดนั้น · k = ตัวปรับระยะกลิ้ง
  function settle(S, aim, spin, shot, k, plan) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD);
    let at = { far: 0, right: 0 }, best = null;
    for (let i = 0; i < (plan ? 7 : 1); i++) {
      const x = S.pin[0] + (at.far * c - at.right * s) * Y, z = S.pin[2] - (at.far * s + at.right * c) * Y;
      const g = i ? near(S.hole, x, z, S.pin[1]) : { y: S.pin[1] };
      if (!g) break;
      const dx = x - S.ball[0], dz = z - S.ball[2], phi = Math.atan2(-dz, dx) / RAD, turn = ((phi - S.phi + 540) % 360 + 360) % 360 - 180;
      const R = aim(Math.hypot(dx, dz) / Y, (g.y - S.ball[1]) / M, i ? turn : 0);
      if (!R || !R.ok || R.pct > 1) break;
      const q = run(S, R.path, i ? phi : S.phi, spin, shot);
      if (!q) break;
      const f = local(S, q.from), e = local(S, q.rest), end = { far: f.far + (e.far - f.far) * k, right: f.right + (e.right - f.right) * k };
      const miss = Math.hypot(end.far, end.right) + (gone(q.kind) ? 1000 : 0);
      if (!best || miss < best.miss) best = { R, turn: i ? turn : 0, phi: i ? phi : S.phi, from: f, end, kind: q.kind, miss, raw: { far: e.far - f.far, right: e.right - f.right }, roll: Math.hypot(end.far - f.far, end.right - f.right) };
      if (miss < 0.4) break;
      at = { far: at.far - end.far * 0.8, right: at.right - end.right * 0.8 };
    }
    return best;
  }

  // ความลาดและความฝืดตามแนวพัตต์: f(ขวา, ไปทางธง) หน่วยของฉาก → [ขึ้น, ไหลไปขวา, ความฝืด]
  function green(S) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), D = Math.hypot(S.pin[0] - S.ball[0], S.pin[2] - S.ball[2]);
    const W = Math.ceil(6 + D * 0.2), L = Math.ceil(D) + 4, nx = 2 * W + 1, T = new Float32Array(nx * (L + 1) * 3), dy = S.pin[1] - S.ball[1];
    for (let j = 0; j <= L; j++) for (let i = 0; i < nx; i++) {
      const x = i - W, g = near(S.hole, S.ball[0] + j * c - x * s, S.ball[2] - j * s - x * c, S.ball[1] + dy * Math.min(1, j / D)), o = (j * nx + i) * 3;
      if (!g) { T[o + 2] = 0.5; continue; }
      const n = g.n;
      T[o] = -(n[0] * c - n[2] * s) / n[1]; T[o + 1] = (-n[0] * s - n[2] * c) / n[1]; T[o + 2] = g.kind[1];
    }
    const out = [0, 0, 0];
    return (x, z) => {
      const a = Math.min(nx - 1.001, Math.max(0, x + W)), b = Math.min(L - 0.001, Math.max(0, z)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, o = (j * nx + i) * 3;
      for (let k = 0; k < 3; k++) out[k] = (T[o + k] * (1 - u) + T[o + 3 + k] * u) * (1 - v) + (T[o + nx * 3 + k] * (1 - u) + T[o + nx * 3 + 3 + k] * u) * v;
      return out;
    };
  }
  return { run, settle, green, local, gone };
})();
