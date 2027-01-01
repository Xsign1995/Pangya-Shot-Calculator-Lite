// หน้าปัดจำลองหมุนตัวเลขเหมือนเกม · lie = ความเอียงเทียบแนวไปธง, aim = มุมที่หันไป (องศา, + = ซ้าย)
// game.html?hud = เกมรุ่น 2026-12-29: หน้าเว็บมีแต่ค่าลมเก่าค้าง (มุมเป็น rad) ค่าจริงวาดบน canvas · ข้อทดสอบเดิมตั้งลมที่ #air, #airs แทน .wind
// game.html?core = เหมือน ?hud แต่มีตัวหน้าสนามจำลอง (assets/hole-view-sim.js) และหน้าปัดวาดความเร็วลมผิดไว้ (9m): แผงต้องใช้ลมจาก holeWind
window.coreWind = /[?&]core/.test(location.search); window.hudWind = coreWind || /[?&]hud/.test(location.search);
if (coreWind) document.head.appendChild(Object.assign(document.createElement("script"), { type: "module", src: "assets/hole-view-sim.js" }));
if (hudWind) {
  document.querySelector(".shot-hud").classList.add("original"); document.querySelector(".wind .arrow").style.transform = "rotate(-2.2rad)"; document.querySelector(".wind .speed").textContent = "9m";
  document.querySelector(".wind-slot").insertAdjacentHTML("beforeend", '<span class="wind-1m" hidden>Wind 1m</span>');
  document.body.insertAdjacentHTML("beforeend", '<i id="air" style="transform:rotate(60deg)"></i><i id="airs" hidden>5m</i>');
}
window.game = { side: 0.035, fwd: 0.02, pct: 95, aim: 0, show: true, spin: 0 };
{
  const cv = document.querySelector(".original-hud"), c = cv.getContext("2d");
  const frame = () => {
    const r = game.dpr || Math.min(3, devicePixelRatio || 1), w = innerWidth, h = innerHeight, k = Math.min(h / 480, w / 700) * r;
    cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    const a = -game.aim * Math.PI / 180;
    game.spin -= 0.0314 * (game.speed || 3); // เกมหมุน 0.63 เรเดียน/วินาที ทดสอบเร็วกว่า 3 เท่าให้จบไว
    if (game.show) drawDial(c, k, 58 * k, cv.height - 58 * k, { side: game.side * Math.cos(a) - game.fwd * Math.sin(a), fwd: game.fwd * Math.cos(a) + game.side * Math.sin(a), pct: game.pct, paint: game.paint, spin: game.spin, font: "DialDigits" });
    if (hudWind) { const q = s => document.querySelector(s), l = q(".aim-line"); drawWind(c, k, cv.width - 50 * k, cv.height - 57 * k, { deg: parseFloat(/-?[\d.]+/.exec(q("#air").style.transform)[0]) + (game.lag || 0), ws: coreWind ? 9 : parseFloat(q("#airs").textContent), roll: performance.now() / 1000 * 4.3, top: l.style.display !== "none", font: "DialDigits", color: game.windColor, calm: game.calm }); }
  };
  // แนบฟอนต์ไปด้วย (Comic Relief, OFL): มือถือไม่มี Comic Sans ตัวเลขจึงเพี้ยนจนแผงอ่านไม่ออก
  const face = new FontFace("DialDigits", "url(digits.woff2)"); document.fonts.add(face);
  face.load().catch(() => { window.noFont = true; }).then(() => { frame(); setInterval(frame, 50); });
  // กล้องแบบเกม (หลา): right = เล็งไปทางขวาของธงกี่องศา · high = { along, height } มุมสูง · คืนตำแหน่งบนจอของจุดที่ไกล D ในทิศ deg จากธง
  window.look = (right = 0, high = null, reach = 205) => {
    const q = s => document.querySelector(s), W = innerWidth, H = innerHeight, D = parseFloat(q(".pin-distance").textContent), dz = parseFloat(q(".pin-height").textContent) * 1.094, f = H / (1.5 * Math.tan(27.5 * Math.PI / 180));
    const P = (d, deg, z) => {
      const a = (deg - right) * Math.PI / 180, u = d * Math.cos(a), w = d * Math.sin(a);
      if (!high) return { x: W / 2 + f * w / (u + 6.25), y: H / 2 - f * (z - 1.5625) / (u + 6.25) };
      const A = u - high.along, n = Math.hypot(1, 0.12), v = z - dz, e = (0.12 * A + 1.0144 * high.height - v) / n;
      return { x: W / 2 + f * w / e, y: H / 2 - f * (A + 0.12 * v) / n / e };
    };
    const pin = P(D, 0, dz), x = P(reach, right, dz + (high && high.bump || 0)), o = P(0, right, 0), put = (s, m) => q(s).setAttribute("transform", `translate(${m.x} ${m.y})`), line = q(".aim-line"), mark = q(".landing-mark");
    put(".pin-mark", high ? pin : { x: Math.min(W - 48, Math.max(48, pin.x)), y: 0.03 * H + 38 });
    for (const s of [".aim-line", ".x-mark"]) q(s).style.display = high ? "" : "none";
    if (high) { put(".x-mark", x); q(".x-label").textContent = reach.toFixed(2) + "y"; for (const [k, v] of Object.entries({ x1: o.x, y1: Math.min(H + 64, o.y), x2: x.x, y2: Math.max(-64, x.y) })) line.setAttribute(k, v); }
    mark.hidden = !!high; mark.style.top = x.y + "px"; q(".landing-label").textContent = reach + "y";
    return (deg, d = D) => P(d, deg, dz);
  };
  look();
}
// แผนที่สมมติ 1 หลุม (ไม่ใช่ข้อมูลเกม): พื้นราบ รัฟ แฟร์เวย์ กรีน น้ำ · ธงอยู่ +z จากแท่นที 152.40y · เกมกลับเครื่องหมาย z จึงหันไป +z แล้ว +x อยู่ขวา · เลย x = -30 ไปทางซ้ายเป็น OB
// extra = ข้อมูลหลุมเพิ่ม เช่น zones · rev = รุ่นไฟล์ (ก่อน 2 ไม่มีลมพิเศษกับฝน ก่อน 3 ไม่มีสิ่งปลูกสร้าง) · รุ่น 3 มีกำแพงไม้กว้าง 60y สูง 30y หลังธง 15y
window.fakeMap = async (extra = {}, rev = 2) => {
  const D = 152.4 * 3.2, H = -3.1 * 3.2 * 1.094, q = 256, V = [], T = [], K = [];
  const quad = (x0, z0, x1, z1, y0, y1, k) => { const n = V.length; V.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]); T.push(n, n + 1, n + 2, n, n + 2, n + 3); K.push(k, k); };
  quad(-400, -100, 400, 20, 0, 0, 0); quad(-400, 20, 400, 340, 0, H, 1); quad(-400, 340, 400, 380, H, H, 2); quad(-400, 380, 400, 900, H, H, 3); quad(40, 420, 80, 440, H + 0.05, H + 0.05, 4); // บังเกอร์ข้างกรีน · กรีนเริ่ม 34y ก่อนธง พอให้ลูกไหลเข้าหา
  const r = v => Math.round(v * q), kinds = ["tee", "fairway", "bunker", "green"].map(k => [k, 0.3, 0.3, 90, 100, 0.8, k === "green" ? 1.13 : 1.8, k === "green" ? 0 : -2]).concat([["bunker", 0.3, 0.3, 75, 85, 0.7, 1.5, -2]]), box = [[-30, 0, -200], [500, 0, -200], [500, 0, 1000], [-30, 0, 1000]];
  let j = JSON.stringify({ q, nv: V.length, nt: K.length, kinds, tees: [[0, 0, 0]], pins: [[0, 0, D]], nodes: [["outline", 0, box]], boxes: [[-400, 330, 400, 380, H + 1]], ...extra });
  j += " ".repeat((4 - j.length % 4) % 4);
  const nums = []; let p;
  for (let a = 0; a < 3; a++) { p = 0; for (const v of V) { nums.push(r(v[a]) - p); p = r(v[a]); } }
  p = 0; for (const i of T) { nums.push(i - p); p = i; }
  const raw = new Blob([new Uint32Array([j.length]), j, new Int32Array(nums), new Uint8Array(K)]);
  const gz = await new Response(raw.stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  window.fakeHole = btoa(String.fromCharCode(...new Uint8Array(gz)));
  let j2 = JSON.stringify({ mats: [["hardWood", 0.55, 0, 4]], models: [[1, 4, [[0, 2]]]], el: [[0, 0, 0, 0]] }); j2 += " ".repeat((4 - j2.length % 4) % 4);
  const ints = new Int32Array([-96, 192, 0, -192, 0, 0, 96, 0, 0, 0, 0, 0, 0, 1, 1, -2, 2, 1]), b = new Uint8Array(ints.buffer), planes = new Uint8Array(b.length).map((_, i) => b[(i % ints.length) * 4 + Math.floor(i / ints.length)]);
  const solid = await new Response(new Blob([new Uint32Array([j2.length]), j2, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, H - 1, D + 48]), planes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer(), n = rev > 2 ? solid.byteLength : 0;
  window.fakeWall = btoa(String.fromCharCode(...new Uint8Array(solid)));
  const head = new TextEncoder().encode(JSON.stringify({ format: 1, rev, holes: [{ round: "t", hole: 7, model: "t", courses: ["TEE COURSE"], par: 3, ...(n && { obj: 0, objLen: n }), off: n, len: gz.byteLength }] }));
  return new File(["PGM1", new Uint32Array([head.length]), head, ...(n ? [solid] : []), gz], "x.pgmap");
};
window.runTests = async () => {
  // การดึงพิกเซลจากจอเกมในเธรดของเกมทำให้ FPS ตก (v2.11.5) แผงต้องตัดภาพส่งไปอ่านในเธรดแยกเท่านั้น
  const CP = CanvasRenderingContext2D.prototype, draw0 = CP.drawImage; let touched = 0;
  CP.drawImage = function (c, ...a) { if (c.className === "original-hud") touched++; return draw0.call(this, c, ...a); };
  const q = s => document.querySelector(hudWind ? { ".wind .arrow": "#air", ".wind .speed": "#airs" }[s] || s : s), out = window.progress = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const t = s => q("#pangya-lite").shadowRoot.querySelector(s).textContent;
  const ui = () => t(".x") ? t(".x") : [t(".k"), t(".pw"), t(".d"), t(".l"), t(".w")].join("|"), row = k => q("#pangya-lite").shadowRoot.querySelector(`[data-f="${k}"]`), num = k => +row(k).querySelector("output").textContent;
  const press = (k, d) => { const b = row(k).querySelector(`[data-d="${d}"]`); for (const n of ["pointerdown", "pointerup"]) b.dispatchEvent(new PointerEvent(n, { bubbles: true, composed: true })); };
  const is = (name, got, want) => out.push({ name, pass: want instanceof RegExp ? want.test(got) : typeof want === "function" ? want(got) : got === want, got });
  const set = async (f, ms = 450) => { f(); await wait(ms); };
  const ready = async () => { for (let i = 0; i < 40 && /กำลังอ่าน/.test(ui()); i++) await wait(200); await wait(1800); await until(() => !/ไปก่อน/.test(t(".w"))); }; // เครื่องหนักอ่าน % ช้ากว่า 8 วินาทีได้
  const until = async f => { for (let i = 0; i < 75 && !f(); i++) await wait(200); };
  const near = (a, b) => x => Math.abs(x - a) <= b;
  const nums = s => s.match(/[\d.]+/g).map(Number), close = (a, b) => nums(a).slice(0, 3).every((x, i) => Math.abs(x - nums(b)[i]) <= 0.3);
  const bar0 = () => q("#pangya-lite").shadowRoot.querySelector(".s"), toggle = () => { for (const n of ["pointerdown", "pointerup"]) bar0().dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 1, clientX: 400, clientY: 20 })); };
  const stroke0 = () => { const p = q("#pangya-lite-aim").shadowRoot.querySelector(".p"); return p.style.display === "none" ? innerHeight : +/, ([-\d.]+)px\)/.exec(p.style.transform)[1]; }; // ขอบบนของหลอดแรง
  const todo = () => [...q("#pangya-lite").shadowRoot.querySelectorAll(".ck .no")].map(e => e.textContent).join(" · "), did = () => [...q("#pangya-lite").shadowRoot.querySelectorAll(".ck .ok")].map(e => e.textContent).join(" · ");
  await ready(); await until(() => !/กำลังอ่านพื้น/.test(ui())); const own = t(".w"), shown = row("pwr").style.display, askPwr = row("pwr").querySelector("small").textContent; press("pwr", 1); await wait(200); await until(() => !/ไปก่อน/.test(t(".w")));
  is("ยังไม่รู้ Power รวม บอกในช่องกรอกว่าต้องทำอะไร", askPwr, "ยังไม่รู้ ถือ 1W สักครู่"); is("ยังไม่รู้ Power รวม เตือนตอนถือเหล็ก และให้กรอกเองได้", [own, shown, t(".w")].join("|"), /^ยังไม่รู้ Power รวม.*\|\|$/);
  const weak = parseFloat(t(".pw")), hold = (c, m) => set(() => { q("#club").setAttribute("label", c); q("#bar").setAttribute("max", m); }, 700);
  await hold("1W", 289); await hold("2I", 205); is("Power รวมจากระยะไม้ wood กับเหล็ก (title ของเกมบอกแค่ 15)", t(".r"), /Power 32/); is("Power มากขึ้น เหล็กใช้แรงน้อยลง", weak - parseFloat(t(".pw")), v => v > 1 && v < 12);
  const base = ui();
  is("อ่านครบและคำนวณได้", base, /^2I\|\d+\.\dy\|(ซ้าย|ขวา) \d\.\d\d°\|95%\|$/);
  is("Break จากหน้าปัด", num("brk"), near(4, 0.3));
  if (coreWind) {
    const S = window.sim, blow = () => /ลม \S+ \S+( จากเกม)?/.exec(t(".r"))?.[0], see = async v => { await until(() => blow() === v); return blow(); }, air = d => { q(".wind .arrow").style.transform = `rotate(${d}deg)`; };
    is("holeWind: ใช้ลมจากเกม ไม่ใช่เลขบนหน้าปัด", blow(), "ลม 5m 60° จากเกม");
    is("holeWind: คืนฟังก์ชันเดิมให้เกมแล้ว", S.view.updateAimReadout === S.own, true); is("holeWind: เกมยังวาดต่อ", S.frames > 10, true);
    game.lag = 40; await wait(2500); is("holeWind: หน้าปัดเพี้ยน ทิศไม่เปลี่ยน", blow(), "ลม 5m 60° จากเกม"); game.lag = 0;
    S.luck.wind1m = true; is("holeWind: โชคลม 1m", await see("ลม 1m 60° จากเกม"), "ลม 1m 60° จากเกม"); S.luck = {};
    S.luck.earcuff = true; is("holeWind: โชคลมหันเข้าธง", await see("ลม 5m 0° จากเกม"), "ลม 5m 0° จากเกม"); S.luck = {}; await see("ลม 5m 60° จากเกม");
    const old = S.view; S.next(); await until(() => S.view.updateAimReadout === S.own && !old.renderer.domElement.isConnected); is("holeWind: หลุมใหม่ จับหน้าสนามใหม่เอง", await see("ลม 5m 60° จากเกม"), "ลม 5m 60° จากเกม");
    S.shift = 30; await wait(1200); is("holeWind: พิกัดลูกไม่ตรงระยะบนจอ = ไม่ใช้", / จากเกม/.test(t(".r")), false); S.shift = 0; await see("ลม 5m 60° จากเกม");
    S.broken = true; is("holeWind: เกมเปลี่ยนโครงสร้าง กลับไปอ่านภาพ", (await until(() => /ลม 9m 60°/.test(t(".r"))), t(".r")), /ลม 9m 60°(?! จากเกม)/); S.broken = false; is("holeWind: กลับมาใช้ได้เอง", await see("ลม 5m 60° จากเกม"), "ลม 5m 60° จากเกม"); await wait(1500);
  }
  if (hudWind && !coreWind) {
    const real = s => document.querySelector(s), air = d => { q(".wind .arrow").style.transform = `rotate(${d}deg)`; }, blow = () => /ลม [^ไSฝ]*/.exec(t(".r"))?.[0], see = async v => { await until(() => blow() === v); return blow(); };
    is("ลมจากภาพ HUD: ไม่ใช้ค่าเก่าที่ค้างในหน้าเว็บ", blow(), "ลม 5m 60°");
    // หันซ้าย 20 องศา กล้องตามช้าแบบเกม: ลมเทียบธงต้องเท่าเดิมตลอด
    const seen = new Set(); q(".aim-readout strong").textContent = "◀ 20.00°"; game.aim = 20; air(80); game.lag = -20; for (let i = 0; i < 50; i++) { await wait(50); game.lag *= 0.8; seen.add(blow()); } game.lag = 0; await wait(1500); seen.add(blow()); is("ลมจากภาพ HUD: กล้องตามช้าตอนหัน ลมไม่เปลี่ยน", [...seen].join(), "ลม 5m 60°");
    q(".aim-readout strong").textContent = "เล็งตรงธง"; game.aim = 0; air(60);
    game.calm = true; real(".wind-1m").hidden = false; await wait(400); is("ลมจากภาพ HUD: ไอเทมลม 1m", blow(), "ลม 1m 60°"); game.calm = false; real(".wind-1m").hidden = true;
    air(-90); is("ลมจากภาพ HUD: ไอเทมหันลม อ่านทิศใหม่เอง", await see("ลม 5m 270°"), "ลม 5m 270°"); air(60); await see("ลม 5m 60°");
    game.windColor = "#4fb3ff"; q(".wind .speed").textContent = "7m"; is("ลมจากภาพ HUD: เลขสีฟ้า", await see("ลม 7m 60°"), "ลม 7m 60°"); game.windColor = undefined; q(".wind .speed").textContent = "5m"; await see("ลม 5m 60°");
    // ภาพ HUD ยังไม่พร้อม: เกมเขียนลงหน้าเว็บเป็น rad (มุมปกติบีบตามกล้องก้ม 70 องศา)
    const a = -30 * Math.PI / 180, was = real(".wind .arrow").style.transform; real(".wind .speed").textContent = "3m"; real(".wind .arrow").style.transform = `rotate(${-Math.atan2(Math.sin(a), Math.cos(a) * Math.sin(70 * Math.PI / 180))}rad)`; real(".shot-hud").classList.remove("original");
    is("ลมจากหน้าเว็บแบบ rad ตอนภาพ HUD ยังไม่พร้อม", await see("ลม 3m 30°"), "ลม 3m 30°"); real(".shot-hud").classList.add("original"); real(".wind .arrow").style.transform = was; real(".wind .speed").textContent = "9m"; await see("ลม 5m 60°"); await wait(1500);
  }
  is("ระยะไม้อ่านเอง", row("rng").style.display + t(".r"), /^none.*ระยะไม้ 205y/);
  const turn = async (a, s) => { await set(() => { game.aim = a; q(".aim-readout strong").textContent = s; q(".wind .arrow").style.transform = `rotate(${60 + a}deg)`; }); };
  await turn(-10, "10.00° ขวา ▶"); is("หันเล็งขวา ผลเท่าเดิม", close(ui(), base), true);
  await turn(10, "10.00° ◀ ซ้าย"); is("หันเล็งซ้าย ผลเท่าเดิม", close(ui(), base), true);
  // เป้าเล็ง: เทียบกับตำแหน่งจริงของทิศที่ต้องเล็งจากกล้องจำลอง
  const aimed = () => { const m = q("#pangya-lite-aim").shadowRoot, g = m.querySelector(".m"), b = [.../translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(g.style.transform) || []]; return { on: g.style.display !== "none", ring: m.querySelector(".ring").style.display !== "none", x: +b[1], y: +b[2], green: g.style.color === "rgb(61, 220, 132)" }; };
  const need = /ซ้าย/.test(t(".d")) ? -parseFloat(t(".d").slice(5)) : parseFloat(t(".d").slice(4)), mid = innerWidth / 2, side = Math.sign(need);
  // มุมสูง: วงอยู่ตรงระยะที่จิ้มแล้วเกมให้ไม้เดิม (2I = 170-180y จึงเป็น 173) ถ้าจุดนั้นอยู่ในจอ ไม่งั้นอยู่ที่ระยะธง
  const goal = at => { const p = at(need, 173), k = 6 * Math.max(9, innerHeight / 72); return q(".x-mark").style.display !== "none" && p.y >= k && p.y <= 0.8 * innerHeight - k / 3 ? p : at(need); };
  // กล้องจำลองกระโดดไปทันที แต่แผงคิดว่ากล้องค่อย ๆ ตามแบบเกม จึงรอให้นิ่ง (0.6 วินาที) ก่อนวัด
  const view = async (right, high) => { const at = look(right, high); await turn(-right, right ? Math.abs(right).toFixed(2) + (right > 0 ? "° ขวา ▶" : "° ◀ ซ้าย") : "เล็งตรงธง"); await wait(high ? 900 : 300); return { ...aimed(), want: goal(at), at }; };
  const hit = (A, d = 2) => [A.on, A.ring, A.green, Math.hypot(A.x - A.want.x, A.y - A.want.y) < d].join();
  let A = await view(0); is("เป้าเล็ง: ยังไม่หัน อยู่บนทิศที่ต้องเล็ง สีเหลือง", hit(A), "true,true,false,true");
  A = await view(-3 * side); is("เป้าเล็ง: หันผิดฝั่ง ยังอยู่บนทิศเดิม", hit(A), "true,true,false,true");
  A = await view(need); is("เป้าเล็ง: หันถูกแล้ว เขียวกลางจอ", [hit(A), Math.abs(A.x - mid) < 1].join(), "true,true,true,true,true");
  const top = { along: 130, height: 130 }, near1 = { along: 150, height: 14 }, ball = { along: 10, height: 30 };
  A = await view(0, top); is("เป้าเล็ง: มุมสูงยังไม่หัน มีวงตรงทิศ", hit(A), "true,true,false,true");
  A = await view(need / 2, near1); is("เป้าเล็ง: มุมสูงซูมใกล้ธง", hit(A, 4), "true,true,false,true");
  // พื้นตรงกากบาทสูงไม่เท่าธง และยังไม่หัน: ต้องจำความสูงจากตอนซูมออกมาใช้ตอนซูมเข้า
  await view(0, { along: 102, height: 347, bump: 6 }); A = await view(0, { ...near1, bump: 6 }); is("เป้าเล็ง: ซูมเข้าดูกรีนที่มีเนิน ยังตรงองศา", hit(A), "true,true,false,true");
  // ซูมใกล้ ทิศลมเป็นเศษองศา มุมเล็งบนจอปัดเหลือ 2 ตำแหน่ง: หันไปมา วงต้องอยู่ที่เดิมเทียบกับธง ไม่ขยับหนี และทับเส้นเมื่อหันถึง
  const tight = { along: 152, height: 4 }, wide1 = q(".wind .arrow").style.transform, spots = [];
  await view(0, { along: 102, height: 347 }); // พื้นเรียบตามเดิม: ให้แผงวัดความสูงใหม่ก่อนซูมเข้า
  for (const d of [0.263, 0.137, -0.263, 0.0437, 0.336, -0.0712]) { const r = need + d, at = look(r, tight); await set(() => { q(".aim-readout strong").textContent = Math.abs(r) < 0.005 ? "เล็งตรงธง" : Math.abs(r).toFixed(2) + (r > 0 ? "° ขวา ▶" : "° ◀ ซ้าย"); q(".wind .arrow").style.transform = `rotate(${60.0552 - r}deg)`; }, 1300); A = aimed(); spots.push(A.x - at(need).x); }
  spots.shift(); // เทสต์เปลี่ยนลมกลางช็อต แผงต้องเห็นมุมแรกก่อนจึงรู้ลมใหม่
  is("เป้าเล็ง: ซูมใกล้แล้วหันทีละนิด วงไม่ขยับหนี", [Math.max(...spots) - Math.min(...spots) < 2, Math.max(...spots.map(Math.abs)) < 4].join() + " " + spots.map(x => x.toFixed(1)), /^true,true/);
  // เหลืออีกนิดเดียว วงต้องยังห่างเส้นตามจริง ไม่ดูดไปทับ (ผู้ใช้แจ้ง 2026-12-23: เล็ง 0.12 ต้องเล็ง 0.14 แต่วงทับเส้น) · องศาบนแผงปัดเศษ จึงเผื่อ 0.006
  { const res = []; for (const d of [0.02, -0.02]) { const r = need + d, at = look(r, tight), per = Math.abs(at(need).x - mid) / 0.02; await set(() => { q(".aim-readout strong").textContent = Math.abs(r).toFixed(2) + (r > 0 ? "° ขวา ▶" : "° ◀ ซ้าย"); q(".wind .arrow").style.transform = `rotate(${60.0552 - r}deg)`; }, 1300); A = aimed(); res.push(A.ring && A.green && Math.abs(A.x - at(need).x) < 0.006 * per + 1); } is("เป้าเล็ง: เหลืออีก 0.02 องศา วงยังไม่ทับเส้น", res.join(), "true,true"); }
  q(".wind .arrow").style.transform = wide1; q(".aim-readout strong").textContent = "เล็งตรงธง"; await wait(600);
  A = await view(0, ball); { const y = A.y; let lo = 1, hi = 152; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; A.at(need, m).y > y ? lo = m : hi = m; } is("เป้าเล็ง: มุมสูงธงหลุดจอ วงยังอยู่บนแนวที่ต้องเล็ง", [A.ring, y < Math.max(innerHeight * 0.1, 37), Math.abs(A.x - A.at(need, lo).x) < 6].join(), "true,true,true"); }
  // กำลังหันในมุมสูง: ตัวเลขมุมเปลี่ยนทันทีแต่กล้องของเกมค่อย ๆ ตาม (สปริง 0.15 วินาที) วงต้องตามกล้อง ในเฟรมเดียวกับที่เกมวาด ไม่ล้ำไปก่อนแล้วเด้งกลับ
  { await view(0, top); let yaw = 0, speed = 0, was = performance.now(); const from = was, off = [];
    while (performance.now() - from < 1600) {
      await new Promise(r => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000), r = need * Math.min(1, (now - from) / 500); was = now;
      const n = 2 / 0.15, x = n * dt, i = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3), a = yaw - r, o = (speed + n * a) * dt; speed = (speed - n * o) * i; yaw = r + (a + o) * i;
      const at = look(yaw, top); q(".aim-readout strong").textContent = Math.abs(r) < 0.005 ? "เล็งตรงธง" : Math.abs(r).toFixed(2) + (r > 0 ? "° ขวา ▶" : "° ◀ ซ้าย"); q(".wind .arrow").style.transform = `rotate(${60 - r}deg)`;
      await Promise.resolve(); const s = aimed(), w = goal(at); off.push(s.ring ? Math.hypot(s.x - w.x, s.y - w.y) : 99);
    }
    is("เป้าเล็ง: กำลังหัน วงอยู่กับที่ ไม่เด้ง", off.length > 25 && Math.max(...off) < 3 || off.length + " เฟรม คลาด " + Math.max(...off).toFixed(1), true); await wait(400); }
  A = await view(need, top); is("เป้าเล็ง: มุมสูงหันถูก เขียวบนเส้นเล็ง", [hit(A), Math.abs(A.x - mid) < 1].join(), "true,true,true,true,true");
  // จิ้มพื้นในมุมสูง: เกมหันและเปลี่ยนไม้พร้อมกัน แผงต้องคิดด้วยไม้เดิมต่อ วงอยู่ที่เดิม และบอกให้เปลี่ยนกลับ · เปลี่ยนไม้เองโดยไม่หัน ใช้ไม้ใหม่
  { const wide = { along: 102, height: 347 }, club = c => q("#club").setAttribute("label", c), says = () => /เกมเปลี่ยนไม้เป็น \S+ ก่อนตี: เปลี่ยนกลับเป็น 2I/.test(t(".w"));
    A = await view(0, wide); is("จิ้มพื้น: วงอยู่ตรงระยะที่จิ้มแล้วได้ไม้เดิม", [hit(A), Math.abs(A.y - A.at(need).y) > 5, says()].join(), "true,true,false,true,true,false");
    const yard = { "3W": 249, "2I": 205, "3I": 195, "4I": 185, "5I": 175 }, bag = async c => { club(c); await wait(60); q("#bar").setAttribute("max", yard[c]); await wait(700); }, nums = () => [t(".k"), t(".pw"), t(".d")].join();
    const tapTo = (c, right) => { const at = look(right, wide); game.aim = -right; q(".aim-readout strong").textContent = right.toFixed(2) + "° ขวา ▶"; q(".wind .arrow").style.transform = `rotate(${60 - right}deg)`; club(c); setTimeout(() => q("#bar").setAttribute("max", yard[c]), 60); return at; }, still = at => { const B = aimed(), w = goal(at); return [B.ring, Math.hypot(B.x - w.x, B.y - w.y) < 2].join(); };
    const max0 = q("#bar").getAttribute("max"); await bag("2I"); const two = nums(); await bag("3I"); const own = says(), three = nums(); await bag("2I");
    const flicker = new Set(), eye = setInterval(() => flicker.add(nums()), 20); let at; await set(() => { at = tapTo("3W", 3); }, 1600); is("จิ้มพื้น: เกมเปลี่ยนไม้ วงกับตัวเลขอยู่ที่เดิม", [says(), nums() === two, still(at)].join(), "true,true,true,true");
    await set(() => { at = tapTo("4I", 4); }, 1600); clearInterval(eye); is("จิ้มพื้นซ้ำแล้วได้อีกไม้ ยังคิดด้วยไม้เดิม ตัวเลขไม่กระพริบ", [says(), nums() === two, still(at), flicker.size].join(), "true,true,true,true,1");
    await bag("3I"); const back = [says(), nums() === two].join(); await bag("2I"); is("จิ้มพื้น: ไล่ไม้กลับ วงไม่ย้าย ถึงไม้เดิมแล้วคำเตือนหาย", [own, three !== two, back, says(), nums() === two].join(), "false,true,true,true,false,true");
    await set(() => { tapTo("4I", 3); }, 1200); await bag("5I"); is("จิ้มพื้น: เลือกไม้อื่นเอง ใช้ไม้นั้น", [says(), t(".k")].join(), "false,5I"); await bag("2I"); q("#bar").setAttribute("max", max0); game.aim = 0; await wait(600); }
  A = await view(-80 * side); is("เป้าเล็ง: อยู่นอกจอ ลูกศรที่ขอบ", [A.ring, (A.x - mid) * side > innerWidth * 0.4].join(), "false,true");
  is("เป้าเล็ง: คลิกทะลุ", getComputedStyle(q("#pangya-lite-aim")).pointerEvents, "none");
  // มือถือมีรอยบาก: เกมเลื่อนเฉพาะ HUD แต่แนวเล็งยังอยู่กลางจอ
  const hud = q(".original-hud"); hud.style.left = "50px"; hud.style.width = "calc(100% - 50px)"; await view(need); A = await view(need); is("เป้าเล็ง: จอมีรอยบาก หันตรงแล้วอยู่กลางจอ", hit(A), "true,true,true,true"); hud.style.left = hud.style.width = ""; await wait(300);
  // แรงที่แสดงต้องเป็นค่าที่เกมแสดงเมื่อชี้เมาส์ที่พิกเซลใดพิกเซลหนึ่งของหลอด
  const bar = () => { const hud = q(".original-hud").getBoundingClientRect(), s = Math.min(hud.height / 480, hud.width / 700), max = +q("#bar").getAttribute("max"), all = new Set(); for (let k = 0; k < innerWidth * devicePixelRatio; k++) { const v = (k / devicePixelRatio - 140 * s) / (360 * s); if (v > 0 && v <= 1) all.add((max * v).toFixed(1) + "y"); } return all; };
  is("แรงที่บอก เลือกบนหลอดได้จริง", bar().has(t(".pw")), true);
  // หลอดในเกมอยู่เหลื่อมหรือถูกย้าย: เมาส์ผ่านหลอดแล้ว แผงต้องใช้ค่าที่เกมให้จริง
  const sweep = async (dx, k, from, to) => {
    const hud = q(".original-hud").getBoundingClientRect(), s = Math.min(hud.height / 480, hud.width / 700), x0 = 140 * s + dx, L = 360 * s * k, d = devicePixelRatio, g = q("#bar"), max = +g.getAttribute("max"), val = x => Math.min(1, Math.max(0.01, (x - x0) / L)), all = new Set();
    const game1 = e => g.setAttribute("target", String(Math.round(val(e.clientX) * max * 1e4) / 1e4));
    addEventListener("pointermove", game1, true);
    for (let i = 0; i <= 12; i++) document.body.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: Math.round((x0 + L * (from + (to - from) * i / 12)) * d) / d, clientY: 5 }));
    removeEventListener("pointermove", game1, true);
    for (let p = 0; p < innerWidth * d; p++) { const v = val(p / d); if (v > 0.01 && v < 1) all.add((max * v).toFixed(1) + "y"); }
    await wait(700); return all.has(t(".pw"));
  };
  const moved = []; for (const a of [[0.46, 1, 0.4, 0.6], [-0.3, 1, 0.5, 0.52], [137.3, 1.2, 0.2, 0.9], [0, 1, 0.3, 0.7]]) moved.push(await sweep(...a));
  is("แรงที่บอก ตรงหลอดที่เหลื่อมหรือย้าย", moved.join(), "true,true,true,true");
  q("#bar").removeAttribute("target"); localStorage.removeItem("pangya-lite-bar");
  { // แผงตั้งค่า: 4 แท็บเรียงแถวเดียว เห็นครบโดยไม่เลื่อน แผงไม่กว้างขึ้น และไม่ทับหลอดแรง
    const B = q("#pangya-lite").shadowRoot, p = B.querySelector(".p"), shut = !p.classList.contains("o"), w0 = p.getBoundingClientRect().width, tab = k => B.querySelector(`[data-t="${k}"][role="tab"]`), seen = e => e.getClientRects().length > 0;
    const top0 = p.getBoundingClientRect().top; if (shut) toggle(); await wait(100);
    is("ตั้งค่า: 4 แท็บ", [...B.querySelectorAll('[role="tab"]')].filter(seen).map(e => e.textContent).join(), "ช็อตนี้,ตัวละคร,หน้าจอ,แผนที่");
    const all = {}; for (const k of ["shot", "body", "view", "map"]) { tab(k).click(); await wait(80); const m = B.querySelector(".m"), b = p.getBoundingClientRect(), v = B.querySelector(".ver");
      all[k] = [...B.querySelectorAll(".m .f label")].filter(seen).map(e => e.firstChild.textContent.trim()).join();
      is(`ตั้งค่า ${k}: เห็นครบ ไม่กว้างขึ้น ไม่ทับหลอดแรง มีเลขเวอร์ชัน`, [m.scrollHeight <= m.clientHeight + 1, m.scrollWidth <= m.clientWidth, b.width <= w0 + 0.5, b.top >= 7, b.bottom <= stroke0(), seen(v) && /^v\d+\.\d+\.\d+$/.test(v.textContent), tab(k).getAttribute("aria-selected")].join(), "true,true,true,true,true,true,true"); }
    is("ตั้งค่า: แต่ละแท็บมีแถวของตัวเอง", Object.values(all).join("|"), "พื้นที่ลูกอยู่ (%),Break (+ ขวา)|Spin สูงสุดของตัวละคร,Curve สูงสุดของตัวละคร,พก Spin Mastery (ลายพิเศษ)|ขนาดแผง,ความใสของแผง,เป้าเล็งบนจอ,ขีดบอกแรง,เส้นวิถีลูก (ลายพิเศษ)|");
    toggle(); await wait(100); is("ตั้งค่า: พับแล้วแผงกลับที่เดิมขนาดเดิม", [Math.abs(p.getBoundingClientRect().top - top0) < 0.6 || !shut, Math.abs(p.getBoundingClientRect().width - w0) < 0.6 || !shut].join(), "true,true"); if (!shut) toggle();
    const arrow = () => B.querySelector(".d svg"), d = t(".d"); is("ลูกศรชี้ทางที่ต้องหัน", [seen(arrow()), arrow().classList.contains("lf"), B.querySelector(".v").textContent].join(), `true,${d[0] === "ซ"},${d.split(" ")[1]}`); }
  q("#pangya-lite").shadowRoot.querySelector('[data-a="aim"]').click(); await wait(300); is("เป้าเล็ง: ซ่อนได้", aimed().on, false); q("#pangya-lite").shadowRoot.querySelector('[data-a="aim"]').click();
  // ขีดบอกแรงบนหลอด: ตรงแรงที่แผงบอก ตามหลอดที่ผู้เล่นย้าย ไม่บังการกด
  const stroke = () => { const p = q("#pangya-lite-aim").shadowRoot.querySelector(".p"), b = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(p.style.transform) || []; return { on: p.style.display !== "none", x: +b[1], y: +b[2], h: p.querySelector("i").offsetHeight, text: p.textContent }; };
  await wait(300); const H0 = q(".original-hud").getBoundingClientRect(), s0 = Math.min(H0.height / 480, H0.width / 700), rate = () => parseFloat(t(".pw")) / +q("#bar").getAttribute("max"), onBar = (m, x0, L, y) => [m.on, Math.abs(m.x - x0 - L * rate()) < 1, Math.abs(m.y - y) < 0.2, m.text === ""].join(); // ไม่มีป้ายตัวเลข: บังเลขหลาของเกม
  is("ขีดบอกแรง: อยู่บนหลอดตรงแรงที่บอก", onBar(stroke(), 140 * s0, 360 * s0, H0.height - 62 * s0), "true,true,true,true");
  is("ขีดบอกแรง: ไม่บังการกด", [getComputedStyle(q("#pangya-lite-aim")).pointerEvents, (document.elementFromPoint(stroke().x, stroke().y + 3) || {}).id === "pangya-lite-aim"].join(), "none,false");
  localStorage.setItem("pangyaweb.layout.v1", JSON.stringify({ v: 1, devices: { "mouse.desktop.landscape": { active: 0, presets: [{ elements: { "hud.bar": { at: { anchor: "tl", dx: 100, dy: 50 }, scale: 1.25 } } }] } } })); await wait(700);
  is("ขีดบอกแรง: ตามหลอดที่ย้ายและขยาย", onBar(stroke(), 100 + 50 * 1.25 * s0, 450 * s0, 50 + 36 * 1.25 * s0), "true,true,true,true");
  localStorage.removeItem("pangyaweb.layout.v1"); await wait(500);
  const barBtn = () => q("#pangya-lite").shadowRoot.querySelector('[data-a="bar"]'); barBtn().click(); await wait(300); is("ขีดบอกแรง: ซ่อนได้ เป้าเล็งยังอยู่", [stroke().on, barBtn().textContent, JSON.parse(localStorage.getItem("pangya-lite")).noBar].join(), "false,ปิด,true"); barBtn().click(); await wait(300); is("ขีดบอกแรง: แสดงใหม่", stroke().on, true);
  { const far = q(".pin-distance").textContent; q(".pin-distance").textContent = "900.00y"; await wait(1200); is("ขีดบอกแรง: ตีไม่ถึงไม่แสดง", stroke().on, false); q(".pin-distance").textContent = far; for (let i = 0; i < 100 && !stroke().on; i++) await wait(100); is("ขีดบอกแรง: กลับมาถึงแสดงใหม่", stroke().on, true); }
  look(); await turn(10, "10.00° ◀ ซ้าย");
  await until(() => t(".l") === "95%"); // ช็อตใหม่เพิ่งเริ่มอ่านพื้น ใช้เวลาได้หลายวินาที ต้องอ่านเสร็จก่อนจึงกดปรับ
  press("ground", -1); await wait(50); is("ปรับพื้นทับได้", ui(), /\|94%\|/);
  { const was = ui(); await set(() => { q(".pin-mark").style.display = "none"; }, 2600); is("ธงพ้นกล้อง ยังเป็นตาเรา ตัวเลขไม่หาย", ui(), was); is("ธงพ้นกล้อง ยังมีเป้า", aimed().on, true); }
  await set(() => { q(".shot-hud").classList.add("waiting"); }); is("หมดตา = ไม่มีตัวเลข", ui(), "รอตาของคุณ"); is("หมดตา = ไม่มีเป้า", aimed().on, false); await set(() => { q(".shot-hud").classList.remove("waiting"); }); is("ยังไม่เห็นธงของตาใหม่ = รอ", ui(), "รอตาของคุณ");
  await set(() => { q(".pin-mark").style.display = ""; }); is("กลับมาตาเดิม ค่าที่ปรับยังอยู่", ui(), /\|94%\|/);
  await set(() => { game.pct = 75; game.side = -0.02; q(".pin-distance").textContent = "120.00y"; }, 300); is("ช็อตใหม่ รออ่าน", ui(), "กำลังอ่านพื้น");
  await ready(); is("ช็อตใหม่ อ่านพื้นใหม่ทั้งที่หันเล็งอยู่", ui(), /\|75%\|/); is("Break เทียบแนวธง", num("brk"), near(-2.3, 0.3));
  await set(() => { game.pct = 95; game.side = 0.035; game.aim = 0; q(".aim-readout").hidden = true; q(".pin-distance").textContent = "152.40y"; q(".wind .arrow").style.transform = "rotate(60deg)"; }, 250);
  is("ไม่มีมุมเล็ง รออ่าน", ui(), /^กำลังอ่าน/);
  await ready(); is("ใช้ลมตอนเริ่มตา", close(ui(), base), true);
  await set(() => { game.aim = 30; q(".wind .arrow").style.transform = "rotate(90deg)"; }); is("หันเล็งภายหลัง ค่าไม่เปลี่ยน", close(ui(), base), true);
  await set(() => { q(".wind .speed").textContent = "?"; }); if (!hudWind) is("อ่านลมไม่ได้", ui(), "อ่านลมจากเกมไม่ได้"); // ภาพอ่านไม่ออกชั่วครู่ ใช้ค่าเดิมของช็อตนี้ต่อ
  if (hudWind) { game.aim = 0; q(".wind .arrow").style.transform = "rotate(60deg)"; await until(() => /ลม 5m 60°/.test(t(".r"))); await wait(3000); } // ธงจำลองไม่ขยับตามที่หัน แผงจึงคิดว่ายังเล็งธงและลมเปลี่ยน
  // Power Shot: เกมบอกจำนวนช่อง แถบบนต้องบอกตาม และแรงต้องเปลี่ยน
  q(".wind .speed").textContent = "5m"; const ps = async n => { await set(() => { q("#gauge").setAttribute("ps", n); q("#bar").setAttribute("max", 205 + n * 10); }); return [t(".c1"), parseFloat(t(".pw"))]; }, P0 = await ps(0), P1 = await ps(1), P2 = await ps(2), back = await ps(0);
  is("แถบบนบอกจำนวนช่อง PS", [P0, P1, P2, back].map(p => p[0]).join(), ",1 PS,2 PS,"); is("PS เปลี่ยนแรง", P0[1] < P1[1] && P1[1] < P2[1] && back[1] === P0[1], true);
  await set(() => { q(".wind .speed").textContent = "5m"; q("#club").setAttribute("label", "SW"); q("#bar").setAttribute("max", "80"); }); is("ไม้ไม่ถึง", ui(), /^SW\|ไม่ถึง\|–\|95%\|SW ตีไม่ถึงธง เปลี่ยนเป็น \d[IW]$/); await until(() => !aimed().on); is("ตีไม่ถึง = ไม่มีเป้า", aimed().on, false);
  await set(() => { q("#club").setAttribute("label", "1W"); q("#bar").setAttribute("max", "240"); q("[data-special=spike]").classList.add("chosen"); }); is("Spike ต้องใช้ PS", ui(), /Spike ต้องใช้ Power Shot$/);
  await set(() => { game.aim = 0; game.pct = 100; game.side = 0.03; q("#club").setAttribute("label", "PT 20y"); q(".pin-distance").textContent = "12.00y"; q(".pin-height").textContent = "0.10 m"; });
  await ready(); is("พัตต์ไกลไม่มีแผนที่ ต้องเตือน", ui(), /^PT\|[\d.]+y\|ซ้าย \d\.\d\d°\|กรีน\|ไม่รู้ความลาดตลอดทาง/); is("พัตต์ซ่อนพื้น", row("ground").style.display, "none"); is("Break พัตต์", num("brk"), near(3.4, 0.3));
  await set(() => { game.show = false; q("#club").setAttribute("label", "2I"); q("#bar").removeAttribute("max"); q("[data-special=spike]").classList.remove("chosen"); q(".pin-distance").textContent = "130.00y"; }, 8500);
  const blind = ui(); await set(() => { game.show = true; game.pct = ""; q("#club").setAttribute("label", "2I"); q("#bar").setAttribute("max", "205"); q(".pin-distance").textContent = "131.00y"; }, 8500);
  is("อ่าน % ยังไม่ได้ ตอบไปก่อนและบอกว่ายังอ่านอยู่", ui(), /^2I\|.*\|100%\|กำลังอ่านพื้น \(%\) ใช้ 100% ไปก่อน$/); game.pct = 85; game.speed = 1; for (let i = 0; i < 2; i++) await until(() => /85%\|$/.test(ui())); /* เลขหมุนรอบละ 10 วินาที แผงอ่านต่อถึง 45 วินาที */ game.speed = 3; is("อ่านได้ทีหลัง แก้ตัวเลขให้เอง", ui(), /\|85%\|$/);
  await set(() => { game.show = false; q("#bar").removeAttribute("max"); q(".pin-distance").textContent = "130.00y"; }, 8500);
  is("ไม่มีหน้าปัด ใช้ค่าตั้งต้นพร้อมเตือน", ui(), /\|100%\|อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี$/); is("ไม่มีหน้าปัด: ผลเดิม", ui() === blind ? "เท่าเดิม" : blind + " ≠ " + ui(), "เท่าเดิม"); is("ไม่มีระยะไม้ ให้กรอกเอง", row("rng").style.display, "");
  { const B = q("#pangya-lite").shadowRoot, tab = B.querySelector('[role="tab"][data-t="own"]'), p = B.querySelector(".p"), was = p.classList.contains("o"); if (!was) toggle(); tab.click(); await wait(100); const seen = [...B.querySelectorAll(".m .f label")].filter(e => e.getClientRects().length).map(e => e.firstChild.textContent.trim()).join();
    is("กรอกเอง: มีแท็บเฉพาะตอนเกมอ่านไม่ได้ และมีแต่ค่าที่อ่านไม่ได้", [tab.getClientRects().length > 0, seen].join("|"), "true|ระยะไม้ที่เกมแสดง (y)");
    q("#bar").setAttribute("max", 205); await wait(700); is("กรอกเอง: อ่านได้แล้ว แท็บหาย กลับไปแท็บช็อตนี้", [tab.getClientRects().length, B.querySelector('[aria-selected="true"]').dataset.t, row("brk").getClientRects().length > 0].join(), "0,shot,true"); q("#bar").removeAttribute("max"); await wait(700); if (!was) toggle(); }
  // แผนที่: ลมในโลก = 90 (ทิศไปธง) + 60 = 150 องศา
  const g = () => t(".g"), box = q("#pangya-lite").shadowRoot, pick = f => { const d = new DataTransfer(), i = box.querySelector("input"); d.items.add(f); i.files = d.files; i.dispatchEvent(new Event("change")); };
  const btn = a => box.querySelector(`[data-a="${a}"]`);
  is("ไม่มีแผนที่ = ไม่มีบรรทัดแผนที่", g(), "");
  await set(() => pick(new File(["abc"], "x.pgmap"))); is("ไฟล์ผิด บอกให้รู้", g(), /เปิดไฟล์แผนที่ไม่ได้/);
  const shot = (dist, hgt, arrow, club, max, side = 0, fwd = 0) => set(() => { game.show = true; game.pct = 100; game.side = side; game.fwd = fwd; game.aim = 0; q(".aim-readout").hidden = false; q(".aim-readout strong").textContent = "เล็งตรงธง"; q(".pin-distance").textContent = dist + "y"; q(".pin-height").textContent = hgt + " m"; q(".wind .arrow").style.transform = `rotate(${arrow}deg)`; q("#club").setAttribute("label", club); q("#bar").setAttribute("max", max); }, 600);
  await shot("152.40", "-3.10", 60, "2I", 205); pick(await fakeMap()); await ready();
  is("รู้หลุมและตกกรีน", g(), "TEE COURSE 7 · ตกกรีน");
  // สไตล์การตี: กรีนจำลองราบ ลูกต้องเลยธง · Dunk ตกที่ธง → ปล่อยไหล ตีเบาลงให้ตกก่อนธง → สปินช็อต
  const rollText = () => box.querySelector(".q").textContent, force = () => parseFloat(t(".pw")), style = async () => { btn("style").click(); await wait(100); await until(() => !/กำลังคำนวณ/.test(t(".x"))); await wait(300); };
  const spinTo = v => set(() => q("#gauge").setAttribute("spin", v / 30), 400).then(() => until(() => !/กำลังคำนวณ/.test(t(".x")))), strip = () => { const s = box.querySelector(".s"), a = btn("style").getBoundingClientRect(), d = s.querySelector(".d").getBoundingClientRect(); return s.scrollWidth <= s.clientWidth && a.left >= d.right && btn("style").scrollWidth <= btn("style").clientWidth; };
  const straight = force(); is("บอกระยะกลิ้ง", rollText(), /^กลิ้งต่อราว \d+y หยุดเลยธง \d+y/); is("เริ่มที่ Dunk ปุ่มอยู่ต่อจากแรงกับองศา และไม่ล้นแถบ", btn("style").textContent + strip(), "Dunktrue"); is("ไม่มีปุ่มเผื่อกลิ้งแล้ว", btn("auto"), null); is("ปุ่มฝนมีปุ่มเดียว อยู่หน้าปุ่มสไตล์", box.querySelectorAll('[data-a="rain"]').length + "" + (btn("rain").nextElementSibling === btn("style")), "1true");
  await style(); const run = force(); is("ปล่อยไหล ตกก่อนธงแล้วไหลลงหลุม", btn("style").textContent + " " + rollText(), /^ปล่อยไหล ตกก่อนธง \d+\.\dy แล้วไหลลงหลุม · (เล็งคลาดได้ ±\d\.\d\d°|ช่องแคบมาก เล็งคลาดเกิน \d\.\d{3}° ก็ไม่ลง)/); is("ปล่อยไหล ตีเบาลง", straight - run, v => v > 2 && v < 30); is("ปุ่มไม่ล้นแถบ (ปล่อยไหล)", strip(), true);
  let again0 = 0; for (let i = 0; i < 30; i++) { const a = i * 0.537; q(".wind .arrow").style.transform = `rotate(${60 + a}deg)`; q(".aim-readout strong").textContent = a ? `◀ ${a.toFixed(2)}°` : "เล็งตรงธง"; game.aim = a; await wait(100); if (/กำลังคำนวณ/.test(t(".x"))) again0++; }
  is("หันเล็ง ไม่คำนวณใหม่", again0, 0); await set(() => { game.aim = 0; q(".aim-readout strong").textContent = "เล็งตรงธง"; q(".wind .arrow").style.transform = "rotate(60deg)"; }); is("หันกลับ ค่าเดิม", force(), run);
  await style(); is("สปินช็อต ยังไม่ตั้ง Spin", btn("style").textContent + " " + t(".x"), "สปินช็อต ตั้ง Spin ในเกมก่อน");
  await spinTo(10); is("สปินช็อต บอกปุ่มที่ต้องกดและผลถ้าสปินไม่ออก", rollText(), /^กด ↓ ค้างตอนตี · ตก(ก่อน|เลย)ธง [\d.]+y (สปินพาลงหลุม · (เล็งคลาดได้ ±\d\.\d\d°|ช่องแคบมาก เล็งคลาดเกิน \d\.\d{3}° ก็ไม่ลง)|หยุดห่างหลุม [\d.]+y) · ถ้าสปินไม่ออก /); is("สปินช็อต มีแรงตี", force() > 50, true); is("ปุ่มไม่ล้นแถบ (สปินช็อต)", strip(), true);
  await spinTo(0); await until(() => /^ตั้ง/.test(rollText())); is("เคยเห็น Spin แล้ว แนะนำค่าที่ต้องตั้ง", rollText(), /^ตั้ง (Back|Top)spin \d+ ก่อนตี · กด [↓↑] ค้าง/);
  await style(); await until(() => /รุ่นเก่า/.test(t(".x"))); is("ลายพิเศษอยู่ในปุ่มเดียวกัน · แผนที่รุ่นเก่าบอกให้เลือกใหม่", btn("style").textContent + " " + t(".x"), "ลายพิเศษ แผนที่รุ่นเก่า เลือกไฟล์ใหม่"); is("ไม่จำลายพิเศษไว้ข้ามครั้ง", JSON.parse(localStorage.getItem("pangya-lite")).style < 3, true);
  await style(); is("วนกลับ Dunk ค่าเดิม", btn("style").textContent + force(), "Dunk" + straight); is("จำสไตล์", JSON.parse(localStorage.getItem("pangya-lite")).style, 0); is("มีแผนที่แล้วยังบอกระยะตี", ui(), /^2I\|\d+\.\dy/);
  await set(() => { q("#club").setAttribute("label", "SW"); q("#bar").setAttribute("max", "80"); }); is("ตีไม่ถึง บอกจุดตก", g(), /^TEE COURSE 7 · ตีเต็มตามที่เล็ง ตกแฟร์เวย์ \d+y เหลือ \d+y$/);
  await set(() => { q("#club").setAttribute("label", "9I"); q("#bar").setAttribute("max", "125"); }); is("ตกน้ำ เตือน", [g(), box.querySelector(".g").classList.contains("bad")].join(), /ตกน้ำ \d+y เหลือ \d+y,true$/);
  // Cobra: บางระยะไม่มีแรงที่ตกตรงธง ไล่ความสูงจนเจอ
  const special = q('[data-special="cobra"]'), ps0 = q("#gauge").getAttribute("ps"), hgt0 = q(".pin-height").textContent, club0 = q("#club").getAttribute("label"), max0 = q("#bar").getAttribute("max"), said = [];
  await set(() => { special.classList.add("chosen"); q("#gauge").setAttribute("ps", "1"); q("#club").setAttribute("label", "1W"); q("#bar").setAttribute("max", "240"); });
  for (let h = -3; h <= 3; h += 0.5) { await set(() => { q(".pin-height").textContent = h.toFixed(2) + " m"; }, 300); said.push(t(".w")); }
  is("Cobra ระยะที่ไม่มีแรงตกตรงธง บอกว่าตกห่างเท่าไร", said.filter(s => /^ระยะนี้ไม่มีแรงที่ Cobra ตกตรงธง ใกล้สุดตก(เลย|ก่อน)ธง \d\.\dy$/.test(s)).length, v => v > 0 && v < said.length);
  await set(() => { special.classList.remove("chosen"); q("#gauge").setAttribute("ps", ps0); q(".pin-height").textContent = hgt0; q("#club").setAttribute("label", club0); q("#bar").setAttribute("max", max0); });
  // ลูกที่ z = 200 เยื้องขวา/ซ้ายไม่มี: ทิศเดิม ลูกศรเดิม
  const z = 200, left = ((152.4 * 3.2 - z) / 3.2).toFixed(2), up = (-3.1 * (1 - (z - 20) / 320)).toFixed(2), tip = Math.sin(Math.atan(3.1 * 3.2 * 1.094 / 320)); // แฟร์เวย์ลาดลงไปทาง +z
  await shot(left, up, 60, "9I", 125, 0, tip); if (hudWind) await until(() => /แผนที่/.test(row("brk").querySelector("small").textContent)); is("รู้ตำแหน่งลูก ใช้ความเอียงจากแผนที่ทันที", row("brk").querySelector("small").textContent + num("brk"), "จากแผนที่0");
  await ready(); is("ช็อตสอง หาตำแหน่งด้วยลม", g(), "TEE COURSE 7 · ตกกรีน");
  // พัตต์บนกรีนที่รู้ตำแหน่ง: ใช้ความฝืดกับความลาดจากแผนที่ (กรีนจำลองฝืด 0.3 มากกว่าค่าปกติ 0.18)
  const flat = v => parseFloat(v), zp = 470, dp = ((152.4 * 3.2 - zp) / 3.2).toFixed(2);
  await set(() => { game.pct = 100; game.side = 0; game.fwd = 0; game.aim = 0; q("#club").setAttribute("label", "PT 20y"); q(".pin-distance").textContent = dp + "y"; q(".pin-height").textContent = "0.00 m"; q(".wind .arrow").style.transform = "rotate(60deg)"; });
  await ready(); is("พัตต์ ใช้แผนที่", g(), "TEE COURSE 7 · คิดความลาดทั้งแนวพัตต์"); const withMap = flat(t(".pw")); press("brk", 1); await wait(200); press("brk", -1); await wait(200);
  is("ปรับ Break เอง = กลับไปใช้ระนาบเดียว", withMap / flat(t(".pw")), v => v > 1.2 && v < 1.9);
  // ไม่มีลม หาตำแหน่งด้วยเข็มทิศไม่ได้: ใช้จุดบนกรีนที่ระยะ ความสูง และความเอียงตรงกัน ต้องได้แรงเท่าตอนรู้ตำแหน่ง
  await set(() => { q(".wind .speed").textContent = "0m"; q(".pin-distance").textContent = (dp - 0.01).toFixed(2) + "y"; }); await ready(); await until(() => /พัตต์$/.test(g()));
  is("พัตต์ตอนไม่มีลม ยังใช้ความลาดจากแผนที่", g() + "|" + (Math.abs(flat(t(".pw")) / withMap - 1) < 0.02), "TEE COURSE 7 · คิดความลาดทั้งแนวพัตต์|true");
  await set(() => { q(".wind .speed").textContent = "5m"; q("#club").setAttribute("label", "PT 10y"); q(".pin-distance").textContent = (+dp + 3).toFixed(2) + "y"; }); await ready(); is("สเกลไม่พอ บอกสเกลที่ต้องใช้", ui(), /^PT\|ไม่ถึง\|.*PT 10y แรงไม่พอ เปลี่ยนเป็น PT (20|30|40)y$/);
  // ลูกอยู่ขวาของแนวทีถึงธง 60 หน่วย: ธงอยู่ค่อนไปทางซ้าย ลูกศรจึงหมุนขวาขึ้น · สลับซ้ายขวา = ได้จุดใน OB
  const dz = 152.4 * 3.2 - z, turn2 = Math.atan2(60, dz) * 180 / Math.PI;
  await shot((Math.hypot(60, dz) / 3.2).toFixed(2), up, 60 + turn2, "9I", 125, tip * Math.sin(turn2 * Math.PI / 180), tip * Math.cos(turn2 * Math.PI / 180)); await ready(); is("ลูกเยื้องขวา ไม่สลับซ้ายขวา", g(), "TEE COURSE 7 · ตกกรีน");
  is("Break จากแผนที่ตามทิศไปธง", row("brk").querySelector("small").textContent + num("brk"), "จากแผนที่" + Math.round(tip * Math.sin(turn2 * Math.PI / 180) / 0.00875 * 10) / 10);
  await shot(left, up, 60.0004, "9I", 125, -0.08, tip); await ready(); await until(() => /ไม่ทราบ/.test(g())); is("หน้าปัดเอียงไม่ตรงแผนที่ เชื่อเกม", row("brk").querySelector("small").textContent + g(), "อ่านจากเกมTEE COURSE 7 · ไม่ทราบตำแหน่งลูก"); is("Break ใช้ค่าจากเกม", num("brk"), near(-9.1, 0.3));
  await shot("80.00", "5.00", 60, "PW", 100); await ready(); is("ความสูงไม่ตรง = ไม่รู้ตำแหน่ง", g(), "TEE COURSE 7 · ไม่ทราบตำแหน่งลูก");
  await shot("400.00", "-3.10", 60, "1W", 240); await ready(); is("ไม่มีไม้ไกลกว่า", ui(), /1W ตีไม่ถึงธง ไม่มีไม้ที่ไกลกว่านี้$/);
  // ขาดอีกนิดเดียว: บอกแบ็กสปินน้อยสุดที่ถึง และตั้งตามนั้นแล้วต้องถึงจริง
  await shot("210.00", "-3.10", 60, "1W", 240); await ready(); const tipSpin = +(/1W ตีไม่ถึงธง ต้องตั้งแบ็กสปิน (\d+) ขึ้นไป$/.exec(ui()) || [])[1], setSpin = v => set(() => q("#gauge").setAttribute("spin", v / 30));
  is("ตีไม่ถึง แนะนำแบ็กสปิน", tipSpin, v => v > 0 && v < 30); await setSpin(tipSpin - 1); is("น้อยกว่าที่แนะนำ ไม่ถึง", t(".pw"), "ไม่ถึง"); await setSpin(tipSpin); is("ตั้งตามที่แนะนำ ถึง", t(".pw"), /^2[34]\d\.\dy$/); await setSpin(0);
  // ฝนตก: % พื้นลงท้ายไม่ใช่ 0 หรือ 5 · อ่านบนแท่นที หาตำแหน่งลูกช็อตสองได้ จำไว้ใช้บนกรีน (กรีนไม่ลด %)
  const rain = () => "ฝนตก: " + (btn("rain").getAttribute("aria-pressed") === "true" ? "ใช่" : "ไม่") + (/ฝนตก/.test(t(".r")) ? "+" : ""), green = async () => { await set(() => { game.pct = 100; game.side = game.fwd = 0; q("#club").setAttribute("label", "PT 20y"); q(".pin-distance").textContent = dp + "y"; q(".pin-height").textContent = "0.00 m"; }); await ready(); return flat(t(".pw")); };
  await shot("152.40", "-3.10", 60, "2I", 205); await ready(); is("พื้นแห้ง", rain(), "ฝนตก: ไม่"); const dryRoll = rollText(), dryPutt = await green();
  await shot("152.40", "-3.10", 60, "2I", 205); await set(() => { game.pct = 98; }); await set(() => q("#club").setAttribute("label", "PT 20y")); await shot("152.40", "-3.10", 60, "2I", 205); game.pct = 98; await ready(); await until(() => /\+/.test(rain())); await ready();
  is("ฝนตก รู้จาก % พื้นบนแท่นที", rain() + g(), "ฝนตก: ใช่+TEE COURSE 7 · ตกกรีน"); is("ฝนตก กลิ้งสั้นลง", [dryRoll, rollText()].map(s => +/ราว (\d+)y/.exec(s)[1]).join(), v => { const [a, b] = v.split(",").map(Number); return b < a; });
  shot(left, up, 60, "9I", 125, 0, tip); game.pct = 98; await wait(700); await ready(); is("ฝนตก ยังหาตำแหน่งลูกได้", g(), "TEE COURSE 7 · ตกกรีน");
  const wetPutt = await green(); is("ฝนตก พัตต์แรงขึ้น และอ่านกรีน 100% แล้วยังจำว่าฝนตก", rain(), "ฝนตก: ใช่+"); is("พัตต์เปียกหารแห้ง", wetPutt / dryPutt, v => v > 1.05 && v < 1.14);
  btn("rain").click(); await wait(300); is("กดปุ่มเปลี่ยนเองได้", rain() + "|" + (flat(t(".pw")) === dryPutt), "ฝนตก: ไม่|true");
  // กดปิดเองแล้ว พื้นยังลงท้าย 8: ต้องปิดอยู่ตลอดหลุมนี้ กดซ้ำเปิดปิดได้ หลุมถัดไปกลับมาตรวจเอง
  const wetShot = async () => { shot("152.40", "-3.10", 60, "2I", 205); game.pct = 98; await wait(700); await ready(); await wait(4000); };
  await wetShot(); const kept = rain(), taps = []; for (let i = 0; i < 4; i++) { btn("rain").click(); await wait(250); taps.push(rain()); }
  is("ปิดฝนเอง ไม่ค้าง % ของพื้นเปียก", t(".l"), "100%");
  is("ปิดฝนเองแล้วไม่เปิดกลับเอง", kept, "ฝนตก: ไม่"); is("กดปุ่มฝนซ้ำ เปิดปิดสลับกันทุกครั้ง", taps.join(), "ฝนตก: ใช่+,ฝนตก: ไม่,ฝนตก: ใช่+,ฝนตก: ไม่");
  const sign = document.body.appendChild(document.createElement("div")); sign.innerHTML = '<span class="mf-course-name">TEE COURSE</span><span class="mf-course-hole">Hole 8</span>';
  await green(); shot("152.40", "-3.10", 60, "2I", 205); game.pct = 98; await until(() => /\+/.test(rain())); is("หลุมถัดไป ตรวจฝนเองอีกครั้ง", rain(), "ฝนตก: ใช่+"); await wait(1600);
  sign.remove(); await green(); await shot("152.40", "-3.10", 60, "2I", 205); await until(() => !/\+/.test(rain())); is("อ่านพื้นแห้งอีกครั้ง กลับเป็นไม่ตก", rain(), "ฝนตก: ไม่");
  // ป้ายตอนลูกหยุดบอกระยะที่ลูกเดินทางกับระยะถึงธง: รู้ตำแหน่งลูกได้แม้ไม่มีลม
  const sideBall = (Math.hypot(60, dz) / 3.2).toFixed(2), side2 = tip * Math.sin(turn2 * Math.PI / 180), fwd2 = tip * Math.cos(turn2 * Math.PI / 180), windOf = v => { q(".wind .speed").textContent = v; };
  const board = q(".shot-hud").appendChild(document.createElement("div")); board.className = "stop"; board.hidden = true; board.innerHTML = '<div class="surface"></div><div class="distance"></div><div class="to-pin"></div>';
  const stopped = (trip, left) => set(() => { board.children[1].textContent = `Distance: ${trip}y`; board.children[2].textContent = `Pin: ${left}y`; }, 400), tee = async () => { await shot("152.40", "-3.10", 60, "2I", 205); await ready(); };
  await tee(); await set(() => windOf("0m")); await shot(sideBall, up, 60, "9I", 125, side2, fwd2); await ready(); is("ไม่มีลม ไม่มีป้าย = ไม่รู้ตำแหน่ง", g(), "TEE COURSE 7 · ไม่ทราบตำแหน่งลูก");
  await tee(); await stopped((Math.hypot(60, z) / 3.2).toFixed(2), "99.00"); await shot(sideBall, up, 60, "9I", 125, side2, fwd2); await ready(); is("ไม่มีลม ป้ายของคนอื่น = ไม่ใช้", g(), "TEE COURSE 7 · ไม่ทราบตำแหน่งลูก");
  await tee(); await stopped((Math.hypot(60, z) / 3.2).toFixed(2), sideBall); await shot(sideBall, up, 60, "9I", 125, side2, fwd2); await ready();
  is("ไม่มีลม รู้ตำแหน่งจากป้ายตอนลูกหยุด", g() + row("brk").querySelector("small").textContent, "TEE COURSE 7 · ตกกรีนจากแผนที่"); is("ไม่มีลม Break ตรงกับพื้นจริง", num("brk"), near(side2 / 0.00875, 0.06));
  // บังเกอร์: ลูกอาจจม แผนที่บอก 85% แต่เกมให้ 75% ต้องรอเลขจากหน้าปัด
  const sand = Math.atan2(60, 152.4 * 3.2 - 430) * 180 / Math.PI; await set(() => windOf("5m")); await tee();
  shot((Math.hypot(60, 152.4 * 3.2 - 430) / 3.2).toFixed(2), "-0.01", 60 + sand, "SW", 80); game.pct = ""; await wait(2500); is("บังเกอร์ ยังไม่เห็นเลข = รอ ไม่เดา", ui(), "กำลังอ่านพื้น");
  game.pct = 75; await ready(); await until(() => /75%/.test(ui())); is("บังเกอร์ ลูกจม ใช้เลขที่เกมแสดง", [ui().split("|")[3], row("ground").querySelector("small").textContent].join(), "75%,อ่านจากเกม");
  // แถบสีบนลูก: รู้ % ได้โดยไม่ต้องรอตัวเลขหมุนมา ทั้งตอนรู้และไม่รู้ตำแหน่ง
  const SAND = "rgb(229, 202, 119)"; await tee(); shot((Math.hypot(60, 152.4 * 3.2 - 430) / 3.2).toFixed(2), "-0.01", 60 + sand, "SW", 80); game.pct = ""; game.paint = [SAND, 80]; await ready(); await until(() => /80%/.test(ui())); is("แถบสีทราย 80% ไม่มีตัวเลข", ui().split("|")[3], "80%");
  // แสงสะท้อนบนลูกแก้วดูเหมือนแถบหิมะ: ที่นี่ไม่ใช่หิมะ ต้องไม่ใช้และไม่เข้าใจว่าฝนตก
  await tee(); shot((Math.hypot(60, 152.4 * 3.2 - 430) / 3.2).toFixed(2), "-0.01", 60 + sand, "SW", 80); game.pct = ""; game.paint = ["rgb(255, 255, 255)", 83]; await wait(5000); const shine = rain(); game.pct = 85; await until(() => /85%/.test(ui())); is("แสงขาวบนลูก ไม่ใช่พื้นเปียก", shine + "|" + ui().split("|")[3], "ฝนตก: ไม่|85%");
  shot("101.00", "4.44", 20, "SW", 80); game.pct = ""; game.paint = ["rgb(120, 229, 119)", 72]; await ready(); await until(() => /72%/.test(ui())); is("แถบสีหญ้าเปียก 72% ไม่รู้ตำแหน่ง", [ui().split("|")[3], row("ground").querySelector("small").textContent].join(), "72%,อ่านจากเกม"); game.paint = null; game.pct = 95;
  if (btn("rain").getAttribute("aria-pressed") === "true") btn("rain").click();
  // Safety: เกมถือว่าพื้นราบและ 100%
  await tee(); await shot(left, up, 60, "9I", 125, 0, 0); await ready(); await until(() => num("brk") === 0 && /ตกกรีน/.test(g())); is("Safety พื้นเอียงแต่เกมคิดเป็นราบ ยังรู้ตำแหน่ง", g() + num("brk"), "TEE COURSE 7 · ตกกรีน0"); board.remove();
  // ลมพิเศษ: ลมหลุมพัดขวา แต่โซนคลุมทั้งหลุมพัดซ้าย
  const before = t(".d"), zone = [-900, -900, -900, 900, 2000, 2000, "=", 9, 90, 0, -1];
  pick(await fakeMap({ zones: [zone] })); await wait(600); await shot("152.40", "-3.10", 60, "2I", 205); await ready(); await ready();
  is("ลมพิเศษ", [before.slice(0, 4), t(".d").slice(0, 4), g(), t(".w")].join("|"), /^ซ้าย\|ขวา \|TEE COURSE 7 · คิดลมพิเศษแล้ว · ตก\S+\|$/);
  await shot("80.00", "5.00", 60, "PW", 100); await ready(); is("ลมพิเศษ ไม่รู้ตำแหน่งลูก ต้องเตือน", t(".w"), "หลุมนี้มีลมพิเศษ ตัวเลขยังไม่ได้คิดรวม");
  pick(await fakeMap({}, 1)); await wait(600); await shot("152.40", "-3.10", 60, "2I", 205); await ready(); is("ไฟล์แผนที่เก่า บอกให้เลือกใหม่", g(), /^TEE COURSE 7 · แผนที่เก่า เลือกไฟล์ใหม่/);
  pick(await fakeMap()); await wait(600); await shot("152.40", "-3.10", 60, "2I", 205); await ready();
  // ลายพิเศษ: หาเองจนครบ 5 ลายแล้วหยุด (ลองครบทุกแบบแล้วได้น้อยกว่านั้นก็หยุด) เลือกลายด้วยปุ่มเล็กข้างคำอธิบาย ตีแล้วกลับสไตล์เดิม
  if (btn("rain").classList.contains("on")) btn("rain").click(); pick(await fakeMap({}, 3)); await wait(600); await shot("152.40", "-3.10", 60, "2I", 205); await ready(); const nx = box.querySelector(".nx"), tall0 = box.querySelector(".p").offsetHeight, near0 = performance.now(), dunk0 = force(), all0 = ui() + t(".r") + t(".q");
  is("ไม่ได้เปิดลายพิเศษ ไม่มีปุ่มเลือกลาย", getComputedStyle(nx).display, "none");
  // ต้องตั้ง Spin ของตัวละครก่อน ไม่งั้นแนะนำค่าที่ตั้งไม่ได้จริง
  { const p = box.querySelector(".p"), was = p.classList.contains("o"); for (let i = 0; i < 3; i++) btn("style").click(); await wait(300); is("ลายพิเศษ ต้องตั้ง Spin ของตัวละครก่อน และกางแผงให้", [t(".x"), rollText(), p.classList.contains("o") && row("smax").getClientRects().length > 0, row("smax").querySelector("output").textContent].join("|"), /^ตั้ง Spin ของตัวละครก่อน\|กางแผง .*ตั้งครั้งเดียว.*\|true\|ยังไม่ตั้ง$/); btn("style").click(); if (!was) q("#pangya-lite").shadowRoot.querySelector(".s").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, clientX: 400, clientY: 20 })), q("#pangya-lite").shadowRoot.querySelector(".s").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, clientX: 400, clientY: 20 })); }
  press("smax", 1); for (let i = 0; i < 40 && num("smax") !== 10; i++) press("smax", num("smax") > 10 ? -1 : 1); await wait(300); is("จำ Spin ของตัวละคร", num("smax") + "," + JSON.parse(localStorage.getItem("pangya-lite")).smax, "10,10");
  for (let i = 0; i < 40 && num("cmax") !== 9; i++) press("cmax", num("cmax") > 9 ? -1 : 1); const mast = () => row("mast").querySelector("output").textContent, mast0 = mast(); const tap = () => row("mast").querySelector("button").click(), lit = () => row("mast").querySelector("button").classList.contains("on"); tap(); const mast1 = mast() + JSON.parse(localStorage.getItem("pangya-lite")).mast + lit(); tap(); is("ตั้ง Curve ของตัวละคร และกดปุ่มเดียวสลับว่าพก Spin Mastery ไหม", [num("cmax"), mast0, mast1, mast() + lit(), row("mast").querySelectorAll("button").length].join(), "9,ไม่พก,พก1true,ไม่พกfalse,1");
  for (let i = 0; i < 3; i++) btn("style").click(); await until(() => t(".nx")); window.trickFirst = performance.now() - near0 | 0; is("ลายพิเศษ เจอก่อนแสดงก่อน", rollText(), /(อัด|ตก)\S*ที่ \d+y .*ลงหลุม · เล็งคลาดได้ ±0\.\d+° \((ง่าย|ปานกลาง|ยาก|ยากมาก)\)/); is("แถบบนไม่ล้น (ลายพิเศษ)", strip(), true);
  for (let i = 0; i < 4 && /หาต่อ|กำลังหา/.test(rollText()); i++) await until(() => !/หาต่อ|กำลังหา/.test(rollText())); window.trickAll = performance.now() - near0 | 0; is("หาไม่เกิน 5 ลายแล้วหยุด", t(".nx") + /หาต่อ|กำลังหา/.test(rollText()), /^1\/[2-5] ▸false$/); const many = +t(".nx")[2];
  { // เส้นวิถี: เห็นเฉพาะลายพิเศษ เปลี่ยนตามลาย ซ่อนได้ คลิกทะลุ จุดเริ่มอยู่ที่ลูก
    const m = q("#pangya-lite-aim").shadowRoot, w = m.querySelector(".w"), on = () => w.style.display !== "none", d = () => w.querySelector(".l.a").getAttribute("d") || "", n = s => (s.match(/[ML]/g) || []).length;
    await wait(300); const one = d(); window.trickWay = [one.slice(0, 160), (w.querySelector(".l.r").getAttribute("d") || "").slice(0, 160)]; is("เส้นวิถี: วาดลายที่ดูอยู่ ไม่บังการกด", [on(), n(one) >= 5, /NaN|undefined|Infinity/.test(w.innerHTML), getComputedStyle(w).pointerEvents].join(), "true,true,false,none");
    nx.click(); await wait(300); is("เส้นวิถี: เปลี่ยนตามลาย", d() !== one || many === 1, true); for (let i = 1; i < many; i++) nx.click(); await wait(300); is("เส้นวิถี: กดวนกลับมาได้เส้นเดิม", d() === one, true);
    // ลูกศรขึ้นค้าง: ก่อนตี = เกมยกกล้อง เส้นขยับตาม · แถบแรงวิ่งแล้ว = คำสั่งสปิน กล้องอยู่ที่เดิม เส้นต้องไม่ลอย
    const key = (n, c = "ArrowUp") => dispatchEvent(new KeyboardEvent(n, { code: c })), hud = document.querySelector(".shot-hud"), rest = d(), down = [];
    for (const c of ["ArrowUp", "ArrowDown"]) { hud.dataset.stage = "rising"; await wait(100); key("keydown", c); await wait(400); hud.dataset.stage = "returning"; await wait(400); down.push(d() === rest); key("keyup", c); hud.dataset.stage = "idle"; await wait(200); }
    is("เส้นวิถี: กดลูกศรค้างตอนตีสปินช็อต เส้นไม่ลอย", down.join(), "true,true");
    key("keydown"); await wait(500); const up = d(); key("keyup"); hud.dataset.stage = "rising"; await until(() => d() === rest); const back = d(); /* กล้องค่อย ๆ เลื่อนกลับแบบเกม */ hud.dataset.stage = "idle"; await wait(200);
    is("เส้นวิถี: ยกกล้องก่อนตี เส้นตาม และกลับที่เดิมเมื่อเริ่มตี", [up !== rest, back === rest].join(), "true,true");
    const b = q("#pangya-lite").shadowRoot.querySelector('[data-a="way"]'); b.click(); await wait(300); const off = on(); b.click(); await wait(300); is("เส้นวิถี: ซ่อนและแสดงได้", [off, on(), b.textContent].join(), "false,true,เปิด"); }
  { // มุมแผนที่: เป้าของลายพิเศษอยู่ที่ปลายเส้นเล็งของไม้ที่ลายนั้นใช้ (ระยะเต็ม = แรงเป็นหลา ÷ แรง %) บนทิศที่ต้องหัน ถือไม้นั้นแล้วหันตรงจะทับกากบาท · พื้นแผนที่ทดสอบสั้นกว่า = ขอบแผนที่บนแนวเดียวกัน
    const dg = (t(".d")[0] === "ซ" ? -1 : 1) * parseFloat(t(".d").slice(4).trim() || t(".d").slice(5)) || (t(".d")[0] === "ซ" ? -1 : 1) * parseFloat(/[\d.]+/.exec(t(".d"))[0]), high = { along: 102, height: 347 }, arrow = q(".wind .arrow").style.transform, say = q(".aim-readout strong").textContent;
    const full = 100 * parseFloat(t(".pw")) / parseFloat(/แรง ([\d.]+)%/.exec(t(".r"))[1]), go = async r => { const at = look(r, high, full); await set(() => { game.aim = -r; q(".aim-readout strong").textContent = Math.abs(r) < 0.005 ? "เล็งตรงธง" : Math.abs(r).toFixed(2) + (r > 0 ? "° ขวา ▶" : "° ◀ ซ้าย"); q(".wind .arrow").style.transform = `rotate(${60 - r}deg)`; }, 1000); const a = aimed(), m = /\(([-\d.]+) ([-\d.]+)\)/.exec(q(".x-mark").getAttribute("transform")); return { ...a, at, mx: +m[1], my: +m[2] }; };
    const a = await go(0), b = await go(dg), far = a.at(dg, full), pin = a.at(dg); window.trickAim = [full, dg, a.x, a.y, far, pin, b.x, b.y, b.mx, b.my];
    // บนแนวที่ต้องหัน เลยระยะธงออกไป ไม่เกินปลายเส้น · หันแล้วเป็นสีเขียวบนเส้นเล็ง
    const on = Math.abs((a.x - pin.x) - (far.x - pin.x) * (a.y - pin.y) / (far.y - pin.y)); is("เป้าลายพิเศษอยู่ปลายเส้นเล็ง", [a.ring, a.y < pin.y - 3, a.y >= far.y - 3, on < 3, b.ring, b.green, Math.abs(b.x - b.mx) < 2].join(), "true,true,true,true,true,true,true");
    // จิ้มแล้วเกมเปลี่ยนไม้: เส้นเล็งสั้นลงหรือยาวขึ้นตามไม้ที่ถือ วงของลายพิเศษต้องไม่ตามไป
    { const lab = q("#club").getAttribute("label"), mx = q("#bar").getAttribute("max"), res = []; for (const [c, y] of [["5I", 175], ["3W", 249]]) { look(dg, high, y); game.aim = -dg; await set(() => { q("#club").setAttribute("label", c); q("#bar").setAttribute("max", y); }, 1200); const c1 = aimed(); res.push(c1.ring, Math.hypot(c1.x - b.x, c1.y - b.y) < 2); } is("เป้าลายพิเศษ: เกมเปลี่ยนไม้ วงอยู่ที่เดิม", res.join(), "true,true,true,true"); await set(() => { q("#club").setAttribute("label", lab); q("#bar").setAttribute("max", mx); }, 900); }
    look(); await set(() => { game.aim = 0; q(".aim-readout strong").textContent = say; q(".wind .arrow").style.transform = arrow; }, 600); }
  const seen3 = []; window.trickNeeds = []; for (let i = 0; i < many; i++) { window.trickNeeds.push(todo()); seen3.push(t(".nx") + t(".pw") + t(".d") + rollText()); nx.click(); } window.trickText = seen3; { const ps = window.trickNeeds.map(s => /[12] PS|Spin Mastery/.test(s)); is("ลายที่ไม่ใช้เกจมาก่อน มีครบ 3 ลายแล้วไม่เติมลายที่ใช้เกจ", ps.filter(x => !x).length < 3 || !ps.includes(true), true); } is("กดวนดูครบทุกลาย", [new Set(seen3).size, t(".nx")].join(), `${many},1/${many} ▸`); is("ไม่แนะนำ Spin เกินที่ตัวละครตั้งได้", seen3.concat(window.trickNeeds).join().match(/spin \d+/g)?.every(s => +s.slice(5) <= 10) ?? true, true); is("ปุ่มเลือกลายเล็ก แผงสูงขึ้นไม่เกินสามบรรทัด", [nx.offsetWidth <= 56, nx.offsetHeight <= 36, box.querySelector(".p").offsetHeight - tall0 < 90].join(), "true,true,true");
  { const was = rollText(), pw0 = t(".pw"), need = todo(), c = /ไม้ (\S+)/.exec(need), max = { "1W": 230, "2W": 210, "3W": 190, "2I": 180, "3I": 170, "4I": 160, "5I": 150, "6I": 140, "7I": 130, "8I": 120, "9I": 110, PW: 100, SW: 80 }, ps = +(/(\d) PS/.exec(need) || [0, 0])[1], sp = /(Back|Top)spin (\d+)/.exec(need), sk = /(Tomahawk|Spike|Cobra)/.exec(need);
    await set(() => { if (c) q("#club").setAttribute("label", c[1]); q("#bar").setAttribute("max", max[c ? c[1] : "2I"] + 25 + ps * 10 + (/W$/.test(c ? c[1] : "") && !/^[PS]/.test(c[1]) ? (JSON.parse(localStorage.getItem("pangya-lite")).pwr - 15) * 2 : 0)); q("#gauge").setAttribute("ps", ps); if (sp) q("#gauge").setAttribute("spin", (sp[1] === "Back" ? 1 : -1) * sp[2] / 30); const cv = /Curve (ซ้าย|ขวา) (\d+)/.exec(need); if (cv) { q("#gauge").setAttribute("curve", (cv[1] === "ขวา" ? 1 : -1) * cv[2] / 30); if (!sp) q("#gauge").setAttribute("spin", 0); } if (/Spin 0/.test(need)) q("#gauge").setAttribute("spin", 0); if (sk) q(`[data-special="${sk[1].toLowerCase()}"]`).classList.add("chosen"); }, 700);
    window.trickNeed = need; is("ทำตามที่บอกแล้ว ลายเดิม ไม่ค้นหาใหม่ ไม่เหลือคำสั่ง", [rollText() === was, t(".pw") === pw0, t(".w"), todo(), did()].join(), "true,true,,,");
    // ป้ายสิ่งที่ต้องตั้ง: ตั้งผิดใหม่ = กลับมาเฉพาะค่าที่ผิด · ตั้งถูกบางค่า = ป้ายเขียวรออยู่จนครบ
    const spin0 = +q("#gauge").getAttribute("spin"), curve0 = +q("#gauge").getAttribute("curve"), c0 = q("#club").getAttribute("label"); q("#gauge").setAttribute("curve", curve0 > 0.3 ? 0.1 : 0.5); await wait(400); is("ป้ายที่ต้องตั้ง: ค่าผิดกลับมา เห็นเฉพาะค่านั้น ไม่ใช้คำว่าก่อนตี", [todo(), did(), /ก่อนตี/.test(t(".w"))].join("|"), /^Curve ((ซ้าย|ขวา) )?\d+\|\|false$/);
    q("#club").setAttribute("label", c0 === "9I" ? "8I" : "9I"); await wait(500); const both = todo(); q("#gauge").setAttribute("curve", curve0); await wait(400); is("ป้ายที่ต้องตั้ง: ตั้งแล้วหนึ่งค่า ป้ายเขียวอยู่ต่อ", [both.split(" · ").length, did(), todo()].join("|"), new RegExp(`^2\\|Curve .*\\|ไม้ ${c0}$`));
    q("#club").setAttribute("label", c0); q("#gauge").setAttribute("spin", spin0); await wait(500); is("ป้ายที่ต้องตั้ง: ครบแล้วหายทั้งแถว", box.querySelector(".ck").getClientRects().length, 0);
    await set(() => { q("#gauge").setAttribute("ps", 0); q("#gauge").setAttribute("spin", 0); q("#gauge").setAttribute("curve", 0); for (const e of document.querySelectorAll("[data-special]")) e.classList.remove("chosen"); }); }
  // เปลี่ยนมุมมองจนธงพ้นกล้อง สลับสไตล์แล้วกลับมา หรือค่าที่อ่านได้เปลี่ยน: ลายเดิม ลำดับเดิม ไม่เริ่มค้นหาใหม่
  { const all = () => { const o = []; for (let i = 0; i < +t(".nx")[2]; i++) { o.push(t(".nx") + t(".pw") + t(".d") + t(".w") + todo() + rollText()); nx.click(); } return o.join(); };
    await set(() => { q("#club").setAttribute("label", "2I"); q("#bar").setAttribute("max", 205); }, 1500); await until(() => !/ตรวจซ้ำ|หาต่อ|กำลังหา/.test(rollText())); nx.click(); const many = +t(".nx")[2], was = all(), one = t(".nx"), jobs = []; const W0 = window.Worker; window.Worker = class extends W0 { constructor(...a) { super(...a); jobs.push(1); } };
    await set(() => { q(".pin-mark").style.display = "none"; }, 4000); is("ธงพ้นกล้องนาน ลายไม่หาย", [btn("style").textContent, t(".nx") === one, all() === was, jobs.length].join(), "ลายพิเศษ,true,true,0"); await set(() => { q(".pin-mark").style.display = ""; });
    btn("style").click(); await wait(300); for (let i = 0; i < 3; i++) btn("style").click(); await until(() => t(".nx")); await wait(500); is("สลับสไตล์แล้วกลับมา ได้ลายเดิม ดูลายเดิมค้างไว้", [t(".nx") === one, all() === was].join(), "true,true"); jobs.length = 0;
    await set(() => q("#bar").setAttribute("max", 212), 1500); await until(() => t(".nx") && !/ตรวจซ้ำ|หาต่อ|กำลังหา/.test(rollText())); jobs.length = 0; await set(() => q("#bar").setAttribute("max", 205), 1500); is("ค่าแกว่งแล้วกลับมาเท่าเดิม ได้ลายชุดเดิมคืน", [all() === was, jobs.length].join(), "true,0");
    const dirs = all().match(/(ซ้าย|ขวา) [\d.]+/g).map(s => (s[0] === "ซ" ? -1 : 1) * s.split(" ")[1]); press("ground", -1); await until(() => jobs.length && t(".nx") && !/ตรวจซ้ำ|หาต่อ|กำลังหา/.test(rollText())); const now = all().match(/(ซ้าย|ขวา) [\d.]+/g).map(s => (s[0] === "ซ" ? -1 : 1) * s.split(" ")[1]);
    window.trickAgain = [dirs, now, jobs.length]; is("พื้นเปลี่ยน 1% ตรวจลายเดิมซ้ำ ไม่ค้นหาใหม่", [jobs.length, now.some(d => dirs.some(e => Math.abs(d - e) < 0.6))].join(), "1,true");
    // เลือกสกิล: เกมเปิด Power Shot ให้เอง และการ์ดบางใบบวกระยะเพิ่มเฉพาะตอนเปิด (+10 ที่นี่) · หันเล็งแล้วรู้ทิศลมละเอียดขึ้น · ลายต้องเป็นชุดเดิม
    const way = () => all().match(/(ซ้าย|ขวา) [\d.]+|ตรงธง/g).map(s => s === "ตรงธง" ? 0 : (s[0] === "ซ" ? -1 : 1) * s.split(" ")[1]), calm = async () => { await wait(1500); await until(() => t(".nx") && !/ตรวจซ้ำ|หาต่อ|กำลัง/.test(rollText())); }, near = (a, b) => a.length === b.length && a.every((d, i) => Math.abs(d - b[i]) < 0.6), skill = q('[data-special="tomahawk"]').classList;
    // ไล่ไม้ขึ้นลงระหว่างตั้งค่าตามลาย: เกมเปลี่ยนชื่อไม้ก่อนระยะไม้ แผงต้องไม่คิดว่าระยะไม้เปลี่ยนแล้วทิ้งลาย · ลมขยับนิดเดียวก็ไม่ตรวจใหม่
    { await calm(); jobs.length = 0; const before = all(), pb = { "1W": 289, "2W": 269, "3W": 249, "2I": 205, "3I": 195, "4I": 185, "5I": 175, "6I": 165, "7I": 155, "8I": 145, "9I": 135, PW: 125, SW: 105 }, list = Object.keys(pb), gone = []; let hidden = 0; const eye = setInterval(() => { if (!t(".nx")) hidden++; }, 20);
      for (const [gap, late] of [[300, 100], [450, 30], [650, 150]]) for (const c of [...list.slice(3), "2I", "3W", "2W", "1W", "2I"]) { q("#club").setAttribute("label", c); setTimeout(() => q("#bar").setAttribute("max", pb[c]), late); await wait(gap); }
      await wait(900); clearInterval(eye); is("ลายพิเศษ: ไล่ไม้ขึ้นลง ลายเดิมอยู่ครบ ไม่คำนวณใหม่", [all() === before, jobs.length, hidden].join(), "true,0,0");
      q(".wind .arrow").style.transform = "rotate(60.1deg)"; await wait(4000); is("ลายพิเศษ: ลมละเอียดขึ้นนิดเดียว ตัวเลขไม่ขยับ", [all() === before, jobs.length].join(), "true,0"); q(".wind .arrow").style.transform = "rotate(60deg)"; await wait(2000);
      const mine = way()[0]; q(".wind .speed").textContent = "9m"; await until(() => /ลม 9m/.test(t(".r"))); await wait(1200); await until(() => !/ตรวจซ้ำ/.test(rollText())); await wait(300); const told = /ลายที่ดูอยู่ไม่ลงหลุมแล้ว เพราะความเร็วลมเปลี่ยน/.test(t(".w") + rollText()); window.trickTold = [told, mine, t(".d"), t(".w")];
      is("ลายพิเศษ: ลมเปลี่ยนจริง ลายที่ดูอยู่ยังลงหรือบอกว่าทำไมหาย", told || Math.abs(way()[0] - mine) < 3, true); q(".wind .speed").textContent = "5m"; await until(() => /ลม 5m/.test(t(".r"))); await wait(1200); await calm(); }
    const ways = way(); jobs.length = 0; await set(() => { q("#gauge").setAttribute("ps", 1); q("#bar").setAttribute("max", 225); skill.add("chosen"); }); await calm(); const used = way(), again = jobs.length; await set(() => { q("#gauge").setAttribute("ps", 0); q("#bar").setAttribute("max", 205); skill.remove("chosen"); }); await calm(); const undone = way();
    await set(() => { q(".wind .arrow").style.transform = "rotate(60.06deg)"; }); await calm(); const turned = way(); window.trickSkill = [ways, used, undone, turned, again]; is("กดสกิลหรือหันเล็ง ลายเป็นชุดเดิม", [near(ways, used), near(ways, undone), near(ways, turned), again <= 1].join(), "true,true,true,true"); window.Worker = W0; }
  // ไม่พบลายพิเศษเลย: แสดง Dunk กับปล่อยไหลแทนในโหมดเดิม ค่าเท่ากับสไตล์นั้น
  await shot("80.00", "5.00", 60, "PW", 100); await shot("152.40", "-3.10", 60, "2I", 205); await ready();
  { const W0 = window.Worker; window.Worker = class extends W0 { postMessage(m, ...a) { if (m && m.trick && (m.job || m.again)) setTimeout(() => this.onmessage && this.onmessage({ data: m.again ? { again: m.again.map(() => null) } : { done: { n: 600000, near: 99, thin: 0, holes: 0, warm: [], alive: [] } } }), 0); else super.postMessage(m, ...a); } };
    const see = () => t(".pw") + t(".d"), dunk = see(); await style(); const roll = see(), holes = /ไหลลงหลุม/.test(rollText()); await style(); btn("style").click(); await until(() => /ช็อตธรรมดา/.test(rollText())); await until(() => !holes || t(".nx"));
    const first = [see() === dunk, /^ไม่พบลายพิเศษ ใช้ช็อตธรรมดาแทน \(Dunk\)/.test(rollText()), btn("style").textContent, t(".x"), t(".nx")].join(); is("ไม่พบลายพิเศษ: แสดง Dunk แทน", [holes, first].join(), "true,true,true,ลายพิเศษ,,1/2 ▸");
    nx.click(); await wait(300); is("ไม่พบลายพิเศษ: กดดูปล่อยไหลได้", [see() === roll, /\(ปล่อยไหล\).*ไหลลงหลุม/.test(rollText()), t(".nx")].join(), "true,true,2/2 ▸"); nx.click(); await wait(300); is("ไม่พบลายพิเศษ: วนกลับ Dunk", see() === dunk, true);
    await set(() => { q("#club").setAttribute("label", "SW"); q("#bar").setAttribute("max", 105); }, 1500); await until(() => /ตีไม่ถึง/.test(t(".w"))); is("ไม่พบลายพิเศษ: ไม้ที่ถือไม่ถึง บอกไม้ที่ถึง", t(".x") + "|" + t(".w"), /^ไม่พบลายพิเศษจากจุดนี้\|.*SW ตีไม่ถึงธง เปลี่ยนเป็น /); await set(() => { q("#club").setAttribute("label", "2I"); q("#bar").setAttribute("max", 205); }, 1500); await until(() => t(".pw")); is("ไม่พบลายพิเศษ: เปลี่ยนไม้แล้วไม่ค้นหาใหม่", see() === dunk, true); window.Worker = W0; }
  await shot("80.00", "5.00", 60, "PW", 100); is("ลูกย้ายที่แล้ว กลับสไตล์เดิม", btn("style").textContent + getComputedStyle(nx).display, "Dunknone"); is("เส้นวิถี: ไม่มีในสไตล์อื่น", [q("#pangya-lite-aim").shadowRoot.querySelector(".w").style.display, t('[data-a="way"]')].join(), "none,เปิด");
  await shot("152.40", "-3.10", 60, "2I", 205); await ready(); is("กลับมาตีปกติ ค่าเดิม", force() === dunk0 || [all0, ui() + t(".r") + t(".q"), window.trickNeed].join("  →  "), true);
  await set(() => { q(".shot-hud").classList.add("waiting"); document.querySelector(".shot-hud").className += " x"; }, 400); is("ช่องกรอกเองยังอยู่ระหว่างรอตา", row("smax").style.display, ""); await set(() => { q(".shot-hud").classList.remove("waiting", "x"); }); { const hud = q(".shot-hud"), p = hud.parentNode, nxt = hud.nextSibling; hud.remove(); await wait(500); is("นอกหลุม เหลือแต่ช่องของตัวละคร", ["smax", "cmax", "mast", "spin", "curve", "ground", "brk"].map(k => row(k).style.display || "-").join(), "-,-,-,none,none,none,none"); p.insertBefore(hud, nxt); await ready(); }
  { // ปรับความใส: เฉพาะพื้นหลังที่ใส ตัวหนังสือกับปุ่มยังทึบ จำค่าไว้ ไม่ใสจนหาย
    const P = box.querySelector(".p"), alpha = e => +(/rgba\(.*, ([\d.]+)\)/.exec(getComputedStyle(e).backgroundColor) || [0, 1])[1], see = (d, n = 1) => { for (let i = 0; i < n; i++) box.querySelector(`[data-a="see"][data-d="${d}"]`).click(); return t(".se") + " " + alpha(P).toFixed(2); };
    is("ความใส: ค่าเริ่มต้นเหมือนเดิม ลดต่ำกว่า 0 ไม่ได้", see(-1), "0% 0.95"); is("ความใส: เพิ่มแล้วพื้นหลังใสขึ้น", see(1, 3), "30% 0.67");
    is("ความใส: ตัวหนังสือกับปุ่มยังทึบ จำค่าไว้", [getComputedStyle(P).opacity, getComputedStyle(P).color, alpha(box.querySelector('[data-a="see"]')), JSON.parse(localStorage["pangya-lite"]).see].join("|"), "1|rgb(255, 255, 255)|1|30");
    is("ความใส: ใสสุด 80%", see(1, 9), "80% 0.19"); is("ความใส: กลับมาทึบได้", see(-1, 9), "0% 0.95"); }
  // ปรับขนาดแผง: กว้างขึ้นจริง ไม่ล้นจอ และจำค่าไว้
  const wide = () => box.querySelector(".p").getBoundingClientRect(), w0 = wide().width, zoom = d => box.querySelector(`[data-a="size"][data-d="${d}"]`).click();
  const long = w => { const p = box.querySelector(".p"), s = box.querySelector(".s"), e = [".c1", ".k", ".pw", ".v", ".l", ".st"].map(x => box.querySelector(x)), was = e.map(x => x.textContent); e.forEach((x, i) => { x.textContent = ["2 PS", "1W", "306.0y", "12.34°", "100%", "ลายพิเศษ"][i]; }); p.style.width = w; dispatchEvent(new Event("resize")); const need = s.scrollWidth, have = s.clientWidth, size = parseFloat(getComputedStyle(e[2]).fontSize); p.style.width = ""; e.forEach((x, i) => { x.textContent = was[i]; }); dispatchEvent(new Event("resize")); const fit = e[5].scrollWidth <= e[5].clientWidth; return need <= have && fit && size >= 14 || need + " > " + have + " " + size; };
  is("แผงแคบลง ข้อความยาวสุดยังพอดี", [w0 <= 441, long(""), long("340px")].join(), "true,true,true");
  zoom(-1); zoom(-1); is("ย่อแผง", [t(".z"), wide().width < w0 * 0.9].join(), "80%,true"); is("จำขนาด", JSON.parse(localStorage.getItem("pangya-lite")).size, 0.8);
  for (let i = 0; i < 12; i++) zoom(1);
  is("ขยายสุด", t(".z"), Math.round(Math.min(1.5, Math.max(1, Math.floor((innerWidth - 16) / 34) / 10)) * 100) + "%");
  is("ขยายแผงไม่ล้นจอ", wide().left >= 7 && wide().right <= innerWidth - 7, true); is("ขยายแผง แถบบนไม่ล้น", box.querySelector(".s").scrollWidth <= box.querySelector(".s").clientWidth, true);
  for (let i = 0; i < 12; i++) zoom(-1); is("ย่อสุด", t(".z") + (Math.abs(wide().width - w0 / 2) < 1), "50%true"); for (let i = 0; i < 5; i++) zoom(1); is("กลับ 100%", t(".z"), "100%");
  q("#pangya-lite").remove(); await wait(300); is("ปิดแผง เป้าหายด้วย", q("#pangya-lite-aim"), null);
  await new Promise(r => { const s = document.createElement("script"); s.src = "../pangya-lite.user.js?again"; s.onload = r; document.body.append(s); });
  await shot("152.40", "-3.10", 60, "2I", 205); await ready();
  const again = q("#pangya-lite").shadowRoot; is("เปิดใหม่ จำแผนที่ได้", again.querySelector(".g").textContent, "TEE COURSE 7 · ตกกรีน");
  again.querySelector('[data-a="unmap"]').click(); await wait(500); is("ลบแผนที่", again.querySelector(".g").textContent, "");
  // สคริปต์: โหลดแผนที่จากเว็บเอง (จำลองคำสั่งของตัวจัดการสคริปต์)
  const open = async n => { if (q("#pangya-lite")) q("#pangya-lite").remove(); await wait(300); await new Promise(r => { const s = document.createElement("script"); s.src = "../pangya-lite.user.js?" + n; s.onload = r; document.body.append(s); }); await ready(); return q("#pangya-lite").shadowRoot; };
  let asked = [], reply = () => ({ status: 404 });
  window.GM = { xmlHttpRequest: o => { asked.push(o.url); setTimeout(() => o.onload(reply(o.url))); } };
  let w = await open("a"); is("ลบแล้วไม่โหลดกลับเอง", asked.length, 0);
  is("ไม่ดึงพิกเซลจากจอในเธรดของเกม", touched, 0); CP.drawImage = draw0;
  if (w.querySelector('[data-a="web"]').style.display === "none") { delete window.GM; localStorage.removeItem("pangya-lite"); return (window.results = out); } // โค้ดบุ๊กมาร์กไม่มีส่วนโหลดจากเว็บ
  w.querySelector('[data-a="web"]').click(); await until(() => /ไม่ได้/.test(w.querySelector(".g").textContent)); is("โหลดไม่ได้ บอกให้รู้", w.querySelector(".g").textContent, /โหลดแผนที่จากเว็บไม่ได้/);
  is("ลองใหม่ก่อนแจ้ง", asked.length, 3); asked = []; await fakeMap();
  const D = 152.4 * 3.2, list = JSON.stringify({ tag: "t1", holes: [{ hole: 7, model: "t", courses: ["TEE COURSE"] }], pairs: [[0, 152.4, -3.1, [0, 0, 0], [0, -3.1 * 3.2 * 1.094, D]]] });
  reply = u => ({ status: 200, response: /index\.json/.test(u) ? list : /obj/.test(u) ? fakeWall : fakeHole });
  w.querySelector('[data-a="web"]').click(); await until(() => /ตกกรีน/.test(w.querySelector(".g").textContent)); is("โหลดจากเว็บ", w.querySelector(".g").textContent, "TEE COURSE 7 · ตกกรีน");
  is("โหลดเฉพาะสารบัญกับหลุมที่เล่น", asked.join(" "), /^https:\/\/xsign1995\.github\.io\/\S+\/maps\/index\.json\?\w+ https:\/\/xsign1995\.github\.io\/\S+\/maps\/holes\/0\.txt\?t1$/);
  await ready(); for (let i = 0; i < 3; i++) w.querySelector('[data-a="style"]').click(); await until(() => w.querySelector(".nx").textContent); is("ลายพิเศษ โหลดกำแพงของหลุมนี้จากเว็บเมื่อใช้เท่านั้น", asked.slice(2).map(u => u.split("/").pop()).join() + /ลงหลุม/.test(w.querySelector(".q").textContent), "0.obj.txt?t1true"); w.querySelector('[data-a="style"]').click();
  // โหลดไฟล์หลุมพลาด: บอกสาเหตุ มีปุ่มลองใหม่ แล้วกลับมาใช้ได้
  const good = reply; reply = u => /index\.json/.test(u) ? good(u) : { status: 200, response: "MSwyLDM=" };
  w = await open("e"); is("โหลดหลุมพลาด บอกสาเหตุ", w.querySelector(".g").textContent, /^เปิดแผนที่ TEE COURSE 7 ไม่ได้ \(.+\)$/);
  reply = good; w.querySelector('[data-a="hole"]').click(); const t0 = performance.now(); await until(() => /ตกกรีน/.test(w.querySelector(".g").textContent)); window.took = performance.now() - t0 | 0; await ready(); is("กดลองใหม่แล้วเปิดได้", w.querySelector(".g").textContent, "TEE COURSE 7 · ตกกรีน"); asked = ["", ""];
  w = await open("b"); is("เปิดใหม่ โหลดเอง", asked.length + w.querySelector(".g").textContent, "4TEE COURSE 7 · ตกกรีน");
  // เคยเลือกไฟล์รุ่นเก่าไว้เอง: เปลี่ยนเป็นแผนที่ใหม่จากเว็บให้ · เว็บล่มก็ยังใช้ไฟล์เดิมได้ และมีปุ่มโหลดให้กด
  const old = async () => { const d = new DataTransfer(), i = w.querySelector("input"); d.items.add(await fakeMap()); i.files = d.files; i.dispatchEvent(new Event("change")); await wait(1000); asked = []; }, button = () => w.querySelector('[data-a="web"]').style.display !== "none";
  await old(); is("ไฟล์รุ่นเก่า มีปุ่มโหลดแผนที่", button(), true); w = await open("o1"); await until(() => !button()); is("ไฟล์รุ่นเก่าที่จำไว้ เปลี่ยนเป็นแผนที่ใหม่จากเว็บเอง", [button(), /index\.json/.test(asked[0]), w.querySelector(".g").textContent].join(), "false,true,TEE COURSE 7 · ตกกรีน");
  asked = []; w = await open("o2"); is("ครั้งถัดไปใช้จากเว็บเลย", [button(), asked.length].join(), "false,2");
  await old(); reply = () => ({ status: 404 }); w = await open("o3"); await until(() => /ไม่ได้/.test(w.querySelector(".g").textContent)); await until(() => /ตกกรีน/.test(w.querySelector(".g").textContent)); is("เว็บล่ม ยังใช้ไฟล์เดิมได้ และกดโหลดใหม่ได้", w.querySelector(".g").textContent + button(), "TEE COURSE 7 · ตกกรีนtrue");
  reply = good; w.querySelector('[data-a="web"]').click(); await until(() => !button()); await until(() => /ตกกรีน/.test(w.querySelector(".g").textContent)); is("กดโหลดแผนที่แล้วได้แผนที่ใหม่", w.querySelector(".g").textContent + button(), "TEE COURSE 7 · ตกกรีนfalse");
  // เปิดแผงกลางหลุม: รู้หลุมจากชื่อสนามกับเลขหลุมบนจอ
  document.body.insertAdjacentHTML("beforeend", '<div id="where"><span class="mf-course-name">Tee Course</span><span class="mf-course-hole">Hole 7</span></div>');
  await shot(left, up, 60, "9I", 125, 0, tip); w = await open("c"); is("เปิดกลางหลุม รู้ชื่อหลุม", w.querySelector(".g").textContent, "TEE COURSE 7 · รอช็อตถัดไปเพื่อหาตำแหน่งลูก"); is("เปิดกลางหลุม ยังอ่านจากหน้าปัด", row("brk").querySelector("small").textContent, "อ่านจากเกม");
  await set(() => { q(".mf-course-hole").textContent = "Hole 8"; }); is("เกมขึ้นหลุมอื่นที่ไม่มีแผนที่", g(), /^แผนที่: ยังไม่รู้หลุม/);
  await set(() => { q(".mf-course-hole").textContent = "Hole 7"; }); await shot("152.40", "-3.10", 60, "2I", 205); await ready(); is("ขึ้นแท่นที รู้ตำแหน่ง", g(), "TEE COURSE 7 · ตกกรีน"); q("#where").remove();
  if (coreWind) {
    const S = window.sim;
    // พื้น ความเอียง ฝน มุมเล็ง และค่าตัวละครจากเกม: หน้าปัดซ่อนอยู่ก็ต้องรู้ และต้องไม่อ่านภาพ
    const spread = () => [q("#pangya-lite").shadowRoot.querySelector(".r").textContent, t(".l"), t(".w")].join("|");
    game.show = false; S.full = { side: 0.035, fwd: 0.02, pct: 85, rain: false, aim: 0, stats: { power: 41, spin: 21, curve: 11 }, bag: [{ typeId: 402653184, qty: 2 }] };
    await until(() => /^85%/.test(t(".l"))); is("จากเกม: % พื้น", t(".l"), "85%"); is("จากเกม: Break", num("brk"), near(4, 0.05));
    is("จากเกม: Power Spin Curve และ Spin Mastery", [num("smax"), num("cmax"), row("mast").querySelector("output").textContent, /Power 41/.test(t(".r"))].join(), /^21,11,[^,]+,true$/);
    const cut = window.createImageBitmap; let drew = 0; window.createImageBitmap = function (...b) { drew++; return cut.apply(this, b); }; await wait(2500); window.createImageBitmap = cut; is("จากเกม: ไม่ตัดภาพจอเกมไปอ่าน", drew, 0);
    S.full.rain = true; await until(() => t(".l") === "82%"); is("จากเกม: ฝนตก", t(".l"), "82%"); S.full.rain = false; await until(() => t(".l") === "85%");
    S.full.armed = 402653224; await until(() => t(".l") === "100%"); is("จากเกม: ไอเทม Safety", [t(".l"), Math.abs(num("brk"))].join(), "100%,0"); S.full.armed = 0; await until(() => t(".l") === "85%");
    S.full = null; game.show = true; await wait(600); is("จากเกมหายไป: ใช้ค่าเดิมต่อ", t(".l"), "85%");
  }
  w.querySelector('[data-a="unmap"]').click(); await wait(400); delete window.GM; localStorage.removeItem("pangya-lite");
  return (window.results = out);
};
