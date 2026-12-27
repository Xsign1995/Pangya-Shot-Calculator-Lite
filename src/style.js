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
  const SAFE = 0.06; // Cobra ต้องเชิดหัวพ้นเนินอย่างน้อยเท่านี้ (หน่วยฉาก ราว 2 ซม.) พ้นแบบเฉียดกว่านี้ คลาดนิดเดียวก็ชน
  const STEPS = 20000; // งานย่อยหนึ่งแบ่งทำไม่เกินราว 1,500 ช่วง เกินนี้ = ผิดปกติ ให้เลิก (นับช่วง ไม่นับเวลา เครื่องช้าจึงไม่โดนตัด)
  const READY = 4, QUIET = 8; // วินาทีที่รอเธรดตอบครั้งแรก / เงียบระหว่างทำงาน
  const THREADS = [[12, 4], [6, 3], [4, 2]], TOUCH_MAX = 2; // [คอร์อย่างน้อย, จำนวนเธรด] · จอสัมผัสไม่เกิน TOUCH_MAX: คอร์แรงมีน้อย ต้องเหลือให้เกมวาดภาพ
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const bad = g => !g || g.end === "hazard" || g.end === "none";

  /* การค้นหาแบ่งเป็นงานย่อยที่ไม่ขึ้นต่อกัน ให้หลายเธรดช่วยกันได้ และได้คำตอบเดียวกันทุกหลักไม่ว่ากี่เธรด
     plan = ลำดับการหา: ส่งงานย่อยออกมาเป็นชุด ([ชื่อ, ค่า...]) แล้วรับผลทั้งชุดกลับ · parts = ตัวทำงานย่อย · ผลส่งข้ามเธรดได้ */
  // H = แผนที่หลุม · q = { I: ค่าแบบ PGEngine.calculate (เล็งธง), ball, pin, phi, ss: สปินช็อต, cal: หลอดแรงบนจอ (PGReader.bar) หรือ null }
  // ให้ผลเป็นช่วง ๆ (yield) เพื่อให้หยุดกลางทางได้ · คืน { R, turn, phi, before, run, left, hole, ... } หรือ { full } = ตีเต็มแรงยังไม่ถึง หรือ { why }
  function* find(H, q, spin) {
    const P = plan(q, spin, () => 1), W = parts(H, q, spin);
    let n = P.next();
    while (!n.done) {
      const out = [];
      for (const [name, ...a] of n.value) { yield; out.push(yield* W[name](...a)); }
      n = P.next(out);
    }
    return n.value;
  }
  // wide() = ขั้นที่หยุดกลางทางได้ ให้คิดล่วงหน้าทีละกี่งาน
  function* plan(q, spin, wide) {
    const dist = flat(q.ball, q.pin) / Y, scan = [], cands = [];
    if (!(dist < 2000)) return { spin, why: "ไม่รู้ระยะ" }; // ระยะอนันต์ = ลูปหาจุดตกข้างล่างไม่จบ
    for (let L = dist + (q.ss ? SS_PAST : PAST); L >= Math.max(5, dist - BACK); L -= STEP) scan.push(["scan", L]);
    let over = false, blocked = false, close = false;
    for (const r of yield scan) { over = over || !!r.over; blocked = blocked || !!r.blocked; close = close || !!r.close; cands.push(...r.cands || []); }
    cands.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    // ทำ jobs ตามลำดับ: must งานแรกทำเสมอ ต่อจากนั้นหยุดเมื่อ enough(ผลที่ดีสุด) · งานที่คิดล่วงหน้าเกินจุดหยุดทิ้งไป
    function* pick(jobs, must, enough) {
      let top = null;
      for (let n = 0; n < jobs.length;) {
        if (n >= must && top && enough(top)) break;
        const batch = jobs.slice(n, n < must ? must : n + Math.max(1, wide()));
        for (const r of yield batch) { if (n >= must && top && enough(top)) break; if (r && (!top || r.c < top.c)) top = r; n++; }
      }
      return top;
    }
    let best = yield* pick(cands.slice(0, REFINE_MAX).map(([, L, side]) => ["refine", L, side]), REFINE, b => b.sure); // เจอช็อตที่ลงหลุมโดยเหลือแรงแล้ว = พอ
    if (best && q.cal) { // ช็อตที่ดีสุดในบรรดาแรงที่ชี้บนหลอดได้รอบ best
      const { x0, px } = q.cal, value = k => Math.min(1, Math.max(0, (k - x0) / px)), k0 = Math.min(Math.ceil(x0 + px), Math.round(x0 + px * best.pct)), jobs = [];
      let must = 0;
      for (let n = 0; n <= 2 * CAL_MAX; n++) { // 0, +1, -1, +2, -2, ...
        const k = k0 + (n + 1 >> 1) * (n % 2 ? 1 : -1), v = value(k);
        if (!(v > 0) || v === value(k - 1)) continue;
        jobs.push(["snap", v, ...best.at]);
        if (n <= 2 * CAL_TRY) must = jobs.length;
      }
      best = (yield* pick(jobs, must, t => t.in)) || best;
    }
    if (!best || !best.g) return over && !blocked ? { full: true, spin } : { spin, why: blocked ? "ชนพื้นก่อนถึงจุดตก" : close ? "ใกล้เกินไปสำหรับไม้นี้" : "หาจุดตกที่ปลอดภัยไม่ได้" };
    return (yield [["finish", best, over]])[0];
  }
  function parts(H, q, spin) {
    const { I, ball, pin, phi, ss } = q, dist = flat(ball, pin) / Y, side0 = -I.slope * BRK, fwd0 = I.slopeFwd || 0;
    const gust = H.gust(I.wind);
    // จุดที่ไกล L หลา เยื้องขวา s หลา ของแนว a
    const at = (L, s, a = phi) => { const c = Math.cos(a * RAD), n = Math.sin(a * RAD); return [ball[0] + (c * L - n * s) * Y, ball[2] - (n * L + c * s) * Y]; };
    const along = p => { const c = Math.cos(phi * RAD), n = Math.sin(phi * RAD), x = (p[0] - ball[0]) / Y, z = (p[2] - ball[2]) / Y; return [c * x - n * z, -n * x - c * z]; };
    const toward = T => Math.atan2(ball[2] - T[2], T[0] - ball[0]) / RAD;
    const target = (L, s) => { const [x, z] = at(L, s), y = H.safe(x, z); return y === null ? null : [x, y, z]; };
    let up = null; // Cobra: ความสูงที่เนินยกลูก (เมตร) ของช็อตตรงไปธง = ค่าเริ่มของทุกช็อต (ต้องเท่ากันทุกเธรด)
    // ช็อตที่ตกที่ T: ลมกับความเอียงคิดใหม่ตามทิศ
    function shot(T) {
      const a = toward(T), turn = ((a - phi + 540) % 360 + 360) % 360 - 180, c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
      const J = { ...I, pin: dist, distance: flat(T, ball) / Y, height: (T[1] - ball[1]) / M, windDeg: I.windDeg + turn, spin, slope: -(side0 * c - fwd0 * s) / BRK, slopeFwd: fwd0 * c + side0 * s };
      J.zone = H.flow(ball, a, I.wind);
      const calc = height => PGEngine.calculate({ ...J, height });
      if (I.shot === COBRA && up === null) { up = 0; const S = shot([pin[0], pin[1], pin[2]]); up = S.ok && S.pct <= 1 ? S.lift : 0; }
      const Q = I.shot === COBRA ? PGRoll.lifted(H, ball, a, calc, J.height, up) : calc(J.height);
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
      const put = ([x, y, z]) => Q.to([x * Y, y * M, z * Y]).map((v, i) => v + ball[i]), raw = Q.path.map(put), near = Math.max(8, 0.03 * flat(raw[raw.length - 1], raw[0]));
      const low = I.shot === COBRA ? Math.min(Q.low, raw.length - 1) : 0;
      const { P, hit } = low ? PGRoll.skim(H, raw, low - 1, Q.land.rise.map(p => { const [x, y, z] = put(p); return [x, p[3] ? y : y - SAFE, z, p[3]]; })) : { P: raw };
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
              g.over = bad(f) ? OVER : flat(f.at, pin) / Y; g.early = ss && (!g.spun || g.pole || g.rush); n++; // ชนเสาก่อนสปินออก หรือเร็วจนควรกระโดดข้าม = ไม่ใช่สปินที่พาลง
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
    const worth = g => !g || g.end !== "hole" || g.early || g.rush ? 0 : !ss && g.over > HOT[0] ? 1 - 0.7 * Math.min(1, (g.over - HOT[0]) / (HOT[1] - HOT[0])) : 1 - WEAK * Math.max(0, 1 - g.over / OVER);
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
    // ผลของงานย่อย: how = วิธีทำช็อตนี้ซ้ำ (ผลคำนวณมีฟังก์ชัน ส่งข้ามเธรดไม่ได้) · at = [ไกล, เยื้องขวา] ของจุดตก
    const redo = ([way, ...a]) => way === "aim" ? aim(...a) : atPower(...a);
    // แรง v ที่ชี้บนหลอดได้ หาจุดตกและทิศใหม่รอบจุด L0, side
    function* snap(v, L0, side) {
      const nL = FINE[0].length, i0 = FINE[0].indexOf(0), j0 = FINE[1].indexOf(0);
      let top = null;
      for (let r = 0; r < 2; r++) { // รอบสอง: ขยับทิศไปจุดที่ดีกว่าแล้วตรวจซ้ำ
        yield;
        const got = atPower(v, L0, side);
        if (!got) break;
        const [T, Q] = got, S = yield* sims(T, Q, FINE), mid = S[j0 * nL + i0], cell = bestCell(S, FINE), c = cell[3] + direct(T) + fast(mid);
        let s = cell[2], w = 0;
        if ((!top || c < top.c) && clear(T, Q)) top = { c, how: ["snap", v, L0, side], g: mid, in: worth(mid) > 0 };
        // แรงนี้คงที่ ขยับได้แค่ซ้าย-ขวา: เท่ากันเอาที่ใกล้กลาง แล้วจึงขวา
        FINE[1].forEach((x, j) => { const u = worth(S[j * nL + i0]); if (u > w || u > 0 && u === w && (Math.abs(x) < Math.abs(s) || Math.abs(x) === Math.abs(s) && x > s)) { w = u; s = x; } });
        if (!s) break;
        side += s;
      }
      return top;
    }
    // เล็งกลางช่องที่ลงหลุมแล้ววัดว่าช่องกว้างกี่องศา (width) · แรงเดิม ขยับแค่ซ้าย/ขวา · ไม่ลง = 0
    function* polish(best) {
      const from = redo(best.how), only = [[0], [0]], step = 0.01;
      let [T, Q] = from, [L, side] = along([T[0], 0, T[2]]);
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
        if (worth(g) > 0 && Math.abs(mid) <= step * 2) return { c: best.c, T, Q, g, width: m.length * step / far(T) / RAD };
      }
      T = from[0]; Q = onto(PGEngine.fineAim(from[1], far(T)));
      const [g] = yield* sims(T, Q, only);
      return { c: best.c, T, Q, g: g || best.g, width: 0 };
    }

    // จุดตกไกล L หลา: คืน { cands: [[คะแนน, ไกล, เยื้องขวา]] } หรือเหตุที่ใช้ไม่ได้
    function* scan(L) {
      const [T, Q] = aim(L, 0), cands = [];
      if (!Q) return {};
      if (!Q.ok || Q.pct > 1) return Q.ok || Q.overMax ? { over: true } : { close: true };
      if (!clear(T, Q)) return { blocked: true };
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
      return { cands };
    }
    // ช็อตที่ดีสุดรอบจุด L, side: คำนวณทางบินใหม่ตรงจุดนั้น แล้วขยับไปจุดที่ดีกว่ารอบ ๆ
    function* refine(L, side) {
      let top = null;
      for (let k = 0; k < 3; k++) {
        const [T, Q] = aim(L, side);
        if (!Q || !Q.ok || Q.pct > 1) break;
        const S = yield* sims(T, Q, FINE), mid = S[FINE[1].indexOf(0) * FINE[0].length + FINE[0].indexOf(0)];
        const [, a, s, c0] = bestCell(S, FINE), c = c0 + direct(T) + fast(mid);
        if ((!top || c < top.c) && clear(T, Q)) top = { c, how: ["aim", L, side], at: along(T), pct: Q.pct, g: mid, sure: worth(mid) > 1 - WEAK * 0.6 };
        if (!a && !s) break;
        const [x, z] = at(flat(T, ball) / Y + a, s, Q.phi);
        [L, side] = along([x, 0, z]);
      }
      return top;
    }
    // คำตอบ: เล็งกลางช่อง แล้วสรุปว่าลูกไปจบที่ไหน · over = ตีเต็มแรงแล้วยังไปไม่ถึงจุดตกบางจุด
    function* finish(from, over) {
      let best = yield* polish(from);
      if (I.shot === COBRA && !clear(best.T, best.Q)) { const [T, Q] = redo(from.how); best = { c: from.c, T, Q, g: from.g, width: 0 }; } // ปรับมุมแล้วชนเนิน: ใช้มุมเดิมที่ตรวจแล้ว
      const { T, Q, g, c } = best, hole = g.end === "hole";
      if (over && !hole && dist - along(g.at)[0] > SHORT) return { full: true, spin }; // ตีเต็มแรงแล้วยังไหลไม่ถึง
      const tell = e => ({ left: e.end === "hole" ? 0 : flat(e.at, pin) / Y, hole: e.end === "hole", danger: bad(e), kind: e.kind });
      const { to, redo: _, ...plain } = Q, deg = Q.turn + Q.deg, Z = { ...tell(g), spin, score: c, phi: Q.phi, early: !!g.early, rush: !!g.rush, over: hole ? g.over : null, before: dist - far(T), width: hole ? best.width : 0, run: flat(hole ? pin : g.at, T) / Y };
      Z.R = { ...plain, deg, side: Math.sin(deg * RAD) * dist, pb: Math.sin(deg * RAD) * dist / 1.5 / 0.2167 };
      if (ss) { // ผลถ้าสปินไม่ออก (ไม่ติด Pangya)
        const L = Q.land;
        Z.alt = tell(PGRoll.drop(H, T, to(L.vel), { spin: L.spin, rotS: L.rotS, lift: L.lift, last: L.last, shot: I.shot, wind: to(L.wind), cup: pin, gust }));
      }
      return Z;
    }
    return { scan, refine, snap, finish };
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

  // ตัวทำงาน: รับ { buf | map } = หลุม, { id, n, q, spin, part } = งานย่อยที่ n ของคำถามรุ่น id, { stop } · ส่ง { n, r } เมื่อเสร็จ หรือ {} = ยังทำอยู่
  // งานของรุ่นใหม่มาแทนงานรุ่นเก่าทันที · slice = ทำต่อเนื่องครั้งละกี่ ms, gap = พักกี่ ms
  function serve(send, slice, gap) {
    let H = null, wet = null, jobs = [], it = null, on = false, count = 0, beat = 0;
    function step() {
      const { q, spin, part: [name, ...a] } = jobs[0];
      try {
        if (!it) { if (wet !== q.wet) H.rain(wet = q.wet); count = 0; it = parts(H, q, spin)[name](...a); }
        const n = it.next();
        return n.done ? { r: n.value } : ++count < STEPS ? null : { fail: "คำนวณนานเกินไป" };
      } catch (e) { return { fail: "แผนที่จุดนี้คำนวณไม่ได้" }; }
    }
    function tick() {
      on = false;
      const t = performance.now();
      while (jobs.length && performance.now() - t < slice) {
        const r = step();
        if (r) { it = null; send({ n: jobs.shift().n, ...r }); }
      }
      if (!jobs.length) return;
      if (Math.abs(t - beat) > 500) { beat = t; send({}); } // ยังทำงานอยู่
      wake();
    }
    const wake = () => { if (!on) { on = true; setTimeout(tick, gap); } };
    return m => {
      if (m.map || m.buf) { H = m.map || PGMap.parse(m.buf); wet = null; }
      if (m.stop || m.map || m.buf || m.part && jobs.length && jobs[0].id !== m.id) { jobs = []; it = null; }
      if (m.part && H) { jobs.push(m); if (gap) wake(); else if (!on) tick(); }
    };
  }

  // ช็อตเดียวกันไหม: ตัวเลขบนจอปัดเศษ ทิศลมกับตำแหน่งลูกจึงขยับนิดหน่อยทุกครั้งที่หันเล็ง ไม่ต้องคิดใหม่
  // tilt = ความเอียงต่างกันได้แค่ไหน (หน่วย Break)
  function like(a, b, tilt) {
    const text = ({ I: { windDeg, slope, slopeFwd, ...I }, ss, wet, cal }) => JSON.stringify([I, ss, wet, cal]), A = a.I, B = b.I;
    return text(a) === text(b) && Math.abs(((A.windDeg - B.windDeg + 540) % 360 + 360) % 360 - 180) < 0.06 && Math.hypot(...a.ball.map((v, i) => v - b.ball[i]), ...a.pin.map((v, i) => v - b.pin[i])) < 0.3
      && Math.abs(A.slope - B.slope) < tilt && Math.abs(A.slopeFwd - B.slopeFwd) < tilt * BRK;
  }

  // เครื่องนี้ใช้กี่เธรด
  function threads() {
    const n = typeof navigator === "undefined" ? 0 : navigator.hardwareConcurrency || 2, touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    const k = (THREADS.find(([c]) => n >= c) || [0, 1])[1];
    return touch ? Math.min(TOUCH_MAX, k) : k;
  }

  // ฝั่งแผง: ask(hole, q) เรียกซ้ำได้ทุกรอบ คืน { now: ผลของ spin ที่ตั้งอยู่ หรือ null = กำลังคิด, best: spin ที่แนะนำ, busy }
  // source = โค้ดทั้งก้อนไว้เปิดเธรดแยก · size = กี่เธรด: ช่วยกันคิด spin ที่ตั้งอยู่ก่อน เธรดที่ว่างจึงไปคิด spin อื่น
  // เธรดตายหรือเงียบกลางทาง (มือถือปิดเธรดเพื่อประหยัดแรม) = เปิดใหม่หนึ่งครั้ง ตายซ้ำโดยไม่ได้งาน = เลิกใช้เธรดนั้น งานค้างให้ตัวอื่นทำ
  // ไม่เหลือเธรด = คิดในหน้าเกมทีละนิด และไม่ลอง spin อื่น
  function runner(source, changed, size = threads()) {
    let hole = null, got = {}, id = 0, cur = null, count = 0, guard = 0, grown = false, pool = [], runs = new Map();
    // got = { spin: { r: ผล, id: รุ่นของค่าที่ใช้คิด } } · รุ่นเก่า = ความเอียงขยับไปนิดเดียว ยังแสดงได้ระหว่างคิดใหม่
    // pool = [{ post, worker (ไม่มี = หน้าเกม), ready, again: เคยเปิดใหม่แล้ว, quiet, tasks: งานที่ส่งไปยังไม่ได้ผล }]
    // runs = spin ที่กำลังคิด { spin, q, plan, todo: งานรอส่ง, out: ผลที่ได้, wait: ขาดอีกกี่ผล }
    const fresh = s => !!got[s] && got[s].id === id;
    const left = () => spins(cur).filter((s, i) => !fresh(s) && (pool.some(p => p.worker) || i === 0 || cur.ss && !cur.spin));
    function drop() { id++; runs.clear(); for (const p of pool) if (p.tasks.size) { p.tasks.clear(); p.post({ stop: true }); } }
    function end(run, r) {
      runs.delete(run.spin); got[run.spin] = { r, id };
      const n = id; setTimeout(() => { if (cur && n === id) changed(); }, 0);
    }
    function feed(run, out) {
      let n = run.plan.next(out);
      while (!n.done && !n.value.length) n = run.plan.next([]);
      if (n.done) end(run, n.value); else Object.assign(run, { todo: n.value.map((part, i) => ({ run, part, i })), out: [], wait: n.value.length });
    }
    // งานถัดไป ตามลำดับ spin · first = เอาเฉพาะของ spin แรกที่ยังไม่เสร็จ
    function take(first) {
      for (const s of left()) {
        if (!runs.has(s)) { const run = { spin: s, q: { ...cur, spin: undefined }, plan: plan(cur, s, () => pool.length) }; runs.set(s, run); feed(run); }
        const run = runs.get(s);
        if (!run) continue;
        if (run.todo.length) return run.todo.shift();
        if (first) return null;
      }
      return null;
    }
    function next() {
      if (!cur) return;
      for (const deep of [0, 1]) for (const p of pool) { // ส่งล่วงหน้าไว้อีกงาน เธรดไม่ต้องรอหน้าเกมว่าง
        if (!p.ready || p.tasks.size !== deep || deep && !p.worker) continue;
        const t = take(deep);
        if (!t) break;
        p.tasks.set(++count, t); p.quiet = 0;
        p.post({ id, n: count, q: t.run.q, spin: t.run.spin, part: t.part });
      }
    }
    function reply(p, m) {
      const t = p.tasks.get(m.n);
      if (!t) return; // งานรุ่นเก่า
      p.tasks.delete(m.n); p.again = false;
      const { run } = t;
      if (runs.get(run.spin) === run) {
        if (m.fail) end(run, { spin: run.spin, why: m.fail });
        else { run.out[t.i] = m.r; if (!--run.wait) feed(run, run.out); }
      }
      next();
    }
    function lose(p) {
      if (p.worker) p.worker.terminate();
      for (const t of p.tasks.values()) if (runs.get(t.run.spin) === t.run) t.run.todo.unshift(t);
      p.tasks.clear(); p.worker = null;
      if (p.ready && !p.again) { p.again = true; open(p); } else pool = pool.filter(x => x !== p);
      if (!pool.length) {
        clearInterval(guard);
        const page = { ready: true, tasks: new Map() }, run = serve(m => reply(page, m), 5, 20);
        page.post = run; pool = [page]; run({ map: hole });
      }
      next();
    }
    function open(p) {
      p.ready = false; p.quiet = 0;
      try {
        const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" })), w = p.worker = new Worker(url);
        w.onmessage = e => {
          if (w !== p.worker) return;
          p.quiet = 0;
          if (e.data.n !== undefined) return reply(p, e.data);
          if (p.ready) return;
          p.ready = true; URL.revokeObjectURL(url);
          if (!grown) { grown = true; for (let i = 1; i < size; i++) add(); } // ตัวแรกใช้ได้แล้วจึงเปิดตัวช่วย ครั้งเดียว
          next();
        };
        w.onerror = e => { e.preventDefault(); if (w === p.worker) lose(p); };
        p.post = m => w.postMessage(m);
        p.post({ buf: hole.buf });
      } catch (e) { p.ready = false; lose(p); }
    }
    function add() { const p = { tasks: new Map() }; pool.push(p); open(p); }
    function start() {
      // นับรอบของตัวจับเวลา ไม่ใช่เวลาจริง: พับจอแล้วกลับมาไม่นับว่าเงียบ
      guard = setInterval(() => { for (const p of [...pool]) if (p.ready && !p.tasks.size) p.quiet = 0; else if (++p.quiet >= (p.ready ? QUIET : READY)) lose(p); }, 1000);
      add();
    }
    return {
      ask(H, q) {
        if (hole !== H) { drop(); hole = H; cur = null; if (pool.length) for (const p of pool) p.post(p.worker ? { buf: H.buf } : { map: H }); else start(); }
        // หน้าปัดยังอ่านไม่จบ (q.rough) ความเอียงแกว่ง: ให้งานที่ทำอยู่จบก่อน แล้วค่อยคิดใหม่ด้วยค่าล่าสุด
        if (cur && (like(cur, q, q.rough ? 0.3 : 0.05) || like(cur, q, 1.5) && runs.size && !fresh(spins(cur)[0]))) q = { ...cur, spin: q.spin, max: q.max };
        else { if (!cur || !like(cur, q, 1.5)) got = {}; drop(); }
        cur = q;
        next(); // เพิ่งเปลี่ยน spin: left เรียงค่านั้นไว้ก่อนแล้ว
        const R = {}, all = spins(q); for (const k in got) R[k] = got[k].r;
        const busy = left().length > 0, b = busy && !all.every(k => R[k]) ? null : better(q, R);
        return { now: R[q.spin] && (q.spin || !q.ss) ? R[q.spin] : q.ss && !q.spin && (!busy || b) ? b || Object.values(R)[0] || null : null, best: b, busy };
      },
      stop() { if (cur) { cur = null; drop(); } },
      close() { clearInterval(guard); cur = null; drop(); for (const p of pool) if (p.worker) p.worker.terminate(); pool = []; }
    };
  }
  return { find, spins, better, serve, like, runner, threads };
})();
