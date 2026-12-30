/* วงเป้าเล็งบนจอเกมแบบโปรแกรมบนคอม: เหลือง = หันต่อ เขียว = ทิศถูกแล้ว ลูกศร = เป้าอยู่นอกจอ · วงบอกทิศ ไม่ใช่จุดตก
   ไม่ได้อ่านกล้องของเกม: ใช้ตำแหน่งกล้องแบบเดียวกับเกม (วัดเป็นหลา) แล้วหาค่าที่เหลือจากป้ายธง กากบาท และเส้นเล็งบนจอ (คลิกทะลุได้) */
const PGAim = (() => {
  const RAD = Math.PI / 180, OK = "#3DDC84", TURN = "#F2C14E", DARK = "#0F1D17";
  const FOC = 1 / (1.5 * Math.tan(27.5 * RAD)), U = 3.2; // ระยะโฟกัสต่อความสูงจอ · หน่วยของเกมต่อหลา
  const LIFT = 0.3 / U, TILT = 0.12, N2 = 1 + TILT * TILT, N = Math.sqrt(N2); // มุมสูง: กล้องถอยหลัง 0.12 เท่าของความสูง แล้วมองจุดใต้แนวเล็ง

  // แก้สมการเชิงเส้น 3 ตัวแปรแบบถ่วงน้ำหนัก · คืน { p, V: ความแปรปรวนร่วม } หรือ null
  function solve(rows) {
    const I = [0, 1, 2], M = I.map(i => [...I.map(j => rows.reduce((t, r) => t + r[4] * r[i] * r[j], 0)), rows.reduce((t, r) => t + r[4] * r[i] * r[3], 0), ...I.map(j => +(i === j))]);
    for (const i of I) {
      let k = i; for (let j = i + 1; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
      [M[i], M[k]] = [M[k], M[i]];
      if (Math.abs(M[i][i]) < 1e-9) return null;
      for (const j of I) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c < 7; c++) M[j][c] -= f * M[i][c]; }
    }
    return { p: I.map(i => M[i][3] / M[i][i]), V: I.map(i => I.map(j => M[i][4 + j] / M[i][i])) };
  }
  const spread = (V, g) => Math.sqrt(Math.max(0, g.reduce((t, x, i) => t + g.reduce((q, y, j) => q + x * y * V[i][j], 0), 0)));
  // มุมสูง: หา a = กล้องมองจุดที่ไกลจากลูกกี่หลา, h = สูงกี่หลาเหนือธง, s = เลื่อนข้างกี่หลา (ปุ่มดูกรีน)
  // zm = { z: พื้นตรงกากบาทสูงกว่าธงกี่หลา, sd: คลาดได้เท่าไร } หรือ null = ไม่ใช้ความสูงของกากบาท
  // eye = { a, h, sa, sh } ค่าที่คาดจากเฟรมก่อนและคลาดได้เท่าไร หรือไม่ใส่
  function high(v, off, dz, zm, eye) {
    const f = FOC * v.h, cx = v.x + v.w / 2, cy = v.y + v.h / 2, o = off * RAD, l = v.line, pts = v.pinX === v.pinX ? [[v.pinX, v.pinY, v.dist * Math.cos(o), v.dist * Math.sin(o), 0, 0, v.dist * (v.loose || 1e-4)]] : [], zd = 0.01 + 0.001 * Math.abs(dz);
    if (v.mark) pts.push([v.mark.x, v.mark.y, v.mark.r, 0, zm ? zm.z : 0, zm ? zm.sd : 300, 0]);
    if (l && l.x1 > v.x - 63 && l.x1 < v.x + v.w + 63 && l.y1 > v.y - 63 && l.y1 < v.y + v.h + 63) pts.push([l.x1, l.y1, 0, 0, -dz, zd, 0]); // ปลายเส้น = ลูก ถ้าไม่ถูกตัดที่ขอบจอ
    const len = l ? Math.hypot(l.x2 - l.x1, l.y2 - l.y1) : 0, n = len > 20 ? [(l.y2 - l.y1) / len, (l.x2 - l.x1) / len] : null, c = n && -(n[0] * (l.x1 - cx) + n[1] * (cy - l.y1)) / f; // เส้นเล็งบนจอ: n0·x + n1·y + c = 0
    const straight = !!n && Math.abs(l.x1 - cx) < 0.05 && Math.abs(l.x2 - cx) < 0.05;
    let a = v.dist, h = 100, m = null; // น้ำหนักของแต่ละสมการ = 1/ความคลาด² ขึ้นกับตำแหน่งกล้อง จึงวนหา · ตัวเลขบนจอเป็นทศนิยมเต็ม คลาดไม่ถึงพิกเซล
    for (let i = 0; i < 12; i++) {
      const rows = [], deep = (u, z) => Math.max(0.05 * h, Math.abs(TILT * (u - a) + N2 * h - z)), e = 0.1 / f;
      for (const [x, y, u, w, z, dv, dw] of pts) {
        const q = (cy - y) / f, r = (x - cx) / f, d = e * deep(u, z);
        rows.push([1 - q * TILT, N2 * q, 0, u * (1 - q * TILT) + z * (TILT + q), 1 / (d * d + ((TILT + q) * dv) ** 2)],
          [-r * TILT, N2 * r, N, N * w - r * (TILT * u - z), 1 / (d * d + (r * dv) ** 2 + dw * dw)]);
      }
      // เส้นเล็งลากมาจากลูกเสมอ แม้ลูกพ้นจอ (ลูกอยู่สูงกว่ากล้อง: เกมย้ายปลายเส้น ใช้ไม่ได้)
      if (n && h > 1 - dz) {
        const d = TILT * -a + N2 * h + dz, k = Math.max(1, Math.abs(d) < 0.1 * h ? 10 : Math.hypot(-N * m0(m) / d * f + cx - l.x2, cy - f * (-a - TILT * dz) / d - l.y2) / len);
        rows.push([-n[1] - c * TILT, c * N2, -n[0] * N, n[1] * TILT * dz - c * dz, 1 / ((e * k * deep(0, -dz)) ** 2 + ((c - n[1] * TILT) * zd) ** 2)]);
      }
      // เส้นเล็งตั้งตรงกลางจอพอดี = กล้องไม่ได้เลื่อนข้าง (เลื่อนแล้วเส้นจะเอียง) · รู้สเกลจากธงได้แม้ซูมสุด
      if (!l || straight) rows.push([0, 0, N, 0, !straight && v.mark ? 0.01 : 1 / (e * h) ** 2]);
      if (eye) rows.push([1, 0, 0, eye.a, 1 / eye.sa ** 2], [0, 1, 0, eye.h, 1 / eye.sh ** 2]);
      rows.push([1e-3, 0, 0, 1e-3 * v.dist, 1], [0, 1e-3, 0, 0.1, 1]); // กันหารด้วยศูนย์
      m = solve(rows); if (!m) return null;
      a = m.p[0]; h = Math.min(1100, Math.max(2, m.p[1]));
    }
    return m.p[1] > 1 && m.p[1] < 1100 ? { a: m.p[0], h: m.p[1], s: m.p[2], V: m.V } : null;
  }
  const m0 = m => m ? m.p[2] : 0;
  // ความสูงพื้นตรงกากบาทเทียบธง: จากแผนที่ (เส้นเล็งเลยแผนที่ = เกมวางไว้สูงเท่าลูก) หรือวัดไว้ตอนที่กล้องเห็นลูกหรือธงชัด (ซูมออก, หันไปแล้ว) แล้วจำไว้ใช้ตอนซูมเข้า
  function level(v, off, dz, mem, ground, aim) {
    const M = v.mark; if (!M) return null;
    const g = ground && (ground(M.r) ?? 0), rough = ground ? Math.abs((ground(M.r, 0.03) ?? 0) - (ground(M.r, -0.03) ?? 0)) : 0, // พื้นชัน: ทิศคลาดนิดเดียวความสูงก็ต่างมาก
      old = mem.z && mem.z.key === v.dist ? mem.z : null, gone = old ? Math.hypot((off - old.off) * RAD * M.r, M.r - old.r) : 0;
    // วัดได้เมื่อภาพนิ่ง หรือกำลังซูมโดยไม่ได้หัน (0.6 วินาทีแรกเกมยังเลื่อนกล้องเข้ามุมสูง และหลังหันกล้องตามมาช้านิดหนึ่ง)
    const now = [v.pinX, v.pinY, M.x, M.y], t = performance.now(); if (!mem.now || mem.off !== aim) { mem.off = aim; mem.since = t; }
    const still = !!mem.now && now.every((x, i) => Math.abs(x - mem.now[i]) < 0.05) || t - mem.since > 600; mem.now = now;
    let bad = false, best = old ? { z: old.z, sd: old.sd + 0.1 * gone } : { z: 0, sd: 5 };
    if (g !== null && g !== undefined) best = { z: g + LIFT - dz, sd: 0.05 + 0.0005 * M.r + rough };
    if (still) {
      const c = high(v.fine || !v.half ? v : { ...v, loose: 1 }, off, dz, null); // มุมที่ปัดเศษทำให้สเกลเพี้ยนตอนซูมใกล้ ไม่เอามาวัดความสูง
      if (c) {
        const q = (v.y + v.h / 2 - M.y) / (FOC * v.h), k = TILT + q, z = (c.a * (1 - q * TILT) + N2 * q * c.h - M.r * (1 - q * TILT)) / k, sd = 0.05 + spread(c.V, [(1 - q * TILT) / k, N2 * q / k, 0]);
        bad = !!old && Math.abs(z - old.z) > 4 * (sd + old.sd + 0.1 * gone); // ขัดกับที่จำไว้ชัดเจน: ครั้งก่อนวัดผิด
        if (sd < best.sd || bad && (g === null || g === undefined)) best = { z, sd };
      }
      if (!old || bad || best.sd < old.sd + 0.1 * gone) mem.z = { ...best, off, r: M.r, key: v.dist };
    }
    return best;
  }
  // ตอนหัน เกมเปลี่ยนมุมเล็งทันทีแต่ให้กล้องค่อย ๆ ตาม: ตามสูตรเดียวกับเกมทีละเฟรม (dt วินาที) ไม่งั้นวงล้ำไปก่อนแล้วเด้งกลับตอนหยุด
  // มุมสูง: ทิศกล้องตามแบบสปริง ใช้เวลา 0.15 วินาที · คืนมุมที่กล้องหันอยู่จริง (แบบเดียวกับ off)
  const turn = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
  // สปริงแบบเดียวกับเกม: ค่า v ความเร็ว s ไล่ตาม to ใช้เวลา t วินาที · คืน [ค่า, ความเร็ว]
  function spring(v, s, to, t, dt) { const n = 2 / t, r = n * dt, i = 1 / (1 + r + 0.48 * r * r + 0.235 * r * r * r), a = v - to, o = (s + n * a) * dt; return [to + (a + o) * i, (s - n * o) * i]; }
  const vague = (v, mem) => (v.half || 0.005) + 0.005 * Math.abs(mem.yaw ? mem.yaw.s : 0); // ทิศกล้องที่รู้คลาดได้กี่องศา: มุมบนจอปัดเศษ และตอนหันจับเวลาต่อเฟรมคลาดได้ราว 0.005 วินาที
  function heading(mem, off, dt) {
    let c = mem.yaw, a = c ? turn(c.v, off) : 0;
    if (!c || !(dt >= 0) || Math.abs(a) < 1e-3 && Math.abs(c.s) < 0.01) { mem.yaw = { v: off, s: 0 }; return off; }
    mem.busy = true;
    [c.v, c.s] = spring(off + a, c.s, off, 0.15, dt); return c.v;
  }
  // กล้องอยู่ที่ c แล้วเห็นธงตรง pinX = กล้องหันไปทางไหน (แบบเดียวกับ off) หรือ null
  function yawOf(v, c, see) {
    const d = TILT * (v.dist * Math.cos(see * RAD) - c.a) + N2 * c.h, sin = d > 0 ? ((v.pinX - v.x - v.w / 2) * d / (FOC * v.h * N) + c.s) / v.dist : 2;
    return Math.abs(sin) < 1 ? Math.asin(sin) / RAD : null;
  }
  // กล้องมุมสูงอยู่ตรงไหนในเฟรมนี้ · แค่หัน ความสูงกล้องไม่เปลี่ยน (ขึ้นลงตามพื้นตรงจุดที่มองแบบสปริง 0.35 วินาที) จึงถ่วงกับเฟรมก่อน ไม่งั้นมุมที่คลาดนิดเดียวทำให้สเกลแกว่งทุกเฟรม
  // ซูมหรือเลื่อนกล้อง: ภาพขยับทั้งที่ไม่ได้หัน หรือค่าที่วัดได้ห่างจากที่คาดชัดเจน = เริ่มวัดใหม่ · mem.eye = { a, h, sa, sh, g: ความสูงพื้น, gs: ความเร็ว, x, y }
  function eyed(v, see, off, dz, zm, mem, ground) {
    const e = mem.eye; if (e && e.calm && !mem.busy && e.x === v.pinX && e.y === v.pinY && e.off === off) return e.m; // ภาพเดิม มุมปัดเศษค่าเดิม: ไม่ใช่ข้อมูลใหม่
    // มุมที่ปัดเศษเป็นแค่ขอบเขต ไม่ใช่ค่าวัด: สเกลจากกากบาทให้ธงอยู่ในขอบเขตก็ใช้เลย เกินขอบเขตจึงเลื่อนมาที่ขอบ · ถ่วงน้ำหนักเข้าหามุมปัดเศษ วงจะขยับทุกครั้งที่หยุดหัน
    const tol = vague(v, mem), fit = was => { const m = high({ ...v, loose: 1 }, see, dz, zm, was), raw = m && yawOf(v, m, see), far = raw === null ? 0 : turn(raw, see); return m && Math.abs(far) > tol && high(v, see + Math.sign(far) * tol, dz, zm, was) || m; };
    const c = fit(); mem.eye = null; if (!c) return null;
    const sd = i => Math.sqrt(Math.max(0, c.V[i][i])), g = ground ? ground(c.a, see) ?? 0 : 0;
    const out = { g, gs: 0, d: 0 }; let m = c;
    if (e && v.dt >= 0) [out.g, out.gs] = spring(e.g, e.gs, g, 0.35, v.dt);
    if (e && mem.busy) { // กำลังหัน
      const dh = out.g - e.g, was = { a: e.a, h: e.h + dh, sa: Math.hypot(e.sa, 0.001 * e.h), sh: Math.hypot(e.sh, 0.001 * e.h + 0.2 * Math.abs(dh)) };
      out.d = e.d + 0.4 * (c.h - was.h - e.d); was.sh = Math.hypot(was.sh, 2 * out.d); // d = ที่วัดได้ห่างจากที่คาดไปทางเดียวกันเรื่อย ๆ แค่ไหน: กล้องขยับจริง ไม่ใช่วัดแกว่ง
      if (Math.abs(c.h - was.h) < 4 * Math.hypot(sd(1), was.sh) && Math.abs(c.a - was.a) < 4 * Math.hypot(sd(0), was.sa)) m = fit(was) || c;
    }
    mem.eye = { ...out, a: m.a, h: m.h, sa: Math.sqrt(Math.max(1e-8, m.V[0][0])), sh: Math.sqrt(Math.max(1e-8, m.V[1][1])), x: v.pinX, y: v.pinY, off, m, calm: !mem.busy };
    return m;
  }
  // ทิศที่กล้องหันอยู่จริง จากตำแหน่งธงบนจอ: มุมที่เกมเขียนปัดเหลือ 2 ตำแหน่ง ตอนซูมใกล้ 0.01 องศากว้างเป็นสิบพิกเซล วงจึงกระโดด (เดิมใช้ลูกศรลมที่หน้าเว็บ เกมเลิกเขียน 2026-12-29)
  // mem.pin = { x: ธงอยู่ตรงไหนเฟรมก่อน, off, n: นิ่งมากี่เฟรม }
  function sighted(v, see, off, dz, zm, mem, ground) {
    const c = v.pinX === v.pinX && v.half && Math.abs(off) < 80 ? eyed(v, see, off, dz, zm, mem, ground) : null, raw = c ? yawOf(v, c, see) : null;
    if (raw === null) { mem.pin = null; return see; }
    const p = mem.pin, n = p && p.off === off && Math.abs(p.x - v.pinX) < 0.02 ? p.n + 1 : 0; mem.pin = { x: v.pinX, off, n };
    const real = n > 3 ? Math.min(off + v.half, Math.max(off - v.half, raw)) : raw; // กล้องนิ่ง: มุมจริงห่างจากที่เขียนได้ไม่เกินที่ปัดเศษ
    return Math.abs(turn(real, see)) < 0.3 + 0.5 * Math.abs(turn(see, off)) ? real : see; // ต่างมาก = สเกลยังเชื่อไม่ได้
  }
  // กล้องมุมปกติเทียบลูก (หลา): u = ไปตามแนวเล็ง, s = เยื้องขวา, v = สูง, P = มุมเงย · lift = ผู้เล่นยกกล้อง, ahead = เลื่อนกล้องไปทางหลุมตอนพัตต์
  // world = { hole, ball, phi } จากแผนที่: เนินหลังลูกดันกล้องให้สูงหรือใกล้ขึ้น แล้วเกมหมุนกล้องให้ลูกอยู่ที่เดิมบนจอ
  // mem = ให้ตำแหน่งกล้องค่อย ๆ ตามแบบเกม (เฟรมละ 12% ที่ 60 เฟรมต่อวินาที)
  function camera(v, dz, off, world, lift, ahead, mem) {
    const back = v.putt ? 15 : 20, up = v.putt ? 7 : 5, P = v.putt ? -0.22689 : lift > 0 ? -Math.atan2(lift * U, back + 60) : 0;
    const a = ((world ? world.phi : 0) - off) * RAD, t = [Math.cos(a), -Math.sin(a)], b = world ? world.ball : [0, 0, 0];
    const from = [b[0] + t[0] * ahead * U, b[1], b[2] + t[1] * ahead * U], want = [from[0] - t[0] * back, 0, from[2] - t[1] * back], tilt = e => Math.atan2(e[1] - from[1], Math.hypot(e[0] - from[0], e[2] - from[2]));
    const old = mem && v.dt >= 0 && mem.cam && mem.cam.world === !!world ? mem.cam : null, k = old ? 1 - 0.88 ** (v.dt * 60) : 1; // k = เฟรมนี้ขยับเข้าหาที่หมายกี่ส่วน
    const done = (at, free = at, arm = 1 / 0) => { if (mem) { if (old && (at.some((x, i) => Math.abs(x - old.at[i]) > 0.005) || Math.abs(arm - old.arm) > 0.005)) mem.busy = true; mem.cam = { at, free, arm, world: !!world }; } const x = at[0] - b[0], z = at[2] - b[2]; return { u: (x * t[0] + z * t[1]) / U, s: (x * t[1] - z * t[0]) / U, v: (at[1] - b[1]) / U, P: P - tilt(at) + tilt(want) }; };
    const mix = (p, q, n) => p.map((x, i) => x + (q[i] - x) * n);
    if (!world) { if (ahead) from[1] += dz * U * Math.min(1, ahead / v.dist); want[1] = from[1] + up + lift * U; return done(old ? mix(old.at, want, k) : want); }
    const H = world.hole, y = (x, z, top = 1 / 0) => { const g = H.under(x, z, top); return g && g.y; };
    if (ahead) { const p = y(from[0], from[2]), q = y(b[0], b[2]); if (p !== null && q !== null) from[1] += p - q; }
    const g = y(want[0], want[2]);
    want[1] = Math.max(from[1] + up + lift * U, (g === null ? -1 / 0 : g) + 0.5);
    // เนินบังกล้อง เกมจำแยกกันสองอย่าง: free = ที่ที่กล้องจะอยู่ถ้าไม่มีอะไรบัง, arm = ห่างลูกได้แค่ไหน (หดทันที แต่ค่อย ๆ ยืด) · ห้ามเอาตำแหน่งที่หดแล้วมาไล่ต่อ กล้องที่คิดจะเข้าออกสลับกันทุกเฟรม วงดิ้นทั้งที่ไม่ได้หัน
    const gap = p => Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]), clear = p => { const h = gap(p) > 0.001 && H.sweep(b, p, 0); return h ? h.t * gap(p) : 1 / 0; };
    const free = old ? mix(old.arm < 1 / 0 ? old.free : old.at, want, k) : want, room = Math.min(clear(want), old && free.some((x, i) => Math.abs(x - want[i]) > 5e-4) ? clear(free) : 1 / 0), full = gap(free);
    let at = free, arm = old ? old.arm : 1 / 0;
    if (room < 1 / 0 || arm < 1 / 0) {
      const c = Math.min(full, Math.max(4, room - 4)); arm = c <= arm ? c : arm + (c - arm) * k;
      if (room === 1 / 0 && full - arm < 0.001) arm = 1 / 0;
      if (arm < full) at = mix(b, free, arm / full);
    }
    const low = y(at[0], at[2], Math.max(at[1], b[1]) + 0.5);
    if (low !== null && at[1] < low + 0.5) at = [at[0], low + 0.5, at[2]];
    return done(at, free, arm);
  }
  // จุดที่ไกล u เยื้องขวา w สูง z หลาจากลูก → พิกเซล (x เทียบกลางจอ) และความลึก d
  function project(v, c, u, w, z) {
    const f = FOC * v.h, C = Math.cos(c.P), S = Math.sin(c.P), a = u - c.u, b = z - c.v, d = a * C + b * S;
    return { x: f * (w - c.s) / d, y: v.y + v.h / 2 - f * (b * C - a * S) / d, d };
  }
  // ค่าน้อยสุดใน 0..hi ที่ ok
  const least = (hi, ok) => { let lo = 0; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; ok(m) ? hi = m : lo = m; } return hi; };
  // กล้องตามมาถึงที่แล้ว = ไม่ได้หันมาครู่หนึ่ง
  function steady(mem, off) { const t = performance.now(); if (mem.o !== off) { mem.t = mem.o === undefined ? -1 / 0 : t; mem.o = off; } return mem.still = t - mem.t > 600; }
  // มุมปกติ: กล้องอยู่หลังลูกตามแนวเล็ง · ยกหรือเลื่อนกล้องไว้เท่าไรได้จากเวลาที่กดปุ่ม แล้ววัดซ้ำจากป้ายบนจอ
  function low(v, dz, off, mem, world, ground) {
    const o = off * RAD, side = v.dist * Math.sin(o), dx = v.pinX - v.x - v.w / 2, still = steady(mem, off) && Math.abs(v.pinX - mem.x) < 0.3, moved = v.moved || 0; // moved = ผู้เล่นกดลูกศรขึ้นลงเลื่อนกล้องไปกี่หลา
    mem.x = v.pinX;
    if (v.putt) {
      if (still && Math.abs(off) > (v.fine ? 0.015 : 0.07) && dx * side > 0 && Math.abs(dx) < v.w / 2 - 49) {
        const far = l => project(v, camera(v, dz, off, world, 0, l), v.dist * Math.cos(o), side, dz), l = least(v.dist, m => { const p = far(m); return !(p.d > 0) || Math.abs(p.x) >= Math.abs(dx); });
        mem.l = l < 0.12 * (v.dist + 4.7) ? 0 : l - moved; // น้อยกว่านี้แยกจากเศษของมุมไม่ออก
      }
      return camera(v, dz, off, world, 0, Math.min(v.dist, Math.max(0, moved + (mem.l || 0))), mem);
    }
    let c = Math.min(moved, 50 / U);
    if (c && v.land && v.land.r > 40) { // วัดซ้ำจากป้ายสีเขียว ถ้าใกล้กับที่จับเวลาได้
      const r = v.land.r, z = ground ? ground(r) : null, m = least(50 / U, m => project(v, camera(v, dz, off, world, m, 0), r, 0, z === null ? dz * Math.min(1, r / v.dist) : z).y <= v.land.y);
      if (Math.abs(m - c) < 0.5 + 0.1 * c) c = m;
    }
    return camera(v, dz, off, world, c, 0, mem);
  }

  // จุดบนแผนที่ [x, y, z] → [ไปข้างหน้า, เยื้องขวา, สูง] เทียบลูก เป็นหลา เมื่อหันไปทาง way (เทียบธง + = ซ้าย)
  function frame(world, way) {
    const a = (world.phi - way) * RAD, c = Math.cos(a), s = -Math.sin(a), [X, Y, Z] = world.ball;
    return p => { const x = p[0] - X, z = p[2] - Z; return [(x * c + z * s) / U, (x * s - z * c) / U, (p[1] - Y) / U]; };
  }
  // v = PGReader.sight() (v.tap = [จาก, ถึง] จิ้มพื้นไกลเท่านี้หลาแล้วเกมให้ไม้เดิม, v.trick = ระยะเต็มของไม้ที่ลายพิเศษใช้ 0 = ไม่ได้ดูลายพิเศษ) · deg = ทิศที่ต้องเล็งเทียบธง (+ = ขวา) · off = ที่เล็งอยู่ (+ = ซ้าย) · mem = ค่าที่วัดไว้จากป้ายธง
  // world = { hole, ball, phi: ทิศไปธง } เมื่อรู้ตำแหน่งลูกในแผนที่ · ไม่รู้ = ไม่ใส่
  // mem.lens = ตัวแปลงจุดบนแผนที่เป็นจุดบนจอของเฟรมนี้ { x, y, d: ห่างกล้อง } ใช้วาดเส้นวิถี · null = ยังไม่รู้ว่ากล้องอยู่ไหน
  // วางวงตามจริงเสมอ ห้ามปัดไปทับเส้นตอนใกล้ถึง: ซูมสุด 0.02 องศากว้าง 27 พิกเซล ผู้เล่นเห็นว่าผิด
  function spot(v, deg, off, mem, world) {
    const mid = v.x + v.w / 2, u = Math.max(9, v.h / 72), edge = v.w / 2 - 3 * u, left = deg + off, L = left * RAD, o = off * RAD, dir = Math.sign(left);
    const ok = Math.abs(left) <= 0.0501, dz = (v.hgt || 0) * 1.094, top = v.y + 4 * u, end = v.y + 0.8 * v.h, fit = y => Math.min(end, Math.max(top, y)); // เกมหันได้ละเอียดสุด 0.1 องศา
    const out = (x, y) => Math.abs(x - mid) > edge ? { kind: "arrow", x: mid + dir * edge, y: fit(y), u, ok, dir } : { kind: "ring", x, y: fit(y), u, ok, dir };
    const l = v.line, my = v.y + v.h / 2, axis = v.aerial && l && Math.abs(l.y2 - l.y1) > 1 ? l.x1 + (l.x2 - l.x1) * (my - l.y1) / (l.y2 - l.y1) : mid; // ตอนดูกรีน แนวเล็งไม่อยู่กลางจอ
    const arrow = () => Math.abs(left) < 0.005 ? out(axis, my) : { kind: "arrow", x: Math.min(mid + edge, Math.max(mid - edge, axis + dir * 6 * u)), y: my, u, ok: false, dir }; // ยังไม่รู้สเกล บอกแค่ทิศ
    if (v.beat && !mem.busy) v.dt = Math.min(v.dt, v.beat); mem.busy = false;
    if (!v.aerial) mem.now = mem.yaw = mem.tap = mem.eye = null; else mem.cam = null;
    mem.lens = null;
    if (!v.dist) return arrow();
    // พื้นที่ไกล r หลาตามแนวที่เล็ง (หรือแนวอื่น เทียบธง + = ซ้าย) สูงกว่าลูกกี่หลา
    const ground = world ? (r, way = off) => { const a = (world.phi - way) * RAD, g = world.hole.under(world.ball[0] + Math.cos(a) * r * U, world.ball[2] - Math.sin(a) * r * U, 1 / 0); return g ? (g.y - world.ball[1]) / U : null; } : null;
    if (v.aerial) {
      mem.k = null; mem.l = 0; // เข้ามุมสูง เกมคืนกล้องที่ยกหรือเลื่อนไว้
      const g = heading(mem, off, v.dt), zm = level(v, g, dz, mem, ground && ((r, more = 0) => ground(r, g + more)), off), see = v.fine ? g : sighted(v, g, off, dz, zm, mem, ground), T = L + turn(see, off) * RAD, c = high(see === g ? v : { ...v, fine: true }, see, dz, zm); if (!c) return arrow();
      const f = FOC * v.h, cy = v.y + v.h / 2, y0 = y => (cy - y) / f;
      const put = (A, w, z = 0) => { const d = TILT * A + N2 * c.h - z; return { x: mid + f * N * (w - c.s) / d, y: cy - f * (A + TILT * z) / d, d }; }; // z = สูงกว่าธงกี่หลา
      const p = put(v.dist * Math.cos(T) - c.a, v.dist * Math.sin(T)), X = (p.x - mid) / p.d, sd = spread(c.V, [X * TILT, -X * N2, -f * N / p.d]);
      if (!(p.d > 0) || sd > 0.012 * v.h + 0.1 * Math.abs(p.x - axis)) return arrow(); // ยังไม่แน่พอ บอกแค่ทิศ ดีกว่าชี้ผิดที่
      if (world) { const at = frame(world, see); mem.lens = q => { const [A, w, z] = at(q), k = put(A - c.a, w, z - dz); return k.d > 2 ? k : null; }; }
      if (Math.abs(left) >= 85) return arrow();
      // ลายพิเศษ (v.trick): วงอยู่ที่ปลายเส้นเล็งของไม้ที่ลายนั้นใช้ จิ้มแล้วเกมเปลี่ยนไม้ก็ไม่ย้าย ถือไม้นั้นแล้วหันตรงจะทับกากบาทพอดี · ตรงนั้นเลยแผนที่ = ขอบแผนที่ที่ยังจิ้มได้ · พ้นจอ = จุดไกลสุดบนแนวเดียวกันที่ยังเห็น
      if (v.trick && ground) {
        const far = tip(world, deg, v.trick, mem), at = r => { const g = ground(r, -deg); return g === null ? null : put(r * Math.cos(T) - c.a, r * Math.sin(T), g + LIFT - dz); }, seen = k => k && k.d > 0 && k.y >= top && k.y <= end && Math.abs(k.x - mid) <= edge;
        // จิ้มแล้วกล้องหันไปตรงวง วงต้องไม่เลื่อน จึงเลือกจุดที่หันตรงแล้วก็ยังอยู่ในจอ และเกาะจุดนั้นบนพื้นไว้เท่าที่ยังเห็น
        const fit = m => { const g = ground(m, -deg), a = g !== null && put(m - c.a, 0, g + LIFT - dz); return seen(a) && a.y >= top + 2 * u && seen(at(m)); }, near = k => k && k.d > 0 && k.y >= v.y - 2 * u && k.y <= end && Math.abs(k.x - mid) <= edge; // พ้นขอบบนไปนิดเดียว = วางไว้ที่ขอบ
        const id = [deg, v.trick, ...world.ball].join(), stay = mem.stay && mem.stay.id === id ? mem.stay.r : 0;
        let k = null; mem.stay = null;
        if (far > 0) {
          let r = stay && (Math.abs(left) < 0.3 || !fit(far)) && near(at(stay)) ? stay : fit(far) ? far : 0;
          if (!r) {
            r = far; do r -= 2; while (r > 5 && !fit(r));
            if (r > 5) for (let i = 0, hi = Math.min(far, r + 2); i < 8; i++) { const m = (r + hi) / 2; if (fit(m)) r = m; else hi = m; }
            else { r = far; while (r > 5 && !seen(at(r))) r -= 2; }
          }
          k = r > 5 ? at(r) : null;
          if (near(k) && r < far) mem.stay = { id, r };
        }
        return near(k) ? out(k.x, k.y) : Math.abs(left) > 1 ? { kind: "arrow", x: mid + dir * edge, y: my, u, ok: false, dir } : arrow();
      }
      // ลายพิเศษหันออกข้างมาก: จุดที่ไกลเท่าธงอาจอยู่นอกแผนที่ จิ้มไม่ได้ · ใช้พื้นไกลสุดบนแนวเดียวกันที่อยู่ในจอ (ไกล = เล็งละเอียดกว่า) ห่าง OB และน้ำ
      // และพื้นด้านข้างสูงต่ำไม่เท่าธง จึงใช้ความสูงจริงของพื้นตรงนั้น
      const flat = ground ? ground(v.dist, -deg) : 0;
      if (flat === null || Math.abs(deg) > 10 && ground) {
        const spots = reach(world, deg, Math.max(v.dist, v.tap ? v.tap[0] + 12 : 0), mem), seen = spots.map(([r, z]) => [r, put(r * Math.cos(T) - c.a, r * Math.sin(T), z - dz)]).filter(([, k]) => k.d > 0 && k.y >= top && k.y <= end && Math.abs(k.x - mid) <= edge);
        const k = v.tap && seen.find(([r]) => r > v.tap[0] + 2 && r < v.tap[1] - 2) || seen.find(([r]) => r <= v.dist) || seen[0]; // จิ้มตรงระยะที่เกมให้ไม้เดิมก่อน ถ้ามี
        if (k) return out(k[1].x, k[1].y);
        if (Math.abs(left) > 1) return { kind: "arrow", x: mid + dir * edge, y: my, u, ok: false, dir }; // จุดที่จิ้มได้ยังไม่อยู่ในจอ: หันตามลูกศรก่อน
      }
      // จิ้มพื้น เกมหันไปที่จุดนั้นและเปลี่ยนไม้ตามระยะด้วย ทิศที่ต้องเล็งจึงย้าย: วางวงบนทิศเดิมตรงระยะที่จิ้มแล้วได้ไม้เดิม ถ้าจุดนั้นอยู่ในจอ
      const r = v.tap ? Math.max(v.tap[0] + 3, Math.min(v.tap[1] - 3, v.dist)) : v.dist;
      const was = mem.tap; mem.tap = false;
      if (Math.abs(r - v.dist) > 0.5) {
        const g = ground ? ground(r, -deg) : undefined, k = put(r * Math.cos(T) - c.a, r * Math.sin(T), (g ?? dz * Math.min(1, r / v.dist)) - dz), m = (was ? -2 : 2) * u; // เผื่อขอบจอไว้ วงจะได้ไม่กระโดดไปมาระหว่างสองจุด
        if ((g === undefined || g !== null && Math.abs(g - dz) < 60) && k.d > 0 && k.y >= top + m && k.y <= end - m && Math.abs(k.x - mid) <= edge) { mem.tap = true; return out(k.x, k.y); } // ต่ำหรือสูงกว่าธงมาก = เหว จิ้มแล้วทิศเพี้ยน
      }
      if (p.y >= top && p.y <= end) return out(p.x, p.y);
      const q = y0(fit(p.y)), A = q * N2 * c.h / (1 - q * TILT), far = A + c.a; // ธงพ้นจอ: วางบนแนวที่ต้องเล็ง ตรงขอบที่ใกล้ธง
      return far > 0 ? out(put(A, far * Math.tan(T)).x, p.y) : arrow();
    }
    const key = [v.putt, v.dist, v.w, v.h].join(); if (mem.key !== key) { mem.key = key; mem.k = null; mem.l = 0; mem.x = NaN; mem.cam = null; }
    const cam = low(v, dz, off, mem, world, ground), at = a => project(v, cam, v.dist * Math.cos(a), v.dist * Math.sin(a), dz), p = at(o), t = at(L), dx = v.pinX - mid;
    if (p.d > 0 && Math.abs(dx) >= (mem.still || !mem.k ? 20 : 100) && Math.abs(dx) < v.w / 2 - 49) { const k = dx / p.x; if (k > 0.5 && k < 2) mem.k = k; } // ป้ายธงบนจอแก้ส่วนที่สูตรไม่รู้ เช่น ตัวละครตัวใหญ่
    if (world) { const to = frame(world, off), k = mem.k || 1; mem.lens = q => { const [A, w, z] = to(q), s = project(v, cam, A, w, z); return s.d > 1 ? { x: mid + s.x * k, y: s.y, d: s.d } : null; }; }
    if (Math.abs(left) >= 85) return arrow();
    return t.d > 0.5 ? out(mid + t.x * (mem.k || 1), t.y) : { kind: "arrow", x: mid + dir * edge, y: v.y + v.h / 2, u, ok, dir };
  }
  // ไกลสุดกี่หลาบนแนว deg ที่ยังเป็นพื้นของแผนที่ ไม่เกิน dist · ตรงปลายไม่มีพื้น = ถอยมาเผื่อขอบไว้ 5 หลา · ไม่มีเลย = 0
  function tip(world, deg, dist, mem) {
    const key = [deg, dist, world.phi, ...world.ball].join();
    if (mem.tip && mem.tip.key === key) return mem.tip.r;
    const a = (world.phi + deg) * RAD, on = r => world.hole.under(world.ball[0] + Math.cos(a) * r * U, world.ball[2] - Math.sin(a) * r * U, 1 / 0) !== null;
    const back = m => { let r = dist; while (r > 0 && !(on(r) && on(r + m) && on(r - m))) r -= 1; return Math.max(0, r); };
    mem.tip = { key, r: on(dist) && on(dist + 1) && on(dist - 1) ? dist : back(5) || back(1) }; return mem.tip.r;
  }
  // [[ไกลกี่หลา, สูงกว่าลูกกี่หลา]] ของพื้นที่จิ้มได้บนแนว deg ไกลสุดก่อน ไม่เกิน dist · ห่างขอบ OB น้ำ และขอบแผนที่หนึ่งก้าว ถ้าไม่มีเลยใช้พื้นอะไรก็ได้
  function reach(world, deg, dist, mem) {
    const key = [deg, dist, world.phi, ...world.ball].join();
    if (mem.far && mem.far.key === key) return mem.far.list;
    const a = (world.phi + deg) * RAD, G = [], step = 4;
    for (let r = dist + step; r > 0.1 * dist; r -= step) {
      const x = world.ball[0] + Math.cos(a) * r * U, z = world.ball[2] - Math.sin(a) * r * U, g = world.hole.under(x, z, 1 / 0);
      G.push([r, g && (g.y - world.ball[1]) / U, !!g && world.hole.safe(x, z) !== null]);
    }
    const inner = k => G.filter((g, i) => i && G.slice(i - 1, i + 2).every(n => k ? n[k] : n[1] !== null)), pick = [inner(2), inner(0), G.filter((g, i) => i && g[1] !== null)], list = pick.find(l => l.length) || [];
    mem.far = { key, list }; return list;
  }
  // เส้นวิถีของลายพิเศษ (way จาก trick.js) → เส้นบนจอแบบโปรแกรมบนคอม (hud.draw_path): ทางบิน ทางไหล จุดแรกที่แตะ และหลุม · ส่วนที่อยู่หลังกล้องหรือไกลจอเว้นไว้
  function route(way, lens, v) {
    const at = p => { const q = lens(p); return q && Math.abs(q.x - v.x - v.w / 2) < 1.5 * v.w && Math.abs(q.y - v.y - v.h / 2) < 1.5 * v.h ? [q.x.toFixed(1), q.y.toFixed(1)] : null; };
    const line = pts => { let s = "", on = false; for (const p of pts) { const q = at(p); if (q) s += (on ? "L" : "M") + q; on = !!q; } return s; };
    return { air: line(way.air), roll: line(way.roll), hit: at(way.hit), end: at(way.roll[way.roll.length - 1]), u: Math.max(9, v.h / 72), h: v.y + 0.84 * v.h }; // ไม่วาดลงไปถึงหลอดแรง
  }
  function mount(id) {
    const e = document.createElement("div"), R = e.attachShadow({ mode: "open" });
    e.id = id; e.setAttribute("aria-hidden", "true");
    const ring = '<circle r="1.1"/><path d="M1.2 0h.6M-1.2 0h-.6M0 1.2v.6M0-1.2v-.6"/>';
    R.innerHTML = `<style>:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:99989;pointer-events:none}svg{position:absolute;left:0;top:0;pointer-events:none;fill:none;stroke:currentColor;will-change:transform}
.w{opacity:.75;stroke-linejoin:round;stroke-linecap:round;overflow:hidden;color:${OK}}.w .r{color:#b9c8bd}
.p{position:absolute;left:0;top:0;pointer-events:none;color:#3ddc84}.p i{position:absolute;background:currentColor;outline:2px solid ${DARK}}.p .t{width:1em;height:1em;left:-.5em;top:-1em;stroke:${DARK};stroke-width:1.5px;fill:currentColor;will-change:auto}</style>
<svg class="w" style="display:none"><path class="r d"/><path class="r l"/><path class="d a"/><path class="l a"/><g class="hit"><ellipse class="d"/><ellipse class="l"/></g><path class="end r" fill="currentColor" stroke="${DARK}"/></svg><svg class="m" viewBox="-2.5 -2.5 5 5" style="display:none"><g class="ring"><g stroke="${DARK}" stroke-width=".6">${ring}</g><g stroke-width=".25">${ring}</g><circle r=".25" fill="currentColor" stroke="${DARK}" stroke-width=".08"/></g><path class="arrow" d="M2 0L-1-2V2Z" fill="currentColor" stroke="${DARK}" stroke-width=".25"/></svg><div class="p" style="display:none"><i></i><svg class="t" viewBox="0 0 10 10"><path vector-effect="non-scaling-stroke" d="M.5.5H9.5L5 9.5Z"/></svg></div>`;
    document.body.appendChild(e);
    const m = R.querySelector(".m"), part = { ring: R.querySelector(".ring"), arrow: R.querySelector(".arrow") };
    const p0 = R.querySelector(".p"), line = p0.querySelector("i"); let lastBar = "";
    const w0 = R.querySelector(".w"), W = s => w0.querySelector(s), wd = [W(".r.d"), W(".d.a")], wl = [W(".r.l"), W(".l.a")], hit = W(".hit"), end = W(".end"); let lastWay = "", waySize = "";
    let last = "", size = 0; // ภาพเล็กเท่าวงเป้า เลื่อนด้วย transform จึงไม่ต้องวาดทั้งจอใหม่
    return {
      remove: () => e.remove(),
      // ขีดบอกแรงบนหลอดแรง แบบเดียวกับโปรแกรมบนคอม (hud.py): ขีดเขียวพาดหลอดกับสามเหลี่ยมชี้ลง ไม่มีป้าย % เพราะบังเลขหลาของเกม · s จาก PGReader.spot, null ซ่อน
      power(s) {
        const k = s ? [s.x.toFixed(2), s.y0.toFixed(1), s.y1.toFixed(1), innerHeight].join() : "";
        if (k === lastBar) return;
        lastBar = k; p0.style.display = s ? "" : "none";
        if (!s) return;
        const u = Math.max(11, Math.round(innerHeight / 72)), w = Math.max(3, Math.round(u / 6));
        p0.style.fontSize = u + "px"; p0.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y0.toFixed(1)}px)`;
        line.style.cssText = `left:${-w / 2}px;width:${w}px;top:0;height:${(s.y1 - s.y0).toFixed(1)}px`;
      },
      // เส้นวิถี: s จาก route, null ซ่อน · เปลี่ยนเฉพาะเมื่อเส้นขยับจริง
      way(s) {
        const k = s ? [s.air, s.roll, s.hit, s.end, s.u, s.h].join("|") : "";
        if (k === lastWay) return;
        lastWay = k; w0.style.display = s ? "" : "none";
        if (!s) return;
        const size = [innerWidth, s.h, s.u].join(), t = Math.max(3, Math.floor(s.u / 4));
        if (size !== waySize) {
          waySize = size; w0.setAttribute("width", innerWidth); w0.setAttribute("height", s.h);
          wd.concat(W(".hit .d")).forEach((e, i) => { e.style.stroke = DARK; e.style.strokeWidth = (i ? t : t - 1) + 2 + "px"; e.style.strokeOpacity = 0.6; }); wl.concat(W(".hit .l")).forEach((e, i) => { e.style.strokeWidth = (i ? t : t - 1) + "px"; });
          for (const e of [wd[0], wl[0]]) e.style.strokeDasharray = `${0.6 * s.u} ${0.7 * s.u}`;
          for (const e of hit.children) { e.setAttribute("rx", 1.1 * s.u); e.setAttribute("ry", 0.6 * s.u); }
          const d = 0.55 * s.u; end.setAttribute("d", `M0${-d}L${d} 0L0 ${d}L${-d} 0Z`);
        }
        wd[0].setAttribute("d", s.roll); wl[0].setAttribute("d", s.roll); wd[1].setAttribute("d", s.air); wl[1].setAttribute("d", s.air);
        for (const [e, p] of [[hit, s.hit], [end, s.end]]) { e.style.display = p ? "" : "none"; if (p) e.setAttribute("transform", `translate(${p})`); }
      },
      show(p) { // p = null ซ่อน
        const k = p ? [p.kind, p.x.toFixed(1), p.y.toFixed(1), p.u, p.ok, p.dir].join() : "";
        if (k === last) return false;
        last = k; m.style.display = p ? "" : "none";
        if (!p) return true;
        m.style.color = p.ok ? OK : TURN;
        if (p.u !== size) { size = p.u; m.style.width = m.style.height = 5 * p.u + "px"; m.style.margin = -2.5 * p.u + "px"; }
        m.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` + (p.kind === "arrow" && p.dir < 0 ? " scaleX(-1)" : "");
        for (const n in part) part[n].style.display = n === p.kind ? "" : "none";
        return true;
      }
    };
  }
  return { spot, route, mount };
})();
