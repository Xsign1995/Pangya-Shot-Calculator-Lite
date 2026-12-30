/* ลายพิเศษ: หาช็อตที่ลูกอัดกำแพง ภูเขา หรือพื้น แล้วเด้งหรือไหลลงหลุม จากจุดที่ลูกอยู่ตอนนี้ (คำนวณอย่างเดียว)
   แปลงจาก trickshot.py และ cpu_accel._k_shot ของโปรแกรม PC · ตรวจด้วย tools/test_trick.mjs
   ยิงลูกจำลองรอบทิศทุกไม้ทุกสกิล แล้วละเอียดเฉพาะจุดที่ผ่านใกล้หลุม · ใช้เฉพาะแรงที่ชี้บนหลอดได้ · ครบ SHOW ลายแล้วหยุด · ลองครบทุกแบบแล้วได้ ENOUGH ลายก็พอ ไม่สุ่มหาซ้ำ
   มุมเล็ง + = ขวาของแนวธง (องศา) · spin + = backspin · curve + = ออกขวาแล้วโค้งซ้าย (จุดตีไปทางขวา) */
const PGTrick = (() => {
  const Y = 3.2, RAD = Math.PI / 180, R = 0.14698039, G = 34.295295715332, MASS = 0.045926999, DRAG = 8e-5, DT = 0.02, CUP = 3 * R, STEEP = Math.cos(20 * RAD);
  const SHOW = 5, ENOUGH = 3, STICK = { 1: ["1W", "2W", "3W", "2I", "4I", "6I"], 2: ["1W", "2W", "3W"], 3: ["1W", "2W", "3W"] };
  const NEAR = 80 * Y; // ไม้ที่ลูกไม่เคยผ่านใกล้หลุมกว่านี้ = ตีไม่ถึง ไม่ลองต่อ
  const COARSE = 160, MORE = 1200; // รอบแรก: ลูกต่อแบบ แล้วยิงเพิ่มเฉพาะแบบที่ลูกเข้าใกล้หลุม
  /* ละเอียดทีละจุด: [เก็บกี่จุด, จุดละกี่ลูก, กระจายทิศ (องศา), กระจายแรง, เลิกถ้าใกล้หลุมสุดยังเกินนี้] · ลูกหนึ่งในสามกระจายตามระยะที่ยังห่างหลุม
     บนน้ำแข็งเล็งต่างกันนิดเดียวลูกไปคนละที่ จุดที่ผ่านห่าง 10 หลาจึงมีลุ้นเกือบเท่าจุดที่ผ่านห่าง 2 หลา: ลองหลายจุด จุดละน้อย แล้วเลิกเร็ว ได้ลายมากกว่าคัดจุดที่ใกล้สุดมาละเอียดด้วยกัน (วัดที่ Ice Cannon หลุม 18) */
  const RACE = [[1, 24, 0.15, 0.003, 1 / 0], [3, 12, 0.05, 0.001, 3 * Y], [4, 10, 0.022, 0.0006, Y]];
  const WARM = 15 * Y, KEEP = 60, AGAIN = 200, SPREAD = 2.5, WORK = [1500, 5000]; // จุดที่มีลุ้น = ผ่านใกล้หลุมไม่เกินนี้ / จำไว้กี่จุด / หมดแล้วยิงหาเพิ่มรอบจุดเดิมครั้งละกี่ลูก กระจายกี่องศา / ละเอียดได้กี่ลูกต่องาน: รอบแรก, รอบถัดไป
  const WIDEN = 2, WIDEN_N = 40, SCAN = 0.3, SCAN_STEP = 0.02, FINE = 0.005;
  // ความกว้างช่องที่ลงหลุม (องศา): ต่ำกว่า LAST ไม่แสดง · LAST-WIDTH = ยากที่สุด แสดงเมื่อค้นหาจบแล้วไม่มีลายอื่นเลย · WIDTH-HARD = ยากมาก แสดงเมื่อหาแบบที่ง่ายกว่าไม่ครบ
  const LAST = 0.01, WIDTH = 0.02, HARD = 0.04;
  const FEW = 20, HOT = 600; // จุดที่มีลุ้นน้อยกว่านี้ ยิงเพิ่มกี่ลูกในทิศที่งานอื่นพบ
  const EXTRA = 2500, GAIN = 0.015; // ได้ลายพอแล้ว หาช่องที่กว้างกว่าต่ออีกกี่ ms / ง่ายขึ้นอย่างน้อยเท่านี้จึงแทนลายเดิม (คะแนน ease)
  const CLIMB = 2; // ไล่หาช่องที่กว้างกว่าทีละกี่พิกเซลของหลอดแรง
  const TIGHT = 2; // ลายยากมาก แสดงทันทีได้กี่ลาย ที่เหลือเก็บไว้เติมเมื่อค้นหาครบรอบ (เดิมเก็บทุกลายจนค้นหาจบ หลุมยากจึงเหมือนหาไม่เจอ)
  const WIDE = 0.08; // ช่องกว้างเท่านี้แล้ว ไม่หาช่องอื่นในทิศเดียวกันอีก
  const FAR = 12, PLAIN = [5, 30], SAME = 3, HILL = 0.87, TURN = Math.cos(35 * RAD), ICE = 30;
  const ZONE = 14, ZONE_N = 24, ZONE_WORK = 4000, BEND = 20 / 30; // รัศมีโซน (หลา) / ลูกต่อแบบเมื่อเล็งเข้าโซน / ละเอียดได้กี่ลูกต่องานโซน (ได้ลายต่อลูกมากกว่างานปกติราว 3 เท่า) / Curve 1 หน่วยพาลูกโค้งไปราวกี่องศา ต้องเล็งเผื่อ
  const BATCH = 6, COLD = 2, HOPE = 3, FULL = 30; // รอบถัดไป: ละเอียดต่อกี่งาน / สุ่มรอบทิศใหม่กี่งาน / ยังไม่ได้ลายเลยแต่พบช่องที่แคบเกินไป: หาต่อได้กี่เท่าของปกติ / Spin ที่ตั้งได้เมื่อใช้ Spin Mastery
  const CYCLES = 120, LIMIT = 500000, PATIENCE = 60, QUIET = 12; // เพดานต่อการค้นหา: กี่รอบ / กี่ลูก / กี่วินาที (หยุดจริงเมื่อถึง แม้ยังไม่จบรอบ · ผู้ใช้กำหนด) / เธรดเงียบกี่วินาทีถือว่าตาย
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), lost = k => k === "water" || k === "outOfBounds" || k === "hazard" || k === "none";

  /* ลูกหนึ่งช็อตตั้งแต่ออกจากไม้จนหยุด · C = สนาม (field) · P = ค่าของไม้ (PGEngine.stats) + ss: สปินช็อต · aim + = ซ้ายของแนวธง (เรเดียน)
     air = อาร์เรย์เก็บตำแหน่งลูกทุกก้าวของการบิน · quick = รอบคร่าว: ลูกที่ตกพื้นไม่ชันแล้ววิ่งออกจากหลุมไม่จำลองต่อ · คืน o ตัวเดิมทุกครั้ง:
     end = hole/stop/hazard/none, near = ใกล้หลุมสุด (หน่วยฉาก), solid = ชนของแข็งกี่ครั้ง, mat = วัสดุแรกที่ชน, first = จุดแรกที่แตะ, land + ny = จุดตกและความชัน, kick = โดนแท่นดีดระหว่างบิน,
     skip = ลงแต่ไม่นับ (ลงจากอากาศตรง ๆ, ผ่านใบพัดหมุน, ลงก่อนสปินออก) */
  const o = { end: "", near: 0, solid: 0, mat: -1, first: [0, 0, 0], land: [0, 0, 0], ny: 0, skip: false, steps: 0, at: null, kick: false };
  const pa = [0, 0, 0], pb = [0, 0, 0];
  function shot(C, P, aim, pct, quick, trace, air) {
    const { H, O, S, ball, cup, gust, floor, wind } = C, { shot: kind, spin, td4, rise: lift, dive } = P, spike = kind === 2, cobra = kind === 3, sq = Math.sqrt(pct);
    const top = P.pf * sq * (kind === 1 || spike ? 1.3 : 1) * P.hold, curve = P.curve - (P.sx * Math.cos(aim) + P.sz * Math.sin(aim)) * (spike ? 0.15 : 0.5);
    const m = top * (Math.abs(curve) * 0.1 + 1), a = C.b + aim - P.curve * 0.349065847694874, ch = m * Math.cos(P.pitch), bend = curve * pct * P.bend, far = (P.full * sq - 100) * Y, drop = spike || cobra ? DT : td4 ? (0.5 - spin * 0.1) * DT : 0, wk = spike ? 0.01 : 0.02;
    let vx = -Math.sin(a) * ch, vy = m * Math.sin(P.pitch), vz = Math.cos(a) * ch, rot = td4 ? P.rot * pct * pct : 0, bow = bend, [x, y, z] = ball;
    const out0 = vx, out2 = vz;
    let count = 0, apex = -1, dived = false, climb = false, hits = 0, tri = -1, face = null, last = 1, ended = false, stop = false, was = null, spun = false;
    if (S) { S.leaf = S.cross = -1; }
    o.end = "none"; o.near = 1e9; o.solid = 0; o.mat = -1; o.ny = 0; o.skip = false; o.steps = 0; o.at = null; o.kick = false;
    for (let n = 0; n < 3000; n++) {
      const px = x, py = y, pz = z;
      if (air) air.push([x, y, z]);
      let low = false, up = false;
      if (!(spike && apex >= 0 && apex + 60 > count)) {
        let fx = 0, fy = 0, fz = 0;
        if (bow !== 0) { const s = Math.sqrt(vx * vx + vz * vz); if (s) { fx = -vz / s * bow; fz = vx / s * bow; } }
        if (!(spike && count === 0) && !(cobra && !climb)) {
          const w = gust && gust(x, y, z) || wind, s = Math.sqrt(vx * vx + vy * vy + vz * vz) * DRAG;
          fx += w[0] * wk - vx * s; fy += w[1] * wk - G * MASS + lift * rot - vy * s; fz += w[2] * wk - vz * s;
        }
        vx += fx / MASS * DT; vy += fy / MASS * DT; vz += fz / MASS * DT;
        x += vx * DT; y += vy * DT; z += vz * DT;
      }
      if (cobra && !climb) {
        if (count === 0) { const s = top / Math.sqrt(vx * vx + vz * vz); vx *= s; vy = 0; vz *= s; }
        low = true;
        if (Math.hypot(x - ball[0], z - ball[2]) > far) {
          was = [vx, vy, vz, rot]; up = climb = true; low = false;
          const s = P.climb * sq / Math.sqrt(vx * vx + vy * vy + vz * vz);
          vx *= s; vy *= s; vz *= s; rot = 2.5;
        }
      } else {
        rot -= drop;
        if (spike && count === 0) { const s = 72.5 * sq * 2 / Math.sqrt(vx * vx + vz * vz); vx *= s; vy = 0; vz *= s; rot = 3.1; }
        if (spike && apex >= 0 && apex + 60 < count && !dived) {
          dived = true;
          if (dive) vy = dive[3] - Math.max(0, dive[0] - P.pf * sq) / dive[1] * dive[2];
          const s = sq * 7; vx *= s; vy *= s; vz *= s; rot = spin;
        }
      }
      if (vy < 0 && apex < 0) apex = count;
      count++;
      if (low) { const g = H.under(x, z, y + 100); if (g && y < g.y + R) y = g.y + R; } // Cobra: เกมยกลูกตามพื้น
      if (py <= floor) return o;
      pa[0] = px; pa[1] = py; pa[2] = pz; pb[0] = x; pb[1] = y; pb[2] = z;
      let f = C.sky.over(pa, pb, R) ? null : H.sweep(pa, pb, R);
      if (f && low && f.normal[1] > STEEP && !lost(H.kinds[H.kind[f.tri]][0])) f = null;
      const tm = (!cobra || vy < 0) && Math.abs(px - cup[0]) < 16 && Math.abs(pz - cup[2]) < 16 ? PGRoll.mouthAt(pa, pb, cup, CUP) : null;
      const sea = y < py ? C.sky.water(x, y + R, z) : -1 / 0, splash = sea > -1 / 0 ? Math.max(0, (sea - R - py) / (y - py)) : 2;
      if (O) {
        const soft = kind === 1 || spike || low, d = O.probe(S, px, py, pz, x, y, z, soft);
        if (S.spun) spun = true;
        if (d <= 1 && (!f || d <= f.t) && (tm === null || d <= tm)) {
          if (splash < d) { o.end = "hazard"; return o; }
          const code = O.step(S, px, py, pz, x, y, z, vx, vy, vz, spin, kind === 1 || spike && apex >= 0 ? 1 : soft ? 4 : 0, false, !!f);
          x = S.x; y = S.y; z = S.z; vx = S.vx; vy = S.vy; vz = S.vz;
          if (S.struck) { hits++; rot = bow = 0; }
          if (S.wipe && S.mat < 0) o.kick = true; // แท่นดีดอย่างเดียวไม่นับเป็นการชน: ลูกยังโค้งและลอยตามสปินเดิม
          if (S.mat >= 0) { o.solid++; if (o.mat < 0) { o.mat = S.mat; o.first[0] = x; o.first[1] = y; o.first[2] = z; } }
          if (code === 0 || code === 3) continue;
          stop = code === 2; ended = true;
          break;
        }
        S.leaf = -1;
      }
      if (tm !== null && (!f || tm <= f.t)) { // ลงปากหลุมจากอากาศ
        x = px + (x - px) * tm; y = py + (y - py) * tm; z = pz + (z - pz) * tm;
        o.end = "hole"; o.near = 0; o.skip = !o.solid || spun || P.ss;
        for (const v of o.solid ? [o.land] : [o.land, o.first]) { v[0] = x; v[1] = y; v[2] = z; }
        if (air) air.push([x, y, z]);
        return o;
      }
      if (splash <= 1 && (!f || splash < f.t)) { o.end = "hazard"; return o; }
      if (f) {
        [x, y, z] = f.point;
        const nn = f.normal;
        if (low) { const s = (py - y) * nn[1]; x -= nn[0] * s; y = py - nn[1] * s; z -= nn[2] * s; } // เกมเดินก้าวนี้ใหม่โดยไม่ยกลูก แล้วดันเข้าหาระนาบที่ชน
        else if (up && Math.hypot(f.point[0] - ball[0], f.point[2] - ball[2]) <= far) [vx, vy, vz, rot] = was; // ชนก่อนถึงจุดเชิดหัว: ยังวิ่งเร็วแบบเลียดพื้น
        tri = f.tri; face = nn; o.ny = nn[1]; last = f.t; ended = true;
        break;
      }
    }
    if (!ended) return o;
    if (air) air.push([x, y, z]);
    o.land[0] = x; o.land[1] = y; o.land[2] = z;
    if (!o.solid) { o.first[0] = x; o.first[1] = y; o.first[2] = z; }
    const dx = cup[0] - x, dz = cup[2] - z, k = Math.hypot(dx, dz);
    if (stop) { o.end = "stop"; o.near = k; o.at = [x, y, z]; return o; }
    // น้ำแข็ง: ลูกไหลอ้อมตามรางกลับมาหาหลุมได้ และสปินช็อต backspin วิ่งกลับ ห้ามตัด
    if (quick && tri >= 0 && o.ny > 0.9 && k > 32 && H.kinds[H.kind[tri]][1] > 0.15 && !(P.ss && spin > 0) && dx * vx + dz * vz < 0.26 * k * Math.sqrt(vx * vx + vz * vz)) { o.end = "hazard"; o.near = k; return o; }
    const ab = P.ss && !hits && spin ? [P.pf, out0, out2] : null;
    const g = PGRoll.sim(H, [x, y, z], [vx, vy, vz], { spin, rotS: Math.min(0, rot), lift, shot: kind, wind, gust, cup, last, tri: tri < 0 ? null : tri, face, ab, obj: O, hits, cross: S ? S.cross : -1, trace });
    o.end = g.end; o.at = g.at; o.steps = g.steps;
    o.near = g.end === "hole" ? 0 : Math.min(g.near[0], flat(g.at, cup));
    if (o.mat < 0) o.mat = g.hard;
    o.skip = spun || g.rotor || P.ss && g.end === "hole" && (!g.spun || g.rush || g.pole);
    return o;
  }
  // ผ่านใกล้หลุมแค่ไหน (0 = ลงหลุม) · ไม่ใช่ลายที่หา = 1e9
  const score = r => r.skip ? 1e9 : r.end === "hole" ? 0 : r.near;

  // สนามของช็อต q · O = สิ่งปลูกสร้าง (PGObjects) หรือ null
  function field(H, O, q) {
    H.refine();
    const { ball, pin } = q, I = q.I, sky = H.sky(), b = Math.atan2(ball[0] - pin[0], pin[2] - ball[2]), c = Math.cos(b), s = Math.sin(b), dist = flat(ball, pin) / Y, w = PGEngine.stats({ ...I, distance: dist });
    return { H, O, S: O && O.state(), ball, cup: pin, b, dist, sky, floor: sky.bottom - 50, wind: [c * w.wx - s * w.wz, 0, s * w.wx + c * w.wz], gust: H.gust(I.wind) };
  }
  /* เส้นวิถีไว้วาดบนจอ: เก็บราว n จุดกับทุกจุดที่ลูกหักทิศ (ชน เด้ง) · แบบเดียวกับ hud.thin_path ของโปรแกรม PC */
  function sketch(pts, n) {
    const last = pts.length - 1, keep = new Set(), out = [];
    for (let i = 0; i < n; i++) keep.add(Math.floor(i * last / (n - 1)));
    for (let i = 1; i < last; i++) {
      const u = pts[i].map((v, j) => v - pts[i - 1][j]), w = pts[i + 1].map((v, j) => v - pts[i][j]), a = Math.hypot(...u), b = Math.hypot(...w);
      if (a > 1e-6 && b > 1e-6 && (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (a * b) < 0.98) keep.add(i);
    }
    return pts.filter((p, i) => keep.has(i)).map(p => p.map(v => Math.round(v * 100) / 100));
  }
  const name = c => PGEngine.CLUBS[c.club].name;
  const stats = (C, q, c) => ({ ...PGEngine.stats({ ...q.I, club: c.club, shot: c.shot, ps: c.ps, spin: c.spin, curve: c.curve, distance: C.dist, ex: { ...q.I.ex, ring: q.ring[c.ps] ?? q.ring[1] } }), ss: c.ss });

  // ลายเดียวกัน: ท่า สปินช็อต และทางโค้งเหมือนกัน ทิศต่างกันไม่ถึง SAME
  const turn = (a, b) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180), alike = (a, b, da, db) => a.shot === b.shot && a.ss === b.ss && Math.sign(a.curve) === Math.sign(b.curve) && turn(da, db) < SAME;
  const pickOf = ({ club, shot, ps, spin, curve, ss, item }) => ({ club, shot, ps, spin, curve, ss, item });

  // งานย่อยทั้งหมดตามลำดับ: ตีได้เลย → สปินช็อต → Curve → สามแบบเดิมที่ต้องเปิด Power Shot 1 ช่อง → 2 ช่อง → Spin Mastery · งานหนึ่ง = ไม้กลุ่มหนึ่งกับสกิลเดียว
  // จุดตี: ที่ตั้งอยู่ กลางลูก และสุดแกนเดียว (Spin หรือ Curve) · ไม่ผสมสองค่าเอง เพราะตั้งให้ตรงยาก
  function jobs(q) {
    const at = PGEngine.CLUBS.map((c, i) => i), pick = names => at.filter(i => names.includes(PGEngine.CLUBS[i].name)), m = Math.floor(q.max || 0), b = Math.floor(q.bmax || 0), spots = [[q.spin, Math.round(q.I.curve) || 0]], bends = [];
    for (const [s, c] of [[0, 0], [m, 0], [-m, 0], [0, b], [0, -b]]) if ([...spots, ...bends].every(([x, y]) => Math.abs(s - x) > 0.5 || Math.abs(c - y) > 0.5)) (c ? bends : spots).push([s, c]);
    const ps = q.I.ps, wood = at.slice(0, 3), plain = [wood, at.slice(3, 8), at.slice(8)], out = [];
    const add = (part, ss, clubs, shot, level, at = part % 3 === 2 ? bends : spots, item = false) => { const list = []; for (const club of clubs) for (const [spin, curve] of at) if (!ss || Math.round(spin)) list.push({ club, shot, ps: level, spin, curve, ss, item }); if (list.length) out.push({ part, list }); };
    for (const [kind, ss] of [[0, false], [1, true], [2, false]]) {
      for (const g of plain) add(kind, ss, g, 0, ps);
      for (const level of ps > 1 ? [ps] : [1, 2]) {
        const part = (level === ps ? 0 : 3 * level) + kind;
        if (level !== ps) add(part, ss, wood, 0, level);
        for (const k of [3, 1, 2]) add(part, ss, pick(STICK[k]), k, level);
      }
    }
    if (q.mast && m < FULL) for (const ss of [true, false]) { // ใช้ไอเทมได้ช็อตละชิ้น: Power Shot มาจากเกจ
      const at = [[FULL, 0], [-FULL, 0]], level = ps || 1;
      for (const g of plain) add(9, ss, g, 0, ps, at, true);
      if (level !== ps) add(9, ss, wood, 0, level, at, true);
      for (const k of [3, 1, 2]) add(9, ss, pick(STICK[k]), k, level, at, true);
    }
    return out.sort((a, b) => a.part - b.part);
  }

  /* งานที่เล็งเข้าโซน (q.zones จาก PGZones) ด้วยท่าที่เคยลงจากโซนนั้น · งานหนึ่ง = สกิลเดียว เปิด Power Shot เท่ากัน ทุกไม้และทุกโซนรวมกัน
     zone = { d: ทิศของโซนจากแนวธง, s: กระจายกี่องศา, w: น้ำหนักสะสมของแต่ละโซน ต่อแบบใน list } */
  function aimed(q, plan) {
    const Z = q.zones || [], way = (x, z) => Math.atan2(x - q.ball[0], z - q.ball[2]) / RAD, pin = way(q.pin[0], q.pin[2]), out = new Map();
    if (!Z.length) return [];
    const d = Z.map(z => ((way(z.x, z.z) - pin + 540) % 360 + 360) % 360 - 180), s = Z.map(z => Math.atan(ZONE * Y / Math.max(60, Math.hypot(z.x - q.ball[0], z.z - q.ball[2]))) / RAD / 2 + 2);
    for (const c of plan.flatMap(j => j.list)) {
      if (c.item) continue;
      let sum = 0;
      const w = Z.map(z => sum += z.hit * z.how.reduce((n, h) => n + (h.shot === c.shot && h.ss === c.ss && h.spin === Math.sign(c.spin) && h.curve === Math.sign(c.curve) ? h.n : 0), 0)), k = c.ps + "," + c.shot;
      if (!sum) continue;
      if (!out.has(k)) out.set(k, { list: [], zone: { d, s, w: [] } });
      out.get(k).list.push(c); out.get(k).zone.w.push(w);
    }
    return [...out.values()];
  }

  // ค้นหางานหนึ่ง · found(ลาย) เรียกทันทีที่เจอ, beat() = ยังทำอยู่ · คืน { n: ยิงกี่ลูก, near: ใกล้หลุมสุด, thin: ช่องกว้างสุดที่แคบเกินจะแนะนำ (0 = ไม่มี) }
  function hunt(C, q, job, found, beat) {
    let n = 0, best = 1 / 0, thin = 0, holes = 0, seed = job.seed >>> 0 || 1;
    const rnd = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const bell = sd => sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const cs = job.list, P = cs.map(c => stats(C, q, c)), low = cs[0].shot ? 0.8 : 0.12, done = [...job.seen], mine = [], held = [], slim = [], easy = [], tested = new Set();
    const value = k => (k - q.cal.x0) / q.cal.px, step = p => Math.round(q.cal.x0 + q.cal.px * p), fit = v => v >= low && v <= 1;
    const snap = p => q.cal ? Math.min(1, Math.max(low, value(step(p)))) : p, powers = p => (q.cal ? [-1, 0, 1].map(d => Math.min(1, value(step(p) + d))) : [-0.002, 0, 0.002].map(d => p + d)).filter((v, i, all) => fit(v) && all.indexOf(v) === i);
    const fire = (d, p, c, quick, trace, air) => { if (++n % 256 === 0) beat(); return shot(C, P[c], -d * RAD, p, quick, trace, air); };
    const ball = (d, p, c, quick) => { const r = fire(d, p, c, quick), s = score(r); if (s < best) best = s; return { d, p, c, s, wall: r.solid > 0 || r.mat >= 0 }; };
    const same = (d, c, list = done) => list.some(e => alike(e, cs[c], e.deg, d));
    // ขยับไปกลางกลุ่มที่ลงหลุม: ได้ช่องกว้างกว่าจุดแรกที่ลง
    function widen(b) {
      let { d, p, c } = b, r = 0;
      for (let k = 0; k < WIDEN; k++) {
        let hit = 0, sd = 0, sp = 0;
        for (let i = 0; i < WIDEN_N; i++) { const x = d + bell(0.05), v = snap(Math.min(1, Math.max(low, p + bell(0.001)))); if (score(fire(x, v, c)) === 0) { hit++; sd += x; sp += v; } }
        r = hit / WIDEN_N;
        if (hit) { d = sd / hit; p = sp / hit; }
      }
      return { d, p, c, r };
    }
    // ช่องทิศที่ลงหลุมต่อเนื่องกว้างสุดของแรงที่ชี้ได้รอบ b → { width, d, p, c } หรือ null
    function gap(b) {
      const run = (from, to, step, p) => { let m = null, a = null; const last = Math.round((to - from) / step); for (let i = 0; i <= last + 1; i++) { const x = from + i * step; if (i <= last && score(fire(x, p, b.c)) === 0) { a = a === null ? i : a; continue; } if (a !== null) { if (!m || i - a > m[0]) m = [i - a, from + a * step, x - step]; a = null; } } return m; };
      let w = null;
      for (const p of powers(b.p)) { const m = run(b.d - SCAN, b.d + SCAN, SCAN_STEP, p); if (m && (!w || m[0] > w.m[0])) w = { m, p }; }
      const m = w && run(w.m[1] - SCAN_STEP, w.m[2] + SCAN_STEP, FINE, w.p);
      return m ? { width: m[0] * FINE, d: (m[1] + m[2]) / 2, p: w.p, c: b.c } : null;
    }
    // ช่องกว้างขึ้นเมื่อแรงเปลี่ยนไปอีกหน่อยไหม: ไล่แรงที่ชี้ได้ทีละ CLIMB พิกเซลทั้งสองทาง ตามทิศกลางช่องที่เลื่อนไป
    function climb(w) {
      const dp = CLIMB / (q.cal ? q.cal.px : 1000), at = (d, p) => { let a = null, m = null; for (let i = 0; i <= 30; i++) { const ok = i < 30 && score(fire(d + (i - 15) * SCAN_STEP, p, w.c)) === 0; if (ok) a = a === null ? i : a; else if (a !== null) { if (!m || i - a > m[0]) m = [i - a, a]; a = null; } } return m && { d: d + (m[1] + (m[0] - 1) / 2 - 15) * SCAN_STEP, k: m[0] }; };
      let top = null; const k0 = Math.round(w.width / SCAN_STEP);
      for (const s of [1, -1]) {
        let d = w.d, go = 0, k = k0;
        for (let i = 1; i <= 8; i++) { const p = snap(w.p + s * i * dp); if (!fit(p)) break; const g = at(d + go, p); if (!g || g.k < 0.6 * k) break; go = g.d - d; d = g.d; k = Math.max(k, g.k); if (g.k > Math.max(k0, top ? top.k : 0)) top = { ...g, p }; }
      }
      const b = top && gap({ d: top.d, p: top.p, c: w.c });
      return b && b.width > w.width ? b : w;
    }
    const ease = w => { const c = cs[w.c]; return Math.min(w.width, 0.25) - (c.ss ? 0.02 : 0) - 0.03 * Math.max(0, c.ps - q.I.ps) - (Math.abs(c.spin - q.spin) > 0.5 || Math.abs(c.curve - q.I.curve) > 0.5 ? 0.02 : 0) - (c.item ? 0.1 : 0) - (c.club !== q.I.club ? 0.01 : 0); };
    // ลายที่จะแสดง หรือ null = ไม่ใช่ลายที่หา
    function entry(w) {
      const c = cs[w.c], T = [], A = [];
      for (const k of [-0.3, 0.3]) if (score(fire(w.d + k * w.width, w.p, w.c))) return null;
      const r = fire(w.d, w.p, w.c, false, T, A);
      if (score(r)) return null;
      const { H, O } = C, land = r.land.slice(), first = r.first.slice(), steps = r.steps, kick = r.kick, hard = r.mat >= 0 && O ? O.mats[r.mat][0] : null;
      // หักทิศแรง ๆ หลังตก = เด้งจากเนินหรือหน้าผา (สปินช็อตหักเพราะสปินเอง ดูแค่ความชันของจุดตก)
      let slide = 0, run = 0, steep = r.ny > 0 && r.ny < HILL, a = null, u = null;
      for (const p of T) {
        if (u && !c.ss) { const s = Math.hypot(u[3], u[5]), t = Math.hypot(p[3], p[5]); if (s > 4 && t > 4 && (u[3] * p[3] + u[5] * p[5]) / (s * t) < TURN) steep = true; }
        u = p;
        if (a && flat(a, p) <= 2 * Y) continue;
        if (a) { const g = H.under(p[0], p[2], p[1] + R), d = flat(a, p) / Y; run += d; if (g && /ice$/i.test(H.kinds[H.kind[g.t]][0])) slide += d; }
        a = p;
      }
      const kind = hard ? "wall" : slide >= ICE ? "ice" : steep ? "hill" : "ground", off = flat(land, C.cup) / Y, e = { ...c, kind, hard, kick, slide, run, deg: w.d, pct: w.p, width: w.width, at: flat(first, C.ball) / Y, off, full: P[w.c].full, pf: P[w.c].pf, ease: ease(w) };
      const roll = [land]; // ทางหลังตก: จุดห่างกันอย่างน้อยครึ่งหลา จบที่หลุม
      for (const p of T) { const q = roll[roll.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.5 * Y) roll.push([p[0], p[1], p[2]]); }
      e.way = { hit: first.map(v => Math.round(v * 100) / 100), air: sketch(A, 41), roll: sketch([...roll, C.cup.slice()], 80) };
      if (kind === "ground" && off < FAR) e.plain = true; // ตกใกล้หลุมแล้วไหลลง = ช็อตธรรมดา ใช้เมื่อไม่มีลายพิเศษเลย
      if (c.ss) { // ไม่ติด Pangya = สปินไม่ออก: ลูกไปจบที่ไหน · ลงที่ก้าวเดียวกันอยู่แล้ว = สปินไม่ได้ช่วย
        const g = shot(C, { ...P[w.c], ss: false }, -w.d * RAD, w.p);
        if (g.end === "hole" && g.steps === steps) { // ตีแบบไม่กดสปินช็อตก็ลงเหมือนกัน = ช็อตธรรมดา
          for (const k of [-0.3, 0.3]) if (shot(C, { ...P[w.c], ss: false }, -(w.d + k * w.width) * RAD, w.p).end !== "hole") return null;
          e.ss = false; e.plain = true;
        }
        if (e.ss) e.alt = { hole: g.end === "hole", danger: g.end === "hazard" || g.end === "none", left: g.at ? flat(g.at, C.cup) / Y : 0 };
      }
      const way = p => Math.atan2(p[0] - C.ball[0], p[2] - C.ball[2]) / RAD, side = c.curve ? turn(way(land), way(C.cup)) : Math.abs(e.deg); // ลูกโค้งออกคนละทิศกับที่เล็ง ดูที่จุดตก
      e.tight = e.width < HARD; e.spare = e.tight || kind === "ground" && side < PLAIN[0] && off < PLAIN[1] && !c.shot; // ลายธรรมดาหรือยากมาก: ใช้เมื่อหาแบบอื่นไม่ครบ
      return e;
    }
    // จุดเริ่มหนึ่งจุด → จุดที่ลงหลุม หรือ null
    function race(b) {
      let all = [b];
      for (const [keep, m, sd, sp, quit] of RACE) {
        if (all[0].s === 0) break;
        if (all[0].s > quit) return null;
        const add = [];
        for (const a of all.slice(0, keep)) for (let i = 0, far = a.s / (C.dist * Y); i < m; i++) {
          const wide = i % 3 ? 0 : far, r = ball(a.d + bell(Math.max(sd, 35 * wide)), snap(Math.min(1, Math.max(low, a.p + bell(Math.max(sp, 0.3 * wide))))), a.c);
          add.push(r);
          if (r.s === 0) return r;
        }
        all = all.concat(add).sort((a, b) => a.s - b.s);
      }
      return all[0].s === 0 ? all[0] : null;
    }
    // จุดที่ลงหลุมแล้ว → หาช่องที่เล็งได้ ตรวจ แล้วส่งขึ้นจอ
    function settle(b) {
      const k = b.c + "," + Math.floor(b.d / 0.1) + "," + Math.floor(b.p / 0.002);
      if (tested.has(k)) return;
      tested.add(k);
      const m = widen(b), w = m.r ? gap(m) : null;
      if (!w) return;
      if (w.width < WIDTH) { thin = Math.max(thin, w.width); if (w.width > LAST - 1e-6) slim.push(w); return; }
      if (w.width < HARD) held.push(w); else report(w); // ช่องแคบ: รอจนจบงาน เผื่อไม้หรือ Spin อื่นในทิศเดียวกันกว้างกว่า
    }
    function report(w) {
      if (same(w.d, w.c)) return;
      const near = mine.findIndex(e => alike(e, cs[w.c], e.deg, w.d)); // ทิศเดียวกับที่เจอแล้วในงานนี้: ส่งเมื่อกว้างกว่าชัดเจน
      if (near >= 0 && w.width < mine[near].width + GAIN) return;
      w = climb(w);
      const e = entry(w);
      if (e && e.plain) { easy.push(e); return; }
      if (e) { if (near >= 0) mine[near] = e; else mine.push(e); found(e); }
    }
    // ตรวจลายเดิมซ้ำด้วยค่าที่เปลี่ยนไป: ไม้ สกิล และ Spin เดิม ปรับแค่แรงกับทิศ · ไม่ลงแล้ว = null
    if (job.again) {
      const was = job.again, ok = w => w && w.width > (was.last ? LAST : WIDTH) - 1e-6 ? w : null;
      // ระยะไม้เปลี่ยน (รู้โบนัสตอนเปิด Power Shot แล้ว): เริ่มจากแรงที่ลูกออกเร็วเท่าเดิม ลายจึงยังเป็นลายเดิม เปลี่ยนแค่ตัวเลขบนหลอด
      if (was.pf && Math.abs(was.pf / P[0].pf - 1) > 1e-6) was.pct = snap(was.pct * (was.pf / P[0].pf) ** 2);
      let w = ok(gap({ d: was.deg, p: was.pct, c: 0 }));
      if (!w) {
        let pool = [{ d: was.deg, p: was.pct, c: 0 }];
        for (const [m, sd, sp] of [[500, 0.8, 0.01], [20, 0.12, 0.002], [20, 0.03, 0.001]]) pool = pool.flatMap(b => Array.from({ length: m }, () => ball(b.d + bell(sd), snap(Math.min(1, Math.max(low, b.p + bell(sp)))), 0))).sort((a, b) => a.s - b.s).slice(0, 16);
        for (const b of pool) if (!w && b.s === 0) w = ok(gap(widen(b)));
      }
      let e = w && entry(w);
      if (e && e.plain && !was.plain) e = null;
      return { n, near: best, e: e ? { ...e, id: was.id, spare: false, last: e.width < WIDTH - 1e-6 } : null };
    }
    // รอบแรก: สุ่มรอบทิศ แล้วยิงเพิ่มเฉพาะแบบที่ลูกเข้าใกล้หลุม · รอบถัดไปเริ่มจากจุดที่มีลุ้นซึ่งจำไว้ (job.warm)
    const Z = job.zone, into = c => { const w = Z.w[c], r = rnd() * w[w.length - 1], k = w.findIndex(v => v > r); return Z.d[k] - BEND * cs[c].curve + bell(Z.s[k]); };
    const any = c => ball(Z ? into(c) : rnd() * 360 - 180, low + rnd() * (1 - low), c, true), alive = [];
    const mix = list => { const m = new Map(); return list.sort((a, b) => a.s - b.s).map(b => { const k = Math.floor(b.d / 6), n = m.get(k) || 0; m.set(k, n + 1); return [n, b]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
    let warm = (job.warm || []).map(([d, p, c, s]) => ({ d, p, c, s })), queue = [];
    if (job.warm) alive.push(...job.alive);
    else {
      const pool = [], reach = {}, key = c => cs[c].club + "," + cs[c].shot;
      for (let c = 0; c < cs.length; c++) for (let i = Z ? ZONE_N : COARSE; i > 0; i--) { const b = any(c); pool.push(b); if (!(b.s > reach[key(c)])) reach[key(c)] = b.s; }
      cs.forEach((_, c) => { if (reach[key(c)] <= NEAR) alive.push(c); });
      if (!alive.length) return { n, near: best, thin, warm: [], alive }; // ไม่มีไม้ไหนพาลูกเข้าใกล้หลุม
      const w = cs.map(() => 0);
      for (const c of alive) w[c] = 0.3;
      for (const b of pool) if (w[b.c]) w[b.c] += Math.exp(-Math.min(b.s, 1e4) / (15 * Y));
      const all = w.reduce((a, b) => a + b, 0);
      w.forEach((v, c) => { for (let i = Math.round(v / all * MORE * (job.far ? 3 : 1)); i > 0; i--) pool.push(any(c)); });
      pool.sort((a, b) => a.s - b.s);
      queue = pool.filter(b => b.s <= WARM);
      // ลูกที่อัดกำแพงหรือเนินแล้วยังผ่านไกลหลุม: ขยับเข้าหาก่อน ลายแบบนี้ช่องมักกว้าง แต่อยู่ทิศที่รอบปกติไม่ได้ลอง
      if (job.far) { const add = []; for (const b of mix(pool.filter(b => b.s > WARM && b.s <= NEAR && (b.wall || Math.abs(b.d) > 6))).slice(0, 50)) for (let i = 0; i < 12; i++) { const r = ball(b.d + bell(SPREAD), Math.min(1, Math.max(low, b.p + bell(0.05))), b.c, true); if (r.s <= WARM) add.push(r); } queue = add.length ? add : queue; }
      if (!queue.length) for (const b of pool.slice(0, 30)) if (b.s <= NEAR) for (let i = 0; i < 12; i++) { const r = ball(b.d + bell(SPREAD), Math.min(1, Math.max(low, b.p + bell(0.05))), b.c, true); if (r.s <= WARM) queue.push(r); }
      // งานอื่นพบทิศที่ลูกไหลมาหาหลุมแล้ว: มักใช้ได้กับไม้และท่านี้ด้วย
      const hot = job.hot || [];
      if (hot.length && queue.length < FEW) for (let i = 0; i < HOT; i++) { const b = ball(hot[Math.floor(rnd() * hot.length)] + bell(SPREAD), low + rnd() * (1 - low), alive[Math.floor(rnd() * alive.length)], true); if (b.s <= WARM) queue.push(b); }
      queue.sort((a, b) => a.s - b.s);
      warm = queue.slice(0, KEEP);
    }
    // สลับทิศ: ช่องละ 6 องศา ช่องละจุดวนไป ใกล้หลุมสุดก่อน · ทิศแปลก ๆ ที่ช่องกว้างจะได้ลองด้วย ไม่ใช่มีแต่ทิศใกล้ธง
    queue = mix(queue);
    // ละเอียดทีละจุด ใกล้สุดก่อน · หมดแล้วหาจุดใหม่รอบทิศที่มีลุ้น ทั้งไม้เดิมแรงใกล้เดิม และไม้อื่นแรงอื่น
    const stop = n + (job.warm || job.far ? WORK[1] : Z ? ZONE_WORK : WORK[0]);
    for (let idle = 0; n < stop && idle < 3 && warm.length;) {
      if (!queue.length) {
        for (let i = 0; i < AGAIN; i++) {
          const a = warm[Math.floor(rnd() * warm.length)], b = ball(a.d + bell(SPREAD), i % 2 ? low + rnd() * (1 - low) : Math.min(1, Math.max(low, a.p + bell(0.05))), i % 2 ? alive[Math.floor(rnd() * alive.length)] : a.c, true);
          if (b.s <= WARM) { queue.push(b); if (warm.length < KEEP) warm.push(b); }
        }
        queue = mix(queue.filter(b => !same(b.d, b.c)));
        idle = queue.length ? 0 : idle + 1;
        continue;
      }
      const b = queue.shift();
      if (same(b.d, b.c) || same(b.d, b.c, mine.filter(e => e.width >= WIDE))) continue;
      const hit = race(b);
      if (hit) { holes++; settle(hit); }
    }
    for (const w of held.sort((a, b) => ease(b) - ease(a))) report(w);
    // ไม่ได้ลายจากงานนี้เลย: ช่องแคบที่สุดที่ยังพอเล็งได้ เก็บไว้เป็นตัวเลือกสุดท้าย (ไล่แรงแล้วกว้างพอ = ลายปกติ)
    if (!mine.length) for (const s of slim.sort((a, b) => b.width - a.width).slice(0, 2)) {
      const w = climb(s);
      if (w.width >= WIDTH) { report(w); continue; }
      const e = entry(w);
      if (e) found({ ...e, last: true });
    }
    for (const e of easy.sort((a, b) => b.ease - a.ease).slice(0, 2)) found(e);
    return { n, near: best, thin, holes, warm: warm.map(b => [b.d, b.p, b.c, b.s]), alive };
  }

  // ฝั่งเธรด: { trick, buf, obj, q } = สนามกับช็อต, { trick, job } = งาน, { trick, again } = ลายเดิมที่ต้องตรวจซ้ำ · ส่ง { e } ทุกลายที่เจอ, { done } เมื่อจบ, { } = ยังทำอยู่
  let C = null, Q = null;
  function work(m, send) {
    try {
      if (m.buf) { const H = PGMap.parse(m.buf); H.rain(m.q.wet); Q = m.q; C = field(H, m.obj ? PGObjects.parse(m.obj) : null, Q); }
      if (m.again) { send({ again: m.again.map((e, i) => hunt(C, Q, { list: [pickOf(e)], seed: 31 * (i + 1), seen: [], again: e }, () => { }, () => { }).e) }); return; }
      if (!m.job) return;
      let t = performance.now();
      send({ done: hunt(C, Q, m.job, e => send({ e }), () => { if (performance.now() - t > 500) { t = performance.now(); send({}); } }) });
    } catch (e) { send({ fail: true }); }
  }

  const THREADS = [[16, 8], [12, 6], [8, 4], [4, 2]];
  function threads() {
    const n = navigator.hardwareConcurrency || 2, k = (THREADS.find(([c]) => n >= c) || [0, 1])[1];
    // จอสัมผัส: สูงสุด 4 · iPhone/iPad บอกเบราว์เซอร์ว่ามีแค่ 2 แกน (กันแกะรอย) ทั้งที่มี 6 ขึ้นไป จึงดูจากชื่อเครื่อง (iPad บอกว่าเป็น Mac แต่มีจอสัมผัส)
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
    return ios || matchMedia("(pointer: coarse)").matches ? ios || n >= 8 ? 4 : 2 : k;
  }
  /* ฝั่งแผง: start(ก้อนแผนที่, ก้อนสิ่งปลูกสร้าง, q, old) เริ่มใหม่ · old = { list, full: เคยค้นหาจบแล้ว, check: ค่าเปลี่ยน ต้องตรวจลายเดิมซ้ำ } เก็บลายเดิมและลำดับเดิมไว้
     state = { list, busy, check: กำลังตรวจซ้ำ, done: 0-1, why, near, thin, holes: ลงหลุมกี่จุด } · เจอก่อนแสดงก่อน ครบ SHOW แล้วปิดทุกเธรด */
  function runner(source, changed, size = threads()) {
    let pool = [], todo = [], spare = [], slim = [], hot = [], guard = 0, count = 0, total = 0, shots = 0, age = 0, cycle = 0, plan = [], aims = [], ids = 0, fresh = null, enough = 0, timer = 0, later = [], base = 0, rounds = 0;
    const state = { list: [], busy: false, check: false, done: 0, why: "", near: 1 / 0, thin: 0, holes: 0, wide: false, hold: 0, cut: false };
    function close() { clearInterval(guard); clearTimeout(timer); enough = 0; state.wide = false; for (const p of pool) p.w.terminate(); pool = []; todo = []; later = []; state.busy = state.check = false; }
    // ต้องเสียอะไรเพิ่ม: 0 = ตีได้เลย, 1-2 = เปิด Power Shot เพิ่มกี่ช่อง, 3 = ใช้ไอเทม · ลายที่ไม่เสียมาก่อนเสมอ แม้ช่องแคบกว่า (ผู้ใช้ขอ)
    const cost = c => c.item ? 3 : Math.max(0, c.ps - base), rank = (a, b) => cost(a) - cost(b) || b.ease - a.ease;
    const show = e => { if (state.list.length < SHOW && !twin(e)) state.list.push({ ...e, id: ++ids }); };
    // ได้ลายพอแล้ว: หาช่องที่กว้างกว่าต่ออีกครู่เดียว
    function polish() { if (enough) return; enough = performance.now(); state.wide = true; todo.unshift(...wider(plan.filter(j => cost(j.list[0]) === 0 || state.list.some(e => e.ps === j.list[0].ps && e.shot === j.list[0].shot)))); timer = setTimeout(() => { if (state.busy) finish(); }, EXTRA); }
    // งานหาทิศที่ไกลธงและลายอัดกำแพงของท่าใน list (จุดสุ่มใหม่ทุกครั้งที่เรียก)
    const wider = list => { rounds++; return list.filter(j => !j.alive || j.alive.length).slice(0, 12).map(j => ({ list: j.list, far: rounds, base: j })); };
    // แทนลายที่ i ในที่เดิมเมื่อ e ไม่ต้องใช้เกจ หรือเสียเท่ากันแต่ง่ายกว่าชัดเจน · ไม่แตะลายที่ผู้เล่นเปิดดูอยู่ (state.hold)
    function better(i, e) { const w = state.list[i], d = w ? cost(e) - cost(w) : 1; if (w && !e.spare && w.id !== state.hold && (d < 0 || d === 0 && e.ease >= w.ease + GAIN)) { state.list[i] = { ...e, id: ++ids }; changed(); } }
    const worst = () => state.list.reduce((m, e, i) => e.id !== state.hold && (m < 0 || rank(e, state.list[m]) > 0) ? i : m, -1);
    function finish() {
      for (const e of spare.sort(rank)) show(e);
      if (!state.list.length) { // ไม่มีลายปกติเลย: ลายยากที่สุดก่อน แล้วช็อตธรรมดา (เว้นที่ให้อย่างน้อยหนึ่งช็อต)
        const plain = slim.filter(e => e.plain).sort(rank);
        for (const e of slim.filter(e => !e.plain).sort((a, b) => b.width - a.width)) if (state.list.length < ENOUGH - (plain.length ? 1 : 0)) show(e);
        for (const e of plain) if (state.list.length < ENOUGH) show(e);
      }
      close(); state.done = 1; changed();
    }
    function over() { state.cut = !cycle; finish(); } // ถึงเพดานแล้ว · cut = ยังลองไม่ครบทุกแบบ
    const twin = e => state.list.some(s => alike(s, e, s.deg, e.deg));
    // รอบถัดไป: สุ่มจุดใหม่เฉพาะงานที่มีลูกเฉียดหลุม · ยังไม่ได้เลยแต่พบช่องที่แคบเกินไป = มีลุ้น หาต่อนานขึ้น
    function more() {
      if (later.length) { // ลองแบบที่ตีได้เลยครบก่อน ทั้งทิศใกล้และไกลธง · ได้ไม่ถึง ENOUGH ลาย จึงหาแบบที่ต้องใช้เกจหรือไอเทมมาเติม
        if (!rounds) {
          todo = wider(plan.filter(j => cost(j.list[0]) === 0));
          // ยังไม่ได้ลายที่ตีได้เลยสักลาย (หลุมไกล): ค้นหาสลับกันไปทั้งสองแบบ ไม่ต้องรอ · เจอแบบที่ตีได้เลยทีหลังก็แทนที่ได้
          if (!state.list.length && !spare.length) { const z = later.filter(j => j.zone), l = later.slice(z.length); todo = [...z, ...l.flatMap((j, i) => i < todo.length ? [j, todo[i]] : [j]), ...todo.slice(l.length)]; later = []; }
        }
        if (todo.length) return true;
        for (const e of spare.sort(rank)) show(e);
        spare = [];
        const free = state.list.filter(e => cost(e) === 0).length;
        if (free < ENOUGH) todo = later;
        later = [];
        if (todo.length) return true;
      }
      for (const e of spare.sort(rank)) show(e);
      spare = [];
      const k = state.thin && !state.list.length ? HOPE : 1;
      if (state.list.length >= ENOUGH) polish();
      if (++cycle >= CYCLES * k) return false;
      const rate = j => (j.holes + 0.3) / (j.n + 3000); // ท่าที่ลูกลงหลุมบ่อยต่อจำนวนลูกที่ยิงได้ทำก่อน
      const live = [...aims, ...plan].filter(j => j.alive && j.alive.length), few = state.list.length ? COLD : 2 * COLD;
      todo = live.filter(j => j.warm.length).sort((a, b) => rate(b) - rate(a)).slice(0, BATCH);
      for (const j of plan) j.cold = false;
      // สุ่มรอบทิศใหม่ด้วย สลับกันไปทีละไม่กี่งาน: รอบก่อนอาจสุ่มไม่โดนทิศที่ลงได้
      for (const j of live.filter(j => !j.zone && !todo.includes(j)).sort((a, b) => a.n - b.n).slice(0, few)) { j.cold = true; todo.push(j); }
      return todo.length > 0;
    }
    function next() {
      for (const p of pool) if (p.ready && !p.job) {
        p.job = todo.shift() || null; p.quiet = 0;
        if (p.job && p.job.old) p.w.postMessage({ trick: 1, again: p.job.old });
        else if (p.job) p.w.postMessage({ trick: 1, job: { list: p.job.list, zone: p.job.zone, far: !!p.job.far, seed: 7919 * ((p.job.zone ? 500 + aims.indexOf(p.job) : plan.indexOf(p.job.base || p.job)) + 1) + 31 * (p.job.far || 0) + 104729 * cycle, seen: state.list.filter(e => (!enough || e.width >= WIDE) && cost(e) <= cost(p.job.list[0])).map(({ shot, ss, curve, deg }) => ({ shot, ss, curve, deg })), hot: hot.slice(-60), ...(cycle && !p.job.cold && { warm: p.job.warm, alive: p.job.alive }) } });
      }
      if (state.busy && !todo.length && pool.every(p => !p.job)) { if (pool.length && more()) next(); else finish(); }
    }
    function lose(p) {
      p.w.terminate(); pool = pool.filter(x => x !== p);
      if (p.job && !p.job.tried) { p.job.tried = true; todo.unshift(p.job); } // เธรดตายกลางงาน (มือถือปิดเพื่อประหยัดแรม): ให้ตัวอื่นทำต่อหนึ่งครั้ง
      if (!pool.length && !state.list.length) state.why = "เปิดเธรดคำนวณไม่ได้";
      next();
    }
    function open(m) {
      let url = "";
      try {
        url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
        const p = { w: new Worker(url), ready: false, job: null, quiet: 0 };
        p.w.onmessage = ({ data }) => {
          if (!pool.includes(p)) return;
          p.quiet = 0;
          if (!p.ready) { p.ready = true; URL.revokeObjectURL(url); p.w.postMessage(m); next(); return; }
          if (data.fail) return lose(p);
          if (data.again) { // ลายที่ยังลงอยู่ในที่เดิม ปรับตัวเลขแล้ว
            const old = p.job.old;
            state.list = state.list.map(e => { const i = old.findIndex(o => o.id === e.id); return i < 0 ? e : data.again[i]; }).filter(Boolean); state.check = false; p.job = null;
            if (!state.list.length && !todo.length && pool.length < 2) return fresh(); // ไม่เหลือเลย ค้นหาใหม่ทั้งหมด
            if (state.list.length >= SHOW) return finish();
            next(); if (state.busy) changed();
          } else if (data.e) {
            if (data.e.last || data.e.plain) { slim.push(data.e); return; }
            const e = data.e, i = state.list.findIndex(s => alike(s, e, s.deg, e.deg));
            if (i >= 0) return better(i, e);
            if (state.list.length >= SHOW) return better(worst(), e);
            if (data.e.spare && !(data.e.tight && state.list.filter(e => e.tight).length < TIGHT)) { spare.push(data.e); return; }
            show(data.e);
            if (state.list.length >= SHOW && !state.check) polish();
            changed();
          } else if (data.done) {
            p.job.near = data.done.near; p.job.warm = (p.job.cold ? [...p.job.warm, ...data.done.warm] : data.done.warm).slice(0, KEEP); p.job.holes = (p.job.holes || 0) + (data.done.holes || 0); p.job.n = (p.job.n || 0) + data.done.n; for (const w of data.done.warm.slice(0, 6)) hot.push(w[0]); p.job.alive = data.done.alive; shots += data.done.n; state.near = Math.min(state.near, data.done.near); state.thin = Math.max(state.thin, data.done.thin); state.holes += data.done.holes || 0; p.job = null;
            count++;
            if (shots >= LIMIT) return over();
            // รอบแรก = ครึ่งแรก · ครึ่งหลัง = ใช้ลูกหรือเวลาไปแล้วเท่าไรของโควตา
            state.done = Math.max(state.done, Math.min(0.99, cycle ? 0.5 + Math.max(shots / LIMIT, age / PATIENCE) / 2 : count / (2 * total)));
            next(); if (state.busy) changed();
          }
        };
        p.w.onerror = e => { e.preventDefault(); if (pool.includes(p)) lose(p); };
        pool.push(p);
      } catch (e) { if (url) URL.revokeObjectURL(url); }
    }
    return {
      state,
      // first = Power Shot ที่เปิดอยู่ตอนเริ่มค้นหาช็อตนี้: กดสกิลทีหลังไม่เปลี่ยนว่าลายไหนถือว่าตีได้เลย
      start(buf, obj, q, old, first = q.I.ps) {
        if (first !== q.I.ps) q = { ...q, I: { ...q.I, ps: first } };
        close();
        fresh = () => this.start(buf, obj, q, null, first);
        const kept = old ? old.list.filter(e => (e.item ? q.mast : Math.abs(e.spin) <= Math.max(q.max, Math.abs(q.spin)) + 0.5) && Math.abs(e.curve) <= Math.max(q.bmax, Math.abs(q.I.curve)) + 0.5) : [], full = kept.length > 0 && old.full;
        if (full && !old.check) { Object.assign(state, { list: kept, busy: false, done: 1, why: "" }); return; }
        plan = jobs(q); aims = aimed(q, plan); base = q.I.ps; rounds = 0; later = full ? [] : plan.filter(j => cost(j.list[0]) > 0).sort((a, b) => cost(a.list[0]) - cost(b.list[0])); todo = full ? [] : plan.filter(j => cost(j.list[0]) === 0);
        // โซนมาก่อนงานปกติ · หลุมที่โซนไม่มีลายแบบตีได้เลย: ลองโซนที่ต้องเปิด Power Shot ตั้งแต่ต้น ไม่ต้องรอ
        const paid = aims.filter(j => cost(j.list[0]) > 0).sort((a, b) => cost(a.list[0]) - cost(b.list[0])), free = aims.filter(j => cost(j.list[0]) === 0);
        if (!full) { todo.unshift(...(free.length ? free : paid)); if (free.length) later.unshift(...paid); }
        if (kept.length && old.check) todo.unshift({ old: kept }); total = plan.length + aims.length; spare = []; hot = []; count = shots = cycle = age = 0;
        Object.assign(state, { list: kept, busy: true, check: kept.length > 0 && !!old.check, done: 0, why: "", near: 1 / 0, thin: 0, holes: 0, cut: false }); slim = [];
        for (let i = 0; i < (full ? 1 : size); i++) open({ trick: 1, buf, obj, q });
        if (!pool.length) { state.busy = false; state.why = "เบราว์เซอร์นี้เปิดเธรดคำนวณไม่ได้"; return; }
        // นับรอบของตัวจับเวลา ไม่ใช่เวลาจริง: พับจอแล้วกลับมาไม่นับว่าเงียบ
        guard = setInterval(() => { for (const p of [...pool]) if ((p.job || !p.ready) && ++p.quiet >= QUIET) lose(p); if (state.busy && ++age >= PATIENCE) over(); }, 1000);
      },
      stop: close
    };
  }
  return { runner, work, field, stats, shot, score, jobs, aimed, hunt, SHOW };
})();
