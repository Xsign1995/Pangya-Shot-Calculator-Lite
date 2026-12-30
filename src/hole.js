/* ลมจากตัวหน้าสนามของเกมในหน่วยความจำ (holeWind) แม่นกว่าอ่านจากภาพ และได้ทันที
   เกมหักการ์ดลม ชุด และไอเทมที่กดใช้ไว้ใน holeWind แล้ว · turnWind() ของเกมเติมผลโชคของช็อต (ลม 1m, ลมหันเข้าธง) = ลมที่ใช้ตีจริง
   หาตัวหน้าสนาม: แทน updateAimReadout ของเกมไว้จนกว่าเกมจะเรียกครั้งถัดไป (ทุกเฟรม) จำไว้ว่าใครเรียก แล้วคืนฟังก์ชันเดิม · ไม่เขียนค่าใดในเกม
   ใช้ได้เมื่อแผงอยู่โลกเดียวกับเกม (บุ๊กมาร์ก, Tampermonkey) · อยู่โลกแยก (Userscripts บน iPhone) = ถามบุ๊กมาร์กอ่านลม (bridge.js) ที่ผู้เล่นกดไว้ · ไม่ได้ทั้งสองทาง = null แล้วแผงอ่านจากภาพแทน */
const PGHole = (() => {
  const RAD = Math.PI / 180, FILE = /\/assets\/hole-view-[^/?#]+\.js(?:[?#]|$)/, SPOT = "updateAimReadout";
  // ชื่อที่ build.py ย่อในบุ๊กมาร์ก (ball, state, power) เป็นชื่อของเกม ห้ามถูกย่อ จึงเขียนแยกท่อน
  const STATE = "st" + "ate", BALL = "ba" + "ll", POWER = "po" + "wer";
  let views = [], tried = new Set(), busy = false, ref = null;

  // โลกเดียวกับเกมไหม: ป้ายแรงของเกมต้องเป็นคลาสที่เกมลงทะเบียนไว้ · โลกแยกห้าม import เพราะจะเปิดโค้ดเกมซ้ำอีกชุด
  function inside() {
    try { const e = document.querySelector(".shot-hud [max]"), C = e && customElements.get(e.localName); return !!C && e.constructor === C; } catch (e) { return false; }
  }
  const files = () => [...new Set([...performance.getEntriesByType("resource").map(e => e.name), ...[...document.querySelectorAll("link[rel=modulepreload][href], script[src]")].map(e => e.href || e.src)])].filter(u => FILE.test(u) && new URL(u).origin === location.origin && !tried.has(u));
  async function find() {
    if (busy || !inside()) return;
    busy = true;
    for (const u of files()) {
      tried.add(u);
      try {
        const m = await import(u);
        for (const C of Object.values(m)) if (typeof C === "function" && C.prototype && typeof C.prototype[SPOT] === "function" && !views.includes(C)) { views.push(C); arm(C); }
      } catch (e) { /* เปิดไฟล์นี้ไม่ได้ = อ่านจากภาพ */ }
    }
    busy = false;
  }
  const armed = new Set();
  function arm(C) {
    if (armed.has(C)) return;
    const P = C.prototype, old = P[SPOT];
    const once = function (...a) {
      if (P[SPOT] === once) { P[SPOT] = old; armed.delete(C); }
      try { ref = new WeakRef(this); } catch (e) { /* เบราว์เซอร์เก่า · ห้ามให้เกมสะดุด */ }
      return old.apply(this, a);
    };
    try { P[SPOT] = once; if (P[SPOT] === once) armed.add(C); } catch (e) { /* แทนไม่ได้ */ }
  }
  // ไอเทมที่กดใช้ (รหัสของเกม): เซฟตี้ = พื้นราบ · รหัสนอกช่วงที่รู้จัก = ไม่เดา ให้อ่านหน้าปัดแทน
  const ITEM = 402653184, SAFE = [ITEM + 40, ITEM + 45], MAST = [ITEM, ITEM + 17, ITEM + 130];
  const TRY = f => { try { return f(); } catch (e) { return null; } };
  // ค่าอื่นที่การคำนวณต้องใช้ แต่ละก้อนพังแยกกัน (null = อ่านจากหน้าจอแทน)
  // aim: มุมเล็งเทียบธง (+ = ซ้าย) · lie: { side, fwd, pct, safe } เหมือนหน้าปัด · rain · at: { p: ลูก, cup: ธง } พิกัดโลก · body: { pwr, spin, curve, mast }
  function more(v, s, b, cup) {
    const W = v.world, dx = cup.x - b.x, dz = cup.z - b.z, L = Math.hypot(dx, dz), S = v.shotStatus, item = S && S.armed && !S.failed ? S.armed : 0;
    return {
      aim: TRY(() => { const a = (v.aim + Math.atan2(dx, dz)) / RAD; return num(a) ? ((a + 540) % 360 + 360) % 360 - 180 : null; }),
      rain: typeof v.raining === "boolean" ? v.raining : null,
      at: TRY(() => [b.x, b.y, b.z, cup.x, cup.y, cup.z].every(num) ? { p: [b.x, b.y, b.z], cup: [cup.x, cup.y, cup.z] } : null),
      lie: TRY(() => {
        if (item && !(item >= ITEM && item <= ITEM + 132) || !S || typeof v.raining !== "boolean" || !(L > 0)) return null;
        const safe = SAFE.includes(item) || !!v.luckNow().safety, n = !safe && W.lieNormal(s) || { x: 0, z: 0 };
        const pct = s.lie === "green" ? 100 : W.dialPower(s, { rain: v.raining, safety: safe, legacyWetSafety: safe && v.raining && !S.wetSafetyFix });
        const side = (n.x * dz - n.z * dx) / L, fwd = (n.x * dx + n.z * dz) / L;
        return num(side) && num(fwd) && pct > 0 && pct <= 100 ? { side, fwd, pct, safe } : null;
      }),
      body: TRY(() => {
        const P = v.shotProfile, T = P.stats, top = k => P.easySpin ? 30 : Math.min(30, T[k]);
        return [T[POWER], T.spin, T.curve].every(k => num(k) && k >= 0) ? { pwr: T[POWER], spin: top("spin"), curve: top("curve"), mast: Array.isArray(S && S.bag) ? S.bag.some(i => MAST.includes(i.typeId) && i.qty > 0) : null } : null;
      })
    };
  }
  const alive = v => { const c = v.renderer && v.renderer.domElement; return !!c && c.isConnected; };
  const num = Number.isFinite;

  // dist = ระยะถึงธงที่จอแสดง (หลา) ต้องตรงกับพิกัดลูก ไม่งั้นเป็นหน้าสนามเก่าหรือลูกของคนอื่น
  // คืน { ws, deg: ทิศเทียบแนวธง + = ขวา } หรือ null
  function near(dist) {
    let v = null;
    try {
      v = ref && ref.deref();
      const s = v && alive(v) && v.active && v.active[STATE], b = s && s[BALL], cup = b && v.world.cup;
      if (cup) {
        const dx = cup.x - b.x, dz = cup.z - b.z;
        if (Math.abs(Math.hypot(dx, dz) / 3.2 - dist) < 0.02) {
          const w = typeof v.turnWind === "function" ? v.turnWind() : v.holeWind;
          if (w && num(w.speed) && num(w.degree) && w.speed >= 0 && w.speed < 100) {
            // ลมของเกมพัดไปทาง (-sin, cos) ของ degree ในแกน x, z เกมกลับเครื่องหมาย z ตอนวาด จึงเป็นธงลบลม
            const deg = Math.atan2(-dx, dz) / RAD - w.degree;
            return { ws: w.speed, deg: ((deg + 540) % 360 + 360) % 360 - 180, ...more(v, s, b, cup) };
          }
        }
      }
    } catch (e) { /* เกมเปลี่ยนโครงสร้าง = อ่านจากภาพ */ }
    // ยังไม่มี หรือเป็นหน้าสนามเก่า: หาใหม่
    for (const C of views) arm(C);
    if (!views.length) find();
    return null;
  }
  // อยู่โลกแยก: สองโลกใช้หน้าเดียวกัน จึงถามตอบผ่านป้ายบนตัวแผง · ตัวฟังทำงานจบก่อน dispatchEvent คืนกลับ ไม่ได้กดบุ๊กมาร์ก = ไม่มีคำตอบ
  function far(dist) {
    const h = document.getElementById("pangya-lite");
    if (!h) return null;
    h.setAttribute("data-ask", dist); h.removeAttribute("data-air");
    document.dispatchEvent(new Event("pglite-ask"));
    const t = h.getAttribute("data-air") || "", [ws, deg] = t.split(",", 2).map(parseFloat), j = t.indexOf("{"); // บุ๊กมาร์กรุ่นเก่าส่งแค่ลม
    h.removeAttribute("data-ask"); h.removeAttribute("data-air");
    return num(ws) && num(deg) ? { ...(j > 0 && TRY(() => JSON.parse(t.slice(j)))), ws, deg } : null;
  }
  const read = dist => near(dist) || (inside() ? null : far(dist));
  return { read, near };
})();
