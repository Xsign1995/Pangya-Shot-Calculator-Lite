/* ใช้แผนที่กับค่าที่เกมแสดง: รู้หลุมจากแท่นที หาตำแหน่งลูกด้วยทิศลม และหาพื้นที่ลูกตก (คำนวณอย่างเดียว)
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
  const bearing = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]) / RAD;
  // ลมที่ชี้ธงพอดีมาจากไอเทมหันลม ใช้เป็นเข็มทิศไม่ได้
  const usable = q => q.ws > 0 && q.wind !== null && Math.abs(((q.wind + 540) % 360 + 360) % 360 - 180) > 0.03;

  // ความเอียงของพื้นเทียบแนวธง เหมือนที่หน้าปัดแสดง: side + = ลาดลงขวา, fwd + = ลาดลงไปทางธง
  const tilt = (n, phi) => { const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD); return { side: -n[0] * s - n[2] * c, fwd: n[0] * c - n[2] * s }; };
  const floor = (h, x, y, z, room) => h.at(x, z).filter(a => Math.abs(a.y - y) < room).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
  // พื้นใต้ลูก: { side, fwd, pct } · บนแท่นทีไม่ใช้ความเอียงจากแผนที่ (เกมไม่ได้แสดงตรงกันทุกแท่น)
  function lie(S) {
    const g = floor(S.hole, S.ball[0], S.ball[1], S.ball[2], 0.5);
    return !g ? null : g.kind[0] === "tee" ? { side: null, fwd: null, pct: g.kind[4] } : { ...tilt(g.n, S.phi), pct: g.kind[4] };
  }
  const plain = s => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

  // ติดตามหลุมที่เล่น · state: { name, hole, ball, pin, phi } หรือ { options } หรือ { lost } หรือ { error } หรือ null = ยังไม่รู้หลุม
  // lost + find = เปิดแผงกลางหลุม รู้หลุมจากชื่อบนจอแล้ว แต่ต้องเห็นสองช็อตจึงรู้ธงกับทิศ
  function track(map, idx, changed) {
    const me = { state: null, update, choose, rain: v => { wet = v; if (cur && cur.hole) cur.hole.rain(v); } };
    let key = "", cur = null, seq = 0, wet = false;
    function update(q) { // { dist, hgt, wind, ws, course, no, lie: ที่หน้าปัดอ่านได้ หรือ null }
      const page = q.course && q.no ? plain(q.course) + " " + q.no : "", k = [q.dist, q.hgt, q.wind, q.ws, page, !!q.lie, !!q.putt].join();
      if (k === key) return;
      key = k;
      if (cur && page && cur.page && page !== cur.page) { cur = null; seq++; } // เกมขึ้นหลุมใหม่แล้ว
      const here = i => page && map.holes[i].courses.some(c => plain(c) + " " + map.holes[i].hole === page);
      let hit = idx.filter(m => Math.abs(m[1] - q.dist) <= SHOWN && Math.abs(m[2] - q.hgt) <= SHOWN);
      if (hit.length) {
        const named = hit.filter(m => here(m[0]));
        if (named.length) hit = named;
        if (usable(q)) { const w = hit.filter(m => { const a = bearing(m[3], m[4]) + q.wind; return Math.abs(a - Math.round(a)) < WHOLE; }); if (w.length) hit = w; }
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
      if (cur.find) search(q); else place(q);
      if (q.putt && q.lie && cur.hole && !me.state.ball) me.state.spots = guess(q);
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
          if (!g || Math.abs(g.y - y) > 0.04 + d * 0.0002 * (1 + Math.hypot(g.n[0], g.n[2])) || /^(water|outOfBounds)$/.test(H.ground(x, z, y + 0.5))) continue;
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
      cur = { ids, name: old ? old.name : label(map.holes, g), page: page || old && old.page || "", tee: m[3], pin: m[4], north: old ? old.north : null, hole: old ? old.hole : null };
      if (usable(q)) { const a = bearing(m[3], m[4]) + q.wind; if (Math.abs(a - Math.round(a)) < WHOLE) cur.north = Math.round(a); }
      const c = cur, n = ++seq, done = () => { if (n === seq) { me.state = { name: c.name, hole: c.hole, ball: c.tee, pin: c.pin, phi: bearing(c.tee, c.pin) }; changed(); } };
      if (c.hole) { done(); return; }
      me.state = { name: c.name, loading: true };
      loaded(m[0], c, n, done);
    }
    function place(q) {
      seq++;
      me.state = { name: cur.name, lost: true, gusty: gusty() };
      if (cur.north === null || !cur.hole || !usable(q)) return;
      const phi = cur.north - q.wind, d = q.dist * Y, x = cur.pin[0] - d * Math.cos(phi * RAD), z = cur.pin[2] + d * Math.sin(phi * RAD), y = cur.pin[1] - q.hgt * M;
      // ความสูงพื้นต้องตรงกับที่เกมแสดง ไม่งั้นตำแหน่งผิด · เผื่อพื้นชันกับทศนิยมของทิศ
      const s = floor(cur.hole, x, y, z, 0.15 + d * 0.0005);
      if (s && !cur.hole.out(x, z)) me.state = { name: cur.name, hole: cur.hole, ball: [x, s.y, z], pin: cur.pin, phi };
    }
    return me;
  }

  // path จาก PGEngine: [ขวา (y), สูง (m), ไปทางธง (y)] จากลูก · plan = ช็อตที่เล็งลงธง (แตะพื้นใกล้ปลายทาง = ตกตามแผน)
  // คืน { kind, carry, left, short } · short = แตะพื้นก่อนถึงจุดที่คำนวณ
  function land(S, path, shot, plan) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), b = S.ball;
    const P = [b, ...path.map(([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] - (z * s + x * c) * Y])];
    const flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), end = P[P.length - 1], near = plan ? Math.max(8, 0.03 * flat(b, end)) : 0;
    for (let i = 1; i < P.length; i++) {
      const h = S.hole.sweep(P[i - 1], P[i], 0);
      if (!h || flat(h.point, b) < 3 * Y) continue;
      // Cobra ช่วงเลียดพื้น: เกมยกลูกตามเนินที่ชันไม่เกิน 20 องศา
      if (shot === 3 && Math.abs(P[i][1] - b[1]) < 0.01 && Math.abs(h.normal[1]) > 0.94) continue;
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
  return { index, track, land, lie };
})();
