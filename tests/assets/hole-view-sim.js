// หน้าสนามจำลองสำหรับ game.html?core: มีเฉพาะส่วนที่ src/hole.js ใช้ โครงและแกนตามโค้ดเกมรุ่น 2026-12-29 (ไม่ใช่โค้ดของเกม)
const RAD = Math.PI / 180, q = s => document.querySelector(s), read = (s, re) => parseFloat(re.exec(q(s).textContent)?.[0]);
const sim = window.sim = { frames: 0, luck: {}, shift: 0, broken: false, view: null, full: null }; // full = { side, fwd, pct, rain, armed, safe, aim (+ = ซ้าย), stats, bag }: ค่าที่ลึกกว่าลม (null = เกมไม่มีให้)
customElements.define("h-ef395b7f786b8550", class extends HTMLElement {});
class View {
  constructor() { this.renderer = { domElement: document.body.appendChild(Object.assign(document.createElement("canvas"), { hidden: true })) }; this.phi = Math.random() * 360; }
  // ลูกอยู่ที่สุ่ม ธงห่างเท่าที่จอแสดง ในทิศ phi (atan2(-dz, dx))
  get active() { return sim.broken ? null : { state: { ball: { x: 12.5, y: 3, z: -40 } } }; }
  get world() {
    const d = (parseFloat(q(".pin-distance").textContent) + sim.shift) * 3.2, cup = { x: 12.5 + d * Math.cos(this.phi * RAD), y: 3, z: -40 - d * Math.sin(this.phi * RAD) };
    const F = sim.full, L = Math.hypot(cup.x - 12.5, cup.z + 40), ux = (cup.x - 12.5) / L, uz = (cup.z + 40) / L;
    return { cup, ...F && { lieNormal: () => ({ x: F.side * uz + F.fwd * ux, y: 1, z: F.fwd * uz - F.side * ux }), dialPower: (s, o) => o.safety && !o.legacyWetSafety ? 100 : F.pct - (o.rain ? 3 : 0) }, windToPin: b => (Math.atan2(-(cup.x - b.x), cup.z - b.z) / RAD + 360) % 360 };
  }
  // ลมในโลกคงที่ตอนหัน: #air = มุมลูกศรเทียบทิศที่เล็ง (+ = ขวา) รู้ลมเทียบธงเมื่อเล็งตรงธง หรือเมื่อซ่อนมุมเล็ง (ใช้ game.aim, + = ซ้าย)
  get holeWind() {
    const box = q(".aim-readout"), air = parseFloat(/-?[\d.]+/.exec(q("#air").style.transform)[0]);
    if (box.hidden) this.rel = air - game.aim; else if (!/\d/.test(box.textContent)) this.rel = air;
    return { speed: parseFloat(q("#airs").textContent), degree: this.world.windToPin({ x: 12.5, z: -40 }) - (this.rel ?? air) };
  }
  turnWind() { let w = this.holeWind; if (sim.luck.wind1m) w = { ...w, speed: Math.min(w.speed, 1) }; if (sim.luck.earcuff) w = { ...w, degree: this.world.windToPin(this.active.state.ball) }; return w; }
  get raining() { return sim.full ? !!sim.full.rain : undefined; }
  get shotStatus() { return sim.full ? { armed: sim.full.armed, bag: sim.full.bag || [] } : undefined; }
  get shotProfile() { return sim.full && sim.full.stats ? { stats: sim.full.stats } : undefined; }
  get aim() { const c = this.world.cup; return sim.full && sim.full.aim !== undefined ? -Math.atan2(c.x - 12.5, c.z + 40) + sim.full.aim * RAD : undefined; }
  luckNow() { return sim.full && sim.full.safe ? { safety: true } : {}; }
  updateAimReadout() { sim.frames++; }
  frame() { this.updateAimReadout(); }
}
sim.own = View.prototype.updateAimReadout;
sim.next = () => { sim.view?.renderer.domElement.remove(); sim.view = new View(); };
sim.next();
setInterval(() => sim.view.frame(), 50);
export { View as t };
