/* ลูกหลังตกพื้น (เด้ง กลิ้ง ลงหลุม) และความลาดของกรีนตามแนวพัตต์ จากแผนที่ (คำนวณอย่างเดียว)
   สูตรเด้งและกลิ้งแปลงจาก terrain.py ของโปรแกรม PC (_ground_sim_py, _fold, _cup_sim, _cup_lip, _cup_mouth, _mouth_back) ซึ่งทำตามโค้ดเกม
   ชื่อตัวแปรและลำดับขั้นตรงกับต้นฉบับเพื่อให้ไล่แก้ตามกันได้ง่าย · ตรวจด้วย tools/test_roll.html
   ไม่จำลอง: พื้น vector/booster · ต้นไม้และสิ่งปลูกสร้างคิดเฉพาะเมื่อส่ง o.obj มา (ลายพิเศษ) · พื้นเปียกฝนคิดที่ PGMap (hole.rain) */
const PGRoll = (() => {
  const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180;
  const G = 34.295295715332, SLOPE = 1.1, DT = 0.02, MASS = 0.045926999, DRAG = 8e-5, WF = 0.02, R = 0.14698039;
  const WALL = 0.5, PLUG = Math.cos(0.3490658476948738), FOLLOW = Math.sin(1.0471975511965976), TAN60 = Math.tan(1.0471975511965976);
  const LATE = 1500, MAX = 3000;
  const lost = k => k === "water" || k === "outOfBounds" || k === "hazard" || k === "none", hyp = Math.hypot, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a, b, c) => Math.sqrt(a * a + b * b + c * c), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // ชนผนังระหว่างก้าวไป n: ไถลเลียบผนังส่วนที่เหลือของก้าว · คืน [ตำแหน่ง, ผนังที่ไถลไปชนต่อ]
  function fold(H, h, n) {
    const eps = 1e-6, r = h.normal, i = h.point, wn = (e, t) => { const k = dot(e, t) - eps; return e.map((v, j) => v - t[j] * k); };
    const a = wn(n.map((v, j) => v - i[j]), r), o = i.map((v, j) => v + a[j]), s = H.sweep(i, o, R);
    if (!s) return [o, null];
    const c = s.normal, l = 1 - s.t;
    let u = wn(a.map(v => v * l), c);
    if (dot(u, r) < 0) {
      const e = [r[1] * c[2] - r[2] * c[1], r[2] * c[0] - r[0] * c[2], r[0] * c[1] - r[1] * c[0]], tt = dot(e, e), k = tt > 1e-12 ? dot(u, e) / tt : 0;
      u = e.map((v, j) => v * k + (r[j] + c[j]) * eps);
    }
    const d = s.point.map((v, j) => v + u[j]), s2 = H.sweep(s.point, d, R);
    return [s2 ? s2.point : d, s];
  }
  const CUP = 3 * R, HOP = 12, LIP = [0.8, 1.5], DECEL = 24, KEEP = 0.6, SWEEP = 1.25 * Math.PI;
  // ระยะแนวราบจากหลุมถึงส่วนของเส้น
  function segPt(x0, z0, x1, z1, p) {
    const ex = x1 - x0, ez = z1 - z0, L2 = ex * ex + ez * ez, u = L2 > 0 ? clamp(((p[0] - x0) * ex + (p[2] - z0) * ez) / L2, 0, 1) : 0;
    return hyp(x0 + ex * u - p[0], z0 + ez * u - p[2]);
  }
  // กลิ้งเข้าขอบหลุมเยื้องกลางและเร็วพอ = วนขอบแล้วหลุดออก
  function lipOut(p0, v0, cup, a) {
    const [bMin, k] = LIP, tx = v0[0], tz = v0[2], L = hyp(tx, tz), u = p0[0] - cup[0], d = p0[2] - cup[2];
    if (L < 1e-9 || hyp(u, d) <= a) return null;
    const f = u * tz - d * tx, p = Math.abs(f) / L;
    if (p < bMin * a || p >= a || L <= k * 2 * Math.sqrt(a * a - p * p) / Math.sqrt(2 * R / G)) return null;
    const m = f > 0 ? 1 : -1, h = tx / L, g = tz / L, w0 = Math.max(0, -(h * u + g * d) - Math.sqrt(a * a - p * p)), v = w0 / L, y = Math.atan2(d + g * w0, u + h * w0), b = L * p / a;
    if (b < 1e-6) return null;
    let x = KEEP * b, S = (b * b - x * x) / (2 * DECEL);
    if (S > SWEEP * a) { S = SWEEP * a; x = Math.sqrt(b * b - 2 * DECEL * S); }
    const w = v + (b - x) / DECEL, E = Math.max(1, Math.ceil(w / DT)), O = y + m * S / a, ee = -m * Math.sin(O), kk = m * Math.cos(O), A = x * (E * DT - w), j = a + 0.001;
    return [[cup[0] + Math.cos(O) * j + ee * A, cup[1], cup[2] + Math.sin(O) * j + kk * A], [ee * x, 0, kk * x]];
  }
  // ลอยลงปากหลุมตรง ๆ: สัดส่วนของก้าวที่ผ่านปากหลุม หรือ null
  function mouthAt(p0, p1, cup, r) {
    const c = p1[0] - p0[0], l = p1[1] - p0[1], u = p1[2] - p0[2], d = cup[0] - p0[0], f = cup[1] - 6 * R - (p0[1] + R), p = cup[2] - p0[2];
    const m = l, h = c * c + l * l + u * u, g = f, q = c * d + l * f + u * p, v = h - m * m;
    let b = v, S = v, y, x;
    if (v < 1e-5) { y = 0; b = 1; x = q; S = h; }
    else { y = m * q - h * g; x = q - m * g; if (y < 0) { y = 0; x = q; S = h; } }
    if (x < 0) { x = 0; y = Math.max(-g, 0); b = 1; } else if (x > S) { x = S; y = Math.max(m - g, 0); b = 1; }
    const C = Math.abs(y) < 1e-5 ? 0 : y / b, w = Math.abs(x) < 1e-5 || S === 0 ? 0 : x / S;
    return len(d - w * c, f + C - w * l, p - w * u) < r - R ? w : null;
  }
  // ทางลอยก่อนถึงจุดแตะผ่านเหนือปากหลุมไหม: เกมดูทุกก้าวของการบิน ไม่ได้รอให้แตะพื้น · คืน [จุด, ความเร็วใหม่] หรือ null
  // last = ก้าวที่แตะพื้นเดินไปกี่ส่วน (เกมดูทั้งก้าว) · up = แรงยกจากสปินตอนตก
  const MOUTH_BACK = 12;
  function mouthBack(p, v, cup, r, last, wind, up) {
    let [vx, vy, vz] = v, x = p[0] - vx * DT * last, y = p[1] - vy * DT * last, z = p[2] - vz * DT * last, got = null;
    for (let n = 0; n < MOUTH_BACK && vy < 0; n++) { // ย้อนจากก้าวสุดท้าย เก็บก้าวแรกสุดที่ผ่าน (เกมนับครั้งแรกครั้งเดียว)
      const t = mouthAt([x, y, z], [x + vx * DT, y + vy * DT, z + vz * DT], cup, r);
      if (t !== null) {
        const px = x + vx * DT * t, pz = z + vz * DT * t, k = 0.4 * hyp(cup[0] - px, cup[2] - pz) / (r - R) + 0.1;
        got = [[px, y + vy * DT * t, pz], [vx * k, -2 * Math.abs(vy), vz * k]];
      }
      const sp = len(vx, vy, vz), ax = (wind[0] * WF - sp * vx * DRAG) / MASS, ay = (wind[1] * WF + up - sp * vy * DRAG) / MASS - G, az = (wind[2] * WF - sp * vz * DRAG) / MASS;
      vx -= ax * DT; vy -= ay * DT; vz -= az * DT;
      x -= vx * DT; y -= vy * DT; z -= vz * DT;
    }
    return got;
  }
  // ลูกในหลุมหรือบนขอบหลุม · คืน null = ลง หรือ { p, v, landed, shot, spin } = กระเด็นออก
  function cupSim(pos, vel, cup, r, rolled, bound) {
    const [cx, cy, cz] = cup, s = R, c = r - s, l = cy - 6 * s;
    let [mx, my, mz] = pos, [hx, hy, hz] = vel, S = !rolled, C = 0, clearShot = false, clearAb = false, clearSpin = false; // แตะขอบ/ผนังหลุม: ล้างท่าและสปินช็อต (ab) · เด้งบนพื้นชิดหลุม: ล้างแค่ท่า
    my += s;
    const unit = (a, b, d) => { const n = len(a, b, d); return n < 1e-9 ? [0, 1, 0] : [a / n, b / n, d / n]; };
    const toward = () => { const n = hyp(cx - mx, cz - mz); return n < 1e-9 ? [0, 0] : [(cx - mx) / n, (cz - mz) / n]; };
    const out = landed => ({ p: [mx, my - s, mz], v: [hx, hy, hz], landed, shot: clearShot, ab: clearAb, spin: clearSpin });
    for (let e = 0; e < 400; e++) {
      const t = hyp(mx - cx, mz - cz);
      C = t < r ? C + 1 : 0;
      if (C >= 100 || t < r && my < l + s) return null;
      if (e > 0 && !rolled && (segPt(mx, mz, mx + hx * DT, mz + hz * DT, cup) >= r + s || my + hy * DT > cy + s + 0.01)) return out(false);
      hy -= G * DT;
      const w = my - s - l, T = w + hy * DT, E = w * T < 0 && hy < 0, D = E && Math.abs(w) >= 1e-5 ? w / (w - T) : 1;
      const ox = hx * DT * D, oy = hy * DT * D, oz = hz * DT * D, i0 = my - s - cy, i1 = i0 + oy;
      let k = 1;
      if (!(i0 < 0 || i1 >= 0)) { k = i0 / (i0 - i1); if (hyp(mx + ox * k - cx, mz + oz * k - cz) < r) k = 1; }
      const ax = mx + ox, ay = my + oy, az = mz + oz, j = hyp(ax - cx, az - cz) - c;
      let te = false;
      if (!S || t <= c) {
        if (j < 0) { mx = ax; my = ay; mz = az; if (E) return null; }
        else {
          const qx = mx - cx, qz = mz - cz, oo = ox * ox + oz * oz, ss = qx * ox + qz * oz, cc = qx * qx + qz * qz, ll = ss * ss - (cc - c * c) * oo;
          let e2 = 1;
          if (!(oo < 1e-12 || ll < 0)) { const uu = Math.sqrt(ll); e2 = cc === c * c ? 0 : cc < c * c ? Math.min(1, (uu - ss) / oo) : (-ss - uu) / oo; }
          if (k > e2) { mx += ox * k; my += oy * k; mz += oz * k; te = k < 1; }
          else if (e2 >= 1) { mx = ax; my = ay; mz = az; }
          else {
            mx += ox * e2; my += oy * e2; mz += oz * e2;
            const [tx, tz] = toward(), n = len(hx, hy, hz) * 0.3;
            hx = tx * n; hy = 0; hz = tz * n; clearShot = clearAb = true;
          }
        }
      } else if (j <= s) {
        mx = ax; my = ay; mz = az;
        const e3 = cy + Math.sqrt(Math.max(0, s * s - (s - j) ** 2));
        if (j > 0 && my < e3) {
          const n0 = hyp(mx - cx, mz - cz) || 1, ux = (mx - cx) / n0, uz = (mz - cz) / n0, [ix, iy, iz] = unit(mx - (cx + ux * r), my - cy, mz - (cz + uz * r));
          my = e3;
          const a = 1.3 * Math.abs(hx * ix + hy * iy + hz * iz);
          hx += a * ix; hy += a * iy; hz += a * iz;
          clearSpin = clearShot = clearAb = true; S = false;
          continue;
        }
      } else { mx += ox * k; my += oy * k; mz += oz * k; te = k < 1; }
      S = false;
      if (te) return out(true);
      const ne = hyp(mx - cx, mz - cz);
      if (ne > c) {
        const [tx, tz] = toward();
        if (rolled) { mx = cx - tx * c; mz = cz - tz * c; const n = len(hx, hy, hz) * 0.3; hx = tx * n; hy = 0; hz = tz * n; }
        else if (my < cy) {
          if (D < 1) return null;
          mx = cx - tx * c; mz = cz - tz * c; hx *= -0.3; hy *= 0.3; hz *= -0.3; clearShot = clearAb = true;
        } else if (my < cy + s && ne <= r) {
          const e4 = cy + Math.sqrt(Math.max(0, s * s - (r - ne) ** 2));
          if (my < e4) {
            const q = len(hx, hy, hz) * 0.3, n = unit(hx, hy, hz), i = unit(n[0] + tx, n[1], n[2] + tz), a2 = unit(i[0] + tx, i[1], i[2] + tz), s2 = unit(a2[0], -n[1], a2[2]);
            my = e4; hx = s2[0] * q; hy = s2[1] * q; hz = s2[2] * q; clearShot = clearAb = true;
          }
        } else if (my < cy + s) { my = cy + s; hy = -hy * bound; clearShot = true; }
      }
    }
    return null;
  }
  /* H = แผนที่หลุม (PGMap) · pos, vel = จุดและความเร็วตอนแตะพื้น · o = { spin, rotS, lift, shot, wind, gust: ลมโซนพิเศษ (PGMap gust), cup, tri: สามเหลี่ยมที่ชน (ไม่มี = หาใต้ลูก, null = ยังลอยอยู่) face: ทิศของผิวด้านที่ชน (ไม่มี = ด้านบนของ tri), last: ก้าวสุดท้ายของการบินเดินไปกี่ส่วน (ไม่มี = 1),
       ab: สปินช็อต [แรงไม้, ความเร็วตอนออก x, z] = เริ่มกลิ้งหรือหยุดแล้วค้าง 50 ก้าว แล้วสปินพาวิ่ง (backspin ถอย · topspin พุ่งต่อ),
       obj: สิ่งปลูกสร้างของหลุม (PGObjects) hits: ชนมาแล้วกี่ครั้งตอนบิน cross: ชิ้นที่เพิ่งดีดลูก, trace: อาร์เรย์เก็บ [ตำแหน่ง, ความเร็ว] ทุกก้าว }
     คืน { at, kind, end: "hole" | "stop" | "hazard" | "none", steps, bounces, near: [ระยะใกล้หลุมสุด, ลูกผ่านทางขวาของหลุมเท่าไร], last: ความเร็วก้าวสุดท้าย, spun: สปินช็อตออกฤทธิ์แล้ว, hits: ชนสิ่งปลูกสร้างกี่ครั้ง, hard: วัสดุของแข็งชิ้นแรกที่ชนหรือ -1, rotor: ผ่านบริเวณใบพัดหมุน } */
  function sim(H, pos, vel, o) {
    const l = o.spin, d = o.lift, wind = o.wind, cup = o.cup, gust = o.gust, bound = t => H.kinds[H.kind[t]][2], rollc = t => H.kinds[H.kind[t]][1], kind = t => H.kinds[H.kind[t]][0];
    let [x, y, z] = pos, [vx, vy, vz] = vel, u = Math.min(0, o.rotS), shot = o.shot, rolling = false, rolled = false, first = true, mouth = false, lipped = false, rush = false, S = null, steps = 0, bounces = 0, ab = o.ab || null, spun = false, last = 0, near = 1 / 0, pass = 0, qx = x, qz = z;
    const O = o.obj || null, B = O && O.state(), log = o.trace || null;
    let hits = o.hits || 0, hard = -1, rotor = false;
    if (B && o.cross !== undefined) B.cross = o.cross;
    const done = (end, k) => {
      if (end === "stop" && !k) { k = H.ground(x, z, y + R); if (lost(k)) end = "hazard"; }
      return { at: [x, y, z], kind: end === "hole" ? "cup" : k, end, steps, bounces, near: [near, pass], last, spun, pole: mouth, rush, hits, hard, rotor };
    };
    // เดินไป q โดยดูว่าชนสิ่งปลูกสร้างไหม · คืนรหัสของ PGObjects step
    const go = O && ((q, roll, ground) => {
      const code = O.step(B, x, y, z, q[0], q[1], q[2], vx, vy, vz, l, shot, roll, ground);
      x = B.x; y = B.y; z = B.z; vx = B.vx; vy = B.vy; vz = B.vz;
      if (B.spun) rotor = true;
      if (B.struck) { hits++; u = 0; ab = null; }
      if (B.wipe) S = null;
      if (B.mat >= 0 && hard < 0) hard = B.mat;
      return code;
    });
    // pole = ลูกที่ยังลอยชนเสาเหนือหลุมก่อนเริ่มกลิ้ง (ก่อนสปินออก) · rush = กลิ้งเข้าหลุมเร็วกว่า HOP แต่ปลายก้าวบังเอิญเลยกลางหลุมจึงไม่กระโดด: คลาดราว 0.01 หลาก็ข้ามหลุม
    // สปินช็อตออกฤทธิ์ (ae ของเกม)
    const burn = () => { const e = l * -40 / ab[0]; vx = ab[1] * e; vy = 0; vz = ab[2] * e; ab = null; spun = true; u = Math.min(0, 1.5 * l); steps += 50; };
    const cupBound = () => { const g = H.under(cup[0], cup[2], cup[1] + R); return g ? bound(g.t) : 0.5; };
    // แตะพื้น: เด้ง ฝัง หรือแฉลบน้ำ · คืนผลถ้าจบ
    function touch(t, n) {
      const k = kind(t), sp = len(vx, vy, vz);
      if (lost(k)) {
        const hs = hyp(vx, vz), ang = sp > 0 ? Math.acos(clamp(-vy / sp, 0, 1)) : 0;
        if (shot !== 1 && shot !== 2 && vy < -10 && hs > 10 && ang < 1.3962633609771729 && (ab && l < 0 || ang > 1.0471975511965976)) {
          const kk = 1 - 0.1 * l;
          vx *= kk; vy = -(0.75 + 0.1 * l) * vy * kk; vz *= kk;
          first = false; S = null; bounces++;
          return null;
        }
        return done("hazard", k);
      }
      const into = -(vx * n[0] + vy * n[1] + vz * n[2]);
      if (first) {
        first = false;
        const flat = n[1] > PLUG;
        if (flat && (shot === 1 || shot === 2 || (k === "bunker" || k === "sand") && sp > 50 && into / sp > Math.cos(Math.PI / 4))) {
          if (!ab) return done("stop");
          burn(); S = null; rolling = rolled = true; // ฝังแล้วสปินพากลิ้งออก
          return null;
        }
        if (!flat && shot === 2) { vx *= 0.5; vy *= 0.5; vz *= 0.5; }
      }
      const b = bound(t), i = -(vx * n[0] + vy * n[1] + vz * n[2]), q = 1 - (1 - b) * (0.3 + l * 0.1);
      vx = (vx + i * n[0]) * q + i * b * n[0]; vy = (vy + i * n[1]) * q + i * b * n[1]; vz = (vz + i * n[2]) * q + i * b * n[2];
      u = Math.min(0, u); S = n; bounces++;
      return null;
    }
    const into = n => vx * n[0] + vy * n[1] + vz * n[2] < 0;
    // หลังกระเด็นออกจากหลุม: วางบนพื้นแล้วไปต่อ
    function afterCup(c) {
      [x, y, z] = c.p; [vx, vy, vz] = c.v;
      if (c.shot) shot = 0;
      if (c.ab) ab = null;
      if (c.spin) u = 0;
      S = null;
      const g = H.under(x, z, y + 1);
      if (g && y < g.y) y = g.y;
      if (c.landed && g) { const n = H.up(g.t); if (into(n)) return touch(g.t, n); }
      rolling = !!g && Math.abs(y - g.y) <= 0.001;
      return null;
    }
    const tryCup = r => { const c = cupSim([x, y, z], [vx, vy, vz], cup, CUP, r, cupBound()); return c ? afterCup(c) : done("hole"); };
    const m0 = cup && vy < 0 && o.tri !== null ? mouthBack([x, y, z], [vx, vy, vz], cup, CUP, o.last ?? 1, wind, d * u) : null; // ลอยผ่านปากหลุมก่อนแตะพื้น
    const g0 = m0 || o.tri === null ? null : o.tri === undefined ? H.under(x, z, y + R) : { t: o.tri, y: -1 / 0 };
    if (m0) { mouth = true; [[x, y, z], [vx, vy, vz]] = m0; }
    if (g0) {
      y = Math.max(y, g0.y);
      const n = o.face || H.up(g0.t), r = !into(n) ? null : cup && hyp(x - cup[0], z - cup[2]) < CUP ? tryCup(false) : touch(g0.t, n); // แตะในรัศมีหลุม = กฎของหลุม ไม่เด้งพื้น
      if (r) return r;
    }
    let kept = null, kx = 0, ky = 0, kz = 0; // พื้นใต้ลูกที่หาไว้แล้วตอนจบก้าวก่อน ลูกยังอยู่จุดเดิมไม่ต้องหาซ้ำ
    while (steps < MAX) {
      if (log !== null) log.push([x, y, z, vx, vy, vz]);
      if (cup) { // ช่วงที่ลูกเรี่ยพื้นผ่านใกล้หลุมแค่ไหน
        if (rolling || y <= cup[1] + 1) {
          const ex = x - qx, ez = z - qz, L2 = ex * ex + ez * ez;
          if (L2 > 0) {
            const k = clamp(((cup[0] - qx) * ex + (cup[2] - qz) * ez) / L2, 0, 1), dx = qx + ex * k - cup[0], dz = qz + ez * k - cup[2], d = Math.sqrt(dx * dx + dz * dz);
            if (d < near) { near = d; pass = (dx * ez - dz * ex) / Math.sqrt(L2); }
          }
        }
        qx = x; qz = z;
      }
      if (cup && y < cup[1] && hyp(x - cup[0], z - cup[2]) < CUP) {
        const g = H.under(x, z, y + R);
        if (!g || g.y < cup[1] - 6 * R) { const r = tryCup(rolled); if (r) return r; continue; }
      }
      if (steps >= LATE && (hits >= 10 || vx * vx + vy * vy + vz * vz < 0.01)) {
        const g = hits >= 10 && H.under(x, z, 1e300);
        if (g) y = g.y;
        return done("stop");
      }
      let g = kept && kx === x && ky === y && kz === z ? kept : H.under(x, z, y + R);
      kept = null;
      if (!g) return done("none", "none");
      const y1 = y;
      if (g.y > y) y = g.y;
      if (y <= g.y + 0.01) {
        if (lost(kind(g.t)) && (rolling || vy <= 0)) return done("hazard", kind(g.t));
        if (steps % 5 === 0) { const k = H.ground(x, z, y + R); if (lost(k)) return done("hazard", k); }
      }
      steps++;
      last = len(vx, vy, vz);
      if (!rolling) {
        const sp = last, w = gust && gust(x, y, z) || wind;
        vx += (w[0] * WF - sp * vx * DRAG) / MASS * DT;
        vy += ((w[1] * WF + d * u - sp * vy * DRAG) / MASS - G) * DT;
        vz += (w[2] * WF - sp * vz * DRAG) / MASS * DT;
        u -= 0.002;
        if (S && S[1] >= WALL && into(S)) { // เด้งเตี้ยจนแนบพื้น = เริ่มกลิ้ง
          const i = vx * S[0] + vy * S[1] + vz * S[2];
          vx -= i * S[0]; vy -= i * S[1]; vz -= i * S[2];
          if (y - g.y <= 0.5 * R) y = g.y;
          S = null; rolling = rolled = true;
          if (ab && l > 0) burn();
        } else {
          S = null;
          const to = [x + vx * DT, y + vy * DT, z + vz * DT];
          if (cup && !mouth && !rolled) {
            const m = mouthAt([x, y, z], to, cup, CUP);
            if (m !== null && (shot !== 3 || vy < 0)) {
              mouth = true;
              x += vx * DT * m; y += vy * DT * m; z += vz * DT * m;
              const k = 0.4 * hyp(cup[0] - x, cup[2] - z) / (CUP - R) + 0.1;
              vx *= k; vy = -2 * Math.abs(vy); vz *= k;
              continue;
            }
          }
          if (cup) {
            const s = H.under(to[0], to[2], Math.max(y, to[1]) + R);
            if (s && to[1] <= s.y + 0.01 && segPt(x, z, to[0], to[2], cup) < CUP) { const r = tryCup(rolled); if (r) return r; continue; }
          }
          const h = H.sweep([x, y, z], to, R);
          if (!h && !O) { [x, y, z] = to; continue; }
          const floor = !!h && h.normal[1] >= WALL, y0 = y;
          let next = null, goal = to;
          if (h && !floor) [goal, next] = fold(H, h, to);
          if (O) {
            const code = go(goal, false, !!h);
            if (code === 2) return done("stop", "object");
            if (code || !h) continue;
          } else [x, y, z] = goal;
          let n = h.normal, tc = h.tri;
          if (floor) {
            const t2 = H.under(x, z, y0 + R);
            if (t2 && t2.y >= y) { y = t2.y; tc = t2.t; n = H.up(tc); } else [x, y, z] = h.point;
          }
          if (into(n)) { const r = touch(tc, n); if (r) return r; }
          if (next && into(next.normal)) { const r = touch(next.tri, next.normal); if (r) return r; }
          continue;
        }
      }
      if (y !== y1) g = H.under(x, z, y + R);
      if (!g) return done("none", "none");
      const [nx, ny, nz] = H.up(g.t), vn = clamp(ny, -1, 1), fr = rollc(g.t) * G * vn, sp = len(vx, vy, vz);
      if (cup && sp < fr * DT && hyp(x - cup[0], z - cup[2]) < CUP) return done("hole");
      if (sp < fr * DT) {
        if (!ab || l >= 0) return done("stop");
        burn();
        continue;
      }
      const w = nx * vn, D = ny * vn - 1, j = nz * vn, M = len(w, D, j), pull = M > 0 ? Math.sqrt(Math.max(0, 1 - vn * vn)) * SLOPE * G / M : 0;
      vx += (w * pull - vx / sp * fr) * DT; vy += (D * pull - vy / sp * fr) * DT; vz += (j * pull - vz / sp * fr) * DT;
      const se = [x + vx * DT, y + vy * DT, z + vz * DT];
      if (cup) {
        const dc = segPt(x, z, se[0], se[2], cup);
        if (dc < CUP + R) {
          const s2 = len(vx, vy, vz), a1 = Math.atan2(cup[2] - se[2], cup[0] - se[0]) - Math.atan2(vz, vx);
          if (s2 > HOP && Math.abs(Math.atan2(Math.sin(a1), Math.cos(a1))) < Math.PI / 3) { // เร็วเกิน: กระโดดข้ามหลุม
            vy = s2 * 0.15; rolling = false; u = 0;
            x += vx * DT; y += vy * DT; z += vz * DT;
            continue;
          }
          if (dc < CUP) {
            const q = lipped ? null : lipOut([x, y, z], [vx, vy, vz], cup, CUP);
            if (q) { lipped = true; [[x, y, z], [vx, vy, vz]] = q; continue; }
            rush = s2 > HOP;
            const r = tryCup(true);
            if (r) return r;
            continue;
          }
        }
      }
      const h = H.steep(x, z, se[0], se[2]) ? H.sweep([x, y, z], se, R) : null, wall = h && h.normal[1] < WALL ? h : null;
      const px = x, py = y, pz = z;
      if (O) {
        const code = go(wall ? wall.point : se, true, false);
        if (code === 2) return done("stop", "object");
        if (code) continue;
      } else [x, y, z] = wall ? wall.point : se;
      if (wall && into(wall.normal)) {
        rolling = false; u = 0;
        const r = touch(wall.tri, wall.normal);
        if (r) return r;
        continue;
      }
      const pe = hyp(x - px, z - pz), top = Math.max(y, py) + pe * TAN60 + R, t3 = H.under(x, z, top);
      if (t3 && y <= t3.y + 0.5 * R) {
        const dy = t3.y - py, L3 = len(x - px, dy, z - pz);
        if (pe > 1e-9 && L3 > 0 && Math.abs(dy) / L3 < FOLLOW) vy = hyp(vx, vz) / pe * dy;
        y = t3.y;
        if (top >= y + R) { kept = t3; kx = x; ky = y; kz = z; } // หาจากสูงกว่าแล้วได้ชั้นนี้ หาจาก y + R ก็ได้ชั้นเดียวกัน
      } else { rolling = false; u = 0; } // กลิ้งตกขอบ: ลอยต่อ
    }
    return done("stop");
  }
  // ช็อตที่ตกที่ T: หาจุดที่ลูกแตะพื้นก่อนจากก้าวสุดท้ายของทางบิน แล้วจำลองต่อ
  function drop(H, T, vel, o) {
    const at = k => T.map((v, i) => v + (i === 1 ? 0.01 : 0) + vel[i] * DT * k), h = H.sweep(at(-1), at(0.5), R);
    return sim(H, h ? h.point : T, vel, h ? { ...o, tri: h.tri } : o);
  }
  /* Cobra ช่วงเลียดพื้น (low จุดแรกของทางบิน P): เกมยกลูกตามเนินทีละก้าว (P เก็บทุก 3 ก้าว) ช่วงหลังจึงสูงขึ้นเท่ากัน
     ชนเฉพาะพื้นชันกว่า 20° หรือน้ำ/OB · low = จุดสุดท้ายของ P ที่ยังเลียดพื้น · rise = ทีละก้าวต่อจากนั้น (land.rise ในแกนเดียวกับ P):
     พอเริ่มเชิดหัว แตะพื้นแบบไหนก็นับว่าชน (เนินสูงขึ้นเร็วกว่าลูก) · คืน { P: ทางบินที่ถูกยก, i, hit: จุดที่ชน หรือ null, lift } */
  const STEEP = Math.cos(20 * RAD);
  function skim(H, P, low, rise) {
    const out = P.slice();
    let lift = 0, was = P[0];
    const step = (x, y, z, flat) => {
      const p = [x, y + lift, z], g = flat && H.under(x, z, p[1] + 100);
      if (g && p[1] < g.y + R) { lift += g.y + R - p[1]; p[1] = g.y + R; }
      const h = H.sweep(was, p, 0);
      was = p;
      return h && (!flat || h.normal[1] <= STEEP || lost(H.kinds[H.kind[h.tri]][0])) ? h : null;
    };
    for (let i = 1; i <= low; i++) {
      for (let k = 1; k <= 3; k++) {
        const hit = step(...P[i - 1].map((v, j) => v + (P[i][j] - v) * k / 3), true);
        if (hit) return { P: out, i, hit, lift };
      }
      out[i] = was;
    }
    for (const p of rise || []) { const hit = step(...p); if (hit) return { P: out, i: low + 1, hit, lift }; }
    if (lift) for (let i = low + 1; i < P.length; i++) out[i] = [P[i][0], P[i][1] + lift, P[i][2]];
    return { P: out, i: low, hit: null, lift };
  }
  /* Cobra บนเนิน: ช่วงหลังถูกยก ทางบินรูปเดิมแต่สูงขึ้น ลูกจึงตกไกลกว่าที่คิดบนพื้นราบ (คลาดได้ 1-4 หลา) = คิดให้เป้าต่ำลงเท่าที่ถูกยก
     calc(height) = ผลของ PGEngine เมื่อเป้าสูง height เมตร · phi = ทิศของเป้า · lift = ค่าเริ่ม · คืนผลคำนวณ + lift (เมตร) ส่วน path ยังเป็นทางบินก่อนถูกยก */
  function lifted(H, ball, phi, calc, height, lift = 0) {
    let Q, up;
    for (let n = 0; n < 4; n++) {
      up = lift; Q = calc(height - up);
      if (!Q.ok) { if (!up) return Q; lift = 0; continue; } // ยกสูงเกินจนคิดไม่ได้: เริ่มจากพื้นราบ · แรงเกิน 100% นิดหน่อยยังคิดต่อ: ถูกเนินยกแล้วอาจตีถึง
      const e = Q.path[Q.path.length - 1], a = phi * RAD - Math.atan2(e[0], e[2]), c = Math.cos(a), s = Math.sin(a);
      const to = ([x, y, z, f]) => [ball[0] + (z * c - x * s) * Y, ball[1] + y * M, ball[2] - (z * s + x * c) * Y, ...(f === undefined ? [] : [f])];
      lift = skim(H, Q.path.map(to), Math.min(Q.low, Q.path.length) - 1, (Q.land.rise || []).map(to)).lift / M;
      if (Math.abs(lift - up) < 0.003) break;
    }
    return { ...Q, lift: up };
  }
  const near = (h, x, z, y) => { let r = null; for (const s of h.at(x, z)) if (!r || Math.abs(s.y - y) < Math.abs(r.y - y)) r = s; return r; };
  const gone = lost;

  // Q = ผลของ PGEngine.calculate ที่ยิงไปทาง phi · cup = คิดหลุมด้วย · คืน { from, rest, kind, hole } พิกัดในแผนที่
  function run(S, Q, phi, shot, cup) {
    const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD), b = S.ball, H = S.hole, L = Q.land, turn = ([x, y, z]) => [z * c - x * s, y, -(z * s + x * c)];
    const put = ([x, y, z]) => turn([x * Y, y * M, z * Y]).map((v, i) => v + b[i]), raw = [b, ...Q.path.map(put)], n = raw.length, flat = (p, q) => hyp(p[0] - q[0], p[2] - q[2]);
    const o = { spin: L.spin, rotS: L.rotS, lift: L.lift, shot, wind: turn(L.wind), cup };
    o.gust = H.gust(hyp(L.wind[0], L.wind[2]));
    const low = shot === 3 ? Math.min(Q.low || 0, n - 1) : 0, K = skim(H, raw, low, shot === 3 ? (L.rise || []).map(p => [...put(p), p[3]]) : null), P = K.P, end = P[n - 1].slice(), skip = low && L.rise ? 2 : 1; // ช่วงเชิดหัวตรวจทีละก้าวแล้ว
    if (Q.miss) { const y = H.safe(end[0], end[2]); if (y !== null) end[1] = y; } // Cobra ที่ไม่ได้ตกตรงเป้า: พื้นตรงนั้นสูงไม่เท่าหลุม
    let from = end, g = null;
    for (let i = K.hit ? K.i : low + skip; i < n && !g; i++) { // แตะพื้นก่อนถึงจุดที่คำนวณ (เกณฑ์เดียวกับ PGCourse.land)
      const h = K.hit || H.sweep(P[i - 1], P[i], 0);
      if (!h || !K.hit && flat(h.point, b) < 3 * Y) continue;
      if (!K.hit && flat(h.point, end) <= Math.max(8, 0.03 * flat(b, end))) break;
      // ความเร็วจากทางบินช่วงที่แตะ (จุดห่างกัน 3 ก้าว) · สปินลดลงทุกก้าว จึงย้อนจากค่าที่ปลายทาง
      const k = Math.max(0, Math.min(i - 2, n - 4)), a = P[k + 1];
      from = h.point;
      if (o.rotS) o.rotS += (shot > 1 ? 1 : 0.5 - L.spin * 0.1) * DT * (3 * (n - 1 - i) + 1);
      g = sim(H, from, P[k + 2].map((v, j) => (v - a[j]) / (3 * DT)), o);
    }
    g = g || drop(H, end, turn(L.vel), { ...o, last: L.last });
    return { from, rest: g.at, kind: g.kind, hole: g.end === "hole" };
  }

  // จุดในแผนที่เทียบแนวธง: ไกล + = เลยธง, ขวา + (หลา)
  function local(S, p) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), dx = p[0] - S.pin[0], dz = p[2] - S.pin[2];
    return { far: (dx * c - dz * s) / Y, right: (-dx * s - dz * c) / Y };
  }

  // ช็อตที่ลูกตกที่ธง (R จาก PGEngine.calculate) แล้วไปไหนต่อถ้าไม่ลงหลุม และ hole = ลงไหม · สไตล์ปล่อยไหลกับสปินช็อตอยู่ใน style.js
  function rest(S, R, shot) {
    const q = run(S, R, S.phi, shot), f = local(S, q.from), end = local(S, q.rest);
    return { end, kind: q.kind, hole: run(S, R, S.phi, shot, S.pin).hole, roll: Math.hypot(end.far - f.far, end.right - f.right) };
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
  return { run, sim, mouthAt, drop, skim, lifted, rest, green, local, gone };
})();
