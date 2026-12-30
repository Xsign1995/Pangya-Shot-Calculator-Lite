// วงเป้าเล็งเทียบกับกล้องของเกมทีละเฟรม บนหลุมจริง: node tests/aim.mjs [โฟลเดอร์ของรุ่นที่จะตรวจ] · ไม่กี่วินาที · ผ่าน = จบด้วยรหัส 0
// กล้องข้างล่างเขียนตามโค้ดเกม (hole-view รุ่น 2026-12-30) ห้ามแก้ให้เหมือน src/aim.js ถ้าเกมเปลี่ยนกล้องให้แก้ที่นี่ก่อน แล้วดูว่าวงพลาดตรงไหน
import { readFileSync as read } from "node:fs";
const here = new URL("../", import.meta.url), root = process.argv[2] ? new URL(process.argv[2].replace(/\/?$/, "/"), "file://" + process.cwd() + "/") : here, text = f => read(new URL(f, root), "utf-8");
const { PGAim, PGMap } = new Function(text("src/map.js") + "\n" + text("src/aim.js") + "\nreturn { PGAim, PGMap };")();
const U = 3.2, RAD = Math.PI / 180, W = 844, H = 390, FPS = 60;
let clock = 0, seed = 7; performance.now = () => clock;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

// จุดบนโลก → จอ เมื่อกล้องอยู่ pos หันไปทาง t เงย P
function shoot(p, pos, t, P) {
  const f = H / (1.5 * Math.tan(27.5 * RAD)), x = p[0] - pos[0], z = p[2] - pos[2], u = x * t[0] + z * t[1], v = p[1] - pos[1], C = Math.cos(P), S = Math.sin(P), d = u * C + v * S;
  return { x: W / 2 + f * (x * t[1] - z * t[0]) / d, y: H / 2 - f * (v * C - u * S) / d, d };
}
const way = a => [Math.cos(a), -Math.sin(a)];
class Behind { // มุมปกติ: ถอยหลัง 20 สูง 5 ตามแบบหน่วง เนินบังแล้วหดเข้าหาลูก
  constructor(hole, ball) { Object.assign(this, { hole, ball, arm: 1 / 0 }); }
  want(a) { const t = way(a), b = this.ball, p = [b[0] - t[0] * 20, 0, b[2] - t[1] * 20], g = this.hole.under(p[0], p[2], 1 / 0); p[1] = Math.max(b[1] + 5, (g ? g.y : -1 / 0) + 0.5); return p; }
  clear(n) { const h = this.hole.sweep(this.ball, n, 0); return h ? h.t * far(this.ball, n) : 1 / 0; }
  step(a, dt) {
    const n = this.want(a), b = this.ball, k = 1 - 0.88 ** (dt * 60); this.pos ??= n.slice();
    const open = this.arm === 1 / 0, free = mix(open ? this.pos : this.free, n, k); let room = this.clear(n);
    if (far(free, n) > 1e-3) room = Math.min(room, this.clear(free));
    this.pos = free.slice(); this.blocked = !(room === 1 / 0 && open);
    if (this.blocked) {
      this.free = free; const full = far(free, b), c = Math.min(full, Math.max(4, room - 4));
      this.arm = c <= this.arm ? c : this.arm + (c - this.arm) * k; if (room === 1 / 0 && full - this.arm < 0.001) this.arm = 1 / 0;
      if (this.arm < full) this.pos = mix(b, free, this.arm / full);
    }
    const g = this.hole.under(this.pos[0], this.pos[2], Math.max(this.pos[1], b[1]) + 0.5); if (g && this.pos[1] < g.y + 0.5) this.pos[1] = g.y + 0.5;
    const tilt = e => Math.atan2(e[1] - b[1], Math.hypot(e[0] - b[0], e[2] - b[2])); this.t = way(a); this.P = tilt(n) - tilt(this.pos);
  }
  see(p) { return shoot(p, this.pos, this.t, this.P); }
  sight(pin) { const p = this.see(pin); return { pinX: Math.min(W - 48, Math.max(48, p.x)), pinY: 0.03 * H + 38, aerial: false, mark: null, line: null }; }
}
class Spring { constructor(v, t) { this.v = v; this.t = t; this.s = 0; } to(e, dt) { const n = 2 / this.t, r = n * dt, i = 1 / (1 + r + 0.48 * r * r + 0.235 * r ** 3), a = this.v - e, o = (this.s + n * a) * dt; this.s = (this.s - n * o) * i; return this.v = e + (a + o) * i; } }
class Above { // มุมบน: ทิศ 0.15 วินาที พื้น 0.35 วินาที · กากบาทกับเส้นเล็งอยู่ตามทิศที่กล้องหันอยู่ ไม่ใช่ทิศที่เล็ง
  constructor(hole, ball, a, along, high) { Object.assign(this, { hole, ball, along, high, yaw: new Spring(a, 0.15) }); this.floor = new Spring(this.ground(a), 0.35); }
  ground(a) { const t = way(a), g = this.hole.under(this.ball[0] + t[0] * this.along, this.ball[2] + t[1] * this.along, 1 / 0); return g ? g.y : this.ball[1]; }
  step(a, dt) { const y = this.yaw.to(a, dt), t = this.t = way(y), g = this.floor.to(this.ground(y), dt), k = this.along - this.high * 0.12; this.pos = [this.ball[0] + t[0] * k, g + this.high, this.ball[2] + t[1] * k]; }
  see(p) { return shoot(p, this.pos, this.t, Math.atan2(-1, 0.12)); }
  sight(pin) {
    const r = 240 * U, p = this.see(pin), x = this.ball[0] + this.t[0] * r, z = this.ball[2] + this.t[1] * r, g = this.hole.under(x, z, 1 / 0), m = this.see([x, (g ? g.y : this.ball[1]) + 0.3, z]), o = this.see(this.ball);
    let a = 0, b = 1; const i = m.x - o.x, j = m.y - o.y; // ตัดเส้นที่เลยขอบจอ 64 พิกเซล
    for (const [e, q] of [[-i, o.x + 64], [i, W + 64 - o.x], [-j, o.y + 64], [j, H + 64 - o.y]]) if (!e) { if (q < 0) b = -1; } else if (e < 0) a = Math.max(a, q / e); else b = Math.min(b, q / e);
    return { pinX: p.x, pinY: p.y, aerial: true, mark: { x: m.x, y: m.y, r: 240 }, line: a <= b ? { x1: o.x + a * i, y1: o.y + a * j, x2: o.x + b * i, y2: o.y + b * j } : null };
  }
}
// มุมเล็งแต่ละเฟรม (+ = ซ้าย): นิ่ง → หัน → นิ่ง
const turn = f => f < 120 ? 0 : f < 240 ? -(f - 120) / 30 : -4, drag = f => f < 120 ? 0 : f < 300 ? -2 + 2 * Math.cos((f - 120) / 60 * Math.PI) : -4;
const cases = [
  ["มุมปกติ หันช้า", turn, (h, b) => new Behind(h, b), 0.5, 1],
  ["มุมบน เห็นทั้งหลุม", turn, (h, b, a, D) => { const r = Math.max(240, D) * U; return new Above(h, b, a, r / 2, r * 1.6 + 60); }, 0.5, 1],
  ["มุมบน ซูมที่ธง หันช้า", turn, (h, b, a, D) => new Above(h, b, a, D * U, 60), 1, 3],
  ["มุมบน ซูมที่ธง ลากไปมา", drag, (h, b, a, D) => new Above(h, b, a, D * U, 60), 2, 4]
];
const holes = JSON.parse(read(new URL("maps/index.json", here), "utf-8")).holes, spots = [];
for (let i = 0; i < holes.length; i += 9) {
  const hole = await PGMap.load(new Blob([read(new URL(`maps/holes/${i}.gz`, here))])), P = hole.pins[0], g = hole.at(P[0], P[2])[0]; if (!g) continue;
  const pin = [P[0], g.y, P[2]], balls = [];
  for (let k = 0; balls.length < 5 && k < 200; k++) { const r = (20 + 180 * rnd()) * U, a = rnd() * 2 * Math.PI, x = pin[0] + r * Math.cos(a), z = pin[2] + r * Math.sin(a), s = hole.safe(x, z) === null ? null : hole.under(x, z, 1 / 0); if (s) balls.push([x, s.y, z]); }
  for (const ball of balls) spots.push({ i, hole, pin, ball });
}
let bad = 0;
for (const [name, path, make, calm, busy] of cases) {
  let hop = 0, jerk = 0, off = 0, hopAt = "", jerkAt = "", blocked = 0;
  for (const { i, hole, pin, ball } of spots) {
    const D = Math.hypot(pin[0] - ball[0], pin[2] - ball[2]) / U, phi = Math.atan2(ball[2] - pin[2], pin[0] - ball[0]) / RAD, cam = make(hole, ball, phi * RAD, D), mem = {}, deg = 2, T = (phi + deg) * RAD;
    const goal = [ball[0] + D * U * Math.cos(T), pin[1], ball[2] - D * U * Math.sin(T)]; let was = null, hid = 0;
    for (let f = 0; f < 420; f++) {
      clock += 1000 / FPS; const aim = path(f); cam.step((phi - aim) * RAD, 1 / FPS); hid += !!cam.blocked;
      const t = cam.see(goal), v = { x: 0, y: 0, w: W, h: H, moved: 0, land: null, half: 0.005, arrow: null, fine: false, trick: 0, tap: null, putt: false, dist: +D.toFixed(2), hgt: +((pin[1] - ball[1]) / U / 1.094).toFixed(2), dt: 1 / FPS, beat: 0.034, ...cam.sight(pin) };
      const s = PGAim.spot(v, deg, Math.round(aim * 100) / 100, mem, { hole, ball, phi });
      if (s.kind !== "ring" || !(t.d > 1) || t.x < 40 || t.x > W - 40 || t.y < 40 || t.y > 0.8 * H - 4) { was = null; continue; } // เป้าอยู่นอกจอ
      const e = [s.x - t.x, s.y - t.y], d = was ? Math.hypot(e[0] - was[0], e[1] - was[1]) : 0, still = f > 60 && f < 118 || f > 360; was = e;
      if (still) { off = Math.max(off, Math.hypot(...e)); if (d > hop) { hop = d; hopAt = `หลุม ${i} ${D.toFixed(0)}y`; } } else if (d > jerk) { jerk = d; jerkAt = `หลุม ${i} ${D.toFixed(0)}y`; }
    }
    blocked += hid > 0;
  }
  const ok = hop < calm && jerk < busy && off < 3; bad += !ok;
  console.log(`${ok ? "ผ่าน" : "ไม่ผ่าน"} · ${name} · ${spots.length} จุด${blocked ? ` (เนินบังกล้อง ${blocked})` : ""} · นิ่งแล้วยังขยับ ${hop.toFixed(2)} px ${hop < calm ? "" : hopAt} · กระตุกตอนหัน ${jerk.toFixed(2)} px ${jerk < busy ? "" : jerkAt} · ผิดที่ ${off.toFixed(2)} px`);
}
process.exit(bad ? 1 : 0);
