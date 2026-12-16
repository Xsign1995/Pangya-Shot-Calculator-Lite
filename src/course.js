/* ใช้แผนที่กับค่าที่เกมแสดง: รู้หลุมจากแท่นที หาตำแหน่งลูกด้วยทิศลม และหาพื้นที่ลูกตก (คำนวณอย่างเดียว)
   ทิศในโลก φ = atan2(dz, dx) เพิ่มขึ้นเมื่อหันขวา · ลม = ทิศที่ลมพัดไปเทียบแนวธง (องศา, + = ขวา) */
const PGCourse = (() => {
  const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, SHOWN = 0.0075, WHOLE = 0.06;
  // แท่นทีกับธงทุกคู่ของทุกหลุม: [ลำดับหลุม, ระยะ (y), สูง (m), ที, ธง]
  async function index(map, step) {
    const out = [];
    for (let i = 0; i < map.holes.length; i++) {
      const h = await map.load(map.holes[i]), on = (p, k) => { const a = h.at(p[0], p[2]); return (a.find(s => s.kind[0] === k) || a[0] || { y: p[1] }).y; };
      const set = (a, k) => a.map(p => [p[0], on(p, k), p[2]]), tees = set(h.tees, "tee"), pins = set(h.pins, "green");
      for (const t of tees) for (const p of pins) out.push([i, Math.hypot(p[0] - t[0], p[2] - t[2]) / Y, (p[1] - t[1]) / M, t, p]);
      if (step && i % 8 === 0) { step(i / map.holes.length); await new Promise(r => setTimeout(r)); }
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
  const bearing = (a, b) => Math.atan2(b[2] - a[2], b[0] - a[0]) / RAD;
  // ลมที่ชี้ธงพอดีมาจากไอเทมหันลม ใช้เป็นเข็มทิศไม่ได้
  const usable = q => q.ws > 0 && q.wind !== null && Math.abs(((q.wind + 540) % 360 + 360) % 360 - 180) > 0.03;

  // ติดตามหลุมที่เล่น · state: { name, hole, ball, pin, phi } หรือ { options } หรือ { lost } หรือ null = ยังไม่รู้หลุม
  function track(map, idx, changed) {
    const me = { state: null, update, choose };
    let key = "", cur = null, seq = 0;
    function update(q) { // { dist, hgt, wind, ws }
      const k = [q.dist, q.hgt, q.wind, q.ws].join();
      if (k === key) return;
      key = k;
      let hit = idx.filter(m => Math.abs(m[1] - q.dist) <= SHOWN && Math.abs(m[2] - q.hgt) <= SHOWN);
      if (hit.length) {
        if (usable(q)) { const w = hit.filter(m => { const a = bearing(m[3], m[4]) + q.wind; return Math.abs(a - Math.round(a)) < WHOLE; }); if (w.length) hit = w; }
        const again = cur && hit.filter(m => cur.ids.includes(m[0]));
        if (again && again.length) hit = again;
        const groups = [];
        for (const m of hit) { const g = groups.find(g => same(g[0], m)); if (g) g.push(m); else groups.push([m]); }
        if (groups.length > 1) { cur = null; seq++; me.state = { options: groups.slice(0, 8).map(g => ({ name: label(map.holes, g), g })), q }; return; }
        return start(groups[0], q);
      }
      if (!cur) { seq++; me.state = null; return; }
      place(q);
    }
    function choose(i) { const s = me.state; if (s && s.options) start(s.options[i].g, s.q); }
    function start(g, q) {
      const m = g[0], ids = g.map(x => x[0]), old = cur && cur.ids.includes(m[0]) ? cur : null;
      cur = { ids, name: old ? old.name : label(map.holes, g), tee: m[3], pin: m[4], north: old ? old.north : null, hole: old ? old.hole : null };
      if (usable(q)) { const a = bearing(m[3], m[4]) + q.wind; if (Math.abs(a - Math.round(a)) < WHOLE) cur.north = Math.round(a); }
      const c = cur, n = ++seq, done = () => { if (n === seq) { me.state = { name: c.name, hole: c.hole, ball: c.tee, pin: c.pin, phi: bearing(c.tee, c.pin) }; changed(); } };
      if (c.hole) { done(); return; }
      me.state = { name: c.name, loading: true };
      map.load(map.holes[m[0]]).then(h => { c.hole = h; done(); }, () => { if (n === seq) { cur = null; me.state = { error: true }; changed(); } });
    }
    function place(q) {
      seq++;
      me.state = { name: cur.name, lost: true };
      if (cur.north === null || !cur.hole || !usable(q)) return;
      const phi = cur.north - q.wind, d = q.dist * Y, x = cur.pin[0] - d * Math.cos(phi * RAD), z = cur.pin[2] - d * Math.sin(phi * RAD), y = cur.pin[1] - q.hgt * M;
      // ความสูงพื้นต้องตรงกับที่เกมแสดง ไม่งั้นตำแหน่งผิด · เผื่อพื้นชันกับทศนิยมของทิศ
      const s = cur.hole.at(x, z).filter(a => Math.abs(a.y - y) < 0.15 + d * 0.0005).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
      if (s && !cur.hole.out(x, z)) me.state = { name: cur.name, hole: cur.hole, ball: [x, s.y, z], pin: cur.pin, phi };
    }
    return me;
  }

  // path จาก PGEngine: [ขวา (y), สูง (m), ไปทางธง (y)] จากลูก · plan = ช็อตที่เล็งลงธง (แตะพื้นใกล้ปลายทาง = ตกตามแผน)
  // คืน { kind, carry, left, short } · short = แตะพื้นก่อนถึงจุดที่คำนวณ
  function land(S, path, shot, plan) {
    const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), b = S.ball;
    const P = [b, ...path.map(([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] + (z * s + x * c) * Y])];
    const flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), end = P[P.length - 1], near = plan ? Math.max(8, 0.03 * flat(b, end)) : 0;
    for (let i = 1; i < P.length; i++) {
      const h = S.hole.hit(P[i - 1], P[i]);
      if (!h || flat(h.p, b) < 3 * Y) continue;
      // Cobra ช่วงเลียดพื้น: เกมยกลูกตามเนินที่ชันไม่เกิน 20 องศา
      if (shot === 3 && Math.abs(P[i][1] - b[1]) < 0.01 && Math.abs(h.n[1]) > 0.94) continue;
      if (plan && flat(h.p, end) <= near) break;
      return out(S, h.p, true);
    }
    if (plan) return out(S, end, false);
    return { kind: "outOfBounds", carry: flat(end, b) / Y, left: flat(end, S.pin) / Y, short: false };
  }
  function out(S, p, short) {
    const flat = q => Math.hypot(p[0] - q[0], p[2] - q[2]) / Y;
    return { kind: S.hole.ground(p[0], p[2], p[1] + 0.5), carry: flat(S.ball), left: flat(S.pin), short };
  }
  return { index, track, land };
})();
