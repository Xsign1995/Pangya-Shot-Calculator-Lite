// หน้าปัดจำลองหมุนตัวเลขเหมือนเกม · lie = ความเอียงเทียบแนวไปธง, aim = มุมที่หันไป (องศา, + = ซ้าย)
window.game = { side: 0.035, fwd: 0.02, pct: 92, aim: 0, show: true, spin: 0 };
{
  const cv = document.querySelector(".original-hud"), c = cv.getContext("2d");
  const frame = () => {
    const r = game.dpr || Math.min(3, devicePixelRatio || 1), w = innerWidth, h = innerHeight, k = Math.min(h / 480, w / 700) * r;
    cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    const a = -game.aim * Math.PI / 180;
    game.spin -= 0.0314 * (game.speed || 3); // เกมหมุน 0.63 เรเดียน/วินาที ทดสอบเร็วกว่า 3 เท่าให้จบไว
    if (game.show) drawDial(c, k, 58 * k, cv.height - 58 * k, { side: game.side * Math.cos(a) - game.fwd * Math.sin(a), fwd: game.fwd * Math.cos(a) + game.side * Math.sin(a), pct: game.pct, spin: game.spin, font: "Comic Sans MS" });
  };
  frame(); setInterval(frame, 50);
}
window.runTests = async () => {
  const q = s => document.querySelector(s), out = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const t = s => q("#pangya-lite").shadowRoot.querySelector(s).textContent;
  const ui = () => [t(".pw"), t(".d"), t(".x"), t(".w")].join("|"), row = k => q("#pangya-lite").shadowRoot.querySelector(`[data-f="${k}"]`), num = k => +row(k).querySelector("output").textContent;
  const press = (k, d) => { const b = row(k).querySelector(`[data-d="${d}"]`); for (const n of ["pointerdown", "pointerup"]) b.dispatchEvent(new PointerEvent(n, { bubbles: true, composed: true })); };
  const is = (name, got, want) => out.push({ name, pass: want instanceof RegExp ? want.test(got) : typeof want === "function" ? want(got) : got === want, got });
  const set = async (f, ms = 450) => { f(); await wait(ms); };
  const ready = async () => { for (let i = 0; i < 40 && /กำลังอ่าน/.test(ui()); i++) await wait(200); await wait(1800); };
  const near = (a, b) => x => Math.abs(x - a) <= b;
  const nums = s => s.match(/[\d.]+/g).map(Number), close = (a, b) => nums(a).slice(0, 3).every((x, i) => Math.abs(x - nums(b)[i]) <= 0.15);
  await ready();
  const base = ui();
  is("อ่านครบและคำนวณได้", base, /^\d+\.\d%\|(ซ้าย|ขวา) \d\.\d\d°\|[\d.]+y · พื้น 92%\|$/);
  is("Break จากหน้าปัด", num("brk"), near(4, 0.3));
  is("ระยะไม้อ่านเอง", row("rng").style.display + t(".r"), /^none.*ระยะไม้ 205y/);
  const turn = async (a, s) => { await set(() => { game.aim = a; q(".aim-readout strong").textContent = s; q(".wind .arrow").style.transform = `rotate(${60 + a}deg)`; }); };
  await turn(-10, "10.00° ขวา ▶"); is("หันเล็งขวา ผลเท่าเดิม", close(ui(), base), true);
  await turn(10, "10.00° ◀ ซ้าย"); is("หันเล็งซ้าย ผลเท่าเดิม", close(ui(), base), true);
  press("ground", -1); await wait(50); is("ปรับพื้นทับได้", ui(), /พื้น 91%/);
  await set(() => { q(".pin-mark").style.display = "none"; }); is("ไม่เห็นธง = ไม่มีตัวเลข", ui(), "–||รอตาตี|");
  await set(() => { q(".pin-mark").style.display = ""; }); is("กลับมาตาเดิม ค่าที่ปรับยังอยู่", ui(), /พื้น 91%/);
  await set(() => { game.pct = 75; game.side = -0.02; q(".pin-distance").textContent = "120.00y"; }, 300); is("ช็อตใหม่ รออ่าน", ui(), "–||กำลังอ่านพื้น|");
  await ready(); is("ช็อตใหม่ อ่านพื้นใหม่ทั้งที่หันเล็งอยู่", ui(), /พื้น 75%/); is("Break เทียบแนวธง", num("brk"), near(-2.3, 0.3));
  await set(() => { game.pct = 92; game.side = 0.035; game.aim = 0; q(".aim-readout").hidden = true; q(".pin-distance").textContent = "152.40y"; q(".wind .arrow").style.transform = "rotate(60deg)"; }, 250);
  is("ไม่มีมุมเล็ง รออ่าน", ui(), /^–\|\|กำลังอ่าน/);
  await ready(); is("ใช้ลมตอนเริ่มตา", close(ui(), base), true);
  await set(() => { game.aim = 30; q(".wind .arrow").style.transform = "rotate(90deg)"; }); is("หันเล็งภายหลัง ค่าไม่เปลี่ยน", close(ui(), base), true);
  await set(() => { q(".wind .speed").textContent = "?"; }); is("อ่านลมไม่ได้", ui(), "–||อ่านลมจากเกมไม่ได้|");
  await set(() => { q(".wind .speed").textContent = "5m"; q("pb-socket.club").setAttribute("label", "SW"); q("pb-bar").setAttribute("max", "80"); }); is("ไม้ไม่ถึง", ui(), "–||ไม้นี้ตีไม่ถึงธง|");
  await set(() => { q("pb-socket.club").setAttribute("label", "1W"); q("pb-bar").setAttribute("max", "240"); q("[data-special=spike]").classList.add("chosen"); }); is("Spike ต้องใช้ PS", ui(), /Spike ต้องใช้ Power Shot$/);
  await set(() => { game.aim = 0; game.pct = 100; game.side = 0.03; q("pb-socket.club").setAttribute("label", "PT 20y"); q(".pin-distance").textContent = "12.00y"; q(".pin-height").textContent = "0.10 m"; });
  await ready(); is("พัตต์", ui(), /^\d+\.\d%\|ซ้าย \d\.\d\d°\|[\d.]+y\|$/); is("พัตต์ซ่อนพื้น", row("ground").style.display, "none"); is("Break พัตต์", num("brk"), near(3.4, 0.3));
  await set(() => { game.show = false; q("pb-socket.club").setAttribute("label", "2I"); q("pb-bar").removeAttribute("max"); q("[data-special=spike]").classList.remove("chosen"); q(".pin-distance").textContent = "130.00y"; }, 8500);
  is("ไม่มีหน้าปัด ใช้ค่าตั้งต้นพร้อมเตือน", ui(), /พื้น 100%\|อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี$/); is("ไม่มีระยะไม้ ให้กรอกเอง", row("rng").style.display, "");
  return (window.results = out);
};
