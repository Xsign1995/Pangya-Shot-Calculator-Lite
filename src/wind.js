/* อ่านความเร็วและทิศลมจากหน้าปัดลมที่เกมวาด (อ่านพิกเซลของ canvas อย่างเดียว · ทำในเธรดแยกเหมือน lie.js)
   เกมเลิกเขียนค่าลมลงหน้าเว็บตั้งแต่ 2026-12-29 เหลือแค่ภาพ · ลูกศรเป็นโมเดล 3 มิติหมุนรอบแกนตัวเอง จึงฉายรูปทรงแบบเดียวกับเกมแล้วปรับมุมจนทับภาพพอดี */
const PGWind = (() => {
  // หน่วย = จอเกมสูง 480 · จุดศูนย์กลาง = แกนลูกศร (50 จากขอบขวา 57 จากขอบล่าง) · FACE = รัศมีพื้นหน้าปัดที่ลูกศรอยู่ RIM = กลางวงแหวน
  const HALF = 43, FACE = 32, RIM = 37, RAD = Math.PI / 180, TILT = 70 * RAD, FAR = 212.5, ZOOM = 300, GW = 12, GH = 16;
  // จุดบนผิวลูกศร [x, y, z] หนึ่งในสี่ส่วน (สมมาตรซ้ายขวาบนล่าง) · −z = ปลาย
  const quarter = a => a.flatMap(([x, y, z]) => [[x, y, z], [-x, y, z], [x, -y, z], [-x, -y, z]]);
  const NECK = [[4.05, 2.74, -0.98], [0, 3.21, -1]];
  const PARTS = [quarter([[8.55, 1.12, 14.67], [5.28, 3.38, 14.67], [0, 4.03, 14.67], [6.62, 0.98, -0.99], ...NECK]), quarter([[13.17, 0.2, -0.97], [7.22, 2.01, -0.98], [0, 0.95, -13.23], [0, 0.19, -15.79], ...NECK])];

  // ขอบนอกของจุดทั้งหมด เป็นเส้น [nx, ny, c]: จุดอยู่ข้างในเมื่อ nx·x + ny·y ≤ c ทุกเส้น
  function hull(p) {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = q => { const h = []; for (const c of q) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break; h.pop(); } h.push(c); } h.pop(); return h; };
    const h = [...half(p), ...half(p.slice().reverse())];
    return h.map((a, i) => { const b = h[(i + 1) % h.length], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l, (x * a[0] + y * a[1]) / l]; });
  }
  // เงาของลูกศรบนจอ (x ขวา, y ลง) · turn = มุมที่ลูกศรหันทวนเข็ม, roll = หมุนรอบแกน, top = มุมสูง (กล้องอยู่ตรงหัว)
  function shape(turn, roll, top) {
    const c = Math.cos(turn), s = Math.sin(turn), d = Math.cos(roll), e = Math.sin(roll), u = Math.sin(TILT), v = Math.cos(TILT);
    return PARTS.map(P => hull(P.map(([x, y, z]) => {
      const a = x * d - y * e, h = x * e + y * d, X = a * c + z * s, Z = z * c - a * s, k = ZOOM / (FAR - (top ? h : h * u + Z * v));
      return [X * k, (top ? Z : Z * u - h * v) * k];
    })));
  }
  // ภาพย่อ: แต่ละช่องมีลูกศรอยู่กี่ส่วน (0-1) · −1 = ไม่ใช้ (นอกหน้าปัดหรือใต้ตัวเลข)
  function field(g, box) {
    const N = Math.max(32, Math.min(80, Math.floor(2 * FACE * g.u))), size = 2 * FACE / N, f = new Float32Array(N * N).fill(-1);
    const spots = r => { const o = []; for (let i = 0; i < 72; i++) { const a = i * 5 * RAD, x = Math.floor(g.cx + Math.cos(a) * r * g.u), y = Math.floor(g.cy + Math.sin(a) * r * g.u); if (x >= 0 && y >= 0 && x < g.n && y < g.n && !(i > 1 && i < 16)) o.push((y * g.n + x) * 4); } return o; }; // เว้นมุมขวาล่างที่มีตัวเลข
    const mid = a => a.sort((x, y) => x - y)[a.length >> 1], face = spots(30.5), back = [0, 1, 2, 3].map(c => mid(face.map(p => g.d[p + c]))), rim = mid(spots(RIM).map(p => g.d[p + 3]));
    if (!(rim > 60)) return null; // ไม่มีวงแหวนทึบตรงนี้ = ไม่ใช่หน้าปัดลม
    // พื้นหน้าปัดโปร่งแสง ลูกศรทึบ: ความทึบบอกสัดส่วนได้ละเอียดกว่าพิกเซล · พื้นทึบด้วย = ดูสีฟ้าแทน
    const clear = rim - back[3] > 24, tone = p => g.d[p + 2] - g.d[p], base = back[2] - back[0];
    let peak = 0;
    if (!clear) for (let y = 0; y < g.n; y++) for (let x = 0; x < g.n; x++) if (Math.hypot(x + 0.5 - g.cx, y + 0.5 - g.cy) < 24 * g.u) peak = Math.max(peak, tone((y * g.n + x) * 4) - base);
    if (!clear && peak < 60) return null;
    const cover = p => clear ? (g.d[p + 3] - back[3]) / (rim - back[3]) : (tone(p) - base) / 0.5 / peak - 0.3;
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * size - FACE, y = (j + 0.5) * size - FACE;
      if (Math.hypot(x, y) > FACE - 2 || box && x > box[0] - 2 && y > box[1] - 2) continue;
      const x0 = Math.max(0, Math.round(g.cx + (x - size / 2) * g.u)), x1 = Math.min(g.n, Math.max(x0 + 1, Math.round(g.cx + (x + size / 2) * g.u))), y0 = Math.max(0, Math.round(g.cy + (y - size / 2) * g.u)), y1 = Math.min(g.n, Math.max(y0 + 1, Math.round(g.cy + (y + size / 2) * g.u)));
      let s = 0;
      for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) s += Math.min(1, Math.max(0, cover((b * g.n + a) * 4)));
      sum += f[j * N + i] = s / (x1 - x0) / (y1 - y0);
    }
    return { f, N, size, area: sum * size * size, at: (i, j) => [((Math.round(g.cx + i * size * g.u - FACE * g.u) + Math.round(g.cx + (i + 1) * size * g.u - FACE * g.u)) / 2 - g.cx) / g.u, ((Math.round(g.cy + j * size * g.u - FACE * g.u) + Math.round(g.cy + (j + 1) * size * g.u - FACE * g.u)) / 2 - g.cy) / g.u] };
  }
  // ช่องที่ใช้คิด: [x, y, ส่วนที่เห็น] · hop = ข้ามกี่ช่อง (ค้นหยาบ)
  const cells = (F, hop) => { const o = []; for (let j = hop >> 1; j < F.N; j += hop) for (let i = hop >> 1; i < F.N; i += hop) { const v = F.f[j * F.N + i]; if (v >= 0) o.push([...F.at(i, j), v]); } return o; };
  const seen = (H, x, y, soft) => { let r = -9; for (const h of H) { let d = -99; for (const [a, b, c] of h) { const t = a * x + b * y - c; if (t > d) d = t; } r = Math.max(r, 0.5 - d / soft); } return r < 0 ? 0 : r > 1 ? 1 : r; };
  // ต่างจากภาพเท่าไร (ผลรวมกำลังสอง) · out = เก็บส่วนต่างรายช่อง
  function miss(C, H, soft, out) { let s = 0; for (let i = 0; i < C.length; i++) { const d = seen(H, C[i][0], C[i][1], soft) - C[i][2]; if (out) out[i] = d; s += d * d; } return s; }
  // ลูกศรแบนที่เกมใช้เมื่อวาด 3 มิติไม่ได้ (กรอบ 100 ย่อ 0.8) หมุนบนจอตรง ๆ · คืนเป็นสองชิ้นเหมือนกัน
  const FLAT = [[[-11, -5], [11, -5], [11, 30], [-11, 30]], [[0, -33], [24, -5], [-24, -5]]];
  const plain = turn => FLAT.map(P => hull(P.map(([x, y]) => [(x * Math.cos(turn) + y * Math.sin(turn)) * 0.8, (y * Math.cos(turn) - x * Math.sin(turn)) * 0.8])).map(([a, b, c]) => [a, b, c + 2])); // + ครึ่งหนึ่งของเส้นขอบ

  // มุมลูกศร (องศาทวนเข็ม เทียบทิศที่กล้องหัน) และความไม่ตรง (0 = ทับพอดี) หรือ null = ไม่ชัด
  let last = null; // คำตอบครั้งก่อน: ยังหันทางเดิมก็ไม่ต้องค้นทั้งวง
  function arrow(F, top) {
    const a = last && last.top === top && arrowFrom(F, top, last), c = a && a.bad < 0.07 ? a : arrowFrom(F, top, null, [0]), f = c && c.bad < 0.07 ? null : arrowFrom(F, top, null, [1]), b = f && (!c || f.bad < c.bad) ? f : c;
    last = b && { top, a: b.deg * RAD, kind: b.flat };
    return b;
  }
  function arrowFrom(F, top, near, kinds = [near && near.kind]) {
    if (F.area < 40) return null; // หันสันเข้ากล้องยังกินที่ราว 180 ช่อง
    const few = cells(F, Math.max(1, Math.round(F.N / 27))), all = cells(F, 1), wide = F.size * Math.max(1, Math.round(F.N / 27));
    const flat = a => Math.atan2(Math.sin(a), top ? Math.cos(a) : Math.cos(a) * Math.sin(TILT)); // เกมคูณแบบนี้กับลูกศรแบน
    const model = (kind, a, r) => kind ? plain(flat(a)) : shape(a, r, top);
    const start = [];
    for (const kind of kinds) for (let a = near ? near.a / RAD : 0, n = near ? 1 : 30; n--; a += 12) for (let r = 0; r < (kind ? 1 : 180); r += 30) start.push([miss(few, model(kind, a * RAD, r * RAD), wide), kind, a * RAD, r * RAD]);
    start.sort((p, q) => p[0] - q[0]);
    let best = null;
    for (const [, kind, a0, r0] of start.slice(0, 4)) {
      // Gauss-Newton สองตัวแปร (ลูกศรแบนมีแค่มุม)
      let a = a0, r = r0, s = miss(all, model(kind, a, r), F.size), e = new Float64Array(all.length), da = new Float64Array(all.length), dr = new Float64Array(all.length), damp = 0.01;
      for (let n = 0; n < 12; n++) {
        const h = 0.02;
        miss(all, model(kind, a, r), F.size, e); miss(all, model(kind, a + h, r), F.size, da); if (!kind) miss(all, model(kind, a, r + h), F.size, dr);
        let aa = 0, ar = 0, rr = 0, ae = 0, re = 0;
        for (let i = 0; i < e.length; i++) { const p = (da[i] - e[i]) / h, q = kind ? 0 : (dr[i] - e[i]) / h; aa += p * p; ar += p * q; rr += q * q; ae += p * e[i]; re += q * e[i]; }
        const A = aa * (1 + damp), R = rr * (1 + damp) + 1e-6 + aa * 0.001, D = A * R - ar * ar, x = Math.max(-0.2, Math.min(0.2, -(ae * R - re * ar) / D)), y = kind ? 0 : Math.max(-0.4, Math.min(0.4, -(re * A - ae * ar) / D)), t = miss(all, model(kind, a + x, r + y), F.size);
        if (t < s) { a += x; r += y; s = t; damp /= 4; if (Math.abs(x) < 2e-5 && Math.abs(y) < 2e-4) break; } else if ((damp = damp * 8 + 0.01) > 100) break;
      }
      const area = F.area / F.size / F.size, bad = Math.sqrt(s / Math.max(1, area));
      if (!best || bad < best.bad) best = { deg: (a / RAD % 360 + 360) % 360, bad, roll: r / RAD, flat: kind };
    }
    return best.bad < 0.4 ? best : null;
  }

  // แม่แบบตัวเลขชุดเดียวกับหน้าปัดพื้น และตัว m ที่ปิดท้าย
  const T = PGDigits.map(([c, ar, s]) => { const b = atob(s), t = new Float32Array(GW * GH); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); t[i * 2] = (v >> 4) / 15; t[i * 2 + 1] = (v & 15) / 15; } return { c, ar, t }; });
  // ความเร็วลม: ก้อนสว่างขอบดำที่มุมขวาล่าง ปิดท้ายด้วย m · คืน { v, box: [ซ้าย, บน] ของตัวเลข } หรือ null
  function speed(g) {
    const x0 = Math.max(0, Math.floor(g.cx - 6 * g.u)), y0 = Math.max(0, Math.floor(g.cy + 13 * g.u)), w = Math.min(g.n, Math.ceil(g.cx + 42 * g.u)) - x0, h = Math.min(g.n, Math.ceil(g.cy + 38 * g.u)) - y0, got = [];
    if (w < 20 || h < 12) return null;
    for (const t of [120, 150, 185, 215]) for (const tint of [false, true]) {
      const on = p => { const r = g.d[p], q = g.d[p + 1], b = g.d[p + 2]; return g.d[p + 3] > 90 && (tint ? Math.max(r, q, b) - Math.min(r, q, b) > 45 && r * 0.3 + q * 0.5 + b * 0.2 > t : Math.min(r, q, b) > t); };
      const lab = new Int16Array(w * h), list = [];
      for (let s = 0; s < w * h; s++) {
        if (lab[s] || !on(((y0 + Math.floor(s / w)) * g.n + x0 + s % w) * 4)) continue;
        const id = list.length + 1, st = [s], b = { id, x0: w, x1: 0, y0: h, y1: 0, n: 0 }; lab[s] = id;
        while (st.length) {
          const p = st.pop(), x = p % w, y = (p - x) / w;
          b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
          for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && !lab[q] && on(((y0 + Math.floor(q / w)) * g.n + x0 + q % w) * 4)) { lab[q] = id; st.push(q); }
        }
        list.push(b);
      }
      const wide = b => b.x1 - b.x0 + 1, tall = b => b.y1 - b.y0 + 1, L = list.filter(b => tall(b) > 5 * g.u && tall(b) < 16 * g.u && b.n > 8 && b.y0 > 0 && b.y1 < h - 1);
      for (const m of L.filter(b => wide(b) > tall(b) * 1.05 && wide(b) < 22 * g.u)) {
        let x = m.x0, txt = "", bad = 0, first = null;
        for (const b of L.filter(b => b.x1 < m.x0 + 1).sort((p, q) => q.x0 - p.x0)) {
          if (x - b.x1 > 5 * g.u || tall(b) < tall(m) * 1.02 || tall(b) > tall(m) * 1.8 || Math.abs(b.y1 - m.y1) > 2 * g.u || first && Math.abs(tall(b) - tall(first)) > 1.5 * g.u) break;
          const c = digit(lab, w, b); if (!c.sure) { first = null; break; } // มีตัวเลขอีกตัวที่อ่านไม่ออก: 12 ต้องไม่กลายเป็น 2
          txt = c.c + txt; bad = Math.max(bad, c.e); first = b; x = b.x0;
        }
        if (first && txt.length < 3 && +txt < 16) got.push({ v: +txt, bad, box: [(x0 + first.x0 - g.cx) / g.u, (y0 + first.y0 - g.cy) / g.u] });
      }
    }
    if (!got.length) return null;
    const best = got.reduce((a, b) => b.bad < a.bad ? b : a);
    return got.every(a => a.v === best.v || a.bad > best.bad + 0.06) ? best : null; // อ่านได้คนละเลขและชัดพอกัน = ไม่เชื่อ
  }
  function digit(lab, W, b) {
    const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, g = new Float32Array(GW * GH), Q = 5;
    for (let j = 0; j < GH * Q; j++) for (let i = 0; i < GW * Q; i++) if (lab[(b.y0 + Math.floor((j + 0.5) * h / GH / Q)) * W + b.x0 + Math.floor((i + 0.5) * w / GW / Q)] === b.id) g[Math.floor(j / Q) * GW + Math.floor(i / Q)] += 1 / Q / Q;
    let best = { c: "", e: 9 }, next = 9; // next = ตัวอื่นที่ใกล้รองลงมา
    for (const { c, ar, t } of T) { let d = 0; for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - t[i]); d = d / g.length + 0.2 * Math.abs(Math.log(w / h / ar)); if (d < best.e) { if (c !== best.c) next = best.e; best = { c, e: d }; } else if (c !== best.c) next = Math.min(next, d); }
    return { ...best, sure: best.e < 0.21 || best.e < 0.32 && next - best.e > 0.06 };
  }
  // g = { n, u: พิกเซลต่อหน่วย, cx, cy, top, d } → { ws, deg, bad } · deg = ทิศลมเทียบทิศที่กล้องหัน (+ = ขวา เหมือนที่เกมเคยเขียน)
  function parse(g) {
    const s = speed(g), F = field(g, s ? s.box : [2, 17]);
    let a = F && arrow(F, !!g.top);
    if (a && a.bad > 0.07 || F && !a) { const b = arrow(F, !g.top); if (b && !b.flat && (!a || b.bad < 0.8 * a.bad)) a = b; } // บอกมุมมองมาผิด (กำลังสลับ) หรือไม่รู้
    return F && { ws: s ? s.v : null, deg: a ? (360 - a.deg) % 360 : null, bad: a ? a.bad : null };
  }
  // ตำแหน่งบน canvas · at = { x, y, u } ของแกนลูกศรในหน่วยของหน้าเว็บ (จาก PGReader.dial)
  function place(cv, at, top) {
    if (!at || !cv.width || !cv.clientWidth) return null;
    const k = cv.width / cv.clientWidth, n = Math.ceil(2 * HALF * at.u * k), x = at.x * k, y = at.y * k, x0 = Math.round(x - n / 2), y0 = Math.round(y - n / 2);
    return n < 50 || n > 1200 ? null : { x0, y0, n, u: at.u * k, cx: x - x0, cy: y - y0, top, wind: true };
  }
  return { parse, place, shape, HALF };
})();
