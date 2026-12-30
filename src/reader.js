/* อ่านค่าที่หน้าเกมแสดงอยู่ (อ่านอย่างเดียว) · เกมเปลี่ยนหน้าจอ = แก้ไฟล์นี้ไฟล์เดียว
   ค่าที่อ่านไม่ได้หรือรูปแบบไม่ตรง = null */
const PGReader = (() => {
  const q = s => document.querySelector(s);
  // ป้ายไม้ หลอดแรง และหน้าปัดลูก: 2026-12-30 เกมเปลี่ยนชื่อแท็ก (pb-socket, pb-bar, pb-gauge) เป็นรหัส จึงหาจากคลาสกับค่าที่แท็กถืออยู่ ไม่ใช้ชื่อแท็ก
  const CLUB = ".shot-hud .club[label]", BAR = ".shot-hud [max]", GAUGE = ".shot-hud [ps]";
  const text = s => { const e = q(s); return e ? (e.textContent || "").trim() : ""; };
  const shown = e => { for (; e && e !== document.body; e = e.parentElement) if (e.hidden || getComputedStyle(e).display === "none") return false; return !!e; };
  const pick = (s, re) => { const m = re.exec(s); return m ? +m[1] : null; };
  const attrNum = (s, a, lim) => {
    const e = q(s), t = e && e.getAttribute(a), v = t === null || t === "" ? NaN : +t;
    return Number.isFinite(v) && Math.abs(v) <= lim ? v : null;
  };
  const SHOTS = { tomahawk: 1, spike: 2, cobra: 3 };

  // มุมที่เล็งห่างจากธง (องศา, + = ซ้าย) · เกมใช้ลูกศร ◀ ▶ เหมือนกันทุกภาษา
  let half = 0.005; // เกมปัดเศษมุมเล็งไว้ ค่าจริงคลาดจากที่เขียนได้ไม่เกินนี้ (ตั้งในเกมให้แสดง 1 หรือ 2 ตำแหน่ง)
  // ถามขนาดหรือการแสดงผลจากหน้าเว็บ ทำให้เบราว์เซอร์ต้องจัดหน้าใหม่ทันที: วงเป้าที่ขยับทุกเฟรมจึงใช้ค่าที่ถามไว้ไม่เกิน FRESH ms
  const FRESH = 250;
  let seeAt = 0, seeIn = null, see = false, frame = { at: -FRESH };
  function aim(quick) {
    const box = q(".aim-readout"), now = performance.now();
    if (box && !(quick && box === seeIn && now - seeAt < FRESH)) { see = shown(box); seeIn = box; seeAt = now; }
    const b = box && see && box.querySelector("strong");
    if (!b) return null;
    const t = b.textContent || "", m = /(\d+(?:[.,]\d+)?)\s*°/.exec(t);
    if (!m) return /\d/.test(t) ? null : 0;
    const left = t.includes("◀"), right = t.includes("▶"); half = 0.5 / 10 ** (m[1].split(/[.,]/)[1] || "").length;
    return left === right ? null : +m[1].replace(",", ".") * (left ? 1 : -1);
  }
  // กรอบภาพสนาม: บนมือถือมีรอยบาก เกมเลื่อน HUD หลบขอบ แต่สนามกับแนวเล็งยังเต็มจอ จึงห้ามใช้กลาง HUD เป็นแนวเล็ง
  const field = () => q(".course-overlay-box") || q(".original-hud");
  // ป้ายธงอยู่กลางจอ = เล็งตรงธง
  function facing() {
    const p = q(".pin-distance"), b = p && p.getBoundingClientRect(), c = field(), w = c && c.getBoundingClientRect();
    return !!b && b.width > 0 && !!w && w.width > 0 && Math.abs(b.left + b.width / 2 - w.left - w.width / 2) < 4;
  }
  // หน้าปัดลม: ก่อน 2026-12-29 เกมเขียนมุมเป็น deg เทียบทิศที่เล็ง · ตอนนี้เขียนเป็น rad เฉพาะช่วงที่ภาพ HUD ยังไม่พร้อม แล้วปล่อยค่าเก่าค้างไว้ จึงใช้ได้เมื่อไม่มีคลาส original เท่านั้น
  // คืน { deg: แบบเดิม หรือ null, live: { ws, deg } ค่าที่หน้าเว็บเขียนอยู่ (มุมเทียบทิศที่กล้องหัน) หรือ null }
  const aerialOn = () => { const l = q(".aim-line"); return !!l && !l.hidden && l.style.display !== "none"; }; // เส้นเล็งมีเฉพาะมุมสูง
  function breeze(hud) {
    const a = q(".wind .arrow"), t = a ? a.style.transform || "" : "", ws = pick(text(".wind .speed"), /^(\d+(?:\.\d+)?)\s*m$/), deg = pick(t, /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/);
    if (deg !== null) return { ws, deg, live: null };
    const rad = pick(t, /^rotate\((-?[\d.]+(?:e-?\d+)?)rad\)$/), top = aerialOn();
    return { ws: null, deg: null, live: rad === null || !hud || hud.classList.contains("original") ? null : { ws, deg: top ? rad * 180 / Math.PI : Math.atan2(Math.sin(rad) * Math.sin(70 * Math.PI / 180), Math.cos(rad)) * 180 / Math.PI } };
  }
  function read() {
    const hud = q(".shot-hud"), pin = q(".pin-mark"), air = breeze(hud), calm = q(".wind-1m");
    const label = (q(CLUB) || hud || document.body).getAttribute("label") || "";
    const putt = /^PT(?:\s+(\d+)y)?/.exec(label);
    const spin = attrNum(GAUGE, "spin", 1), curve = attrNum(GAUGE, "curve", 1), special = q(".tc-special"), on = special && special.querySelector(".chosen[data-special]");
    return {
      game: !!hud,
      mine: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying"), // เกมยังให้เราตีอยู่ แม้ธงพ้นกล้องจนเกมซ่อนหมุด (ตัวเลขระยะเดิมค้างอยู่ในหน้า)
      turn: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying") && !!pin && shown(pin),
      dist: pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
      course: text(".mf-course-name") || null, hole: pick(text(".mf-course-hole"), /(\d+)\s*$/),
      ws: air.ws, arrow: air.deg, live: air.live, calm: !!calm && !calm.hidden /* ไอเทมลม 1m */, aim: aim(), half, facing: facing(), top: aerialOn(), dial: q(".original-hud"),
      rng: attrNum(BAR, "max", 500) || null, // ระยะไม้ที่แถบแรงใช้ รวมโบนัสและ Power Shot แล้ว
      club: putt ? "PT" : label || null, scale: putt && putt[1] ? +putt[1] : null,
      // ป้ายตอนลูกหยุด (ข้อความค้างอยู่แม้ป้ายซ่อนแล้ว): ระยะจากจุดที่ตี กับระยะถึงธง
      trip: pick(text(".shot-hud .stop .distance"), /(\d+\.\d+)\s*y$/), left: pick(text(".shot-hud .stop .to-pin"), /(\d+\.\d+)\s*y$/),
      // เกมเก็บ -1 ถึง 1 · spin + = แบ็กสปิน · curve ของเกม + = โค้งซ้าย
      spin: spin === null ? null : spin * 30, curve: curve === null ? null : -curve * 30,
      ps: attrNum(GAUGE, "ps", 2), // title ของหน้าปัดลูก เป็น Power ของตัวละครเปล่า ไม่รวมชุดกับไม้ ใช้คิดไม่ได้
      shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
    };
  }
  // เฉพาะค่าที่วงเป้าเล็งใช้ทุกเฟรม (พิกัดของหน้าต่าง): กรอบจอเกม ปลายหมุดธง กากบาทกับเส้นเล็งของมุมสูง และป้ายสีเขียวบนแนวเล็ง · ธงพ้นกล้อง = pinX, pinY เป็น NaN
  function sight() {
    const on = e => !!e && !e.hidden && e.style.display !== "none", num = (e, a) => { const t = e.getAttribute(a); return t ? +t : NaN; };
    const now = performance.now(), pin = q(".pin-mark"), a = q(".wind .arrow"), club = q(CLUB);
    if (now - frame.at >= FRESH || on(pin) && !pin.getAttribute("transform")) { const c = field(), l = q(".pin-distance"); frame = { at: now, f: c && c.getBoundingClientRect(), b: l && l.getBoundingClientRect() }; }
    const { f, b } = frame;
    if (!f || !(f.width > 0)) return null;
    const spot = e => { const m = on(e) && /^translate\((-?[\d.]+(?:e[-+]?\d+)?)[ ,]+(-?[\d.]+(?:e[-+]?\d+)?)\)$/.exec(e.getAttribute("transform") || ""); return m ? { x: f.left + +m[1], y: f.top + +m[2] } : null; };
    const yards = s => pick(text(s), /(\d+(?:\.\d+)?)\s*y/), tip = spot(pin) || (b && b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 - 12 } : { x: NaN, y: NaN });
    const x = spot(q(".x-mark")), r = x && yards(".x-label"), l = q(".aim-line"), line = on(l) ? { x1: f.left + num(l, "x1"), y1: f.top + num(l, "y1"), x2: f.left + num(l, "x2"), y2: f.top + num(l, "y2") } : null;
    const g = q(".landing-mark:not(.air-note)"), gy = on(g) ? parseFloat(g.style.top) : NaN, gr = gy === gy ? yards(".landing-mark:not(.air-note) .landing-label") : null;
    const dist = pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), putt = /^PT/.test(club ? club.getAttribute("label") || "" : ""), aerial = !!x || !!line || Math.abs(tip.y - f.top - 0.03 * f.height - 38) > 3; // มุมปกติเกมตรึงป้ายธงไว้บนจอที่ความสูงนี้
    slide();
    if (cam.key !== dist + "" + putt || aerial) { cam.key = dist + "" + putt; cam.v = 0; cam.putt = putt; cam.max = document.documentElement.classList.contains("touch") ? 0 : putt ? dist || 0 : 50 / 3.2; }
    return { x: f.left, y: f.top, w: f.width, h: f.height, pinX: tip.x, pinY: tip.y, dist, hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
      putt, aerial, moved: cam.v,
      mark: r ? { ...x, r } : null, line: line && Object.values(line).every(Number.isFinite) ? line : null, land: gr ? { y: gy, r: gr } : null,
      aim: aim(true), half, arrow: a ? pick(a.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null };
  }
  // หลอดแรงบนจอ: { x0, px, y0, y1 } พิกเซลของหน้าเว็บ · ตำแหน่งตั้งต้นของเกม แล้วย้าย/ยืดตามที่ผู้เล่นจัดหน้าจอไว้ (เกมจำไว้ใน localStorage อ่านอย่างเดียว)
  // จอสัมผัส เกมยืดหลอดให้หนา 1.7 เท่าเองแม้ไม่ได้จัด · สูตรเดียวกับหน้าจัดหน้าจอของเกม
  const lim = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  let gaugeKey = "", gaugeWas = null;
  const stored = () => { try { return localStorage.getItem("pangyaweb.layout.v1"); } catch (e) { return null; } }; // null = ใช้ตำแหน่งตั้งต้น
  function custom(raw, id, touch, iw, ih) { try { const D = JSON.parse(raw).devices[`${touch ? "touch" : "mouse"}.${!touch ? "desktop" : Math.min(iw, ih) < 600 ? "phone" : "tablet"}.${iw >= ih ? "landscape" : "portrait"}`]; return D.presets[D.active].elements[id] || {}; } catch (e) { return {}; } } // ไม่ได้จัดหน้าจอ = {}
  // ที่ที่ผู้เล่นย้ายส่วนหนึ่งของ HUD ไป · B = กรอบเดิม C = กรอบหลังยืด { x, y: กลาง, w, h } k = ย่อขยาย → จุดกลางใหม่ (สูตรเดียวกับหน้าจัดหน้าจอของเกม)
  function moved(set, B, C, k, iw, ih) {
    const p = q(".hl-safe-probe"), r = p && p.getBoundingClientRect(), P = r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: 0, y: 0, w: iw, h: ih };
    const side = { l: 0, c: 0.5, r: 1, t: 0, m: 0.5, b: 1 }, r1 = v => Math.round(v * 10) / 10;
    const third = (v, a) => a[v < 1 / 3 ? 0 : v > 2 / 3 ? 2 : 1], at = set.at || (() => { const a = third((B.y - P.y) / P.h, "tmb") + third((B.x - P.x) / P.w, "lcr"), u = side[a[1]], v = side[a[0]]; return { anchor: a, dx: r1(B.x + B.w * (u - 0.5) - P.x - P.w * u), dy: r1(B.y + B.h * (v - 0.5) - P.y - P.h * v) }; })();
    const keep = (v, n, a, m) => n >= m ? a + m / 2 : Math.min(a + m - n / 2, Math.max(a + n / 2, v)), u = side[at.anchor[1]], v = side[at.anchor[0]];
    return { cx: keep(P.x + P.w * u + at.dx + C.w * k * (0.5 - u), C.w * k, P.x, P.w), cy: keep(P.y + P.h * v + at.dy + C.h * k * (0.5 - v), C.h * k, P.y, P.h) };
  }
  // แกนลูกศรลมบน canvas ของ HUD: { x, y: พิกเซลของหน้าเว็บนับจากมุมซ้ายบนของ canvas, u: พิกเซลต่อหน่วย (จอสูง 480) } หรือ null
  function vane() {
    const c = q(".original-hud"), b = c && c.getBoundingClientRect();
    if (!b || b.width < 100 || b.height < 100) return null;
    const iw = window.innerWidth, ih = window.innerHeight, s = Math.min(b.height / 480, b.width / 700), W = b.width / s, H = b.height / s, set = custom(stored(), "hud.wind", document.documentElement.classList.contains("touch"), iw, ih), k = lim(set.scale, 0.8, 1.8, 1);
    let x = b.left + (W - 50) * s, y = b.top + (H - 57) * s;
    if (set.at || k !== 1) {
      const x0 = Math.max(0, W - 114), y0 = Math.max(0, H - 122), B = { x: b.left + (x0 + W) / 2 * s, y: b.top + (y0 + H) / 2 * s, w: (W - x0) * s, h: (H - y0) * s }, { cx, cy } = moved(set, B, B, k, iw, ih);
      x = cx + k * (x - B.x); y = cy + k * (y - B.y);
    }
    return { x: x - b.left, y: y - b.top, u: s * k };
  }
  function gauge() {
    const c = q(".original-hud"), b = c && c.getBoundingClientRect();
    if (!b || b.width < 100 || b.height < 100) return null;
    const touch = document.documentElement.classList.contains("touch"), club = q(CLUB), putt = /^PT/.test(club ? club.getAttribute("label") || "" : ""), iw = window.innerWidth, ih = window.innerHeight;
    const raw = stored(), key = [b.left, b.top, b.width, b.height, iw, ih, touch, putt, raw].join();
    if (key === gaugeKey) return gaugeWas;
    const set = custom(raw, "hud.bar", touch, iw, ih), s = Math.min(b.height / 480, b.width / 700), W = b.width / s, H = b.height / s, Y = H - 62; // หลอดเริ่มที่ 140 กว้าง 360 ของจอสูง 480 · จอสัมผัสหลอดยาวตามจอ
    const L = touch ? Math.max(360, Math.min(W - 276, 0.6 * W)) : 360, w = lim(set.w, 0.8, 1.6, 1), h = lim(set.h, 0.8, 3, touch ? 1.7 : 1), thin = Math.min(w, h);
    let k = lim(set.scale, 0.8, 1.8, 1); if (k * thin < 0.8) k = Math.min(1.8, 0.8 / thin);
    const mid = putt ? Y - 0.5 : Y + 4.5, top = putt ? Y - 17 : Y - 6, end = Y + 26, tall = (y, f) => y < top ? y + (top - mid) * (f - 1) : y > end ? y + (end - mid) * (f - 1) : mid + (y - mid) * f;
    // กรอบของหลอดทั้งชุด (จุดกลางกับขนาด) เมื่อยืด f เท่าในแนวตั้ง และ g เท่าในแนวนอน
    const box = (g, f) => { const x0 = 90, x1 = Math.min(W, 155 + L * g), y0 = Math.max(0, tall(Y - 36, f)), y1 = Math.min(H, tall(Y + 47, f)); return { x: b.left + (x0 + x1) / 2 * s, y: b.top + (y0 + y1) / 2 * s, w: (x1 - x0) * s, h: (y1 - y0) * s }; };
    let X = x => b.left + x * s, V = y => b.top + tall(y, h) * s;
    if (set.at || k !== 1 || w !== 1 || h !== 1) {
      const C = box(w, h), { cx, cy } = moved(set, box(1, 1), C, k, iw, ih), X0 = X, V0 = V;
      X = x => cx + k * (X0(x) - C.x); V = y => cy + k * (V0(y) - C.y);
    }
    const x0 = X(140);
    gaugeKey = key;
    return gaugeWas = { x0, px: X(140 + L * w) - x0, y0: V(putt ? Y - 10 : Y), y1: V(Y + 9), set: JSON.stringify(set) };
  }
  // แรงที่ชี้ได้จริงบนหลอด ใกล้ v (0-1) ที่สุด: เกมคิดแรง = ตำแหน่งเมาส์บนหลอด และเมาส์ขยับทีละพิกเซล (แบบเดียวกับ calipers.py ของโปรแกรมบนคอม)
  // หลอด = { x0: พิกเซลจริงของแรง 0, px: ความยาวเป็นพิกเซลจริง } หรือ null
  function bar() {
    const g = gauge(), b = g && q(".original-hud").getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (!g) return null;
    const key = [b.left, b.width, b.height, d, ...(g.set === "{}" ? [] : [g.set])].join(), m = seen && seen.key === key ? seen : recall(key);
    const u = m && m.n > 7 && !m.part ? 1 : d; // จอที่ขยาย: บางเบราว์เซอร์ให้ตำแหน่งเมาส์เป็นจำนวนเต็มของหน้าเว็บ ไม่ใช่ของจอ
    return m && m.x0 !== null ? { x0: m.x0 * u, px: m.px * u, u } : { x0: g.x0 * u, px: g.px * u, u };
  }
  // ตำแหน่งหลอดที่วัดจริง: เมาส์อยู่ที่ x แล้วเกมให้แรง v (target ของหลอดแรงมีเฉพาะตอน Calipers ทำงาน) · ตรงแม้หลอดถูกย้ายหรือยืดในหน้าจัดวาง HUD
  // seen = { key: ขนาดจอ, a, b: จุดซ้ายสุดกับขวาสุดที่เห็น [x, v], n: เห็นกี่จุดที่อยู่บนเส้นเดียวกัน, part: เคยเห็นเศษพิกเซล, x0, px } หน่วยเป็นพิกเซลของหน้าเว็บ
  const STORE = "pangya-lite-bar";
  let seen = null;
  function recall(key) {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* ไม่มีค่าที่จำไว้ */ }
    const ok = m && m.key === key && Number.isFinite(m.x0) && m.px > 50;
    return seen = { key, a: null, b: null, n: 0, part: false, x0: ok ? m.x0 : null, px: ok ? m.px : null };
  }
  function measure(e) {
    const g = e.pointerType === "touch" ? null : q(BAR), max = g && +g.getAttribute("max"), t = g && g.getAttribute("target"), v = t && max > 0 ? t / max : 0, x = e.clientX;
    if (!(v > 0.02 && v < 0.999)) return; // ปลายหลอดเกมตัดค่า ใช้วัดไม่ได้
    const was = bar(), m = seen;
    if (!was || !m) return;
    const at = p => m.a[0] + (p - m.a[1]) * (m.b[0] - m.a[0]) / (m.b[1] - m.a[1]);
    // จุดใหม่ไม่อยู่บนเส้นเดิม = หลอดเพิ่งถูกย้าย หรือค่าไม่ได้มาจากเมาส์ (กด Z / X): เริ่มวัดใหม่
    if (!m.a || m.b[0] > m.a[0] && !(Math.abs(at(v) - x) < 0.1)) { m.a = m.b = [x, v]; m.n = 0; }
    m.n++; if (x % 1) m.part = true;
    if (x < m.a[0]) m.a = [x, v];
    if (x > m.b[0]) m.b = [x, v];
    const w = m.b[0] - m.a[0], len = w && w / (m.b[1] - m.a[1]), old = was.px / was.u;
    if (m.n < 3 || !(len > 50 && len < 5000)) return;
    const px = w >= 40 ? len : Math.abs(len / old - 1) < 0.01 ? old : 0, x0 = x - v * px; // จุดใกล้กันเกินไป วัดความยาวไม่แม่น ใช้ความยาวเดิม
    if (!px || m.x0 !== null && Math.abs(x0 - m.x0) < 0.02 && Math.abs(px - m.px) < 0.05) return; // เท่าเดิม ไม่ต้องคิดช็อตใหม่
    m.x0 = x0; m.px = px;
    try { localStorage.setItem(STORE, JSON.stringify({ key: m.key, x0, px })); } catch (_) { /* จำไม่ได้ ใช้แค่รอบนี้ */ }
  }
  // ผู้เล่นกดลูกศรขึ้น/ลงเลื่อนกล้องตอนเล็ง: เกมไม่ได้เขียนไว้ที่ไหน จึงจับเวลาที่ปุ่มถูกกด (ฟังอย่างเดียว) · พัตต์ 25 หน่วย/วินาที มุมปกติ 30 สูงสุด 50 · หลาละ 3.2 หน่วย
  const cam = { key: "", held: new Set(), at: 0, v: 0, putt: false, max: 0 };
  // ระหว่างแถบแรงวิ่ง (data-stage ไม่ใช่ idle) ลูกศรขึ้น/ลงเป็นคำสั่งสปิน เกมวางกล้องกลับที่เดิมและไม่ขยับ
  function slide() {
    const hud = q(".shot-hud"), swing = !!hud && !/^(idle)?$/.test(hud.dataset.stage || "");
    const now = performance.now(), d = [...cam.held], dir = d.some(k => !/^Arrow/.test(k)) ? 0 : +cam.held.has("ArrowUp") - +cam.held.has("ArrowDown");
    cam.v = Math.min(cam.max, Math.max(0, cam.v + dir * (cam.putt ? 25 : 30) / 3.2 * (now - cam.at) / 1000)); cam.at = now; if (swing) cam.v = 0;
  }
  function press(e) {
    if (e.type === "blur") { slide(); cam.held.clear(); }
    else if (/^(Arrow(Up|Down)|(Shift|Control|Alt|Meta)(Left|Right))$/.test(e.code) && !e.repeat) { slide(); cam.held[e.type === "keydown" ? "add" : "delete"](e.code); }
  }
  function watch() {
    // เมาส์ฟังหลังเกม (ต้องเห็นแรงที่เกมเพิ่งเขียน) · ปุ่มฟังก่อนเกม (เกมอาจหยุดการส่งต่อ)
    const on = [["pointermove", measure, false], ["keydown", press, true], ["keyup", press, true], ["blur", press, true], ["resize", () => { frame.at = -FRESH; }, true]];
    for (const [n, f, capture] of on) addEventListener(n, f, { passive: true, capture });
    return () => { for (const [n, f, capture] of on) removeEventListener(n, f, { capture }); };
  }
  function step(v) {
    const b = v > 0 && v < 1 && bar();
    return b ? Math.min(1, Math.max(0, (Math.round(b.x0 + v * b.px) - b.x0) / b.px)) : v;
  }
  // จุดบนจอของแรง v (0-1): { x, y0, y1 } = แนวตั้งพาดหลอด หรือ null
  function spot(v) {
    const b = v > 0 && v <= 1 && bar(), g = b && gauge();
    return g ? { x: (b.x0 + v * b.px + 0.5) / b.u, y0: g.y0, y1: g.y1 } : null; // + ครึ่งพิกเซล = กลางพิกเซลที่เมาส์ต้องชี้
  }
  return { read, sight, bar, step, spot, watch, vane };
})();
