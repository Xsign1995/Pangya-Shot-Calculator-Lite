/* ใช้แผนที่กับค่าที่เกมแสดง: รู้หลุมจากแท่นที หาตำแหน่งลูกด้วยทิศลม และหาพื้นที่ลูกตก (คำนวณอย่างเดียว)
   tol = ลมที่อ่านจากภาพคลาดได้กี่องศา (0 = ตรงเป๊ะ): ทิศในโลกเป็นองศาเต็ม จึงปัดแล้วคิดกลับเป็นลมที่ตรงเป๊ะได้เมื่อรู้ตำแหน่งลูกแน่ (state.wind)
   เกมวาดฉากโดยกลับเครื่องหมาย z ทิศในโลกจึงเป็น φ = atan2(-dz, dx) เพิ่มขึ้นเมื่อหันขวา · ลม = ทิศที่ลมพัดไปเทียบแนวธง (องศา, + = ขวา) */
const PGCourse = (() => {
  const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, SHOWN = 0.0075, WHOLE = 0.06, BRK = 0.00875;
  // แท่นทีกับธงทุกคู่ของทุกหลุม: [ลำดับหลุม, ระยะ (y), สูง (m), ที, ธง]
  async function index(map, step) {
    const out = [];
    for (let i = 0; i < map.holes.length; i++) {
      const h = await map.load(map.holes[i]), on = (p, k) => { const a = h.at(p[0], p[2]); return (a.find(s => s.kind[0] === k) || a[0] || { y: p[1] }).y; };
      const set = (a, k) => a.map(p => [p[0], on(p, k), p[2]]), tees = set(h.tees, "tee"), pins = set(h.pins, "green");
      for (const t of tees) for (const p of pins) out.push([i, Math.hypot(p[0] - t[0], p[2] - t[2]) / Y, (p[1] - t[1]) / M, t, p]);
      if (step) { if (i % 8 === 0) step(i / map.holes.length); await new Promise(r => setTimeout(r)); }
    }
    return out;
  }
  const same = (a, b) => a[3].every((v, i) => Math.abs(v - b[3][i]) < 0.05) && a[4].every((v, i) => Math.abs(v - b[4][i]) < 0.05);
  function label(holes, list) {
    const by = new Map();
    for (const i of new Set(list.map(m => m[0]))) {
      const e = holes[i], c = e.courses.filter(n => !/TEST/.test(n)), k = (c.length ? c : [e.model]).join("/");
      by.set(k, [...(by.get(k) || []), e.hole]);
    }
    return [...by].map(([k, n]) => k + " " + n.sort((a, b) => a - b).join("/")).join(", ");
  }
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const turned = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
  const bearing = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]) / RAD;
  // ลมที่ชี้ธงพอดีมาจากไอเทมหันลม ใช้เป็นเข็มทิศไม่ได้
  const usable = q => q.ws > 0 && q.wind !== null && Math.abs(turned(q.wind, 0)) > 0.03 + (q.tol || 0);

  // ความเอียงของพื้นเทียบแนวธง เหมือนที่หน้าปัดแสดง: side + = ลาดลงขวา, fwd + = ลาดลงไปทางธง
  const tilt = (n, phi) => { const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD); return { side: -n[0] * s - n[2] * c, fwd: n[0] * c - n[2] * s }; };
  const floor = (h, x, y, z, room) => h.at(x, z).filter(a => Math.abs(a.y - y) < room).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
  // ลูกที่ตกลงบังเกอร์ตรง ๆ จะจม เกมใช้ % ชุดที่สองหรือสาม (max2, max3 ในไฟล์สนาม) · แรงต่ำสุด/สูงสุดปกติ -> ค่าที่เป็นไปได้เมื่อจม
  const SUNK = { "70/80": [70, 60], "75/85": [75, 65, 80, 70], "80/85": [80, 75] };
  // พื้นใต้ลูก: { side, fwd, pct, may: % ทุกค่าที่หน้าปัดเป็นไปได้, sink: อาจจม, white: พื้นหิมะ/น้ำแข็ง แถบสีบนลูกเป็นสีขาวได้ } · ช็อตบนแท่นที เกมถือว่าพื้นราบเสมอ
  function lie(S) {
    const g = floor(S.hole, S.ball[0], S.ball[1], S.ball[2], 0.5);
    if (!g) return null;
    const k = g.kind, d = k[7] || 0, w = k[8] ? d : 0, hi = k[4] - w, deep = !S.tee && k[0] === "bunker" && SUNK[k[3] - w + "/" + hi] || [];
    return { ...(S.tee ? { side: 0, fwd: 0 } : tilt(g.n, S.phi)), pct: k[4], may: [...new Set([hi, ...deep].flatMap(v => [v, v + d]).concat(100))], sink: deep.length > 0, white: /snow|ice/i.test(k[0]) || k[0] === "bunker" && d === -3 };
  }
  const plain = s => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

  // ตำแหน่งลูกโดยไม่ใช้ลม: ตอนลูกหยุดเกมเขียนระยะจากจุดที่ตี (trip) กับระยะถึงธง (dist) = วงกลมสองวงตัดกัน แล้วให้ความสูงกับความเอียงเลือก
  // ไล่ทุกจุดที่ปัดเศษแล้วได้ตัวเลขเดียวกัน · จุดที่เหลือต้องให้พื้นกับความเอียงเท่ากันหมด ไม่งั้นถือว่าไม่รู้ (null) · seen = { side, fwd } จากหน้าปัด หรือ null
  // near = { phi, tol }: ทิศไปธงต้องอยู่ในช่วงนี้ (จากลมที่อ่านได้คร่าว ๆ) หรือไม่ใส่
  function fix(q, seen, near) {
    const H = q.hole, P = q.pin, F = q.from, d = q.dist * Y, D = q.trip * Y, w = Math.hypot(F[0] - P[0], F[2] - P[2]), e = 0.0051 * Y, got = [];
    if (!(d > 0.1 && D > 0.1 && w > 0.1)) return null;
    const cos = r => Math.min(1, Math.max(-1, (d * d + w * w - r * r) / (2 * d * w)));
    if (D + e < Math.abs(w - d) - e || D - e > w + d + e) return null;
    const base = Math.atan2(F[2] - P[2], F[0] - P[0]), lo = Math.acos(cos(D - e)), hi = Math.acos(cos(D + e)), n = Math.min(400, Math.max(2, Math.ceil((hi - lo) * d / 0.1)));
    for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
      const t = base + side * (lo + (hi - lo) * i / n), x = P[0] + d * Math.cos(t), z = P[2] + d * Math.sin(t), y = P[1] - q.hgt * M, g = floor(H, x, y, z, 0.1);
      if (!g || H.out(x, z)) continue;
      const phi = bearing([x, 0, z], P), k = tilt(g.n, phi);
      if (near && Math.abs(turned(phi, near.phi)) > near.tol) continue;
      if (Math.abs(g.y - y) > 0.006 * M + 0.02 + 0.06 * Math.hypot(g.n[0], g.n[2])) continue;
      if (seen && Math.hypot(k.side - seen.side, k.fwd - seen.fwd) > 1.5 * BRK) continue;
      got.push({ ball: [x, g.y, z], phi, k, kind: g.kind, miss: Math.abs(g.y - y) });
    }
    if (!got.length) return null;
    const a = got.reduce((p, c) => c.miss < p.miss ? c : p);
    return got.every(c => c.kind[4] === a.kind[4] && Math.hypot(c.k.side - a.k.side, c.k.fwd - a.k.fwd) < 0.5 * BRK && Math.hypot(c.ball[0] - a.ball[0], c.ball[2] - a.ball[2]) < 2 * Y) ? { ball: a.ball, phi: a.phi } : null;
  }

  // ติดตามหลุมที่เล่น · state: { name, hole, ball, pin, phi } หรือ { options } หรือ { lost } หรือ { error } หรือ null = ยังไม่รู้หลุม
  // lost + find = เปิดแผงกลางหลุม รู้หลุมจากชื่อบนจอแล้ว แต่ต้องเห็นสองช็อตจึงรู้ธงกับทิศ
  function track(map, idx, changed) {
    const me = { state: null, update, choose, rain: v => { wet = v; if (cur && cur.hole) cur.hole.rain(v); } };
    let key = "", cur = null, seq = 0, wet = false;
    function update(q) { // { dist, hgt, wind, ws, course, no, lie: ที่หน้าปัดอ่านได้ หรือ null, tilt: เอียงจากหน้าปัด หรือ null, trips: ระยะที่ลูกเดินทางของช็อตที่หยุดห่างธงเท่านี้ }
      const page = q.course && q.no ? plain(q.course) + " " + q.no : "", k = [q.dist, q.hgt, q.wind, q.tol, q.ws, page, q.at && [...q.at.p, ...q.at.cup].map(v => v.toFixed(2)), !!q.lie, !!q.putt, !!q.tilt, (q.trips || []).join("/")].join();
      if (k === key) return;
      key = k;
      const turn = q.dist + "," + q.hgt;
      if (cur && cur.turn !== turn) { cur.prev = cur.at || null; cur.at = null; cur.turn = turn; } // ลูกย้ายที่แล้ว: จุดเดิมคือจุดที่ตีช็อตล่าสุด
      if (cur && page && cur.page && page !== cur.page) { cur = null; seq++; } // เกมขึ้นหลุมใหม่แล้ว
      const here = i => page && map.holes[i].courses.some(c => plain(c) + " " + map.holes[i].hole === page);
      let hit = idx.filter(m => Math.abs(m[1] - q.dist) <= SHOWN && Math.abs(m[2] - q.hgt) <= SHOWN);
      if (q.at && hit.length) { // ระยะบังเอิญเท่าแท่นทีของหลุมอื่น · พิกัดธงไม่ตรงแผนที่เลย = ไม่ใช้พิกัด
        const on = hit.filter(m => gap(m[3], q.at.p) < 1 && gap(m[4], q.at.cup) < 1);
        if (on.length || idx.some(m => (here(m[0]) || cur && cur.ids.includes(m[0])) && gap(m[4], q.at.cup) < 1)) hit = on;
      }
      if (hit.length) {
        const named = hit.filter(m => here(m[0]));
        if (named.length) hit = named;
        if (usable(q)) { const w = hit.filter(m => { const a = bearing(m[3], m[4]) + q.wind; return Math.abs(a - Math.round(a)) < WHOLE + (q.tol || 0); }); if (w.length) hit = w; }
        const again = cur && hit.filter(m => cur.ids.includes(m[0]));
        if (again && again.length) hit = again;
        const groups = [];
        for (const m of hit) { const g = groups.find(g => same(g[0], m)); if (g) g.push(m); else groups.push([m]); }
        if (groups.length > 1) { cur = null; seq++; me.state = { options: groups.slice(0, 8).map(g => ({ name: label(map.holes, g), g })), q, page }; return; }
        return start(groups[0], q, page);
      }
      if (!cur) {
        const i = map.holes.findIndex((h, i) => here(i));
        if (i < 0) { seq++; me.state = null; return; }
        return open(i, page);
      }
      if (exactly(q)) return;
      if (cur.find) search(q); else place(q);
      if (q.putt && q.lie && cur.hole && !me.state.ball) me.state.spots = guess(q);
    }
    // รู้พิกัดลูกกับธงจากเกม: ไม่ต้องค้นหาตำแหน่ง · ธงกับพื้นต้องตรงกับไฟล์แผนที่ ไม่งั้นใช้วิธีเดิม
    function exactly(q) {
      if (!q.at || !cur.hole) return false;
      const pin = (cur.pin ? [cur.pin] : cur.pins).find(p => gap(p, q.at.cup) < 1), [x, y, z] = q.at.p, g = pin && floor(cur.hole, x, y, z, 1);
      if (!g) return false;
      const ball = [x, g.y, z], phi = bearing(ball, pin);
      seq++; cur.pin = pin; cur.find = false; cur.at = ball;
      if (usable(q) && !q.tol && Math.abs(phi + q.wind - Math.round(phi + q.wind)) < WHOLE) cur.north = Math.round(phi + q.wind);
      me.state = { name: cur.name, hole: cur.hole, ball, pin, phi, wind: null };
      return true;
    }
    const gusty = () => !!cur.hole && !!cur.hole.zones; // หลุมมีโซนลม แต่ไม่รู้ตำแหน่งลูก = แผงต้องเตือน
    function choose(i) { const s = me.state; if (s && s.error) { key = ""; me.state = null; } else if (s && s.options) start(s.options[i].g, s.q, s.page); }
    const loaded = (i, c, n, done) => map.load(map.holes[i]).then(h => { c.hole = h; h.rain(wet); done(); }, e => { if (n === seq) { cur = null; me.state = { error: String(e && e.message || e).slice(0, 80), name: c.name }; changed(); } });
    function open(i, page) {
      const pins = [], n = ++seq;
      for (const m of idx) if (m[0] === i && !pins.some(p => p.every((v, a) => Math.abs(v - m[4][a]) < 0.05))) pins.push(m[4]);
      const c = cur = { ids: [i], name: label(map.holes, [[i]]), page, pins, find: true, seen: null, pin: null, north: null, hole: null };
      me.state = { name: c.name, loading: true };
      loaded(i, c, n, () => { if (cur === c) { key = ""; me.state = { name: c.name, lost: true, find: true }; changed(); } });
    }
    // ไม่รู้ธงกับทิศ: ลองทุกธงและทุกองศา เก็บที่ความสูง ความเอียง และพื้นตรงกับที่เกมแสดง
    // ช็อตเดียวผิดได้ราว 1 ใน 10 จึงใช้เมื่อสองช็อตเหลือคำตอบเดียวกัน
    function search(q) {
      seq++;
      me.state = { name: cur.name, lost: true, find: true, gusty: gusty() };
      if (!cur.hole || !usable(q) || !q.lie) return;
      const H = cur.hole, d = q.dist * Y, shot = [q.dist, q.hgt].join(), got = [];
      cur.pins.forEach((p, i) => {
        for (let north = 0; north < 360; north++) {
          const phi = north - q.wind, x = p[0] - d * Math.cos(phi * RAD), z = p[2] + d * Math.sin(phi * RAD), y = p[1] - q.hgt * M, g = floor(H, x, y, z, 0.15 + d * 0.0005);
          if (!g || Math.abs(g.y - y) > 0.04 + d * 0.0002 * (1 + Math.hypot(g.n[0], g.n[2])) + d * (q.tol || 0) * RAD * Math.hypot(g.n[0], g.n[2]) || /^(water|outOfBounds)$/.test(H.ground(x, z, y + 0.5))) continue;
          const t = tilt(g.n, phi);
          if (Math.max(Math.abs(t.side - q.lie.side), Math.abs(t.fwd - q.lie.fwd)) > 0.8 * BRK || q.lie.pct !== null && g.kind[4] !== q.lie.pct) continue;
          got.push({ id: i * 360 + north, north, pin: p, x, z });
        }
      });
      const old = cur.seen;
      if (old && old.shot === shot) return;
      const both = old ? got.filter(a => old.ids.has(a.id)) : [], a = both[0];
      if (a && both.every(b => Math.hypot(a.x - b.x, a.z - b.z) < 1)) { cur.pin = a.pin; cur.north = a.north; cur.find = false; place(q); return; }
      cur.seen = { shot, ids: new Set((a ? both : got).map(b => b.id)) };
    }
    // พัตต์ที่ยังไม่รู้ตำแหน่ง (ไม่มีลม หรือเปิดแผงกลางหลุม): จุดบนกรีนที่ระยะ ความสูง และความเอียงตรงกับที่เกมแสดง เรียงจากตรงที่สุด
    // เทียบพัตต์จริง 645 ครั้ง (tools/test_putt.js): จุดแรกถูกราว 9 ใน 10
    function guess(q) {
      const d = q.dist * Y, got = [], out = [];
      for (const p of cur.pin ? [cur.pin] : cur.pins) for (let phi = 0; phi < 360; phi += d > 40 ? 0.25 : 0.5) {
        const x = p[0] - d * Math.cos(phi * RAD), z = p[2] + d * Math.sin(phi * RAD), y = p[1] - q.hgt * M, g = floor(cur.hole, x, y, z, 0.1);
        if (!g || g.kind[0] !== "green") continue;
        const t = tilt(g.n, phi), miss = Math.hypot((g.y - y) / 0.03, (t.side - q.lie.side) / 0.3 / BRK, (t.fwd - q.lie.fwd) / 0.3 / BRK);
        if (miss < 3) got.push({ hole: cur.hole, ball: [x, g.y, z], pin: p, phi, miss });
      }
      got.sort((a, b) => a.miss - b.miss);
      for (const a of got) if (out.length < 6 && out.every(b => Math.hypot(a.ball[0] - b.ball[0], a.ball[2] - b.ball[2]) > Y / 2)) out.push(a);
      return out;
    }
    function start(g, q, page) {
      const m = g[0], ids = g.map(x => x[0]), old = cur && cur.ids.includes(m[0]) ? cur : null;
      cur = { ids, name: old ? old.name : label(map.holes, g), page: page || old && old.page || "", tee: m[3], pin: m[4], north: old ? old.north : null, hole: old ? old.hole : null, at: m[3], prev: null, turn: q.dist + "," + q.hgt };
      if (usable(q)) { const a = bearing(m[3], m[4]) + q.wind; if (Math.abs(a - Math.round(a)) < WHOLE + (q.tol || 0)) cur.north = Math.round(a); }
      const c = cur, n = ++seq, done = () => { if (n === seq) { me.state = { name: c.name, hole: c.hole, ball: c.tee, pin: c.pin, phi: bearing(c.tee, c.pin), tee: true, wind: sure(bearing(c.tee, c.pin)) }; changed(); } };
      if (c.hole) { done(); return; }
      me.state = { name: c.name, loading: true };
      loaded(m[0], c, n, done);
    }
    // ลมเทียบแนวธงที่ตรงเป๊ะ เมื่อรู้ทิศลมในโลกกับตำแหน่งลูกแน่ชัด
    const sure = phi => cur.north === null ? null : turned(cur.north - phi, 0);
    function place(q) {
      seq++;
      me.state = { name: cur.name, lost: true, gusty: gusty() };
      if (!cur.hole) return;
      const from = cur.prev, trips = from && q.trips || [], w = byWind(q), agree = w && trips.some(t => Math.abs(Math.hypot(w.ball[0] - from[0], w.ball[2] - from[2]) / Y - t) < 0.05);
      const tol = q.tol || 0, near = tol && cur.north !== null && usable(q) ? { phi: cur.north - q.wind, tol: tol + 0.1 } : undefined;
      let a = null, exact = false; // ลมกับระยะที่ลูกเดินทางชี้จุดเดียวกัน = แน่นอน · ไม่มีลมหรือขัดกัน = ใช้ระยะที่ลูกเดินทาง
      if (tol || !agree) for (const trip of trips) { const at = { hole: cur.hole, pin: cur.pin, from, trip, dist: q.dist, hgt: q.hgt }; a = a || fix(at, null, near) || q.tilt && fix(at, q.tilt, near); }
      exact = !!a;
      if (a && cur.north === null && usable(q) && Math.abs(a.phi + q.wind - Math.round(a.phi + q.wind)) < WHOLE + tol) cur.north = Math.round(a.phi + q.wind);
      a = a || w;
      if (!a) return;
      cur.at = a.ball;
      me.state = { name: cur.name, hole: cur.hole, ball: a.ball, pin: cur.pin, phi: a.phi, wind: exact ? sure(a.phi) : null };
    }
    function byWind(q) {
      if (cur.north === null || !usable(q)) return null;
      const phi = cur.north - q.wind, d = q.dist * Y, x = cur.pin[0] - d * Math.cos(phi * RAD), z = cur.pin[2] + d * Math.sin(phi * RAD), y = cur.pin[1] - q.hgt * M;
      // ความสูงพื้นต้องตรงกับที่เกมแสดง ไม่งั้นตำแหน่งผิด · เผื่อพื้นชันกับทศนิยมของทิศ
      const s = floor(cur.hole, x, y, z, 0.15 + d * 0.0005);
      if (q.tol && !(s && Math.abs(s.y - y) < 0.045)) { // ลมคลาดนิดหน่อย: เลื่อนไปจุดใกล้สุดที่ความสูงตรงกับที่เกมแสดง
        for (let i = 1; i <= 40; i++) for (const v of [-1, 1]) {
          const f = phi + v * i / 40 * (q.tol + 0.05), a = cur.pin[0] - d * Math.cos(f * RAD), b = cur.pin[2] + d * Math.sin(f * RAD), g = floor(cur.hole, a, y, b, 0.045);
          if (g && !cur.hole.out(a, b)) return { ball: [a, g.y, b], phi: f };
        }
      }
      return s && !cur.hole.out(x, z) ? { ball: [x, s.y, z], phi } : null;
    }
    return me;
  }

  // path จาก PGEngine: [ขวา (y), สูง (m), ไปทางธง (y)] จากลูก · plan = ช็อตที่เล็งลงธง (แตะพื้นใกล้ปลายทาง = ตกตามแผน)
  // คืน { kind, carry, left, short } · short = แตะพื้นก่อนถึงจุดที่คำนวณ
  function land(S, path, shot, plan, low = path.low || 0, rise = path.rise) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), b = S.ball;
    const put = ([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] - (z * s + x * c) * Y], raw = [b, ...path.map(put)];
    low = shot === 3 ? Math.min(low, raw.length - 1) : 0;
    const { P, hit } = PGRoll.skim(S.hole, raw, low, low && rise ? rise.map(p => [...put(p), p[3]]) : null); // Cobra ช่วงเลียดพื้น: ลูกถูกยกตามเนิน ชนเฉพาะพื้นชันหรือน้ำ/OB
    if (hit) return { ...out(S, hit.point, true), crash: true };
    const flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), end = P[P.length - 1], near = plan ? Math.max(8, 0.03 * flat(b, end)) : 0;
    for (let i = low + (low && rise ? 2 : 1); i < P.length; i++) { // ช่วงเชิดหัว skim ตรวจทีละก้าวแล้ว
      const h = S.hole.sweep(P[i - 1], P[i], 0);
      if (!h || flat(h.point, b) < 3 * Y) continue;
      if (plan && flat(h.point, end) <= near) break;
      return out(S, h.point, true);
    }
    if (plan) return out(S, end, false);
    return { kind: "outOfBounds", carry: flat(end, b) / Y, left: flat(end, S.pin) / Y, short: false };
  }
  function out(S, p, short) {
    const flat = q => Math.hypot(p[0] - q[0], p[2] - q[2]) / Y;
    return { kind: S.hole.ground(p[0], p[2], p[1] + 0.5), carry: flat(S.ball), left: flat(S.pin), short };
  }
  return { index, track, land, lie, fix };
})();
