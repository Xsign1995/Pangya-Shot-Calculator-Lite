/* แผงคำนวณในหน้าเกม: แสดงผลอย่างเดียว ไม่กดปุ่มเกม ไม่ส่งข้อมูลออก */
(() => {
  const ID = "pangya-lite", old = document.getElementById(ID), KEY = "pangya-lite";
  if (old) { old.remove(); return; } // เรียกซ้ำ = ปิด
  const E = PGEngine, SHOT = ["ปกติ", "Tomahawk", "Spike", "Cobra"], STYLE = ["Dunk", "ปล่อยไหล", "สปินช็อต", "ลายพิเศษ"], TRICK = 3, NARROW = 0.02, SETTLE = 600, LIE_WAIT = 7000, LIE_STOP = 45000; // ตัวเลขหันมาให้อ่านทุก 5 วินาที ครั้งละไม่ถึงครึ่งวินาที · รอเกิน LIE_WAIT ตอบด้วยค่าที่มีไปก่อน
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* ไม่มีค่าเดิม */ }
  // man = ค่าที่ผู้เล่นกรอก ใช้เมื่อเกมไม่ได้แสดง
  const man = { ground: 100, brk: 0, spin: 0, curve: 0, shot: 0, ps: 0, ring: +cfg.ring || 0, pwr: +cfg.pwr || 15 };
  // style: 0 = Dunk ตกที่ธง, 1 = ปล่อยไหล, 2 = สปินช็อต · ก่อน 2.11 มีแค่ปุ่มเผื่อกลิ้ง (auto)
  // 3 = ลายพิเศษ: ใช้กับลูกนี้ลูกเดียว ตีแล้วกลับไปสไตล์ที่ใช้อยู่ (usual) จึงไม่จำไว้ข้ามครั้ง
  let style = cfg.style < TRICK && STYLE[cfg.style] ? cfg.style : cfg.auto ? 1 : 0, usual = style;
  let onTurn = false, G = null, wind = null, since = 0, lastDist = null, first = true, drawn = "", lie = null, own = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ring: man.ring, pwr: man.pwr, x: cfg.x, y: cfg.y, open: cfg.open, noMap: cfg.noMap, noAim: cfg.noAim, noBar: cfg.noBar, noWay: cfg.noWay, size: cfg.size, see: cfg.see, style: style === TRICK ? usual : style, psx: cfg.psx, wood: cfg.wood, mine: cfg.mine, smax: cfg.smax, cmax: cfg.cmax, mast: cfg.mast })); } catch (e) { /* จำไม่ได้ก็ใช้ต่อได้ */ } };

  const host = document.createElement("div");
  host.id = ID;
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
:host{all:initial;transform-origin:0 0;position:fixed;z-index:99990;left:0;top:0;touch-action:none;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}
.p{container-type:inline-size;width:min(440px,calc((100vw - 16px) / var(--s,1)));background:rgb(14 63 102/var(--a,.95));color:#fff;border-radius:12px;font:14px/1.4 "Noto Sans Thai",system-ui,sans-serif;box-shadow:0 3px 12px #0006}
.s{display:flex;align-items:center;gap:9px;min-height:52px;padding:4px 2px 4px 8px;cursor:grab}
.s>*{flex:none}.s div{white-space:nowrap}.s b{display:block;font-size:19px;line-height:1.1;font-variant-numeric:tabular-nums}.s .pw,.s .d{font-size:calc(30px*var(--k,1));letter-spacing:-.01em}.s .pw,.s .c1{color:#ffcc29}.s .c1{display:block;font-size:12px;font-weight:600;line-height:14px}.s .c1:empty,.x:empty,.s .st:empty{display:none}
.s .d{display:flex;align-items:center;gap:4px}.d svg{width:22px;height:20px;flex:none}.d .lf{transform:scaleX(-1)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.gr,.n .rn{margin-left:auto}.n .s div{display:none}.x{font-size:14px;white-space:nowrap}.s i{margin-left:-3px;width:17px;text-align:center;font-style:normal;flex:none}
.s .rn{min-width:36px;min-height:38px;padding:0;background:#ffffff14;flex:none}.rn svg{display:block;margin:auto}.cl{fill:#93a9b9}.ra{fill:none;stroke:#93a9b9;stroke-width:2.2;stroke-linecap:round}.s .rn.on{background:#1450d2}.on .cl{fill:#fff}.on .ra{stroke:#6fd6ff}
.s .st{margin-left:-3px;min-height:38px;padding:0 5px;font-size:13px;white-space:nowrap}
.w{color:#ffd9a8;font-weight:600;padding:0 14px 8px}.g{color:#bfe6ff;padding:0 14px 8px;font-size:13px}.w:empty,.g:empty,.ck:empty{display:none}.g.bad{color:#ffd9a8;font-weight:600}
.ck{display:flex;flex-wrap:wrap;gap:6px;padding:2px 14px 8px}.ck span{padding:3px 10px;border-radius:8px;font-size:14px;font-weight:600;white-space:nowrap}.ck .ok{background:#1d6b4a;color:#d9ffe9}.ck .no{background:#ffcc29;color:#0b2a4a}.ck .ok::before{content:"✓ "}.ck .no::before{content:"○ "}
.t{display:flex}.t .g{flex:1;min-width:0}.q span{white-space:nowrap}.nx{display:none;flex:none;min-width:46px;min-height:34px;margin-left:14px;padding:0 6px;font-size:13px;font-variant-numeric:tabular-nums;border-radius:8px}.t.on{align-items:center;padding-bottom:8px}.on>.nx{display:block}.on>.g{padding:0 14px 0 8px}
.c{display:none;flex-wrap:wrap;gap:6px;padding:0 14px 8px}.c button{font-size:13px;padding:0 10px}
.m{display:none;padding:0 12px 6px;overflow:auto;touch-action:pan-y}.o .m{display:block}
.tb{display:flex;align-items:center;border-bottom:1px solid #2f6791}.tb button{flex:1;min-width:0;min-height:40px;padding:0 4px;background:none;border-radius:0;font-size:14px;color:#bfe6ff;white-space:nowrap}.tb [aria-selected=true]{color:#fff;box-shadow:inset 0 -3px #ffcc29}.ver{padding-left:8px;font-size:12px;color:#9fc4dc}
.f{display:flex;align-items:center;gap:6px;margin-top:3px;min-height:44px}.f label{flex:1;line-height:1.25}.f small{display:block;color:#8fe3b4;font-size:12px}.f .ask{color:#ffd9a8}.f output{width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}.f .tg{width:172px;font-size:14px;background:#ffffff1f;color:#c9dbe8}.f .tg output{width:auto}.f .tg.on{background:#1450d2;color:#fff}
.r{display:flex;flex-wrap:wrap;gap:1px 12px;padding-top:7px;font-size:13px;color:#bfe6ff;font-variant-numeric:tabular-nums}.r span{white-space:nowrap}.r b{color:#fff;font-weight:600}
.h{margin:6px 0 0;font-size:13px;line-height:1.35;color:#bfe6ff}
button{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#1f6aa3;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.b{display:flex;gap:8px;margin-top:5px}.b button{flex:1;font-size:14px}
[data-v],.few .g,.few .t{display:none}.few .t{padding:0}
@container(max-width:439px){.s{gap:6px;padding-left:7px}.s b{font-size:16px}.s .pw,.s .d{font-size:calc(23px*var(--k,1))}.s .d{gap:3px}.d svg{width:16px;height:15px}.s .l{font-size:15px}.ck{gap:5px;padding:2px 8px 8px}.ck span{padding:3px 8px}.w,.g{padding-left:10px}.nx{margin-left:8px}.on>.g{padding:0 4px 0 6px}.ver{padding-left:4px;font-size:11px}}
@container(max-width:359px){.s{gap:4px;padding-left:5px}.s .l{font-size:14px}.s .st{padding:0 3px;font-size:12px}}
.see{text-shadow:0 0 3px #062238,0 1px 2px #062238}.see button,.see .ck{text-shadow:none}
</style><div class="p"><div class="s"><div><b class="k"></b><small class="c1"></small></div><div><b class="pw"></b></div><div><b class="d"><svg viewBox="0 0 22 20" aria-hidden="true"><path d="M2 10H19M12 3L19 10L12 17" fill="none" stroke="#fff" stroke-width="3.4"/></svg><span class="sr"></span><span class="v"></span></b></div><div class="gr"><b class="l"></b></div><span class="x"></span><button class="rn" data-a="rain" aria-label="ฝนตก"><svg width="26" height="25" viewBox="0 0 26 25"><path class="cl" d="M7.2 15a5 5 0 0 1-.6-9.96A6.6 6.6 0 0 1 19.2 6.3 4.4 4.4 0 0 1 19.4 15Z"/><path class="ra" d="M8.6 18L7 22.4M13.8 18L12.2 22.4M19 18L17.4 22.4"/></svg></button><button class="st" data-a="style" aria-label="เปลี่ยนสไตล์การตี"></button><i>▾</i></div><div class="w"></div><div class="ck"></div><div class="g"></div><div class="t"><button class="nx" data-a="next" aria-label="ลายถัดไป"></button><div class="g q"></div></div><div class="c"></div>
<div class="m"><div class="tb" role="tablist"></div><div data-v="shot"><div class="r"></div><div class="b"><button data-a="wind">อ่านค่าใหม่</button><button data-a="close">ปิดแผง</button></div></div><div data-v="body"></div><div data-v="view"><div class="f"><label>ขนาดแผง</label><button data-a="size" data-d="-1" aria-label="ลดขนาดแผง">−</button><output class="z"></output><button data-a="size" data-d="1" aria-label="เพิ่มขนาดแผง">+</button></div><div class="f"><label>ความใสของแผง</label><button data-a="see" data-d="-1" aria-label="ลดความใส">−</button><output class="se"></output><button data-a="see" data-d="1" aria-label="เพิ่มความใส">+</button></div></div><div data-v="map"><p class="h"></p><div class="b"><button data-a="web" style="display:none">โหลดแผนที่</button></div><div class="b"><button data-a="map">เลือกไฟล์แผนที่</button><button data-a="unmap" style="display:none">ลบแผนที่</button></div></div><div data-v="own"></div><input type="file" style="display:none"></div></div>`;
  const $ = s => root.querySelector(s), P = $(".p");
  // แท็บตั้งค่า: เห็นครบทุกแถวโดยไม่ต้องเลื่อน (ผู้ใช้ขอ 2026-12-31) · own = ค่าที่เกมไม่ได้แสดง มีแท็บเฉพาะตอนต้องกรอก
  const TAB = { shot: "ช็อตนี้", body: "ตัวละคร", view: "หน้าจอ", map: "แผนที่", own: "กรอกเอง" };
  let tab = "shot";
  $(".tb").innerHTML = Object.entries(TAB).map(([k, t]) => `<button role="tab" data-a="tab" data-t="${k}">${t}</button>`).join("") + `<span class="ver">v${PGVersion}</span>`;
  function turnTo(k) {
    tab = k;
    for (const b of root.querySelectorAll("[data-t]")) b.setAttribute("aria-selected", b.dataset.t === k);
    for (const e of root.querySelectorAll("[data-v]")) e.style.display = e.dataset.v === k ? "block" : "";
  }

  const BODY = ["smax", "cmax", "mast"]; // ค่าของตัวละคร: ตั้งครั้งเดียว ไม่ขึ้นกับหลุม
  // แถวปรับค่า: [ชื่อ, ป้าย, ขั้น, ต่ำสุด, สูงสุด, แสดงเมื่อ]
  const F = [
    ["smax", "Spin สูงสุดของตัวละคร", 1, 0, 30, () => true], ["cmax", "Curve สูงสุดของตัวละคร", 1, 0, 30, () => true], ["mast", "พก Spin Mastery (ลายพิเศษ)", 1, 0, 1, () => true],
    ["ground", "พื้นที่ลูกอยู่ (%)", 1, 1, 100, () => !putt()], ["brk", "Break (+ ขวา)", 0.5, -60, 60, () => true],
    ["rng", "ระยะไม้ที่เกมแสดง (y)", 1, 30, 450, g => !putt() && g.rng === null], ["pwr", "Power รวม", 1, 0, 60, g => !putt() && (g.rng === null || !knowPwr())],
    ["shot", "ท่าตี", 1, 0, 3, g => !putt() && g.shot === null], ["ps", "Power Shot", 1, 0, 3, g => !putt() && g.ps === null],
    ["spin", "Spin ช็อตนี้ (+ แบ็ก)", 1, -30, 30, g => !putt() && g.spin === null], ["curve", "Curve ช็อตนี้ (+ จุดตีไปซ้าย)", 1, -30, 30, g => !putt() && g.curve === null]
  ];
  const putt = () => !!G && G.club === "PT";
  const group = k => BODY.includes(k) ? "body" : ["ground", "brk", "pwr"].includes(k) ? "shot" : "own", box = k => $(`[data-v="${k}"]`);
  const toggle = (a, t) => `<div class="f"${a === "mast" ? ' data-f="mast"' : ""}><label>${t} <small></small></label><button class="tg" data-a="${a}" aria-label="${t}"><output></output></button></div>`;
  for (const g of ["shot", "body", "own"]) box(g).insertAdjacentHTML("afterbegin", F.filter(f => group(f[0]) === g).map(([k, t]) => k === "mast" ? toggle(k, t) : `<div class="f" data-f="${k}"><label>${t} <small></small></label><button tabindex="-1" data-k="${k}" data-d="-1" aria-label="ลด ${t}">−</button><output></output><button tabindex="-1" data-k="${k}" data-d="1" aria-label="เพิ่ม ${t}">+</button></div>`).join(""));
  box("view").insertAdjacentHTML("beforeend", toggle("aim", "เป้าเล็งบนจอ") + toggle("bar", "ขีดบอกแรง") + toggle("way", "เส้นวิถีลูก (ลายพิเศษ)"));
  turnTo(tab);

  const val = k => G && G[k] !== null && G[k] !== undefined ? G[k] : man[k];
  // พื้นกับความเอียง: ที่ผู้เล่นปรับเอง > ที่อ่านจากหน้าปัด > ค่าตั้งต้น
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  // แผนที่ให้ค่าใต้ลูกทันทีที่รู้ตำแหน่งลูก · หน้าปัดที่เกมแสดงเป็นตัวตัดสิน: เอียงไม่ตรงกัน = ตำแหน่งจากแผนที่ผิด ไม่ใช้
  const BRK = 0.00875, dial = () => lie && lie.side.length ? { side: mid(lie.side), fwd: mid(lie.fwd) } : null;
  const FLAT = { side: 0, fwd: 0, pct: 100, may: [100] };
  let lieOf = null, lieMap = null, trips = [];
  function under() {
    const C = course && course.state;
    if (!C || !C.ball) return null;
    if (C !== lieOf) { lieOf = C; lieMap = PGCourse.lie(C); }
    if (lie && lie.core) return lie.core.safe && !putt() ? FLAT : lieMap;
    const d = lieMap && lieMap.side !== null && lie && lie.side.length > 4 ? dial() : null;
    // ไอเทม Safety: เกมถือว่าพื้นราบและแรง 100%
    if (d && lie.pct === 100 && !putt() && Math.hypot(d.side, d.fwd) < 0.5 * BRK && (lieMap.pct < 97 || lie.side.length > 8 && Math.hypot(lieMap.side, lieMap.fwd) > 1.2 * BRK)) return FLAT;
    return d && Math.hypot(d.side - lieMap.side, d.fwd - lieMap.fwd) > 2 * BRK ? null : lieMap;
  }
  // หน้าปัดดูราบแต่แผนที่ว่าเอียง: อาจใช้ Safety ต้องอ่าน % ให้ได้ก่อน
  const level = () => { const d = dial(); return !!d && lieMap !== null && Math.hypot(d.side, d.fwd) < 0.5 * BRK && Math.hypot(lieMap.side, lieMap.fwd) > 1.2 * BRK; };
  // ฝนตก: เกมไม่ได้เขียนบอก แต่ % พื้นตอนแห้งลงท้ายด้วย 0 หรือ 5 เสมอ พื้นเปียกลดลง 2 หรือ 3 (กรีนไม่ลด จึงใช้ค่าที่อ่านได้ก่อนขึ้นกรีน)
  // ผู้เล่นกดปุ่มฝนเอง = เชื่อผู้เล่นตลอดหลุมนั้น (mine = หลุมที่กด) หลุมถัดไปกลับมาตรวจเอง
  let wet = false, wetAt = null, mine = null, wetNew = 0;
  const playing = () => [G.course, G.hole, G.course && G.hole ? "" : holeName()].join();
  const holeName = () => course && course.state && course.state.name || "";
  const rainy = v => v % 5 > 1 && v % 5 < 4;
  function setWet(v, auto) {
    wetAt = holeName();
    if (auto && mine !== playing()) mine = null;
    if (auto && mine !== null || v === wet) return;
    wetNew = auto ? performance.now() : 0;
    wet = v; lieOf = greenOf = null; rollKey = landKey = nearKey = calcKey = "";
    if (course) course.rain(v);
  }
  const slope = () => { if (lie && lie.core) return { side: lie.core.side, fwd: lie.core.fwd, map: true }; const m = under(), d = dial(); return m && m.side !== null ? { ...m, map: true } : d; };
  const pct = () => { const m = under(); return lie && lie.pct !== null ? { v: lie.pct } : m && !m.sink ? { v: m.pct, map: true } : null; }; // บังเกอร์ต้องอ่านจากหน้าปัด: แผนที่ไม่รู้ว่าลูกจมหรือไม่
  // ยังอ่านไม่ครบ 3 ครั้ง: ใช้เลขที่เคยเห็นไปก่อน ถ้าเห็นเลขเดียว
  const hint = () => { const v = lie && !own.ground && !pct() ? Object.keys(lie.votes) : []; return v.length === 1 ? +v[0] : null; };
  const ground = () => { const p = own.ground ? null : pct(); return p ? p.v : hint() ?? (!own.ground && under() || { pct: man.ground }).pct; };
  const fwd = () => { const s = slope(); return !s ? 0 : s.map ? s.fwd : Math.round(s.fwd / BRK * 10) / 10 * BRK; }; // ปัดเท่า Break: หน้าปัดแกว่งนิดเดียวไม่ต้องคิดช็อตใหม่
  const brk = () => { const s = own.brk ? null : slope(), k = s && s.map ? 100 : 10; return s ? Math.round(s.side / BRK * k) / k + 0 : man.brk; };
  const offOf = g => { const a = g.arrow ?? (V && V.arrow); return g.aim !== null ? g.aim : wind !== null && a !== null ? ((a - wind + 540) % 360 + 360) % 360 - 180 : null; }, aimOff = () => offOf(G) ?? 0;
  // อ่านในเธรดแยก เกมจึงไม่สะดุด · เปิดเธรดไม่ได้ (scan.slow) = อ่านในหน้าเกม ต้องอ่านห่าง ๆ และเลิกเร็ว
  const scan = PGLie.scanner(PGSource), LIE_SLOW = 14000, lieStop = () => scan.slow() ? LIE_SLOW : LIE_STOP;
  function watchLie(now) {
    if (lie) lie.core = G.core && G.core.lie || null;
    if (G.core && typeof G.core.rain === "boolean" && (G.core.rain !== wet || wetAt !== holeName())) setWet(G.core.rain, true);
    if (lie && lie.core) { lie.side = Array(9).fill(lie.core.side); lie.fwd = Array(9).fill(lie.core.fwd); lie.pct = lie.core.pct; return; } // รู้จากเกมแล้ว ไม่ต้องอ่านภาพ
    // หยุดทันทีที่ได้ค่าครบ มีเพดานเวลา และเว้นช่วงตามเวลาที่เครื่องนี้ใช้
    if (!lie || scan.busy() || lie.side.length > 8 && (lie.pct !== null || putt() || under() && !lieMap.sink && !course.state.tee && wetAt === holeName() && !level()) || now - lie.at < 400 || now - lie.at > lieStop() || lie.miss > 40 || now < lie.next) return;
    const off = aimOff(), still = off === lie.off, L = lie;
    lie.off = off;
    if (!still) return;
    if (!G.dial) { lie.miss++; lie.next = now + 500; return; }
    scan.read(G.dial, (r, ms, cost) => { if (lie === L) heard(r, off, ms, cost); });
  }
  // ms = เวลาจนได้ผล, cost = เวลาที่เธรดของเกมเสียไป: เว้นอย่างน้อย 40 เท่า เกมจึงเสียเวลาไม่เกิน 2.5% ไม่ว่าเครื่องช้าแค่ไหน
  function heard(r, off, ms, cost) {
    const now = performance.now(), slow = scan.slow();
    lie.next = now + (slow ? Math.min(1000, 12 * ms) : Math.max(lie.side.length > 8 ? 150 : 0, Math.min(200, 12 * ms), 40 * cost)); // เว้นถี่กว่าช่วงที่ตัวเลขหันมา (ไม่ถึงครึ่งวินาที) ไม่งั้นเครื่องที่อ่านช้าจะพลาดทั้งรอบ
    if (r === undefined) return;
    if (!r) { lie.miss++; return; }
    // หน้าปัดเอียงตามทิศที่เล็ง แปลงกลับเป็นเทียบแนวไปธง (off + = ซ้าย)
    const a = -off * Math.PI / 180;
    lie.side.push(r.side * Math.cos(a) + r.fwd * Math.sin(a)); lie.fwd.push(r.fwd * Math.cos(a) - r.side * Math.sin(a));
    if (lie.side.length > 15) { lie.side.shift(); lie.fwd.shift(); }
    const m = under(); let bar = PGLie.painted(r.bar, m && m.may, m && m.white);
    if (m && bar !== null && rainy(bar) !== wet) bar = null; // ฝนเริ่มหรือหยุดต้องเห็นตัวเลขก่อน แถบสีอย่างเดียวไม่พอ
    if (r.pct === null && bar === null) return;
    if (r.pct !== null) lie.next = now + (slow ? 3 * ms : Math.max(ms, 10 * cost)); // ตัวเลขหันมาทางเราแล้ว เห็นชัดไม่ถึงครึ่งวินาที รีบอ่านซ้ำ
    for (const v of [r.pct, bar]) if (v !== null) lie.votes[v] = (lie.votes[v] || 0) + 1;
    // รู้พื้นใต้ลูกจากแผนที่: หน้าปัดเป็นได้ไม่กี่ค่า เลขอื่นคืออ่านผิด จึงเห็นสองครั้งก็พอ
    const all = Object.entries(lie.votes).sort((p, q) => q[1] - p[1]), can = m ? all.filter(p => m.may.includes(+p[0])) : [];
    const [x, y] = can.length ? can : all, need = can.length ? 2 : 3;
    if (x[1] < need || y && x[1] <= 2 * y[1]) return;
    lie.pct = +x[0];
    if (lie.pct % 5 || !putt()) setWet(rainy(lie.pct), true);
  }
  // หยุดรอ แล้วบอกคำตอบด้วยค่าที่มีไปก่อน: ไม่มีหน้าปัด หรือรอนานเกินไปแล้ว · ยังอ่านต่อจนถึง LIE_STOP แล้วแก้ตัวเลขให้เอง
  const trying = () => !!G.dial && !!lie && lie.side.length > 0 && lie.miss <= 40 && performance.now() - lie.at < lieStop();
  const gaveUp = () => !G.dial || lie.miss > 8 && !lie.side.length || performance.now() - lie.at > LIE_WAIT;
  function inputs() {
    const club = E.CLUBS.findIndex(c => c.name === G.club);
    const I = { club, shot: val("shot"), ps: val("ps"), pwr: man.pwr, ex: { ring: man.ring, mascot: 0, card: 0, psCard: 0 }, distance: G.dist, height: G.hgt,
      ground: ground(), wind: G.ws, windDeg: -(wind || 0), spin: val("spin"), curve: -val("curve"), slope: -brk(), slopeFwd: own.brk ? 0 : fwd() };
    const C = under() && course.state, f = C && C.hole.flow(C.ball, C.phi, G.ws);
    if (f) Object.assign(I, { zone: f, at: [C.name, C.ball, C.phi] }); // at = ให้รู้ว่าค่าเปลี่ยน (ฟังก์ชันเทียบกันไม่ได้)
    if (G.rng !== null && club >= 0 && !own.rng) { I.ex.ring = 0; I.ex.ring = G.rng - E.rangeOf(I); }
    return I;
  }
  // Power รวมไม่มีบนหน้าเกม: ระยะไม้ wood มี Power กับโบนัส ส่วนเหล็กมีแต่โบนัส ผลต่างจึงบอก Power (มีผลกับแรงยกของเหล็กและ wedge)
  let pwrKey = "";
  const knowPwr = () => cfg.wood !== undefined || !!cfg.mine || !!body;
  // Power, Spin, Curve สูงสุด และ Spin Mastery ที่เกมใช้อยู่ · ตั้งให้เมื่อค่าของเกมเปลี่ยน ผู้เล่นปรับทับได้
  let body = null, bodyKey = "";
  function learnBody() {
    const B = G.core && G.core.body, k = B ? [B.pwr, B.spin, B.curve, B.mast].join() : "";
    if (!B || k === bodyKey) return;
    body = B; bodyKey = k; pwrKey = "";
    man.pwr = B.pwr; cfg.smax = B.spin; cfg.cmax = B.curve; if (B.mast !== null) cfg.mast = B.mast ? 1 : 0;
    trickAt = performance.now(); save();
  }
  function learnPwr() {
    const club = E.CLUBS.findIndex(c => c.name === G.club), k = [club, G.rng, G.dist].join();
    if (G.core && G.core.body || !G.turn || club < 0 || G.rng === null || G.ps !== 0 || G.dist === null) return;
    if (k !== pwrKey) { pwrKey = k; return; } // ต้องเห็นค่าเดิมสองรอบ: ตอนเปลี่ยนไม้ ชื่อกับระยะอาจเปลี่ยนไม่พร้อมกัน
    const up = G.rng - E.rangeOf({ club, distance: G.dist, ps: 0, pwr: 15, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } });
    if (!E.CLUBS[club].type) { if (cfg.wood !== up) { cfg.wood = up; save(); } return; }
    const v = 15 + (cfg.wood - up) / 2;
    if (Number.isInteger(v) && v >= 0 && v <= 99) { if (man.pwr !== v) { man.pwr = v; save(); } }
    else if (cfg.wood !== undefined) { cfg.wood = undefined; save(); } // เปลี่ยนชุดหรือไม้แล้ว ค่าเก่าใช้ไม่ได้
  }
  const pwrWarn = I => !E.CLUBS[I.club].type || knowPwr() ? "" : "ยังไม่รู้ Power รวม เหล็กจะเพี้ยน: สลับไปไม้ 1W สักครู่แล้วกลับมา";
  // ลูกศรลมหมุนตามทิศที่เล็งและเขียนไว้ละเอียดกว่ามุมเล็ง (ปัดเศษ) · ทุกมุมที่หันบอกช่วงที่ทิศลมจริงอยู่ได้ ช่วงที่ซ้อนกันจึงแคบลงเรื่อย ๆ
  // known = { lo, hi, at: ทิศที่น่าจะตรงที่สุด, last: ค่าที่อ่านครั้งก่อน } · wind เปลี่ยนเมื่อผิดแน่เท่านั้น ไม่งั้นคำตอบขยับตามการหัน
  let known = null;
  const turned = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
  function narrow() {
    const last = G.arrow + "," + G.aim, w = known ? known.at + turned(G.arrow - G.aim, known.at) : G.arrow - G.aim, h = G.half + 0.0002;
    if (known && known.last !== last) { known.last = last; if (w + h >= known.lo && w - h <= known.hi) return; } // รอให้หยุดหันก่อน
    let lo = w - h, hi = w + h, zero = G.aim === 0 ? w : null; // เริ่มตาเกมเล็งตรงธงพอดี ตอนนั้นลูกศรคือทิศลมจริง
    if (known && Math.max(lo, known.lo) <= Math.min(hi, known.hi)) { lo = Math.max(lo, known.lo); hi = Math.min(hi, known.hi); if (known.zero !== null) zero = known.zero; }
    if (zero !== null && (zero < lo || zero > hi)) zero = null;
    known = { lo, hi, zero, at: zero ?? (lo + hi) / 2, last };
    if (wind === null || !(Math.abs(turned(wind, known.at)) <= Math.max(known.at - lo, hi - known.at))) wind = known.at;
  }
  // ลมจากภาพหน้าปัด: ลูกศรชี้เทียบทิศที่กล้องหัน จึงใช้เฉพาะตอนหยุดหันจนกล้องตามทัน แล้วใช้ค่ากลางของหลายครั้ง
  // V = { aim: มุมเล็งที่เห็นล่าสุด, still: หยุดหันเมื่อไร, list: [ทิศเทียบธง, หยุดมานานแค่ไหน], ws, say: ความเร็วที่เพิ่งอ่าน (ต้องเห็นซ้ำ), next, at, was: ค่าก่อนหน้า, odd: ไม่ตรงติดกันกี่ครั้ง, arrow: ลูกศรล่าสุด ใช้หามุมเล็งเมื่อเกมไม่แสดงมุมเล็ง }
  let V = null, tol = 0;
  const calmDown = now => { V = { aim: G ? G.aim : null, still: now, list: [], ws: V && V.ws !== null && G && G.dist === V.dist ? V.ws : null, dist: G ? G.dist : null, say: null, next: 0, at: now, was: null, odd: 0, arrow: null, firm: false }; tol = 0; };
  const middle = a => { const b = a.map(v => turned(v, a[0])).sort((x, y) => x - y), n = b.length; return a[0] + (b[(n - 1) >> 1] + b[n >> 1]) / 2; };
  function gust(r, aim, now) { // r = { ws, deg } หรือ null
    const S = V;
    if (!r || r.ws === null && r.deg === null) return;
    if (r.ws !== null) { if (r.ws === S.say) S.ws = r.ws; S.say = r.ws; }
    if (r.deg === null) return;
    const rel = r.deg - aim, calm = now - S.still, same = S.was !== null && Math.abs(turned(rel, S.was)) < 0.6;
    S.was = rel;
    if (!same) return; // กล้องยังตามไม่ทัน หรืออ่านพลาด
    if (tol === 0 && wind !== null && Math.abs(turned(rel, wind)) < 0.6) { S.odd = 0; S.list.push([rel, calm]); return; } // ลมที่คิดกลับจากแผนที่ตรงเป๊ะแล้ว ไม่ต้องแก้
    if (wind !== null && S.list.length > 2 && Math.abs(turned(rel, wind)) > 1) { if (++S.odd < 3) return; S.list = []; S.odd = 0; S.firm = false; } // ลมเปลี่ยนจริง (ไอเทมหันลม)
    S.list.push([rel, calm]);
    // ค่าแรกใช้ไปก่อน แก้ให้ละเอียดครั้งเดียวเมื่ออ่านครบ แล้วล็อกไว้ (firm): ลมขยับทีละนิด ทิศที่ต้องเล็งก็ขยับ วงเป้าจะหนีตอนผู้เล่นกำลังเล็ง
    const late = S.list.filter(v => v[1] > 900), full = late.length > 4, at = middle((full ? late : S.list).slice(-9).map(v => v[0])), set = t => { wind = Math.round(turned(at, 0) * 100) / 100; tol = t; };
    if (wind === null || S.list.length < 2) set(0.25);
    else if (full && !S.firm) { S.firm = true; if (Math.abs(turned(wind, at)) > 0.02) set(0.08); else tol = 0.08; }
    else if (full && Math.abs(turned(wind, at)) > 0.3) set(0.08);
  }
  // มุมเล็งที่เชื่อได้ ณ ตอนนี้ · เกมไม่แสดงมุมเล็ง = เริ่มตาเกมเล็งตรงธงให้ หรือธงอยู่กลางจอ
  const aimed = now => G.aim !== null ? G.aim : G.facing || since && now - since < 1500 ? 0 : null;
  function watchWind(now) {
    if (!V) calmDown(now);
    const S = V, aim = aimed(now);
    if (G.aim !== S.aim) { S.aim = G.aim; S.still = now; S.was = null; }
    if (aim === null && wind === null) { S.was = null; return; }
    if (now < S.next || now - S.still < 300) return;
    const done = G.core || S.ws === 0 || S.firm || tol === 0 && wind !== null && S.list.length > 2;
    if (G.live) { S.next = now + 150; if (G.live.deg !== null) S.arrow = G.live.deg; if (aim !== null && !G.core) gust(G.live, aim, now); return; }
    if (scan.busy()) return;
    const box = G.dial && PGWind.place(G.dial, PGReader.vane(), G.top);
    if (!box) { S.next = now + 500; return; }
    const at = G.aim, dist = G.dist;
    scan.read(G.dial, (r, ms, cost) => {
      const t = performance.now();
      // รู้ลมพอใช้แล้ว: เว้นห่างให้ตัวอ่านพื้นได้เธรดก่อน ตัวเลข % หันมาให้เห็นแค่ครึ่งวินาที
      S.next = t + Math.max(done && S.ws !== null ? at === null ? 600 : 1500 : S.ws !== null && S.list.length > 2 && lie && lie.pct === null ? 500 : 150, Math.min(400, ms), 40 * cost);
      if (S !== V || !G || G.dist !== dist || G.aim !== at) return;
      if (r && r.deg !== null && (S.arrow === null || Math.abs(turned(r.deg, S.arrow)) > 0.15)) S.arrow = r.deg; // ขยับนิดเดียว = อ่านแกว่ง ไม่ใช่หัน
      if (aim !== null && !G.core) gust(r, aim, t);
      if (G.turn) watchLie(t); // เธรดว่างแล้ว อ่านพื้นต่อทันที ไม่ต้องรอรอบหน้า
    }, box);
  }
  function windNow(now) {
    if (G.core) { // ลมจากตัวเกมตรงเป๊ะ · เกมไม่แสดงมุมเล็ง = ยังต้องดูลูกศรบนภาพเพื่อรู้ว่าหันไปทางไหน
      if (!V) calmDown(now);
      wind = G.core.deg; tol = 0; since = 0; known = null; V.ws = G.core.ws;
      if (G.arrow === null && G.aim === null) watchWind(now);
      return;
    }
    if (G.arrow === null) { watchWind(now); return; }
    if (G.aim !== null) narrow();
    else if (since && now - since >= SETTLE) { wind = G.arrow; since = 0; } // เริ่มตา: เกมเล็งตรงธงให้
    else if (!since && wind === null && G.facing) wind = G.arrow;
  }
  // รู้ตำแหน่งลูกแน่ชัด = รู้ลมตรงเป๊ะ (ทิศในโลกเป็นองศาเต็ม) ใช้แทนค่าที่อ่านจากภาพ
  function exactWind() {
    const C = course && course.state;
    if (!tol || !G.turn || !C || !C.ball || C.wind === null || C.wind === undefined || wind === null || Math.abs(turned(C.wind, wind)) > tol + 0.3) return;
    wind = C.wind; tol = 0;
  }
  // ไม้ที่สั้นที่สุดที่ตีถึงธงด้วยค่าปัจจุบัน (โบนัสระยะเท่าไม้ที่ถือ)
  let reachKey = "", reachClub = null, reachSpin = 0;
  function reach(I) {
    const k = JSON.stringify(I);
    if (k !== reachKey) {
      reachKey = k; reachClub = null; reachSpin = 0;
      for (let c = I.club - 1; c >= 0 && !reachClub; c--) {
        if (I.shot > 1 && E.CLUBS[c].type) continue; // Spike, Cobra ใช้กับไม้ wood เท่านั้น
        const R = E.calculate({ ...I, club: c });
        if (R.ok && R.pct <= 1) reachClub = E.CLUBS[c].name;
      }
      // ไม่มีไม้ไกลกว่านี้: แบ็กสปินทำให้ลูกลอยไกลขึ้น หาค่าน้อยสุดที่ถึง
      const far = s => { const R = E.calculate({ ...I, spin: s }); return R.ok && R.pct <= 1; };
      if (!reachClub && I.spin < 30 && far(30)) {
        let lo = Math.floor(I.spin); reachSpin = 30;
        while (reachSpin - lo > 1) { const s = (lo + reachSpin) >> 1; if (far(s)) reachSpin = s; else lo = s; }
      }
    }
    return `${E.CLUBS[I.club].name} ตีไม่ถึงธง ` + (reachClub ? "เปลี่ยนเป็น " + reachClub : reachSpin ? `ต้องตั้งแบ็กสปิน ${reachSpin} ขึ้นไป` : I.club ? "ไม้อื่นก็ไม่ถึง" : "ไม่มีไม้ที่ไกลกว่านี้");
  }
  // ค่าเท่าเดิม = ใช้ผลเดิม ไม่จำลองวิถีลูกใหม่ทุกรอบ
  let calcKey = "", calcR = null;
  const calc = (f, ...a) => { const k = f + JSON.stringify(a); if (k !== calcKey) { calcR = E[f](...a); calcKey = k; } return calcR; };
  // ลูกหลังตก: ต้องรู้ตำแหน่งลูกในแผนที่
  let greenOf = null, green = null, rollKey = "", rollZ = null;
  function rolling(I, R) {
    const C = under() ? course.state : null;
    if (!C) return null;
    const k = JSON.stringify([I, C.name, C.ball, C.phi, R.pct]);
    if (k !== rollKey) { rollKey = k; rollZ = PGRoll.rest(C, R, I.shot); }
    return rollZ;
  }
  // Cobra แบบ Dunk: รู้ตำแหน่งลูกในแผนที่ = คิดความสูงที่เนินยกลูกขึ้นด้วย
  let cobraKey = "", cobraR = null;
  function cobra(I) {
    const bar = PGReader.bar(), C = under() ? course.state : null;
    if (!C) return calc("dunk", I, bar);
    const k = JSON.stringify([I, bar, C.name, C.ball, C.phi]);
    if (k !== cobraKey) { cobraKey = k; cobraR = PGRoll.lifted(C.hole, C.ball, C.phi, height => E.dunk({ ...I, height }, bar), I.height); }
    return cobraR;
  }
  // Spin ที่ตัวละครตั้งได้สูงสุด: ผู้เล่นกรอกเอง (หน้าเกมไม่ได้เขียนบอก) ยังไม่กรอก = มากสุดที่เห็นตั้งแต่เปิดแผง
  // เกมให้ Spin กับ Curve ใช้โควตาร่วมกัน: (Spin / สูงสุด)² + (Curve / สูงสุด)² ไม่เกิน 1 · null = ตั้ง Curve ไว้แต่ไม่รู้ Curve สูงสุด
  let spinSeen = 0;
  const spinRoom = curve => { const S = cfg.smax ?? spinSeen, c = Math.abs(curve); return !c ? S : !cfg.cmax ? null : Math.floor(Math.sqrt(Math.max(0, 1 - (c / cfg.cmax) ** 2)) * S + 1e-9); };
  // ปล่อยไหลและสปินช็อต: คิดในเธรดแยก คืน { R, Z } หรือ { wait } หรือ { over } หรือ { note } = ใช้แบบ Dunk แทน
  const finder = PGStyle.runner(PGSource, () => draw()), spinText = v => v ? (v > 0 ? "Backspin " : "Topspin ") + Math.abs(v) : "0";
  function styled(I, kind = style) {
    const ss = kind === 2, name = STYLE[kind], C = course && course.state;
    if (!course) return { note: `${name}ต้องมีแผนที่ ตัวเลขนี้เป็นแบบ Dunk` };
    if (C && C.loading) return { wait: "กำลังโหลดแผนที่" };
    if (!under()) return { note: `${name}ต้องรู้ตำแหน่งลูก ตัวเลขนี้เป็นแบบ Dunk` };
    if (!ss && (I.shot === 1 || I.shot === 2)) return { note: SHOT[I.shot] + " ฝังพื้น ลูกไม่ไหล ตัวเลขนี้เป็นแบบ Dunk (ใช้สปินช็อตได้)" };
    const { zone, at, spin, ...J } = I, s = Math.round(spin) || 0, A = finder.ask(C.hole, { I: J, ball: C.ball, pin: C.pin, phi: C.phi, ss, wet, cal: PGReader.bar(), spin: s, max: spinRoom(I.curve) ?? (cfg.smax ?? spinSeen), rough: !!lie && performance.now() - lie.next < 1500 }), Z = A.now;
    if (!Z) return { wait: A.busy ? "กำลังคำนวณ" + name : "ตั้ง Spin ในเกมก่อน" };
    if (Z.why) return { wait: name + "ไม่ได้: " + Z.why };
    if (Z.full) return { over: true };
    return { R: Z.R, Z: { ...Z, style: kind, set: ss && !s, tip: A.best } };
  }
  // ลายพิเศษ: คิดในเธรดแยกของตัวเอง ครบแล้วหรือออกจากโหมดก็ปิดเธรด · คืน { R, Z } หรือ { wait, note }
  const tricks = PGTrick.runner(PGSource, () => draw());
  let trickOf = null, trickAt = 0, away = 0, pick = 0, other = 0, instead = false, solid = null; // other = ช็อตธรรมดาที่ดูอยู่, instead = กำลังแสดงช็อตธรรมดาแทนลายพิเศษ
  // ช็อตที่ค้นหาอยู่ / เข้าโหมดเมื่อไร / หมดตาเมื่อไร / id ของลายที่ดูอยู่ (0 = ลายแรก) / สิ่งปลูกสร้างของหลุมนี้
  // โบนัสระยะของ Power Shot แต่ละระดับ [ไม่เปิด, 1 ช่อง, 2 ช่อง, ไอเทม]: การ์ดบางใบบวกเฉพาะตอนเปิด จำส่วนต่างไว้จากที่เคยเห็น
  // ระดับที่เปิดอยู่ใช้ค่าที่อ่านได้ ระดับอื่นใช้ค่าที่จำไว้ · เลือกสกิล = เกมเปิด Power Shot ให้เอง ห้ามเอาโบนัสตอนเปิดไปใช้กับลายที่ไม่ได้เปิด
  let plainEx = null;
  function bonus(I) {
    const now = I.ex.ring, levels = (base, up) => [0, 1, 2, 3].map(k => k === I.ps ? now : k ? base + up : base);
    if (G.rng === null) return levels(now, 0);
    if (!steady) return levels(I.ps ? plainEx ?? now - (cfg.psx || 0) : now, cfg.psx || 0);
    if (!I.ps) plainEx = I.ex.ring;
    else if (plainEx !== null && I.ps === 1) { const d = Math.round((I.ex.ring - plainEx) * 10) / 10; if (d >= 0 && d < 40 && d !== (cfg.psx || 0)) { cfg.psx = d; save(); } }
    return levels(I.ps ? plainEx ?? now - (cfg.psx || 0) : now, cfg.psx || 0);
  }
  // เลิกดูลาย: จำผลไว้กับตำแหน่งลูก กลับมาจากจุดเดิมได้ลายเดิม ลำดับเดิม
  let trickWas = null, odd = 0, oddAt = -1, reads = 0, steady = false, pair = "", fallen = null; // steady = ชื่อไม้ ระยะไม้ และ Power Shot เหมือนรอบก่อน: ตอนสลับไม้ เกมเปลี่ยนชื่อก่อนระยะ อ่านคาบเกี่ยวกันจะเข้าใจว่าไม้ทุกอันไกลขึ้นหรือสั้นลง // fallen = { id: ลายที่ดูอยู่ก่อนตรวจซ้ำ, why: ค่าที่เปลี่ยน, at: ตรวจแล้วไม่ลงตั้งแต่เมื่อไร }
  // ลมนิ่งพอจะเริ่มค้นหาแล้วไหม: ค้นด้วยลมที่ยังอ่านไม่ครบ พอปรับละเอียดทีหลัง ลายแคบ ๆ จะตกไปกลางทางที่ผู้เล่นกำลังตั้งค่า
  const windSet = () => G.arrow !== null || !G.ws || tol === 0 && wind !== null || !!V && V.firm;
  // ค่าที่เปลี่ยนระหว่างสองช็อต ไว้บอกผู้เล่นว่าทำไมลายเดิมไม่ลงแล้ว
  const changes = (a, b, ps) => [a.I.wind !== b.I.wind && "ความเร็วลม", Math.abs(turned(a.I.windDeg, b.I.windDeg)) > 0.02 && "ทิศลม", a.I.ground !== b.I.ground && "พื้น", a.wet !== b.wet && "ฝน", (Math.abs(a.I.slope - b.I.slope) > 0.1 || Math.hypot(...a.ball.map((v, i) => v - b.ball[i])) > 1.6) && "ตำแหน่งลูก", (a.I.pwr !== b.I.pwr || Math.abs(a.ring[ps] - b.ring[ps]) > 0.05) && "ระยะไม้", (a.max !== b.max || a.bmax !== b.bmax || a.mast !== b.mast) && "ค่าสปินของตัวละคร"].filter(Boolean).join(" ") || "ค่าในเกม";
  const saved = check => ({ list: tricks.state.list, full: !tricks.state.busy && tricks.state.done === 1, check });
  function leaveTrick() { if (trickOf && tricks.state.list.length) trickWas = { q: trickOf, old: saved(false) }; tricks.stop(); trickOf = solid = fallen = null; away = 0; if (style === TRICK) style = usual; }
  function tricky(I) {
    const C = course && course.state;
    if (!course) return { wait: "ลายพิเศษต้องมีแผนที่" };
    if (C && C.loading) return { wait: "กำลังโหลดแผนที่" };
    if (!under()) return { wait: "ยังไม่รู้ตำแหน่งลูก" };
    if (!knowPwr()) return { wait: "สลับไปไม้ 1W สักครู่ก่อน", note: "ยังไม่รู้ Power รวม ลายพิเศษลองทุกไม้จึงต้องรู้ก่อน" };
    if (!solid || solid.hole !== C.hole) {
      const s = solid = { hole: C.hole };
      C.hole.objects().then(b => { s.buf = b; if (!b) s.why = canLoad ? "แผนที่รุ่นเก่า กดโหลดแผนที่ในแผง" : "แผนที่รุ่นเก่า เลือกไฟล์ใหม่"; }, () => { s.why = "โหลดกำแพงของหลุมนี้ไม่ได้"; }).then(() => { if (s === solid) draw(); });
    }
    if (solid.why) return { wait: solid.why };
    if (cfg.smax === undefined) return { wait: "ตั้ง Spin ของตัวละครก่อน", note: "กางแผง ไปที่แท็บตัวละคร แล้วใส่ Spin กับ Curve สูงสุดของตัวละคร ตั้งครั้งเดียว แผงจำไว้ให้" };
    if (!solid.buf || performance.now() - trickAt < 400) return { wait: "กำลังเตรียมลายพิเศษ" }; // กดวนผ่านไปสไตล์อื่น ไม่ต้องเริ่มค้นหา
    if (!trickOf && !(trickWas && trickWas.q.at === G.dist + "," + G.hgt) && !windSet() && performance.now() - trickAt < 6000) return { wait: "กำลังอ่านลมให้แน่ใจก่อน" };
    const { zone, at, spin, ...J } = I, ring = bonus(I), q = { I: J, ball: C.ball, pin: C.pin, phi: C.phi, wet, cal: PGReader.bar(), spin: Math.round(spin) || 0, max: cfg.smax, bmax: cfg.cmax || 0, mast: !!cfg.mast, ring, at: G.dist + "," + G.hgt };
    // เปลี่ยนไม้ สกิล Spin Curve หรือเปิด Power Shot ตามที่ลายบอก = ช็อตเดิม · ลูกอยู่ที่เดิมแต่ค่าอื่นเปลี่ยน (อ่าน % พื้นได้ทีหลัง, วัดหลอดแรงใหม่) = ตรวจลายเดิมซ้ำ ไม่ทิ้ง
    const same = p => ({ ...p, cal: null, I: { ...p.I, club: 0, shot: 0, ps: 0, ex: 0, distance: 0, curve: 0 } }), near = (a, b, d) => Math.abs(a - b) <= d, ps = I.ps || 0;
    // ลูกยังอยู่ที่เดิม = ระยะกับความสูงที่เกมแสดงเท่าเดิม · ตำแหน่งบนแผนที่ขยับได้นิดหน่อยเมื่อรู้ทิศลมละเอียดขึ้นตอนหัน ถือเป็นช็อตเดิม แค่ตรวจลายซ้ำ
    const sat = p => p.at === q.at && Math.hypot(...p.ball.map((v, i) => v - q.ball[i]), ...p.pin.map((v, i) => v - q.pin[i])) < 6.4, bars = (a, b) => a === b || !!a && !!b && near(a.x0, b.x0, 0.05) && near(a.px, b.px, 0.1);
    // ลมกับตำแหน่งลูกที่ละเอียดขึ้นนิดเดียว (ไม่ถึงที่อ่านคลาดได้): ใช้ค่าตอนเริ่มค้นหาต่อ ตัวเลขของลายไม่ขยับระหว่างที่ผู้เล่นกำลังทำตาม
    const tiny = p => Math.abs(turned(p.I.windDeg, q.I.windDeg)) <= 0.15 && Math.abs(turned(p.phi, q.phi)) <= 0.15 && Math.hypot(...p.ball.map((v, i) => v - q.ball[i])) <= 1.6 && near(p.I.slope, q.I.slope, 0.3) && near(p.I.slopeFwd, q.I.slopeFwd, 0.0026) ? { ...p, ball: q.ball, phi: q.phi, I: { ...p.I, windDeg: q.I.windDeg, slope: q.I.slope, slopeFwd: q.I.slopeFwd } } : p;
    const equal = p => p.max === q.max && p.bmax === q.bmax && p.mast === q.mast && bars(p.cal, q.cal) && near(p.ring[ps], q.ring[ps], 0.05) && PGStyle.like(same(tiny(p)), same(q), 0.3), go = old => { q.first = old ? (trickOf || trickWas.q).first : I.ps; trickOf = q; odd = 0; const zones = C.hole.tees.some(t => Math.hypot(t[0] - q.ball[0], t[2] - q.ball[2]) < 6.4) ? C.hole.known() : []; tricks.start(C.hole.buf, solid.buf, zones.length ? { ...q, zones } : q, old, q.first); }; // โซนลายพิเศษใช้ได้เฉพาะช็อตจากแท่นที
    if (!trickOf && !steady) return { wait: "กำลังเตรียมลายพิเศษ" };
    if (!trickOf) { if (trickWas && sat(trickWas.q)) go({ ...trickWas.old, check: !equal(trickWas.q) }); else { pick = 0; go(); } }
    else if (!sat(trickOf)) { pick = 0; go(); }
    else if (equal(trickOf)) odd = 0;
    else if (!steady || oddAt === reads || (oddAt = reads, ++odd < 4)) { /* นับเป็นรอบที่อ่านเกม ไม่ใช่รอบที่วาด: เธรดส่งผลมาก็วาดซ้ำจากค่าเดิม ตอนสลับไม้ค่าที่คาบเกี่ยวรอบเดียวเคยถูกนับครบจนทิ้งลาย */ }
    else { // ค่าเปลี่ยนจริง ไม่ใช่อ่านพลาดรอบเดียว · กลับไปเป็นค่าก่อนหน้า = ได้ลายชุดนั้นคืนทันที
      const now = tricks.state.check || !tricks.state.list.length ? null : { q: trickOf, old: saved(false) }, back = trickWas && sat(trickWas.q) && equal(trickWas.q) ? trickWas.old : saved(true), was = tricks.state.list.find(e => e.id === pick) || tricks.state.list[0];
      fallen = was ? { id: was.id, why: changes(trickOf, q, ps), at: 0 } : null;
      go(back); if (now) trickWas = now;
    }
    const { list, busy, check, done, why, near: miss, thin, wide, cut, holes } = tricks.state, at0 = list.findIndex(e => e.id === pick), e = list[Math.max(0, at0)], more = check ? " · กำลังตรวจซ้ำ" : wide ? " · กำลังหาช่องที่กว้างกว่า" : busy ? ` · หาต่อ ${Math.round(done * 100)}%` : "";
    if (fallen && !check && !fallen.at) { if (list.some(e => e.id === fallen.id)) fallen = null; else fallen.at = performance.now(); }
    const sorry = fallen && fallen.at && performance.now() - fallen.at < 15000 ? `ลายที่ดูอยู่ไม่ลงหลุมแล้ว เพราะ${fallen.why}เปลี่ยน` : "";
    if (!e && sorry && busy) return { wait: `กำลังหาลายพิเศษ ${Math.round(done * 100)}%`, note: sorry };
    if (!e) return busy ? { wait: `กำลังหาลายพิเศษ ${Math.round(done * 100)}%`, note: thin ? "พบทางลงหลุมแล้ว แต่ช่องแคบเกินไป กำลังหาช่องที่กว้างกว่า" : "" } : { none: true, wait: why || "ไม่พบลายพิเศษจากจุดนี้", note: why ? "" : (thin ? `พบทางลงหลุม แต่ช่องแคบเกินไป (${thin.toFixed(3)}°)` : holes ? "ลงหลุมได้ แต่ขยับแรงหรือทิศนิดเดียวก็ไม่ลง" : miss < 0.16 ? "ลูกผ่านปากหลุมแต่ไม่ลง" : miss < 16 ? `ลูกที่ใกล้สุดผ่านห่างหลุม ${(miss / 3.2).toFixed(1)}y` : "ไม่มีลูกเข้าใกล้หลุม") + ` · ลองทุกไม้ ทุกสกิล สปินช็อต${cfg.cmax ? " Curve" : ""}${cfg.mast ? " Spin Mastery" : ""} และ Power Shot 1-2 ช่อง${cut ? " แต่หมดเวลาก่อนลองครบ" : "แล้ว"}` + (cfg.cmax === undefined ? " · ใส่ Curve สูงสุดของตัวละครในแผง เพื่อลอง Curve ด้วย" : "") };
    tricks.state.hold = e.id; // ลายที่ดูอยู่ ห้ามแทนด้วยลายที่ช่องกว้างกว่า
    const side = Math.sin(e.deg * Math.PI / 180) * I.distance;
    return { R: { ok: true, pct: e.pct, range: e.full, yards: e.full * e.pct, deg: e.deg, side, pb: side / 1.5 / 0.2167 }, Z: { trick: e, i: Math.max(0, at0), n: list.length, more, sorry } };
  }
  const SOLID = { hardWood: "ไม้", softWood: "ไม้", iron: "เหล็ก", rock: "หิน", cliff: "หิน", gravel: "หิน", ice: "น้ำแข็ง", heavyIce: "น้ำแข็ง", crystal: "คริสตัล", cloth: "ผ้า", leafBlock: "พุ่มไม้", booster: "แท่นดีด", tile: "กระเบื้อง" };
  // ซ้ายขวา = ฝั่งของลูกกอล์ฟที่ต้องเลื่อนจุดตีไป (ลูกโค้งไปอีกฝั่ง) ผู้ใช้ขอ 2026-12-29 · c + = จุดตีไปขวา
  const curveText = c => `Curve ${c > 0 ? "ขวา " : c < 0 ? "ซ้าย " : ""}${n1(Math.abs(c))}`;
  // สิ่งที่ลายนี้ใช้: [ป้าย, ตั้งในเกมถูกแล้ว] · ใช้ Spin Mastery แล้วช่องไอเทมเต็ม Power Shot ต้องมาจากเกจ
  const trickNeeds = (e, I) => {
    const same = (a, b) => Math.abs(a - b) <= 0.5, s = Math.round(e.spin), spin = same(I.spin, e.spin);
    return [["ไม้ " + E.CLUBS[e.club].name, I.club === e.club], [e.ps ? e.ps + " PS" + (e.item ? " จากเกจ" : "") : "ปิด PS", I.ps === e.ps], [e.shot ? SHOT[e.shot] : "ท่า ปกติ", I.shot === e.shot],
      ...(e.item ? [["Spin Mastery", spin]] : []), [s ? spinText(s) : "Spin 0", spin], [curveText(Math.round(e.curve)), same(I.curve, e.curve)]];
  };
  // ป้ายที่แสดง: เฉพาะค่าที่เคยไม่ตรง ตั้งแล้วเป็นสีเขียวรออยู่ ครบทุกค่าเมื่อไรหายทั้งแถว (ผู้ใช้ขอ 2026-12-31)
  let asked = { id: null, set: new Set() };
  function checks(e, I) {
    const all = trickNeeds(e, I);
    if (asked.id !== e.id) asked = { id: e.id, set: new Set() };
    all.forEach(([, ok], i) => { if (!ok) asked.set.add(i); });
    if (all.every(x => x[1])) asked.set.clear();
    return all.filter((x, i) => asked.set.has(i));
  }
  function trickLine(Z) {
    const e = Z.trick, w = e.width, at = `ที่ ${e.at.toFixed(0)}y `;
    const what = e.kind === "wall" ? `อัด${SOLID[e.hard] || "สิ่งปลูกสร้าง"}${at}แล้วเด้ง` : e.kind === "hill" ? `อัดเนิน${at}แล้วเด้ง` : e.kind === "ice" ? `ตก${at}ไหลน้ำแข็ง ${e.slide.toFixed(0)}y ` : `ตก${at}แล้วไหล`;
    const key = (e.kick ? "โดนแท่นดีด · " : "") + (e.ss ? `กด ${e.spin > 0 ? "↓" : "↑"} ${e.shot ? "ต่อจากคำสั่งท่า" : "ค้างตอนตี"} · ` : ""), alt = e.ss ? ` · ถ้าสปินไม่ออก ${e.alt.danger ? "ตกน้ำ/OB" : e.alt.hole ? "ลงหลุม" : `ห่างหลุม ${e.alt.left.toFixed(0)}y`}` : "";
    return `${e.plain ? (e.ss ? "สปิน" : "") + "ช็อตธรรมดา (ไม่พบลายพิเศษที่ง่ายกว่า) · " : ""}${key}${what}ลงหลุม · เล็งคลาดได้ ±${(w / 2).toFixed(w < 0.04 ? 3 : 2)}° (${e.last ? "ยากที่สุด" + (e.plain ? "" : " · ไม่พบลายที่ง่ายกว่านี้") : w < 0.04 ? "ยากมาก" : w < 0.1 ? "ยาก" : w < 0.2 ? "ปานกลาง" : "ง่าย"})${alt}${Z.more}`;
  }
  const where = p => [Math.abs(p.far) >= 0.5 ? (p.far > 0 ? "เลยธง " : "ก่อนธง ") + Math.abs(p.far).toFixed(0) + "y" : "", Math.abs(p.right) >= 0.5 ? (p.right > 0 ? "ขวา " : "ซ้าย ") + Math.abs(p.right).toFixed(0) + "y" : ""].filter(Boolean).join(" ") || "ที่ธง";
  // ช่องที่ลงหลุมกว้างกี่องศา (width จาก style.js): แคบมาก = เตือน
  const slack = Z => !Z.width ? "" : Z.width < NARROW ? ` · ช่องแคบมาก เล็งคลาดเกิน ${(Z.width / 2).toFixed(3)}° ก็ไม่ลง` : ` · เล็งคลาดได้ ±${(Z.width / 2).toFixed(2)}°`, tight = Z => Z.width > 0 && Z.width < NARROW;
  // Cobra: บางระยะไม่มีแรงที่ตกตรงธง
  const cobraGap = (R, shot) => shot !== 3 || R.into !== false ? "" : `ระยะนี้ไม่มีแรงที่ Cobra ตกตรงธง ใกล้สุดตก${R.miss > 0 ? "เลย" : "ก่อน"}ธง ${Math.abs(R.miss).toFixed(1)}y`;
  const lost = k => k === "water" ? "ตกน้ำ" : "ออก OB", gap = Z => Z.danger ? lost(Z.kind) : Z.hole ? "ลงหลุม" : "หยุดห่างหลุม " + Z.left.toFixed(1) + "y";
  function rollLine(S) {
    if (S.lead) { const [t, bad] = rollLine({ ...S, lead: "" }); return [S.lead + (t && " · " + t), bad]; }
    if (G.turn && !putt() && !S.R && S.note) return [S.note, false];
    if (!G.turn || putt() || !S.R) return ["", false];
    const Z = S.Z;
    if (S.note) return [S.note, true];
    if (!Z) return ["", false];
    if (Z.trick) return [trickLine(Z), Z.trick.width < 0.04];
    if (Z.style) {
      const land = (Z.before >= 0 ? "ตกก่อนธง " : "ตกเลยธง ") + Math.abs(Z.before).toFixed(1) + "y", tip = Z.tip && !Z.set ? " · Spin แนะนำ " + spinText(Z.tip.spin) : "";
      if (Z.style === 1) return [`${land} ${Z.hole ? "แล้วไหลลงหลุม" : `ไหล ${Z.run.toFixed(1)}y ${gap(Z)}`}${slack(Z)}${tip}`, Z.danger || tight(Z)];
      return [`${Z.set ? `ตั้ง ${spinText(Z.spin)} ก่อนตี · ` : ""}กด ${Z.spin > 0 ? "↓" : "↑"} ค้างตอนตี · ${land} ${Z.rush ? "สปินแรงเกินไป ลูกอาจกระโดดข้ามหลุม" : Z.early ? "ผ่านหลุมก่อนสปินออก อาจไม่ลง" : Z.hole ? "สปินพาลงหลุม" : gap(Z)}${slack(Z)} · ถ้าสปินไม่ออก ${gap(Z.alt)}${tip}`, Z.set || Z.danger || Z.early || tight(Z)];
    }
    if (PGRoll.gone(Z.kind)) return ["กลิ้งแล้วอาจ" + lost(Z.kind), true];
    return ["กลิ้งต่อราว " + Z.roll.toFixed(0) + "y หยุด" + where(Z.end) + (Z.hole ? " (ตกตรงหลุม มีโอกาสลง)" : ""), false];
  }
  // ยังไม่รู้ตำแหน่งลูกแน่ชัด: ใช้จุดที่ตรงที่สุด · จุดอื่นที่เป็นไปได้ให้คำตอบต่างจนไม่ลงหลุม = เตือน
  let nearKey = "", nearR = null;
  function nearPutt(list) {
    const k = JSON.stringify([G.dist, G.hgt, G.scale, list.map(S => S.ball)]);
    if (k !== nearKey) {
      nearKey = k;
      const A = list.map(S => ({ miss: S.miss, ...E.putt(G.dist, G.hgt, 0, G.scale, PGRoll.green(S)) })).filter(R => R.ok), a = A[0];
      nearR = a ? { ...a, unsure: A.some(b => b.miss < a.miss + 1 && (Math.abs(b.side - a.side) > 0.12 || Math.abs(b.pct / a.pct - 1) > 0.15)) } : null;
    }
    return nearR;
  }
  // ค้นหาจบแล้วไม่มีลายพิเศษเลย: ช็อตธรรมดาด้วยไม้ที่ถือ (Dunk และปล่อยไหลที่ลงหลุม) สลับด้วยปุ่มเลือกลาย ไม่ต้องเปลี่ยนโหมด (ผู้ใช้ขอ 2026-12-30)
  function ordinary(I, A, check) {
    const list = [], D = I.shot === 3 ? cobra(I) : calc("dunk", I, null), B = styled(I, 1);
    if (D.ok && D.pct <= 1) list.push({ R: D, Z: rolling(I, D), name: STYLE[0] });
    if (B.R && B.R.pct <= 1 && B.Z.hole) list.push({ ...B, name: STYLE[1] });
    if (!list.length) return { ...A, warn: pwrWarn(I) || (D.ok ? D.pct > 1 : D.overMax) && reach(I) || "" };
    const i = other % list.length, S = list[i];
    return { ...S, i, n: list.length, lead: `ไม่พบลายพิเศษ ใช้ช็อตธรรมดาแทน (${S.name})`, warn: I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : pwrWarn(I) || S.name === STYLE[0] && cobraGap(S.R, I.shot) || check };
  }
  function result() {
    if (!G.game) return { wait: "รอเข้าหลุม" };
    if (!G.turn) return { wait: "รอตาของคุณ" };
    if (G.dist === null || G.hgt === null) return { wait: "อ่านระยะจากเกมไม่ได้" };
    const noBrk = !own.brk && !slope(), noPct = !putt() && !own.ground && !pct();
    if ((noBrk || noPct) && lie && !gaveUp()) return { wait: "กำลังอ่านพื้น" };
    const check = noBrk && noPct ? "อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี" : noPct ? trying() ? `กำลังอ่านพื้น (%) ใช้ ${n1(ground())}% ไปก่อน` : "อ่านพื้น (%) ไม่ได้ ตรวจก่อนตี" : noBrk ? "อ่าน Break ไม่ได้ ตรวจก่อนตี" : "";
    if (putt()) {
      const C = !own.brk && under() ? course.state : null;
      if (C && C !== greenOf) { greenOf = C; green = PGRoll.green(C); }
      let R = C ? calc("putt", G.dist, G.hgt, brk(), G.scale, green, wet, C.ball) : !own.brk && course && course.state && course.state.spots ? nearPutt(course.state.spots) : null; // ความลาดทุกจุดตามแนวพัตต์
      if (!R || !R.ok) R = calc("putt", G.dist, G.hgt, brk(), G.scale, undefined, wet);
      if (!R.ok) return { wait: "คำนวณพัตต์นี้ไม่ได้" };
      if (C && lieMap.pct < 100) R = { ...R, pct: R.pct * 100 / lieMap.pct, yards: R.yards * 100 / lieMap.pct }; // พัตต์นอกกรีน
      const up = R.pct > 1 && [20, 30, 40].find(s => s > R.range && R.pct * E.PUTT_V[R.range] ** 2 <= E.PUTT_V[s] ** 2);
      if (up) return { over: true, warn: `PT ${R.range}y แรงไม่พอ เปลี่ยนเป็น PT ${up}y` };
      return { R, warn: R.pct > 1 ? "แรงไม่พอ ตีเต็มก็ไม่ถึงหลุม" : check || (R.map ? R.unsure ? "ยังไม่แน่ใจตำแหน่งลูก ทิศอาจคลาด" : "" : G.dist > 8 && !own.brk ? "ไม่รู้ความลาดตลอดทาง ทิศอาจคลาดมาก" : "") };
    }
    if (G.ws === null) return { wait: G.arrow === null && V && performance.now() - V.at < 9000 ? "กำลังอ่านลม" : "อ่านลมจากเกมไม่ได้" };
    const I = inputs();
    if (I.club < 0) return { wait: "อ่านไม้จากเกมไม่ได้" };
    if (G.ws > 0 && wind === null) return { wait: G.arrow === null ? V && performance.now() - V.at < 9000 ? "กำลังอ่านลม" : aimed(performance.now()) === null ? "เล็งตรงธงสักครู่ เพื่ออ่านลม" : "อ่านทิศลมจากเกมไม่ได้" : since ? "กำลังอ่านลม" : "เล็งตรงธง แล้วกดอ่านค่าใหม่" };
    let R, Z, note = "", over = false;
    instead = false;
    if (style === TRICK) {
      const A = tricky(I);
      instead = !!A.none;
      if (instead) return ordinary(I, A, check);
      other = 0; finder.stop();
      if (!A.R) return A;
      const need = checks(A.Z.trick, I);
      return { ...A, need, warn: [A.Z.sorry, need.length ? "" : pwrWarn(I) || check].filter(Boolean).join(" · ") };
    }
    if (style) {
      const A = styled(I);
      if (A.wait) return { wait: A.wait };
      ({ R, Z, over, note } = A);
    } else finder.stop();
    if (!R && !over) {
      R = I.shot === 3 ? cobra(I) : calc("dunk", I, null); over = R.ok ? R.pct > 1 : R.overMax;
      if (!over && !R.ok) return { wait: "ใกล้เกินไปสำหรับไม้นี้" };
    }
    if (over) return { over: true, note, warn: pwrWarn(I) || reach(I) };
    if (!Z) Z = rolling(I, R);
    const C = course && course.state, gusty = C && !I.zone && (C.gusty || C.hole && C.hole.zones) ? "หลุมนี้มีลมพิเศษ ตัวเลขยังไม่ได้คิดรวม" : "";
    return { R, Z, note, warn: I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : pwrWarn(I) || gusty || cobraGap(R, I.shot) || check };
  }
  // แผนที่: ผู้เล่นเลือกไฟล์เอง เก็บไว้ในเครื่อง (IndexedDB ของหน้านี้) ไม่ส่งออก หรือสคริปต์โหลดจากเว็บของโปรแกรม · ไม่มีไฟล์ = แผงทำงานเหมือนเดิม
  let course = null, mapNote = "", mapJob = 0;
  const store = (mode, f) => new Promise((ok, no) => {
    const o = indexedDB.open(KEY, 1);
    o.onupgradeneeded = () => o.result.createObjectStore("map");
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction("map", mode), q = f(t.objectStore("map")); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
  });
  // full = ไฟล์รุ่นที่มีสิ่งปลูกสร้าง (rev 3)
  // objects() ของหลุม = ก้อนสิ่งปลูกสร้าง โหลดเมื่อใช้ลายพิเศษเท่านั้น
  const useMap = (from, idx) => { const map = { ...from, load: async e => Object.assign(await from.load(e), { objects: async () => from.objects ? from.objects(e) : null, known: () => PGZones.of(PGZoneData(), e.model, e.hole) }) }; course = PGCourse.track(map, idx, () => draw()); course.old = !(map.rev > 1); course.full = map.rev > 2; course.rain(wet); mapNote = ""; };
  // หน้าเกมห้ามโหลดจากเว็บอื่น มีแต่ตัวจัดการสคริปต์ที่โหลดไฟล์แผนที่จากเว็บของโปรแกรมได้ (บุ๊กมาร์กต้องเลือกไฟล์เอง)
  // <web>
  const gm = typeof GM !== "undefined" && GM.xmlHttpRequest ? o => GM.xmlHttpRequest(o) : typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null;
  const canLoad = !!gm && !!PGMapWeb;
  // ขอไฟล์เล็กทีละไฟล์: แอป Userscripts ส่งไฟล์ใหญ่ผ่านข้อความไม่ไหว · พลาดลองใหม่อีก 2 ครั้ง
  const request = (path, type) => new Promise((ok, no) => {
    const late = setTimeout(() => no(Error("หมดเวลา")), 30000), bad = () => { clearTimeout(late); no(Error("โหลดไม่สำเร็จ")); };
    const r = gm({ method: "GET", url: PGMapWeb + path, responseType: type, anonymous: true, timeout: 30000, onload: e => { if (e.status !== 200 || !e.response) return bad(); clearTimeout(late); ok(e.response); }, onerror: bad, ontimeout: bad, onabort: bad });
    if (r && r.catch) r.catch(bad);
  });
  async function download(path, type) {
    for (let i = 0; ; i++) try { return await request(path, type); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 1000 + 2000 * i)); }
  }
  // ไฟล์หลุมเป็น base64: ตัวจัดการสคริปต์บางตัวส่งไฟล์ไบนารีมาผิดรูป แต่ส่งข้อความได้ทุกตัว
  const unpack = t => new Blob([Uint8Array.from(atob(t.trim()), c => c.charCodeAt(0))]);
  // </web>
  const notes = () => {
    const job = ++mapJob, say = t => { if (job === mapJob) { mapNote = t; draw(); } };
    return [job, say, t => { say(t); setTimeout(() => { if (mapNote === t) say(""); }, 8000); }]; // ข้อความชั่วคราว ไม่บังผลของแผนที่
  };
  // แผนที่จากเว็บ: โหลดสารบัญก่อน แล้วโหลดพื้นเฉพาะหลุมที่เล่น
  // <web>
  async function webMap() {
    const [job, say, fail] = notes();
    say("กำลังโหลดแผนที่");
    try {
      const m = JSON.parse(await download("index.json?" + Date.now().toString(36), "text"));
      if (job !== mapJob) return;
      cfg.noMap = false; save();
      useMap({ rev: 3, holes: m.holes, load: async e => PGMap.load(unpack(await download(`holes/${m.holes.indexOf(e)}.txt?${m.tag}`, "text"))), objects: async e => PGMap.unzip(unpack(await download(`holes/${m.holes.indexOf(e)}.obj.txt?${m.tag}`, "text"))) }, m.pairs);
      draw();
      try { await store("readwrite", t => t.delete("file")); } catch (e) { /* ไม่มีไฟล์เก่า */ } // ไฟล์ที่เคยเลือกเองเก่ากว่า ไม่ต้องใช้แล้ว
    } catch (e) { fail("โหลดแผนที่จากเว็บไม่ได้ ลองใหม่หรือเลือกไฟล์เอง"); }
  }
  // </web>
  async function pickMap(file) {
    const [job, say, fail] = notes();
    say("กำลังเปิดแผนที่");
    try {
      const buf = await file.arrayBuffer(), map = await PGMap.open(new Blob([buf]));
      const idx = await PGCourse.index(map, p => say("กำลังเตรียมแผนที่ " + Math.round(p * 100) + "%"));
      if (job !== mapJob) return;
      cfg.noMap = false; save();
      useMap(map, idx);
      try { await store("readwrite", t => t.put({ v: 1, buf, idx }, "file")); } catch (e) { fail("จำไฟล์ไว้ไม่ได้ ครั้งหน้าต้องเลือกใหม่"); }
    } catch (e) { fail("เปิดไฟล์แผนที่ไม่ได้ ต้องเป็นไฟล์ .pgmap"); }
    draw();
  }
  async function savedMap() {
    const job = mapJob;
    try {
      const m = await store("readonly", t => t.get("file"));
      if (m && m.v === 1 && !(m.tag && canLoad)) { // tag = รุ่นก่อนโหลดจากเว็บทั้งไฟล์ ไม่ใช้แล้ว
        const map = await PGMap.open(new Blob([m.buf]));
        if (job === mapJob) { useMap(map, m.idx); draw(); }
        if (map.rev > 2 || !canLoad || job !== mapJob || !host.isConnected) return;
        return webMap(); // ไฟล์รุ่นเก่า: ใช้ไปก่อนระหว่างโหลดรุ่นใหม่จากเว็บ โหลดไม่ได้ก็ยังมีใช้
      }
      if (m) await store("readwrite", t => t.delete("file"));
    } catch (e) { /* เปิดไฟล์ที่จำไว้ไม่ได้ โหลดหรือเลือกใหม่ */ }
    if (canLoad && !cfg.noMap && job === mapJob && host.isConnected) webMap();
  }
  async function dropMap() {
    mapJob++; course = null; mapNote = ""; cfg.noMap = true; save(); // ลบแล้วไม่โหลดกลับเอง
    try { await store("readwrite", t => t.delete("file")); } catch (e) { mapNote = "ลบไฟล์ที่จำไว้ไม่ได้"; }
    draw();
  }
  const GROUND = { green: "กรีน", fairway: "แฟร์เวย์", tee: "แท่นที", rough: "รัฟ", highRough: "รัฟหนา", tallGrass: "รัฟหนา", iceRough: "รัฟหิมะ", snowRough: "รัฟหิมะ", bunker: "บังเกอร์", sand: "ทราย", water: "น้ำ", outOfBounds: "OB", ice: "น้ำแข็ง", heavyIce: "น้ำแข็ง", road: "ถนน", rock: "หิน", cliff: "หน้าผา" };
  let landKey = "", landed = null;
  // บรรทัดแผนที่: [ข้อความ, เตือนหรือไม่, ตัวเลือกหลุม]
  function mapLine(S) {
    if (mapNote) return [mapNote, false];
    if (!course || !G.turn) return ["", false];
    const C = course.state;
    if (!C) return ["แผนที่: ยังไม่รู้หลุม จะรู้เองบนแท่นทีหลุมถัดไป", false];
    if (C.options) return ["อยู่หลุมไหน", false, C.options.map(o => o.name)];
    if (C.error) return [`เปิดแผนที่ ${C.name} ไม่ได้ (${C.error})`, false, ["ลองใหม่"]];
    if (C.loading || putt()) return [C.name + (S.R && S.R.map ? " · คิดความลาดทั้งแนวพัตต์" : ""), false];
    if (C.find) return [C.name + " · รอช็อตถัดไปเพื่อหาตำแหน่งลูก", false];
    if (C.lost || !under()) return [C.name + (wind === null && G.ws > 0 ? "" : " · ไม่ทราบตำแหน่งลูก"), false];
    const far = !!S.over;
    let name = C.name + (course.old ? " · แผนที่เก่า เลือกไฟล์ใหม่" : "");
    if (C.hole.zones) name += " · คิดลมพิเศษแล้ว";
    if (!far && !S.R || S.Z && S.Z.trick) return [name, course.old];
    const I = inputs(), off = far ? aimOff() : 0, k = JSON.stringify([C.name, C.ball, C.phi, I, off, far, style, S.Z && S.Z.phi, S.R && S.R.pct]);
    if (k !== landKey) { landKey = k; landed = PGCourse.land(S.Z && S.Z.style ? { ...C, phi: S.Z.phi } : C, far ? E.fullPath(I, off) : S.R.path, I.shot, !far, far ? undefined : S.R.low, far ? undefined : S.R.land && S.R.land.rise); }
    const L = landed, on = GROUND[L.kind] || "พื้นอื่น", risky = /^(water|outOfBounds|bunker|sand|cliff)$/.test(L.kind);
    if (far) return [`${name} · ตีเต็มตามที่เล็ง ตก${on} ${L.carry.toFixed(0)}y เหลือ ${L.left.toFixed(0)}y`, risky];
    return L.short ? [`${name} · ${L.crash ? "Cobra ชนเนิน" : "ชนพื้น"}ก่อนถึงธง ${L.left.toFixed(0)}y (${on})`, true] : [`${name} · ตก${on}`, risky];
  }
  let aimAt = null, barAt = null, wayAt = null, trickOn = 0; // wayAt = เส้นวิถีของลายพิเศษที่ดูอยู่
  const n1 = v => String(Math.round(v * 10) / 10);
  function draw() {
    const S = result(), R = S.R;
    aimAt = R && R.pct <= 1 ? R.deg : null; // ตีไม่ถึง = ไม่มีเป้า
    const side = R && Math.abs(R.deg) >= 0.005, pw = R && PGReader.step(R.pct); // แรงที่เลือกบนหลอดได้จริง
    barAt = R && R.pct <= 1 ? pw : null;
    trickOn = R && S.Z && S.Z.trick ? S.Z.trick.full : 0; // ระยะเต็มของไม้ที่ลายนี้ใช้
    wayAt = trickOn && !cfg.noWay ? S.Z.trick.way : null;
    const full = R && G.rng !== null && Math.abs(G.rng * R.pct / R.yards - 1) < 0.01 ? G.rng : R && R.yards / R.pct;
    const view = {
      ps: G.ps && !putt() ? G.ps + " PS" : "", k: G.club || "", pw: R ? (full * pw).toFixed(1) + "y" : S.over ? "ไม่ถึง" : "", d: !R ? "–" : side ? (R.deg < 0 ? "ซ้าย " : "ขวา ") + Math.abs(R.deg).toFixed(2) + "°" : "ตรงธง",
      l: putt() ? "กรีน" : n1(ground()) + "%", x: S.wait || "", w: [G.held ? `เกมเปลี่ยนไม้เป็น ${G.held} ก่อนตี: เปลี่ยนกลับเป็น ${G.club}` : "", S.warn].filter(Boolean).join(" · "), ck: S.need || [], r: [], f: {}
    };
    if (G.turn) {
      if (G.dist !== null) view.r.push("ระยะ " + G.dist.toFixed(2) + "y");
      if (G.hgt !== null) view.r.push("สูง " + G.hgt.toFixed(2) + "m");
      if (G.ws !== null && !putt()) view.r.push("ลม " + n1(G.ws) + "m" + (wind === null ? "" : " " + (Math.round(wind) % 360 + 360) % 360 + "°") + (G.core ? " จากเกม" : ""));
      if (G.club && G.scale) view.r.push("ไม้ " + G.club + " " + G.scale + "y"); // ไม้กับ PS อยู่บนแถบแล้ว
      if (wet) view.r.push("ฝนตก");
      if (!putt()) {
        if (G.spin !== null) view.r.push("Spin " + n1(G.spin));
        if (G.curve !== null) view.r.push(curveText(-G.curve));
        if (G.shot !== null) view.r.push("ท่า " + SHOT[G.shot]);
        if (knowPwr() && E.CLUBS.some(c => c.type && c.name === G.club)) view.r.push("Power " + man.pwr);
        if (G.rng !== null) view.r.push("ระยะไม้ " + n1(G.rng) + "y");
      }
      if (R) view.r.push("แรง " + (pw * 100).toFixed(1) + "%");
      if (R) view.r.push("จุดเล็ง " + Math.abs(R.pb).toFixed(2) + " PB");
    }
    const known = G.dist !== null && E.CLUBS.some(c => c.name === G.club);
    for (const [k, , , , , when] of F) view.f[k] = !when(G) || !G.game && !BODY.includes(k) || k === "rng" && !known ? null : k === "rng" ? n1(E.rangeOf(inputs())) : k === "shot" ? SHOT[man.shot] : k === "ps" ? ["ไม่ใช้", "1 PS", "2 PS", "ไอเทม"][man.ps] : k === "ground" ? n1(ground()) : k === "brk" ? n1(brk()) : k === "mast" ? cfg.mast ? "พก" : "ไม่พก" : BODY.includes(k) ? cfg[k] === undefined ? "ยังไม่ตั้ง" : cfg[k] + "" : n1(man[k]);
    const from = (mine, v) => mine || !v ? "" : v.map ? "จากแผนที่" : "อ่านจากเกม";
    view.auto = { ground: from(own.ground, pct()), brk: from(own.brk, slope()), pwr: knowPwr() ? "" : "ยังไม่รู้ ถือ 1W สักครู่" };
    [view.q, view.qb] = rollLine(S); view.nx = S.Z && S.Z.trick ? `${S.Z.i + 1}/${S.Z.n} ▸` : S.n > 1 ? `${S.i + 1}/${S.n} ▸` : ""; view.st = putt() ? "" : STYLE[style];
    [view.g, view.bad, view.c] = mapLine(S); view.map = !!course; view.web = canLoad && !(course && course.full); view.aim = !cfg.noAim; view.bar = !cfg.noBar; view.way = !cfg.noWay; view.old = !!course && !course.full; view.wet = wet;
    const s = JSON.stringify(view);
    if (s === drawn) return;
    drawn = s;
    P.classList.toggle("n", !!view.x);
    $(".c1").textContent = view.ps; // เห็นทันทีว่าแผงรู้ว่าเปิด Power Shot กี่ช่อง
    $(".k").textContent = view.k; $(".l").textContent = view.l; $(".pw").textContent = view.pw; $(".x").textContent = view.x; $(".w").textContent = view.w;
    const make = (tag, t, c) => Object.assign(document.createElement(tag), { textContent: t, className: c || "" });
    { const [, way, deg] = /^(ซ้าย |ขวา )?(.*)$/.exec(view.d); $(".sr").textContent = way || ""; $(".v").textContent = deg; $(".d svg").style.display = way ? "" : "none"; $(".d svg").classList.toggle("lf", way === "ซ้าย "); }
    $(".ck").replaceChildren(...view.ck.map(([t, ok]) => { const e = make("span", t, ok ? "ok" : "no"); e.setAttribute("aria-label", t + (ok ? " ตั้งแล้ว" : " ยังไม่ได้ตั้ง")); return e; }));
    $(".r").replaceChildren(...view.r.map(t => { const i = t.indexOf(" ") + 1, e = make("span", t.slice(0, i)); e.append(i ? make("b", t.slice(i)) : t); return e; }));
    $(".g").textContent = view.g; $(".g").classList.toggle("bad", view.bad);
    $(".c").style.display = view.c ? "flex" : ""; $(".c").replaceChildren(...(view.c || []).map((t, i) => { const b = Object.assign(document.createElement("button"), { textContent: t }); b.dataset.a = "hole"; b.dataset.i = i; return b; }));
    $(".q").replaceChildren(...view.q.split(/(\([^()]{1,12}\))/).map((t, i) => i % 2 ? make("span", t) : t)); $(".q").classList.toggle("bad", view.qb);
    $(".nx").textContent = view.nx; $(".t").classList.toggle("on", !!view.nx);
    $(".st").textContent = view.st;
    $(".rn").classList.toggle("on", view.wet); $(".rn").setAttribute("aria-pressed", view.wet);
    for (const k of ["aim", "bar", "way", "mast"]) { const on = k === "mast" ? !!cfg.mast : view[k], e = $(`[data-a="${k}"]`); e.classList.toggle("on", on); e.setAttribute("aria-pressed", on); if (k !== "mast") e.firstChild.textContent = on ? "เปิด" : "ปิด"; }
    $(".h").textContent = !view.map ? "ยังไม่มีแผนที่ ใส่แล้วแผงจะบอกจุดตกและหาลายพิเศษได้" : view.old ? "แผนที่รุ่นเก่า ใส่รุ่นใหม่เพื่อหาลายพิเศษ" : "ใส่แผนที่แล้ว";
    $('[data-a="web"]').style.display = view.web ? "" : "none";
    $('[data-a="map"]').textContent = view.map ? "เปลี่ยนไฟล์แผนที่" : "เลือกไฟล์แผนที่"; $('[data-a="unmap"]').style.display = view.map ? "" : "none";
    for (const k in view.auto) $(`[data-f="${k}"] small`).textContent = view.auto[k];
    $('[data-f="pwr"] small').className = "ask";
    for (const k in view.f) { const e = $(`[data-f="${k}"]`); e.style.display = view.f[k] === null ? "none" : ""; e.querySelector("output").textContent = view.f[k] ?? ""; }
    const lack = F.some(([k]) => group(k) === "own" && view.f[k] !== null);
    $('[data-t="own"]').style.display = lack ? "" : "none";
    if (!lack && tab === "own") turnTo("shot");
    fit();
  }
  // มุมสูง: จิ้มพื้นแล้วเกมหันเล็งให้และเปลี่ยนเป็นไม้สั้นที่สุดที่ถึงจุดนั้น (ระยะมาตรฐาน Power 15 ไม่คิดโบนัสและ Power Shot)
  const STOCK = E.CLUBS.map((c, i) => ({ name: c.name, r: E.rangeOf({ club: i, distance: 999, ps: 0, pwr: 15, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } }) })).sort((a, b) => a.r - b.r);
  const tapZone = name => { const i = STOCK.findIndex(c => c.name === name); return i < 0 ? null : [i ? STOCK[i - 1].r : 0, i < STOCK.length - 1 ? STOCK[i].r : 1 / 0]; };
  // ไม้เปลี่ยนพร้อมทิศเล็งในมุมสูง = เปลี่ยนเพราะจิ้ม: คิดด้วยไม้เดิมต่อ วงเป้าและตัวเลขจึงอยู่ที่เดิม แล้วบอกให้เปลี่ยนไม้กลับ (ผู้ใช้ขอ 2026-12-29)
  // ไล่ไม้เข้าหาไม้เดิม = กำลังเปลี่ยนกลับ · ไล่ออกห่าง = ตั้งใจใช้ไม้อื่น ใช้ไม้ที่ถือ · ลายพิเศษมีไม้ของตัวเองอยู่แล้ว
  let held = null, swap = null, flip = null; // held = รอบก่อน, swap = { club, rng, ps } ของไม้เดิม, flip = ไม้เพิ่งเปลี่ยนแต่ยังไม่เห็นหัน รอดูอีกรอบ
  function watchTap() {
    const off = offOf(G), was = held, at = n => E.CLUBS.findIndex(c => c.name === n);
    if (!G.turn || putt() || style === TRICK && !instead || was && was.dist !== G.dist) { held = swap = flip = null; return; }
    if (at(G.club) < 0 || off === null) return;
    const spun = !!was && Math.abs(turned(was.off, off)) > 2 * G.half + 0.001;
    held = { club: G.club, dist: G.dist, off, ps: G.ps, spun, rng: steady ? G.rng : was && was.club === G.club ? was.rng : null }; // ชื่อไม้มาก่อนระยะไม้ จึงจำเฉพาะคู่ที่อ่านตรงกันสองรอบ
    const tap = old => { const v = PGReader.sight(); if (!v || !v.aerial) return false; const k = swap || old; swap = k.club === G.club ? null : { club: k.club, rng: k.rng, ps: k.ps }; return true; };
    if (was && was.club !== G.club) {
      flip = null;
      if (!((spun || was.spun) && tap(was))) {
        flip = was;
        if (swap) { const far = n => Math.abs(at(n) - at(swap.club)); if (!far(G.club) || far(G.club) >= far(was.club)) swap = null; }
      }
    } else if (flip) { if (spun) tap(flip); flip = null; }
    if (!swap) return;
    if (steady && G.rng !== null && (swap.ps !== G.ps || swap.rng === null)) { // เปิดหรือปิด Power Shot ตอนถือไม้ที่เกมเปลี่ยนให้
      const base = club => E.rangeOf({ club, distance: G.dist, ps: G.ps || 0, pwr: man.pwr, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } });
      swap.rng = G.rng - base(at(G.club)) + base(at(swap.club)); swap.ps = G.ps;
    }
    G.held = G.club; G.club = swap.club; G.rng = swap.rng;
  }
  function tick() {
    const now = performance.now();
    G = PGReader.read(); reads++;
    { const k = [G.club, G.rng, G.ps].join(); steady = k === pair; pair = k; }
    // ธงพ้นกล้อง (เปลี่ยนมุมมอง หรือหันไปทางอื่น) เกมซ่อนหมุดธง แต่ยังเป็นตาเรา: ใช้ค่าของช็อตเดิมต่อ
    if (!G.turn && G.mine && onTurn && G.dist === lastDist) G.turn = true;
    onTurn = G.turn;
    if (G.turn && G.dist !== null && G.dist !== lastDist) { // ช็อตใหม่: พื้นกับ Break ของลูกเดิมใช้ต่อไม่ได้
      man.ground = 100; man.brk = 0; own = {}; wind = known = null; calmDown(now); lie = { at: now, side: [], fwd: [], votes: {}, pct: null, miss: 0, next: 0, off: null }; since = first ? 0 : now; lastDist = G.dist;
      if (style === TRICK) leaveTrick();
    }
    if (style !== TRICK) { if (!G.turn) usual = style; }
    else if (G.turn) away = 0; else if (!away) away = now; else if (now - away > 2000) leaveTrick(); // ตีไปแล้วหรือหมดตา
    if (G.game) first = false;
    const T = trips[trips.length - 1]; // ข้อความตอนลูกหยุดของทุกคนในห้อง: เก็บไว้หาช็อตของเราตอนถึงตา
    if (G.trip !== null && G.left !== null && !(T && T[0] === G.trip && T[1] === G.left)) trips = [...trips, [G.trip, G.left]].slice(-20);
    if (G.spin !== null) spinSeen = Math.max(spinSeen, Math.round(Math.abs(G.spin)));
    G.core = G.turn && G.dist !== null ? PGHole.read(G.dist) : null;
    if (G.core) G.ws = G.core.ws; else if (G.calm) G.ws = 1; else if (G.ws === null && V && V.dist === G.dist) G.ws = V.ws;
    if (G.core && G.aim === null && Number.isFinite(G.core.aim)) G.aim = G.core.aim;
    if (G.turn) { learnBody(); learnPwr(); windNow(now); watchLie(now); watchTap(); if (course && G.dist !== null && G.hgt !== null) course.update({ at: G.core && G.core.at || null, dist: G.dist, hgt: G.hgt, wind, tol, ws: G.ws || 0, putt: putt(), course: G.course, no: G.hole, lie: lie && lie.side.length > 4 && (putt() || lie.pct !== null) ? { ...dial(), pct: putt() ? null : lie.pct } : null, tilt: lie && lie.side.length > 4 ? dial() : null, trips: trips.filter(t => Math.abs(t[1] - G.dist) < 0.011).map(t => t[0]) }); }
    exactWind();
    draw();
  }
  function step(k, d) {
    const [, , size, lo, hi] = F.find(f => f[0] === k);
    if (k === "ground" || k === "brk") { man[k] = k === "ground" ? ground() : brk(); own[k] = true; }
    if (BODY.includes(k)) { // กดครั้งแรก = เริ่มจากค่าที่เคยเห็น
      cfg[k] = cfg[k] === undefined ? k === "smax" && spinSeen || Math.max(0, d) : Math.min(hi, Math.max(lo, cfg[k] + d));
      trickAt = performance.now(); save(); draw(); return; // กดค้างอยู่ รอให้หยุดก่อนค่อยค้นหา
    }
    if (k === "pwr") cfg.mine = true;
    if (k === "rng") man.ring = Math.round((man.ring + d) * 10) / 10;
    else man[k] = Math.min(hi, Math.max(lo, Math.round((man[k] + d * size) * 10) / 10));
    save(); draw();
  }

  // ใสเฉพาะพื้นหลัง ตัวหนังสือกับปุ่มยังทึบให้อ่านได้ (ผู้ใช้ขอ 2027-01-01)
  function clear(d) {
    cfg.see = Math.min(80, Math.max(0, (+cfg.see || 0) + d));
    P.style.setProperty("--a", 0.95 * (1 - cfg.see / 100)); P.classList.toggle("see", cfg.see > 0); $(".se").textContent = cfg.see + "%";
  }
  clear(0);
  // ขนาดแผง 50–150% · จอแคบขยายได้เท่าที่แถบบนยังแสดงครบ
  const zoomOf = () => Math.min(Math.max(1, Math.floor((innerWidth - 16) / 34) / 10), Math.min(1.5, Math.max(0.5, +cfg.size || 1)));
  // วางได้เฉพาะครึ่งบน เพื่อไม่ให้ทับหลอดแรง: เกมฟังการแตะจากทั้งหน้าและช่วยดูดไปหาปุ่มเกมที่อยู่ใกล้ แตะแผงตรงนั้นจึงอาจกลายเป็นการกดปุ่มเกม
  // (อ่านจากโค้ดเกม 2026-12-31 ยังไม่ได้ยืนยันในเกมจริง) · ตอนกาง fit() ย่อและเลื่อนแผงให้พ้นหลอดแรงแทนการให้เลื่อนดู
  function place(x, y) {
    const z = zoomOf();
    host.style.setProperty("--s", z); $(".z").textContent = Math.round(z * 100) + "%";
    const w = P.offsetWidth * z, cs = getComputedStyle(probe), l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, t = parseFloat(cs.paddingTop) || 0;
    cfg.x = Math.min(innerWidth - w - r - 8, Math.max(l + 8, x ?? (innerWidth - w) / 2));
    cfg.y = Math.min(innerHeight / 2 - 54 * z, Math.max(t + 8, y ?? 0));
    lip = t + 8; size = z; fit();
  }
  // กางแผง: ต้องเห็นครบทั้งแท็บและไม่ลงไปถึงหลอดแรงของเกม จึงเลื่อนขึ้นแล้วค่อยย่อ · ย่อจนเล็กเกินกดให้ซ่อนบรรทัดแผนที่กับคำอธิบายช็อตก่อน · ไม่แก้ตำแหน่งกับขนาดที่ผู้เล่นตั้ง
  let lip = 8, size = 1;
  function fit() {
    let y = cfg.y, k = 1;
    const bar = $(".s"); // ตัวเลขยาวหรือฟอนต์ของเครื่องกว้าง: ย่อแรงกับองศาให้พอดีแถบ
    for (let f = 100; bar.style.setProperty("--k", f / 100), bar.scrollWidth > bar.clientWidth && f > 60; f -= 4);
    P.classList.remove("few"); $(".m").style.maxHeight = "";
    if (cfg.open) {
      const s = PGReader.spot(0.5), room = (s && s.y0 > innerHeight / 2 ? s.y0 : innerHeight) - 8 - lip, need = () => room / (P.offsetHeight * size);
      if (need() < 0.85) P.classList.add("few");
      k = Math.min(1, need());
      if (k * size < 0.7) { k = Math.min(1, 0.7 / size); $(".m").style.maxHeight = Math.max(96, room / (k * size) - (P.offsetHeight - $(".m").offsetHeight)) + "px"; } // จอเตี้ยมากจนย่อไม่ไหวแล้ว จึงยอมให้เลื่อน
      y = Math.max(lip, Math.min(y, lip + room - P.offsetHeight * size * k));
    }
    host.style.transform = `translate(${cfg.x + P.offsetWidth * size * (1 - k) / 2}px,${y}px) scale(${size * k})`;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)";
  root.appendChild(probe);
  const open = v => { cfg.open = v; P.classList.toggle("o", v); $(".s i").textContent = v ? "▴" : "▾"; fit(); save(); };

  let drag = null, hold = 0;
  const stop = () => { clearTimeout(hold); hold = 0; };
  $(".s").addEventListener("pointerdown", e => { if (e.target.closest("button")) return; drag = { id: e.pointerId, dx: e.clientX - cfg.x, dy: e.clientY - cfg.y, x: e.clientX, y: e.clientY, moved: false }; try { $(".s").setPointerCapture(e.pointerId); } catch (_) { /* ลากต่อได้ */ } });
  $(".s").addEventListener("pointermove", e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (drag.moved) place(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  $(".s").addEventListener("pointerup", () => { if (drag && !drag.moved) open(!cfg.open); else save(); drag = null; });
  $(".s").addEventListener("pointercancel", () => { drag = null; });
  root.addEventListener("mousedown", e => e.preventDefault()); // ไม่รับโฟกัส: Space เป็นปุ่มตีของเกม
  root.addEventListener("contextmenu", e => e.preventDefault());
  root.addEventListener("pointerdown", e => {
    const b = e.target.closest("[data-k]");
    if (!b || e.button) return;
    const go = () => step(b.dataset.k, +b.dataset.d), rep = () => { go(); hold = setTimeout(rep, 80); };
    go(); stop(); hold = setTimeout(rep, 400);
  });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) host.addEventListener(n, stop);
  root.addEventListener("click", e => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    if (b.dataset.a === "close") host.remove();
    else if (b.dataset.a === "style") { if (style === TRICK) { leaveTrick(); style = 0; } else if (++style === TRICK) { trickAt = performance.now(); if (cfg.smax === undefined) { turnTo("body"); open(true); } } save(); draw(); }
    else if (b.dataset.a === "next") { const l = tricks.state.list, i = Math.max(0, l.findIndex(e => e.id === pick)); if (l.length) pick = l[(i + 1) % l.length].id; else other++; draw(); }
    else if (b.dataset.a === "rain") { const on = wet && performance.now() - wetNew < 1500 || !wet; mine = playing(); wetNew = 0; setWet(on); if (under() && lie && lie.pct !== null && lie.pct < 100 && rainy(lie.pct) !== on) { lie.pct = null; lie.votes = {}; } draw(); } // % ที่อ่านไว้ขัดกับที่ผู้เล่นบอก = ใช้ค่าจากแผนที่ · เพิ่งตรวจเจอฝนตอนที่กำลังจะกดพอดี = ตั้งใจเปิด
    else if (b.dataset.a === "tab") { turnTo(b.dataset.t); fit(); }
    else if (b.dataset.a === "bar") { cfg.noBar = !cfg.noBar; save(); draw(); }
    else if (b.dataset.a === "mast") { cfg.mast = cfg.mast ? 0 : 1; trickAt = performance.now(); save(); draw(); }
    else if (b.dataset.a === "way") { cfg.noWay = !cfg.noWay; save(); draw(); }
    else if (b.dataset.a === "aim") { cfg.noAim = !cfg.noAim; save(); draw(); }
    else if (b.dataset.a === "see") { clear(10 * b.dataset.d); save(); }
    else if (b.dataset.a === "size") { cfg.size = Math.min(1.5, Math.max(0.5, Math.round(zoomOf() * 10 + +b.dataset.d) / 10)); place(cfg.x, cfg.y); save(); }
    else if (b.dataset.a === "map") $("input").click();
    else if (b.dataset.a === "web") webMap();
    else if (b.dataset.a === "unmap") dropMap();
    else if (b.dataset.a === "hole") { if (course) course.choose(+b.dataset.i); draw(); }
    else if (G) { known = held = swap = flip = null; wind = G.arrow === null ? null : G.arrow - (G.aim || 0); since = 0; calmDown(performance.now()); V.ws = null; if (lie) Object.assign(lie, { at: performance.now(), side: [], fwd: [], votes: {}, pct: null, miss: 0, next: 0 }); own = {}; draw(); }
  });
  $("input").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) pickMap(f); });
  const onSize = () => place(cfg.x, cfg.y);
  document.body.appendChild(host);
  place(cfg.x, cfg.y);
  open(!!cfg.open);
  tick();
  savedMap();
  addEventListener("resize", onSize);
  const mark = PGAim.mount(ID + "-aim"), scale = {};
  // dt = เวลาจากครั้งก่อน (วินาที เกมคิดไม่เกิน 0.1 ต่อเฟรม) ใช้ตามกล้องที่เกมหน่วงไว้ · beat = กล้องนิ่งอยู่แล้วเพิ่งขยับ ให้นับไม่เกินราวเฟรมเดียว
  // จับเวลาด้วยนาฬิกาของเฟรม (document.timeline) ซึ่งเป็นเวลาเดียวกับที่เกมใช้ขยับกล้อง · performance.now() คลาดตามงานในเฟรมนั้น ตอนหันเร็วและซูมใกล้วงจะสั่น
  let seen = 0, beat = 17, frameAt = 0;
  const point = () => {
    const line = document.timeline && document.timeline.currentTime, now = typeof line === "number" ? line : performance.now(), dt = Math.max(0, now - frameAt) / 1000; frameAt = now; seen = performance.now();
    const v = aimAt === null || cfg.noAim && !wayAt || !G.turn ? null : PGReader.sight(); if (v && v.aim === null && G.core && Number.isFinite(G.core.aim)) { const c = PGHole.read(v.dist); if (c && Number.isFinite(c.aim)) v.aim = c.aim; } let off = v && offOf(v);
    if (v) { v.fine = false; v.trick = trickOn; v.tap = v.putt ? null : tapZone(G.club); v.dt = Math.min(dt, 0.1); v.beat = Math.max(34, 2 * beat) / 1000; }
    if (off !== null && v.arrow !== null && known) { // มุมที่เกมเขียนปัดเศษไว้ ตอนซูมใกล้ 0.01 องศากว้างเป็นสิบพิกเซล จึงใช้ลูกศรลมที่ละเอียดกว่า
      const fine = turned(v.arrow, known.at); if (Math.abs(fine - off) <= v.half + 0.003) { off = fine; v.fine = known.zero !== null || known.hi - known.lo < 0.004; }
    }
    const C = v && under() ? course.state : null;
    const at = v && off !== null ? PGAim.spot(v, aimAt, off, scale, C ? { hole: C.hole, ball: C.ball, phi: C.phi } : undefined) : null;
    mark.way(at && wayAt && scale.lens ? PGAim.route(wayAt, scale.lens, v) : null);
    mark.show(cfg.noAim ? null : at);
  };
  // เกมขยับป้ายธง ลูกศรลม หรือเส้นเล็งเมื่อไร วางวงใหม่ทันทีในเฟรมเดียวกัน วงจึงไม่ตามหลังภาพ · กล้องนิ่ง = ไม่ต้องคิด นอกจากเช็คราว 10 ครั้งต่อวินาที
  let watched = [];
  const eye = new MutationObserver(point), look = () => {
    const now = [".pin-mark", ".wind .arrow", ".aim-line", ".x-mark", ".aim-readout"].map(s => document.querySelector(s)).filter(Boolean);
    if (now.length === watched.length && now.every((e, i) => e === watched[i])) return;
    eye.disconnect(); watched = now; for (const e of now) eye.observe(e, { attributes: true, attributeFilter: ["transform", "style", "x1", "y1", "x2", "y2"], childList: e.matches(".aim-readout") }); // เล็งห่างธงมาก ป้ายธงค้างที่ขอบจอ: ดูจากตัวเลขมุมเล็งแทน
  };
  look();
  let last = 0, late = 0;
  // ภาพสะดุดนานแล้วเกมเพิ่งวาดต่อ: รอให้เกมขยับป้ายในเฟรมนี้ก่อน (วงขยับผ่าน eye) ไม่งั้นคิดกล้องจากมุมเก่า
  const idle = () => { late = 0; if (host.isConnected && performance.now() - seen >= 95) point(); };
  (function follow(t = performance.now()) {
    if (!host.isConnected) { eye.disconnect(); mark.remove(); return; }
    if (t > last) beat = Math.min(100, t - last); last = t;
    if (!late && performance.now() - seen >= 95) late = setTimeout(idle, 0);
    requestAnimationFrame(follow);
  })();
  // ขีดบอกแรงบนหลอด: ตามผลคำนวณล่าสุด หลอดย้ายหรือจอเปลี่ยนขนาดก็ตามไป
  const stroke = () => mark.power(barAt === null || cfg.noBar || !G.turn ? null : PGReader.spot(barAt));
  const unwatch = PGReader.watch();
  const timer = setInterval(() => { if (host.isConnected) { look(); tick(); stroke(); } else { eye.disconnect(); mark.remove(); unwatch(); finder.close(); tricks.stop(); scan.close(); clearInterval(timer); stop(); removeEventListener("resize", onSize); } }, 200);
})();
