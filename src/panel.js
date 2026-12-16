/* แผงคำนวณในหน้าเกม: แสดงผลอย่างเดียว ไม่กดปุ่มเกม ไม่ส่งข้อมูลออก */
(() => {
  const ID = "pangya-lite", old = document.getElementById(ID), KEY = "pangya-lite";
  if (old) { old.remove(); return; } // เรียกซ้ำ = ปิด
  const E = PGEngine, SHOT = ["ปกติ", "Tomahawk", "Spike", "Cobra"], SETTLE = 600, LIE_WAIT = 7000;
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* ไม่มีค่าเดิม */ }
  // man = ค่าที่ผู้เล่นกรอก ใช้เมื่อเกมไม่ได้แสดง
  const man = { ground: 100, brk: 0, spin: 0, curve: 0, shot: 0, ps: 0, ring: +cfg.ring || 0, pwr: +cfg.pwr || 15 };
  let G = null, wind = null, since = 0, lastDist = null, first = true, drawn = "", lie = null, own = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ring: man.ring, pwr: man.pwr, x: cfg.x, y: cfg.y, open: cfg.open })); } catch (e) { /* จำไม่ได้ก็ใช้ต่อได้ */ } };

  const host = document.createElement("div");
  host.id = ID;
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
:host{all:initial;position:fixed;z-index:99990;left:0;top:0;touch-action:none;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}
.p{width:min(400px,calc(100vw - 16px));background:#0e3f66f2;color:#fff;border-radius:12px;font:14px/1.4 "Noto Sans Thai",system-ui,sans-serif;box-shadow:0 3px 12px #0006}
.s{display:flex;align-items:center;gap:12px;min-height:50px;padding:4px 4px 4px 14px;cursor:grab}
.s b{font-size:22px;line-height:1.15;white-space:nowrap;font-variant-numeric:tabular-nums}.pw{color:#ffcc29}
.s span{font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}.s i{margin-left:auto;width:40px;text-align:center;font-style:normal;flex:none}
.m{display:none;padding:0 14px 12px;overflow:auto;touch-action:pan-y}.o .m{display:block}
.w{color:#ffd9a8;font-weight:600;padding:0 14px 8px}.w:empty{display:none}
.r{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:13px;font-variant-numeric:tabular-nums}
.f{display:flex;align-items:center;gap:6px;margin-top:6px}.f label{flex:1}.f small{color:#8fe3b4;font-size:12px}.f output{width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
button{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#1f6aa3;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.b{display:flex;gap:8px;margin-top:10px}.b button{flex:1;font-size:14px}
</style><div class="p"><div class="s"><b class="pw"></b><b class="d"></b><span class="x"></span><i>▾</i></div><div class="w"></div>
<div class="m"><div class="r"></div><div class="fs"></div><div class="b"><button data-a="wind">อ่านใหม่ (เล็งตรงธงก่อน)</button><button data-a="close">ปิดแผง</button></div></div></div>`;
  const $ = s => root.querySelector(s), P = $(".p");

  // แถวปรับค่า: [ชื่อ, ป้าย, ขั้น, ต่ำสุด, สูงสุด, แสดงเมื่อ]
  const F = [
    ["ground", "พื้นที่ลูกอยู่ (%)", 1, 1, 100, () => !putt()], ["brk", "Break (+ ขวา)", 0.5, -60, 60, () => true],
    ["rng", "ระยะไม้ที่เกมแสดง (y)", 1, 30, 450, g => !putt() && g.rng === null], ["pwr", "Power รวม", 1, 0, 60, g => !putt() && g.pwr === null],
    ["shot", "ท่าตี", 1, 0, 3, g => !putt() && g.shot === null], ["ps", "Power Shot", 1, 0, 3, g => !putt() && g.ps === null],
    ["spin", "Spin (+ แบ็ก)", 1, -30, 30, g => !putt() && g.spin === null], ["curve", "Curve (+ ขวา)", 1, -30, 30, g => !putt() && g.curve === null]
  ];
  const putt = () => !!G && G.club === "PT";
  $(".fs").innerHTML = F.map(([k, t]) => `<div class="f" data-f="${k}"><label>${t} <small></small></label><button tabindex="-1" data-k="${k}" data-d="-1" aria-label="ลด ${t}">−</button><output></output><button tabindex="-1" data-k="${k}" data-d="1" aria-label="เพิ่ม ${t}">+</button></div>`).join("");

  const val = k => G && G[k] !== null && G[k] !== undefined ? G[k] : man[k];
  // พื้นกับความเอียง: ที่ผู้เล่นปรับเอง > ที่อ่านจากหน้าปัด > ค่าตั้งต้น
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  const ground = () => own.ground || !lie || lie.pct === null ? man.ground : lie.pct;
  const brk = () => own.brk || !lie || !lie.side.length ? man.brk : Math.round(mid(lie.side) / 0.00875 * 10) / 10 + 0;
  const aimOff = () => G.aim !== null ? G.aim : wind !== null && G.arrow !== null ? ((G.arrow - wind + 540) % 360 + 360) % 360 - 180 : 0;
  function watchLie(now) {
    if (!lie || lie.pct !== null && lie.side.length > 8 || now - lie.at < 400 || lie.miss > 40) return;
    const off = aimOff(), still = off === lie.off, r = still && G.dial ? PGLie.read(G.dial) : null;
    lie.off = off;
    if (!still) return;
    if (!r) { lie.miss++; return; }
    // หน้าปัดเอียงตามทิศที่เล็ง แปลงกลับเป็นเทียบแนวไปธง (off + = ซ้าย)
    const a = -off * Math.PI / 180;
    lie.side.push(r.side * Math.cos(a) + r.fwd * Math.sin(a)); lie.fwd.push(r.fwd * Math.cos(a) - r.side * Math.sin(a));
    if (lie.side.length > 15) { lie.side.shift(); lie.fwd.shift(); }
    if (r.pct === null) return;
    lie.votes[r.pct] = (lie.votes[r.pct] || 0) + 1;
    const [x, y] = Object.entries(lie.votes).sort((p, q) => q[1] - p[1]);
    if (x[1] >= 3 && (!y || x[1] > 2 * y[1])) lie.pct = +x[0];
  }
  // อ่านไม่ได้: ไม่มีหน้าปัด หรือรอนานเกินไปแล้ว
  const gaveUp = () => !G.dial || lie.miss > 8 && !lie.side.length || performance.now() - lie.at > LIE_WAIT;
  function inputs() {
    const club = E.CLUBS.findIndex(c => c.name === G.club);
    const I = { club, shot: val("shot"), ps: val("ps"), pwr: val("pwr"), ex: { ring: man.ring, mascot: 0, card: 0, psCard: 0 }, distance: G.dist, height: G.hgt,
      ground: ground(), wind: G.ws, windDeg: -(wind || 0), spin: val("spin"), curve: -val("curve"), slope: -brk(), slopeFwd: own.brk || !lie || !lie.fwd.length ? 0 : mid(lie.fwd) };
    if (G.rng !== null && club >= 0 && !own.rng) { I.ex.ring = 0; I.ex.ring = G.rng - E.rangeOf(I); }
    return I;
  }
  function windNow(now) {
    if (G.arrow === null) return;
    if (G.aim !== null) wind = G.arrow - G.aim; // ลูกศรหมุนตามทิศที่เล็ง
    else if (since && now - since >= SETTLE) { wind = G.arrow; since = 0; } // เริ่มตา: เกมเล็งตรงธงให้
    else if (!since && wind === null && G.facing) wind = G.arrow;
  }
  function result() {
    if (!G.game) return { wait: "รอเข้าหลุม" };
    if (!G.turn) return { wait: "รอตาตี" };
    if (G.dist === null || G.hgt === null) return { wait: "อ่านระยะจากเกมไม่ได้" };
    const noBrk = !own.brk && !(lie && lie.side.length), noPct = !putt() && !own.ground && !(lie && lie.pct !== null);
    if ((noBrk || noPct) && lie && !gaveUp()) return { wait: "กำลังอ่านพื้น" };
    const check = noBrk && noPct ? "อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี" : noPct ? "อ่านพื้น (%) ไม่ได้ ตรวจก่อนตี" : noBrk ? "อ่าน Break ไม่ได้ ตรวจก่อนตี" : "";
    if (putt()) {
      const R = E.putt(G.dist, G.hgt, brk(), G.scale);
      return R.ok ? { R, warn: R.pct > 1 ? "เกิน 100% เพิ่มสเกลพัตเตอร์" : check } : { wait: "คำนวณพัตต์นี้ไม่ได้" };
    }
    if (G.ws === null) return { wait: "อ่านลมจากเกมไม่ได้" };
    const I = inputs();
    if (I.club < 0) return { wait: "อ่านไม้จากเกมไม่ได้" };
    if (G.ws > 0 && wind === null) return { wait: since ? "กำลังอ่านลม" : "เล็งตรงธง แล้วกดอ่านใหม่" };
    const R = E.calculate(I);
    if (!R.ok) return { wait: R.overMax ? "ไม้นี้ตีไม่ถึงธง" : "ใกล้เกินไปสำหรับไม้นี้" };
    return { R, warn: R.pct > 1 ? "เกิน 100% ตีเต็มก็ไม่ถึง" : I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : check };
  }
  const n1 = v => String(Math.round(v * 10) / 10);
  function draw() {
    const S = result(), R = S.R, side = R && Math.abs(R.deg) >= 0.005;
    const view = {
      pw: R ? (R.pct * 100).toFixed(1) + "%" : "–", d: !R ? "" : side ? (R.deg < 0 ? "ซ้าย " : "ขวา ") + Math.abs(R.deg).toFixed(2) + "°" : "ตรงธง",
      x: R ? R.yards.toFixed(1) + "y" + (putt() ? "" : " · พื้น " + ground() + "%") : S.wait, w: S.warn || "", r: [], f: {}
    };
    if (G.turn) {
      if (G.dist !== null) view.r.push("ระยะ " + G.dist.toFixed(2) + "y");
      if (G.hgt !== null) view.r.push("สูง " + G.hgt.toFixed(2) + "m");
      if (G.ws !== null && !putt()) view.r.push("ลม " + n1(G.ws) + "m" + (wind === null ? "" : " " + (Math.round(wind) % 360 + 360) % 360 + "°"));
      if (G.club) view.r.push("ไม้ " + G.club + (G.scale ? " " + G.scale + "y" : ""));
      if (!putt()) {
        if (G.spin !== null) view.r.push("Spin " + n1(G.spin));
        if (G.curve !== null) view.r.push("Curve " + n1(G.curve));
        if (G.shot !== null) view.r.push(SHOT[G.shot]);
        if (G.ps) view.r.push(G.ps + " PS");
        if (G.pwr !== null) view.r.push("Power " + G.pwr);
        if (G.rng !== null) view.r.push("ระยะไม้ " + n1(G.rng) + "y");
      }
      if (R) view.r.push(Math.abs(R.pb).toFixed(2) + " PB");
    }
    const known = G.dist !== null && E.CLUBS.some(c => c.name === G.club);
    for (const [k, , , , , when] of F) view.f[k] = !when(G) || k === "rng" && !known ? null : k === "rng" ? n1(E.rangeOf(inputs())) : k === "shot" ? SHOT[man.shot] : k === "ps" ? ["ไม่ใช้", "1 PS", "2 PS", "ไอเทม"][man.ps] : k === "ground" ? n1(ground()) : k === "brk" ? n1(brk()) : n1(man[k]);
    view.auto = { ground: !own.ground && !!lie && lie.pct !== null, brk: !own.brk && !!lie && lie.side.length > 0 };
    const s = JSON.stringify(view);
    if (s === drawn) return;
    drawn = s;
    $(".pw").textContent = view.pw; $(".d").textContent = view.d; $(".x").textContent = view.x; $(".w").textContent = view.w;
    $(".r").replaceChildren(...view.r.map(t => Object.assign(document.createElement("span"), { textContent: t })));
    for (const k in view.auto) $(`[data-f="${k}"] small`).textContent = view.auto[k] ? "อ่านจากเกม" : "";
    for (const k in view.f) { const e = $(`[data-f="${k}"]`); e.style.display = view.f[k] === null ? "none" : ""; e.querySelector("output").textContent = view.f[k] ?? ""; }
  }
  function tick() {
    const now = performance.now();
    G = PGReader.read();
    if (G.turn && G.dist !== null && G.dist !== lastDist) { // ช็อตใหม่: พื้นกับ Break ของลูกเดิมใช้ต่อไม่ได้
      man.ground = 100; man.brk = 0; own = {}; wind = null; lie = { at: now, side: [], fwd: [], votes: {}, pct: null, miss: 0, off: null }; since = first ? 0 : now; lastDist = G.dist;
    }
    if (G.game) first = false;
    if (G.turn) { windNow(now); watchLie(now); }
    draw();
  }
  function step(k, d) {
    const [, , size, lo, hi] = F.find(f => f[0] === k);
    if (k === "ground" || k === "brk") { man[k] = k === "ground" ? ground() : brk(); own[k] = true; }
    if (k === "rng") man.ring = Math.round((man.ring + d) * 10) / 10;
    else man[k] = Math.min(hi, Math.max(lo, Math.round((man[k] + d * size) * 10) / 10));
    save(); draw();
  }

  // วางได้เฉพาะครึ่งบน: เกมดักการแตะทั้งหน้า แผงที่ทับแถบแรงจะกลายเป็นการกดปุ่มเกม
  function place(x, y) {
    const w = P.offsetWidth, cs = getComputedStyle(probe), l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, t = parseFloat(cs.paddingTop) || 0;
    cfg.x = Math.min(innerWidth - w - r - 8, Math.max(l + 8, x ?? (innerWidth - w) / 2));
    cfg.y = Math.min(innerHeight / 2 - 54, Math.max(t + 8, y ?? 0));
    host.style.transform = `translate(${cfg.x}px,${cfg.y}px)`;
    $(".m").style.maxHeight = Math.max(96, innerHeight * 0.64 - cfg.y - 52) + "px"; // เว้นแถบแรงด้านล่างของเกม
  }
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)";
  root.appendChild(probe);
  const open = v => { cfg.open = v; P.classList.toggle("o", v); $(".s i").textContent = v ? "▴" : "▾"; save(); };

  let drag = null, hold = 0;
  const stop = () => { clearTimeout(hold); hold = 0; };
  $(".s").addEventListener("pointerdown", e => { drag = { id: e.pointerId, dx: e.clientX - cfg.x, dy: e.clientY - cfg.y, x: e.clientX, y: e.clientY, moved: false }; try { $(".s").setPointerCapture(e.pointerId); } catch (_) { /* ลากต่อได้ */ } });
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
    else if (G && G.arrow !== null) { wind = G.arrow - (G.aim || 0); since = 0; if (lie) Object.assign(lie, { at: performance.now(), side: [], fwd: [], votes: {}, pct: null, miss: 0 }); own = {}; draw(); }
  });
  const onSize = () => place(cfg.x, cfg.y);
  document.body.appendChild(host);
  place(cfg.x, cfg.y);
  open(!!cfg.open);
  tick();
  addEventListener("resize", onSize);
  const timer = setInterval(() => { if (host.isConnected) tick(); else { clearInterval(timer); stop(); removeEventListener("resize", onSize); } }, 200);
})();
