/* สไตล์การตีแบบ "ปล่อยไหล" และ "สปินช็อต": หาจุดตกที่ลูกเด้ง/ไหลต่อ หรือสปินพาวิ่ง แล้วลงหลุมหรือหยุดใกล้หลุมที่สุด (คำนวณอย่างเดียว)
   แปลงจาก rollshot.py ของโปรแกรม PC (Finder, spins, best_spin) คะแนนและลำดับการหาตรงกับต้นฉบับ · ตรวจด้วย tools/test_styles.py
   spin + = backspin (หน่วย /30 แบบที่เกมแสดง) · ระยะเยื้อง + = ขวาของแนวไปธง
   สปินช็อต = กดลูกศรค้างตอนตี + ติด Pangya: ลูกหยุดค้างแล้วสปินพาวิ่ง นับเฉพาะลูกที่ลงหลุมในช่วงนั้น */
const PGStyle = (() => {
  const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, BRK = 0.00875, COBRA = 3;
  const seq = (a, b, k) => { const o = []; for (let i = a; i <= b; i++) o.push(i * k); return o; };
  const BACK = 90, PAST = 3, STEP = 5, SS_PAST = 12; // ลองจุดตกตั้งแต่ก่อนธง BACK ถึงเลยธง PAST หลา
  const GRID = [seq(-5, 5, 0.5), seq(-18, 18, 0.1)], FINE = [seq(-6, 6, 0.25), seq(-12, 12, 0.1)], SIDES = [0, -1.5, -3, -4.5, -6, 6, 4.5, 3, 1.5], SIDE_MAX = 4; // [ใกล้-ไกล, ซ้าย-ขวา] หลา · SIDES = แนวที่ลองคร่าว ๆ สปินช็อตเก็บได้ SIDE_MAX แนว
  const POLISH = [[0], seq(-50, 50, 0.01)]; // ปรับมุมขั้นสุดท้าย: ดูรอบมุมที่เลือกข้างละครึ่งหลา ทีละ 0.01 หลา
  const REFINE = 5, REFINE_MAX = 14, SD = [0.8, 0.2], HAZARD = 20, FAR = 10, DIRECT = 2, SHORT = 5, NEAR = 12, MISS = 4, OVER = 1.5, WEAK = 0.8, HOT = [6, 16], FAST = 11, GAIN = 0.5, CAL_TRY = 3, CAL_MAX = 10; // CAL = ลองแรงที่ชี้บนหลอดได้รอบแรงที่ดีสุดข้างละกี่พิกเซล / ยังไม่ลงหลุมลองต่อถึงเท่านี้
  const STEPS = 20000; // ช็อตหนึ่งแบ่งทำไม่เกินราว 1,500 ช่วง เกินนี้ = ผิดปกติ ให้เลิก (นับช่วง ไม่นับเวลา เครื่องช้าจึงไม่โดนตัด)
  const READY = 4, QUIET = 8; // วินาทีที่รอเธรดตอบครั้งแรก / เงียบระหว่างทำงาน
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const bad = g => !g || g.end === "hazard" || g.end === "none";

  // H = แผนที่หลุม · q = { I: ค่าแบบ PGEngine.calculate (เล็งธง), ball, pin, phi, ss: สปินช็อต, cal: หลอดแรงบนจอ (PGReader.bar) หรือ null }
  // ให้ผลเป็นช่วง ๆ (yield) เพื่อให้หยุดกลางทางได้ · คืน { R, turn, phi, before, run, left, hole, ... } หรือ { full } = ตีเต็มแรงยังไม่ถึง หรือ { why }
  function* find(H, q, spin) {
    const { I, ball, pin, phi, ss } = q, dist = flat(ball, pin) / Y, side0 = -I.slope * BRK, fwd0 = I.slopeFwd || 0;
    if (!(dist < 2000)) return { spin, why: "ไม่รู้ระยะ" }; // ระยะอนันต์ = ลูปหาจุดตกข้างล่างไม่จบ
    const gust = H.gust(I.wind);
    // จุดที่ไกล L หลา เยื้องขวา s หลา ของแนว a
    const at = (L, s, a = phi) => { const c = Math.cos(a * RAD), n = Math.sin(a * RAD); return [ball[0] + (c * L - n * s) * Y, ball[2] - (n * L + c * s) * Y]; };
    const along = p => { const c = Math.cos(phi * RAD), n = Math.sin(phi * RAD), x = (p[0] - ball[0]) / Y, z = (p[2] - ball[2]) / Y; return [c * x - n * z, -n * x - c * z]; };
    const toward = T => Math.atan2(ball[2] - T[2], T[0] - ball[0]) / RAD;
    const target = (L, s) => { const [x, z] = at(L, s), y = H.safe(x, z); return y === null ? null : [x, y, z]; };
    // ช็อตที่ตกที่ T: ลมกับความเอียงคิดใหม่ตามทิศ
    function shot(T) {
      const a = toward(T), turn = ((a - phi + 540) % 360 + 360) % 360 - 180, c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
      const J = { ...I, pin: dist, distance: flat(T, ball) / Y, height: (T[1] - ball[1]) / M, windDeg: I.windDeg + turn, spin, slope: -(side0 * c - fwd0 * s) / BRK, slopeFwd: fwd0 * c + side0 * s };
      J.zone = H.flow(ball, a, I.wind);
      const Q = PGEngine.calculate(J);
      Q.turn = turn; Q.phi = a;
      return Q.ok ? onto(Q) : Q;
    }
    // แกนของช็อต → แกนสนาม โดยให้ปลายทางบินทับจุดตกพอดี (ทางบินเปลี่ยนต้องทำใหม่)
    function onto(Q) {
      const e = Q.path[Q.path.length - 1], b = Q.phi * RAD - Math.atan2(e[0], e[2]), cs = Math.cos(b), sn = Math.sin(b);
      Q.to = ([x, y, z]) => [z * cs - x * sn, y, -(z * sn + x * cs)];
      return Q;
    }
    const far = T => flat(T, ball) / Y;
    // [จุดตก, ผลคำนวณ] ของช็อตที่ตกไกล L หลา เยื้องขวา side หลา · Cobra ที่ระยะนั้นตกไม่ได้ (ระยะกระโดด) = เลื่อนไปจุดใกล้สุดที่ตกได้จริง
    function aim(L, side) {
      let T = target(L, side), Q = T && shot(T);
      if (!Q || !Q.ok || Q.pct > 1 || I.shot !== COBRA) return [T, Q];
      for (let i = 0; i < 4; i++) {
        const q = PGEngine.cobraNear(Q, far(T));
        if (Math.abs(q.miss) <= PGEngine.MISS) return [T, onto({ ...q, miss: 0 })];
        L += q.miss;
        T = target(L, side); Q = T && shot(T);
        if (!Q || !Q.ok || Q.pct > 1) break;
      }
      return [null, null];
    }
    // ทางบินไปถึง T โดยไม่ชนพื้นก่อน
    function clear(T, Q) {
      const raw = Q.path.map(([x, y, z]) => Q.to([x * Y, y * M, z * Y]).map((v, i) => v + ball[i])), near = Math.max(8, 0.03 * flat(raw[raw.length - 1], raw[0]));
      const low = I.shot === COBRA ? Math.min(Q.low, raw.length - 1) : 0, { P, hit } = PGRoll.skim(H, raw, low);
      if (hit) return false;
      for (let i = low + 1; i < P.length; i++) {
        const h = H.sweep(P[i - 1], P[i], 0);
        if (h) return flat(h.point, T) <= near;
      }
      return true;
    }
    // ตกคลาดจาก T ไปทุกช่องของตาราง D = [ใกล้-ไกล, ซ้าย-ขวา] ด้วยความเร็วเดิม → ผลเรียงตามซ้าย-ขวาก่อน
    function* sims(T, Q, D) {
      const L = Q.land, v0 = Q.to(L.vel), w0 = Q.to(L.wind), l0 = Q.to(L.launch), D0 = far(T), out = [];
      let n = 0;
      for (const s of D[1]) {
        const t = Math.atan2(s, D0), cs = Math.cos(t), sn = Math.sin(t), rot = v => [v[0] * cs + v[2] * sn, v[1], v[2] * cs - v[0] * sn]; // เยื้องข้าง = หมุนทั้งช็อตรอบลูก
        const v = rot(v0), l = rot(l0), o = { spin: L.spin, rotS: L.rotS, lift: L.lift, last: L.last, shot: I.shot, wind: rot(w0), cup: pin, gust, ab: ss && L.pf ? [L.pf, l[0], l[2]] : null };
        for (const d of D[0]) {
          const [x, z] = at(D0 + d, s, Q.phi), y = H.safe(x, z);
          let g = null;
          if (y !== null) {
            const p = [x, y, z];
            g = PGRoll.drop(H, p, v, o);
            if (g.end === "hole") { // ถ้าไม่มีหลุม ลูกไหลเลยไปอีกเท่าไร = แรงที่เหลือตอนถึงหลุม · ss: ตกหลุมก่อนสปินออก
              const f = PGRoll.drop(H, p, v, { ...o, cup: null });
              g.over = bad(f) ? OVER : flat(f.at, pin) / Y; g.early = ss && !g.spun; n++;
            }
            if (++n > 11) { n = 0; yield; }
          }
          out.push(g);
        }
      }
      return out;
    }
    const off = g => bad(g) ? HAZARD : g.end === "hole" ? 0 : Math.min(FAR, flat(g.at, pin) / Y);
    // 0-1: ลงหลุมโดยเหลือแรงพอดี = 1 · แทบหมดแรง หรือเข้าหลุมเร็วเกิน = น้อยลง
    const worth = g => !g || g.end !== "hole" || g.early ? 0 : !ss && g.over > HOT[0] ? 1 - 0.7 * Math.min(1, (g.over - HOT[0]) / (HOT[1] - HOT[0])) : 1 - WEAK * Math.max(0, 1 - g.over / OVER);
    const direct = T => !ss && flat(T, pin) / Y < DIRECT ? 2 : 0;
    const fast = g => g && g.end === "hole" ? Math.max(0, g.last - FAST) * 2 : 0;
    // เฉลี่ยถ่วงตามโอกาสตีพลาด
    function soft(a, D) {
      const [dL, dS] = D, nL = dL.length, w = (d, sd) => d.map(x => { const r = d.map(y => Math.exp(-0.5 * ((x - y) / sd) ** 2)), t = r.reduce((p, v) => p + v, 0); return r.map(v => v / t); });
      const wS = w(dS, SD[1]), wL = w(dL, SD[0]), m = new Float64Array(a.length), o = new Float64Array(a.length);
      for (let j = 0; j < dS.length; j++) for (let k = 0; k < dS.length; k++) for (let i = 0; i < nL; i++) m[j * nL + i] += wS[j][k] * a[k * nL + i];
      for (let j = 0; j < dS.length; j++) for (let i = 0; i < nL; i++) for (let k = 0; k < nL; k++) o[j * nL + i] += wL[i][k] * m[j * nL + k];
      return o;
    }
    // [คะแนนดีสุด (น้อย = ดี), ใกล้-ไกล, ซ้าย-ขวา, คะแนนของจุดกลาง]
    function bestCell(S, D) {
      const [dL, dS] = D, V = S.map(worth), m = S.map(off), v = soft(V, D), f = soft(m, D);
      let b = null, mid = 0;
      for (let j = 0, i = 0; j < dS.length; j++) for (const l of dL) {
        const c = 10 * (1 - v[i]) + 0.3 * f[i] + (V[i] <= 0 ? MISS + 0.3 * m[i] : 0) + 1e-3 * Math.abs(dS[j]);
        if (!b || c < b[0]) b = [c, l, dS[j]];
        if (!l && !dS[j]) mid = c;
        i++;
      }
      return [...b, mid];
    }

    // (จุดตก, ผลคำนวณ) ของแรง v ที่เยื้องข้าง side หลา: หาระยะตกที่ใช้แรงนี้พอดี
    function atPower(v, L, side) {
      const get = x => { const T = target(x, side), Q = T && shot(T); return Q && Q.ok ? [T, Q] : null; }, cut = d => Math.max(-3, Math.min(3, d));
      if (I.shot === COBRA) { // ระยะกระโดด: ทุกแรงมีจุดตก แต่ไม่ใช่ทุกจุดมีแรง จึงหาจุดตกของแรง v ตรง ๆ
        for (let i = 0; i < 8; i++) {
          const a = get(L);
          if (!a) return null;
          const q = PGEngine.withPower(a[1], far(a[0]), v);
          if (Math.abs(q.miss) < 0.02) return [a[0], onto({ ...q, miss: 0 })];
          L += q.miss;
        }
        return null;
      }
      let a = get(L);
      if (!a) return null;
      let x0 = L, x1 = L + cut((v - a[1].pct) * a[1].range);
      for (let i = 0; i < 8 && Math.abs(a[1].pct - v) >= 2e-6; i++) {
        const b = get(x1);
        if (!b) return null;
        const d = b[1].pct - a[1].pct;
        if (Math.abs(b[1].pct - v) < 2e-6 || !d) { a = b; break; }
        [x0, x1, a] = [x1, x1 + cut((v - b[1].pct) * (x1 - x0) / d), b];
      }
      return Math.abs(a[1].pct - v) > 1e-4 ? null : [a[0], { ...a[1], pct: v, yards: a[1].range * v }];
    }
    // ช็อตที่ดีสุดในบรรดาแรงที่ชี้บนหลอดได้รอบ best: แต่ละแรงหาจุดตกและทิศใหม่
    function* snap(best, { x0, px }) {
      const value = k => Math.min(1, Math.max(0, (k - x0) / px)), k0 = Math.min(Math.ceil(x0 + px), Math.round(x0 + px * best.Q.pct));
      const [L0, side0] = along(best.T), nL = FINE[0].length, i0 = FINE[0].indexOf(0), j0 = FINE[1].indexOf(0);
      let top = null;
      for (let n = 0; n <= 2 * CAL_MAX; n++) { // 0, +1, -1, +2, -2, ...
        if (n > 2 * CAL_TRY && top && top.in) break;
        const k = k0 + (n + 1 >> 1) * (n % 2 ? 1 : -1), v = value(k);
        if (!(v > 0) || v === value(k - 1)) continue;
        for (let r = 0, side = side0; r < 2; r++) { // รอบสอง: ขยับทิศไปจุดที่ดีกว่าแล้วตรวจซ้ำ
          yield;
          const got = atPower(v, L0, side);
          if (!got) break;
          const [T, Q] = got, S = yield* sims(T, Q, FINE), mid = S[j0 * nL + i0], cell = bestCell(S, FINE);
          let c = cell[3] + direct(T), s = cell[2], w = 0;
          if (!top || c < top.c) c += fast(mid);
          if ((!top || c < top.c) && clear(T, Q)) top = { c, T, Q, g: mid, in: worth(mid) > 0 };
          // แรงนี้คงที่ ขยับได้แค่ซ้าย-ขวา: เท่ากันเอาที่ใกล้กลาง แล้วจึงขวา
          FINE[1].forEach((x, j) => { const u = worth(S[j * nL + i0]); if (u > w || u > 0 && u === w && (Math.abs(x) < Math.abs(s) || Math.abs(x) === Math.abs(s) && x > s)) { w = u; s = x; } });
          if (!s) break;
          side += s;
        }
      }
      return top || best;
    }
    // เล็งกลางช่องที่ลงหลุมแล้ววัดว่าช่องกว้างกี่องศา (width) · แรงเดิม ขยับแค่ซ้าย/ขวา · ไม่ลง = 0
    function* polish(best) {
      let { T, Q } = best, [L, side] = along([T[0], 0, T[2]]);
      const only = [[0], [0]], step = 0.01;
      for (let i = 0; i < 3; i++) {
        const S = yield* sims(T, Q, POLISH);
        let m = null, run = [];
        const wide = r => [r.length, -Math.abs(r[0] + r[r.length - 1])];
        for (let j = 0; j <= S.length; j++) {
          if (j < S.length && worth(S[j]) > 0) { run.push(POLISH[1][j]); continue; }
          if (run.length) { const a = wide(run), b = m && wide(m); if (!m || a[0] > b[0] || a[0] === b[0] && a[1] > b[1]) m = run; run = []; }
        }
        if (!m) break;
        const mid = (m[0] + m[m.length - 1]) / 2;
        if (Math.abs(mid) > step / 2) { // ขยับไปกลางช่อง แล้วคิดใหม่จากจุดนั้น
          side += mid;
          const got = q.cal ? atPower(Q.pct, L, side) : aim(L, side);
          if (!got || !got[1] || !got[1].ok) break;
          [T, Q] = got; [L, side] = along([T[0], 0, T[2]]);
        }
        Q = onto(PGEngine.fineAim(Q, far(T)));
        const [g] = yield* sims(T, Q, only);
        if (g && g.end === "hole" && Math.abs(mid) <= step * 2) return { ...best, T, Q, g, width: m.length * step / far(T) / RAD };
      }
      T = best.T; Q = onto(PGEngine.fineAim(best.Q, far(T)));
      const [g] = yield* sims(T, Q, only);
      return { ...best, T, Q, g: g || best.g, width: 0 };
    }

    const cands = [];
    let over = false, blocked = false, close = false;
    for (let L = dist + (ss ? SS_PAST : PAST); L >= Math.max(5, dist - BACK); L -= STEP) {
      yield;
      const [T, Q] = aim(L, 0);
      if (!Q) continue;
      if (!Q.ok || Q.pct > 1) { if (Q.ok || Q.overMax) over = true; else close = true; continue; }
      if (!clear(T, Q)) { blocked = true; continue; }
      // ลองคร่าว ๆ ก่อน: ข้ามจุดตกที่ไปจบไกลหลุม และหาว่าต้องเยื้องข้างราวเท่าไร
      // เก็บทุกแนวที่ลูกไปจบใกล้หลุม ไม่ใช่แค่แนวที่ใกล้สุด: ช่องที่ลงแคบ แนวข้าง ๆ อาจดูดีกว่าทั้งที่ไม่ลง
      const D = [[0], ss ? SIDES : SIDES.filter((s, i) => i % 2 === 0)], ends = (yield* sims(T, Q, D)).map((g, i) => {
        const s = D[1][i];
        if (g && g.end === "hole") return [0, s];
        if (ss) return [g && g.end === "stop" ? flat(g.at, pin) / Y : 99, s];
        return g ? [g.near[0] / Y, g.near[0] / Y < NEAR ? s - g.near[1] / Y : s] : [99, s];
      }).sort((a, b) => a[0] - b[0] || a[1] - b[1]), sides = [];
      for (const [d, s] of ends) if (d <= NEAR && sides.length < (ss ? SIDE_MAX : 1) && sides.every(x => Math.abs(s - x) > 1.5)) sides.push(s);
      for (const s0 of sides) {
        const [T1, Q1] = aim(L, s0);
        if (!Q1 || !Q1.ok || Q1.pct > 1) continue;
        const [c, a, s] = bestCell(yield* sims(T1, Q1, GRID), GRID);
        cands.push([c + direct(T1), along(T1)[0] + a, s0 + s]);
      }
    }
    cands.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    let best = null;
    for (let n = 0; n < Math.min(REFINE_MAX, cands.length); n++) {
      if (n >= REFINE && best && best.sure) break; // เจอช็อตที่ลงหลุมโดยเหลือแรงแล้ว
      let [, L, side] = cands[n];
      for (let k = 0; k < 3; k++) { // คำนวณทางบินใหม่ตรงจุดนั้น แล้วขยับไปจุดที่ดีกว่ารอบ ๆ
        const [T, Q] = aim(L, side);
        if (!Q || !Q.ok || Q.pct > 1) break;
        const S = yield* sims(T, Q, FINE), mid = S[FINE[1].indexOf(0) * FINE[0].length + FINE[0].indexOf(0)];
        const [, a, s, c0] = bestCell(S, FINE);
        let c = c0 + direct(T);
        if (!best || c < best.c) c += fast(mid);
        if ((!best || c < best.c) && clear(T, Q)) best = { c, T, Q, g: mid, sure: worth(mid) > 1 - WEAK * 0.6 };
        if (!a && !s) break;
        const [x, z] = at(flat(T, ball) / Y + a, s, Q.phi);
        [L, side] = along([x, 0, z]);
      }
    }
    if (best && q.cal) best = yield* snap(best, q.cal);
    if (!best || !best.g) return over && !blocked ? { full: true, spin } : { spin, why: blocked ? "ชนพื้นก่อนถึงจุดตก" : close ? "ใกล้เกินไปสำหรับไม้นี้" : "หาจุดตกที่ปลอดภัยไม่ได้" };
    best = yield* polish(best);
    const { T, Q, g, c } = best, hole = g.end === "hole";
    if (over && !hole && dist - along(g.at)[0] > SHORT) return { full: true, spin }; // ตีเต็มแรงแล้วยังไหลไม่ถึง
    const tell = e => ({ left: e.end === "hole" ? 0 : flat(e.at, pin) / Y, hole: e.end === "hole", danger: bad(e), kind: e.kind });
    const { to, redo, ...plain } = Q, deg = Q.turn + Q.deg, Z = { ...tell(g), spin, score: c, phi: Q.phi, early: !!g.early, over: hole ? g.over : null, before: dist - far(T), width: hole ? best.width : 0, run: flat(hole ? pin : g.at, T) / Y };
    Z.R = { ...plain, deg, side: Math.sin(deg * RAD) * dist, pb: Math.sin(deg * RAD) * dist / 1.5 / 0.2167 };
    if (ss) { // ผลถ้าสปินไม่ออก (ไม่ติด Pangya)
      const L = Q.land;
      Z.alt = tell(PGRoll.drop(H, T, to(L.vel), { spin: L.spin, rotS: L.rotS, lift: L.lift, last: L.last, shot: I.shot, wind: to(L.wind), cup: pin, gust }));
    }
    return Z;
  }

  // ค่า spin ที่ลอง: ที่ตั้งอยู่ก่อน แล้ว 0 และครึ่ง/สุดของที่ตั้งได้ (max) · สปินช็อตต้องมี spin · Tomahawk/Spike ฝังพื้น ไม่ต้องลอง
  function spins(q) {
    const m = Math.floor(q.max || 0), h = Math.round(m / 2), out = q.ss && !q.spin ? [] : [q.spin];
    if (m && (q.ss || q.I.shot !== 1 && q.I.shot !== 2)) for (const s of q.ss ? [m, h, -m, -h] : [0, h, m, -h, -m]) if ((s || !q.ss) && out.every(o => Math.abs(s - o) > 0.5)) out.push(s);
    return out;
  }
  // spin ที่ดีกว่าที่ตั้งอยู่ชัดเจน หรือ null
  function better(q, got) {
    const ok = Object.values(got).filter(r => r.R), now = got[q.spin];
    let b = null;
    for (const r of ok) if (!b || r.score + 0.01 * Math.abs(r.spin) < b.score + 0.01 * Math.abs(b.spin)) b = r;
    return !b || b.spin === q.spin || now && now.R && b.score > now.score - GAIN ? null : b;
  }

  // ตัวทำงาน: รับ { hole, buf | map, wet } หรือ { id, q, spin } แล้วส่ง { id, spin, r } เมื่อเสร็จ · งานใหม่มาแทนงานเก่าทันที
  // slice = ทำต่อเนื่องครั้งละกี่ ms, gap = พักกี่ ms
  function serve(send, slice, gap) {
    let H = null, it = null, job = null, on = false, count = 0, beat = 0;
    const no = why => ({ done: true, value: { spin: job.spin, why } });
    function tick() {
      on = false;
      if (!it) return;
      const t = performance.now();
      let n;
      try { do n = it.next(); while (!n.done && ++count < STEPS && performance.now() - t < slice); } catch (e) { n = no("แผนที่จุดนี้คำนวณไม่ได้"); }
      if (!n.done && count >= STEPS) n = no("คำนวณนานเกินไป");
      if (n.done) { it = null; send({ id: job.id, spin: job.spin, r: n.value }); return; }
      if (Math.abs(t - beat) > 500) { beat = t; send({}); } // ยังทำงานอยู่
      wake();
    }
    const wake = () => { if (!on) { on = true; setTimeout(tick, gap); } };
    return m => {
      if (m.map || m.buf) H = m.map || PGMap.parse(m.buf);
      if (m.stop) it = null;
      if (m.q && H) { H.rain(m.q.wet); job = m; count = 0; it = find(H, m.q, m.spin); wake(); }
    };
  }

  // ช็อตเดียวกันไหม: ตัวเลขบนจอปัดเศษ ทิศลมกับตำแหน่งลูกจึงขยับนิดหน่อยทุกครั้งที่หันเล็ง ไม่ต้องคิดใหม่
  // tilt = ความเอียงต่างกันได้แค่ไหน (หน่วย Break)
  function like(a, b, tilt) {
    const text = ({ I: { windDeg, slope, slopeFwd, ...I }, ss, wet, cal }) => JSON.stringify([I, ss, wet, cal]), A = a.I, B = b.I;
    return text(a) === text(b) && Math.abs(((A.windDeg - B.windDeg + 540) % 360 + 360) % 360 - 180) < 0.06 && Math.hypot(...a.ball.map((v, i) => v - b.ball[i]), ...a.pin.map((v, i) => v - b.pin[i])) < 0.3
      && Math.abs(A.slope - B.slope) < tilt && Math.abs(A.slopeFwd - B.slopeFwd) < tilt * BRK;
  }

  // ฝั่งแผง: ask(hole, q) เรียกซ้ำได้ทุกรอบ คืน { now: ผลของ spin ที่ตั้งอยู่ หรือ null = กำลังคิด, best: spin ที่แนะนำ, busy }
  // source = โค้ดทั้งก้อนไว้เปิดเธรดแยก · เปิดไม่ได้ = คิดในหน้าเกมทีละนิด และไม่ลอง spin อื่น
  // เธรดตายหรือเงียบกลางทาง (มือถือปิดเธรดเพื่อประหยัดแรม) = เปิดใหม่หนึ่งครั้ง ตายซ้ำโดยไม่ได้งาน = คิดในหน้าเกม
  function runner(source, changed) {
    let post = null, worker = null, hole = null, got = {}, id = 0, doing = null, cur = null, ready = false, again = false, quiet = 0, guard = 0;
    // got = { spin: { r: ผล, id: รุ่นของค่าที่ใช้คิด } } · รุ่นเก่า = ความเอียงขยับไปนิดเดียว ยังแสดงได้ระหว่างคิดใหม่
    const fresh = s => !!got[s] && got[s].id === id;
    const done = m => { if (m.id !== id) return; got[m.spin] = { r: m.r, id }; doing = null; next(); changed(); };
    function slow() { clearInterval(guard); worker = null; post = serve(done, 5, 20); post({ map: hole }); doing = null; next(); }
    function fail() {
      clearInterval(guard);
      if (worker) worker.terminate();
      if (!ready || again) return slow();
      again = true; start();
      if (worker) { post({ buf: hole.buf }); doing = null; next(); }
    }
    function start() {
      ready = false; quiet = 0;
      try {
        const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" })), w = worker = new Worker(url);
        w.onmessage = e => { if (w !== worker) return; if (!ready) { ready = true; URL.revokeObjectURL(url); } quiet = 0; if (e.data.id !== undefined) { again = false; done(e.data); } };
        w.onerror = e => { e.preventDefault(); if (w === worker) fail(); };
        post = m => w.postMessage(m);
        // นับรอบของตัวจับเวลา ไม่ใช่เวลาจริง: พับจอแล้วกลับมาไม่นับว่าเงียบ
        guard = setInterval(() => { if (ready && doing === null) quiet = 0; else if (++quiet >= (ready ? QUIET : READY)) fail(); }, 1000);
      } catch (e) { slow(); }
    }
    const left = () => spins(cur).filter((s, i) => !fresh(s) && (worker || i === 0 || cur.ss && !cur.spin));
    function next() {
      if (!cur || doing !== null) return;
      const s = left()[0];
      if (s === undefined) return;
      doing = s; quiet = 0; post({ id, q: { ...cur, spin: undefined }, spin: s });
    }
    return {
      ask(H, q) {
        if (hole !== H) { hole = H; cur = null; if (!post) start(); post(worker ? { buf: H.buf } : { map: H }); }
        // หน้าปัดยังอ่านไม่จบ (q.rough) ความเอียงแกว่ง: ให้งานที่ทำอยู่จบก่อน แล้วค่อยคิดใหม่ด้วยค่าล่าสุด
        if (cur && (like(cur, q, q.rough ? 0.3 : 0.05) || like(cur, q, 1.5) && doing !== null && !fresh(spins(cur)[0]))) q = { ...cur, spin: q.spin, max: q.max };
        else { if (!cur || !like(cur, q, 1.5)) got = {}; id++; doing = null; }
        cur = q;
        if (doing !== null && doing !== q.spin && spins(q).includes(q.spin) && !fresh(q.spin)) { id++; doing = null; } // เพิ่งเปลี่ยน spin: คิดค่านั้นก่อน
        next();
        const R = {}, all = spins(q); for (const k in got) R[k] = got[k].r;
        const busy = left().length > 0, b = busy && !all.every(k => R[k]) ? null : better(q, R);
        return { now: R[q.spin] && (q.spin || !q.ss) ? R[q.spin] : q.ss && !q.spin && (!busy || b) ? b || Object.values(R)[0] || null : null, best: b, busy };
      },
      stop() { if (cur) { cur = null; doing = null; id++; post({ stop: true }); } },
      close() { clearInterval(guard); if (worker) worker.terminate(); else if (post) post({ stop: true }); worker = cur = null; doing = null; id++; }
    };
  }
  return { find, spins, better, serve, runner };
})();
