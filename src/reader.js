/* อ่านค่าที่หน้าเกมแสดงอยู่ (อ่านอย่างเดียว) · เกมเปลี่ยนหน้าจอ = แก้ไฟล์นี้ไฟล์เดียว
   ค่าที่อ่านไม่ได้หรือรูปแบบไม่ตรง = null */
const PGReader = (() => {
  const q = s => document.querySelector(s);
  const text = s => { const e = q(s); return e ? (e.textContent || "").trim() : ""; };
  const shown = e => { for (; e && e !== document.body; e = e.parentElement) if (e.hidden || getComputedStyle(e).display === "none") return false; return !!e; };
  const pick = (s, re) => { const m = re.exec(s); return m ? +m[1] : null; };
  const attrNum = (s, a, lim) => {
    const e = q(s), t = e && e.getAttribute(a), v = t === null || t === "" ? NaN : +t;
    return Number.isFinite(v) && Math.abs(v) <= lim ? v : null;
  };
  const SHOTS = { tomahawk: 1, spike: 2, cobra: 3 };

  // มุมที่เล็งห่างจากธง (องศา, + = ซ้าย) · เกมใช้ลูกศร ◀ ▶ เหมือนกันทุกภาษา
  function aim() {
    const box = q(".aim-readout"), b = box && shown(box) && box.querySelector("strong");
    if (!b) return null;
    const t = b.textContent || "", m = /(\d+(?:[.,]\d+)?)\s*°/.exec(t);
    if (!m) return /\d/.test(t) ? null : 0;
    const left = t.includes("◀"), right = t.includes("▶");
    return left === right ? null : +m[1].replace(",", ".") * (left ? 1 : -1);
  }
  // กรอบภาพสนาม: บนมือถือมีรอยบาก เกมเลื่อน HUD หลบขอบ แต่สนามกับแนวเล็งยังเต็มจอ จึงห้ามใช้กลาง HUD เป็นแนวเล็ง
  const field = () => q(".course-overlay-box") || q(".original-hud");
  // ป้ายธงอยู่กลางจอ = เล็งตรงธง
  function facing() {
    const p = q(".pin-distance"), b = p && p.getBoundingClientRect(), c = field(), w = c && c.getBoundingClientRect();
    return !!b && b.width > 0 && !!w && w.width > 0 && Math.abs(b.left + b.width / 2 - w.left - w.width / 2) < 4;
  }
  function read() {
    const hud = q(".shot-hud"), pin = q(".pin-mark"), arrow = q(".wind .arrow");
    const label = (q("pb-socket.club") || hud || document.body).getAttribute("label") || "";
    const putt = /^PT(?:\s+(\d+)y)?/.exec(label);
    const spin = attrNum("pb-gauge", "spin", 1), curve = attrNum("pb-gauge", "curve", 1), special = q(".tc-special"), on = special && special.querySelector(".chosen[data-special]");
    const deg = arrow ? pick(arrow.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null;
    return {
      game: !!hud,
      turn: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying") && !!pin && shown(pin),
      dist: pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
      course: text(".mf-course-name") || null, hole: pick(text(".mf-course-hole"), /(\d+)\s*$/),
      ws: pick(text(".wind .speed"), /^(\d+(?:\.\d+)?)\s*m$/), arrow: deg, aim: aim(), facing: facing(), dial: q(".original-hud"),
      rng: attrNum("pb-bar", "max", 500) || null, // ระยะไม้ที่แถบแรงใช้ รวมโบนัสและ Power Shot แล้ว
      club: putt ? "PT" : label || null, scale: putt && putt[1] ? +putt[1] : null,
      // เกมเก็บ -1 ถึง 1 · spin + = แบ็กสปิน · curve ของเกม + = โค้งซ้าย
      spin: spin === null ? null : spin * 30, curve: curve === null ? null : -curve * 30,
      ps: attrNum("pb-gauge", "ps", 2), // title ของ pb-gauge เป็น Power ของตัวละครเปล่า ไม่รวมชุดกับไม้ ใช้คิดไม่ได้
      shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
    };
  }
  // เฉพาะค่าที่วงเป้าเล็งใช้ทุกเฟรม (พิกัดของหน้าต่าง): กรอบจอเกม ปลายหมุดธง กากบาทกับเส้นเล็งของมุมสูง และป้ายสีเขียวบนแนวเล็ง · ไม่เห็นธง = null
  function sight() {
    const on = e => !!e && !e.hidden && e.style.display !== "none", num = (e, a) => { const t = e.getAttribute(a); return t ? +t : NaN; };
    const c = field(), f = c && c.getBoundingClientRect(), pin = q(".pin-mark"), label = q(".pin-distance"), b = label && label.getBoundingClientRect(), a = q(".wind .arrow"), club = q("pb-socket.club");
    if (!f || !(f.width > 0) || !b || !(b.width > 0)) return null;
    const spot = e => { const m = on(e) && /^translate\((-?[\d.]+(?:e[-+]?\d+)?)[ ,]+(-?[\d.]+(?:e[-+]?\d+)?)\)$/.exec(e.getAttribute("transform") || ""); return m ? { x: f.left + +m[1], y: f.top + +m[2] } : null; };
    const yards = s => pick(text(s), /(\d+(?:\.\d+)?)\s*y/), tip = spot(pin) || { x: b.left + b.width / 2, y: b.top + b.height / 2 - 12 };
    const x = spot(q(".x-mark")), r = x && yards(".x-label"), l = q(".aim-line"), line = on(l) ? { x1: f.left + num(l, "x1"), y1: f.top + num(l, "y1"), x2: f.left + num(l, "x2"), y2: f.top + num(l, "y2") } : null;
    const g = q(".landing-mark:not(.air-note)"), gy = on(g) ? parseFloat(g.style.top) : NaN, gr = gy === gy ? yards(".landing-mark:not(.air-note) .landing-label") : null;
    return { x: f.left, y: f.top, w: f.width, h: f.height, pinX: tip.x, pinY: tip.y, dist: pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
      putt: /^PT/.test(club ? club.getAttribute("label") || "" : ""),
      aerial: !!x || !!line || Math.abs(tip.y - f.top - 0.03 * f.height - 38) > 3, // มุมปกติเกมตรึงป้ายธงไว้บนจอที่ความสูงนี้
      mark: r ? { ...x, r } : null, line: line && Object.values(line).every(Number.isFinite) ? line : null, land: gr ? { y: gy, r: gr } : null,
      aim: aim(), arrow: a ? pick(a.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null };
  }
  // แรงที่ชี้ได้จริงบนหลอด ใกล้ v (0-1) ที่สุด: เกมคิดแรง = ตำแหน่งเมาส์บนหลอด และเมาส์ขยับทีละพิกเซล (แบบเดียวกับ calipers.py ของโปรแกรมบนคอม)
  function step(v) {
    const c = q(".original-hud"), b = c && c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (!b || b.width < 100 || b.height < 100 || !(v > 0) || v >= 1) return v;
    const s = Math.min(b.height / 480, b.width / 700), W = b.width / s; // หลอดเริ่มที่ 140 กว้าง 360 ของจอสูง 480 · จอสัมผัสหลอดยาวตามจอ
    const L = s * (document.documentElement.classList.contains("touch") ? Math.max(360, Math.min(W - 276, 0.6 * W)) : 360), x0 = b.left + 140 * s;
    return Math.min(1, Math.max(0, (Math.round((x0 + v * L) * d) / d - x0) / L));
  }
  return { read, sight, step };
})();
