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
    const putt = /^PT(?:\s+(\d+)y)?/.exec(label), nums = ((q("pb-gauge") || document.body).getAttribute("title") || "").match(/\d+(?:\.\d+)?/g) || [];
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
      ps: attrNum("pb-gauge", "ps", 2), pwr: nums.length === 1 && +nums[0] <= 60 ? +nums[0] : null,
      shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
    };
  }
  // เฉพาะค่าที่วงเป้าเล็งใช้ทุกเฟรม: กรอบจอเกม กลางป้ายธง และป้ายสีเขียวบนแนวเล็ง (พิกัดของหน้าต่าง) · ไม่เห็นธง = null
  function sight() {
    const box = e => { const b = e && e.getBoundingClientRect(); return b && b.width > 0 ? b : null; };
    const c = box(field()), p = box(q(".pin-distance")), m = box(q(".landing-label")), a = q(".wind .arrow");
    if (!c || !p) return null;
    return { x: c.left, y: c.top, w: c.width, h: c.height, pinX: p.left + p.width / 2, pinY: p.top + p.height / 2, markY: m ? m.bottom : null,
      aim: aim(), arrow: a ? pick(a.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null };
  }
  return { read, sight };
})();
