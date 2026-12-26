// สร้างข้อสอบคำนวณวิถี 3 สไตล์ แบบละ 20 ข้อ พร้อมเฉลย -> tests/exam.json · รันใหม่เมื่อแก้สูตรหรือแผนที่: node tests/exam.mjs
// เฉลยมาจากสูตรชุดเดียวกัน จึงใช้จับว่าเครื่องหรือเบราว์เซอร์คิดเลขต่างไป ไม่ได้เทียบกับเกมจริง
import { readFileSync as read, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url), text = f => read(new URL(f, root), "utf-8");
const engine = /window\.PGEngine = (\(\(\) => \{[\s\S]*?\n\}\)\(\);)/.exec(text("index.html"))[1];
const { PGEngine, PGMap, PGStyle, PGExam } = new Function("const PGEngine = " + engine + ["src/map.js", "src/roll.js", "src/style.js", "tests/exam.js"].map(f => "\n" + text(f)).join("") + "\nreturn { PGEngine, PGMap, PGStyle, PGExam };")();
let seed = 20261222;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = (a, b, d = 0) => +(a + (b - a) * rnd()).toFixed(d), one = a => a[Math.floor(rnd() * a.length)];
const base = () => ({ ex: { ring: 0, mascot: 0, card: 0, psCard: 0 }, pwr: 15 + R(0, 20), ps: one([0, 0, 1, 2]), curve: 0, wind: R(0, 9), windDeg: R(-180, 180, 1) });
const Q = [];

// Dunk: ครบ 13 ไม้ แล้วต่อด้วย Tomahawk, Spike, Cobra
const plan = [...Array(13).keys()].map(c => [c, 0]).concat([[3, 1], [6, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3]]);
for (const [n, [club, shot]] of plan.entries()) for (;;) {
  const I = { ...base(), club, shot, spin: shot > 1 ? 0 : R(-9, 9), ground: one([100, 100, 97, 90, 85, 80]), height: R(-15, 15, 2), slope: R(-6, 6, 2), slopeFwd: R(-0.05, 0.05, 4), distance: 200 };
  I.distance = +(PGEngine.rangeOf({ ...I, distance: 200 }) * R(0.55, 0.95, 3)).toFixed(2);
  I.curve = [0, 30, -30][n % 3]; // ลูกเคิฟเข้าหลุมเฉียง (v2.13.3 เคยเล็งพลาดเพราะข้อสอบมีแต่เคิฟ 0)
  const q = { style: "dunk", I }, a = PGExam.solve(q, null);
  if (!a.ok || !a.replay || a.pct > 1) continue;
  Q.push({ ...q, want: a }); break;
}

// ปล่อยไหลกับสปินช็อต: ลูกอยู่บนพื้นจริงของหลุมจริง
const holes = JSON.parse(text("maps/index.json")).holes, models = [...new Set(holes.map(h => h.model))];
const hole = async i => PGMap.load(new Blob([read(new URL(`maps/holes/${i}.gz`, root))]));
const Y = 3.2, RAD = Math.PI / 180;
for (const style of ["roll", "spin"]) for (let n = 0, m = 0; n < 20; m++) {
  const model = models[m % models.length], i = holes.indexOf(one(holes.filter(h => h.model === model))), H = await hole(i);
  const p = one(H.pins), y = H.at(p[0], p[2]).find(s => s.kind[0] === "green"); if (!y) continue;
  const pin = [p[0], y.y, p[2]], dist = style === "spin" ? R(70, 170) : R(90, 230), ang = R(0, 360) * RAD, x = pin[0] + dist * Y * Math.cos(ang), z = pin[2] + dist * Y * Math.sin(ang), h = H.safe(x, z);
  if (h === null) continue;
  const g = H.at(x, z)[0]; if (g.n[1] < 0.97 || !/fairway|rough/i.test(g.kind[0])) continue;
  const ball = [x, h, z], phi = Math.atan2(z - pin[2], pin[0] - x) / RAD, c = Math.cos(phi * RAD), s = Math.sin(phi * RAD);
  const I = { ...base(), shot: 0, ground: g.kind[4], height: (pin[1] - h) / (Y * 1.094), distance: Math.hypot(x - pin[0], z - pin[2]) / Y, slope: 0, slopeFwd: g.n[0] * c - g.n[2] * s };
  I.slope = -(-g.n[0] * s - g.n[2] * c) / 0.00875;
  let club = 12; while (club > 0 && PGEngine.rangeOf({ ...I, club }) < dist * 1.08) club--;
  I.club = club;
  const q = { style, hole: i, ball, pin, phi, I, spin: style === "spin" ? one([7, 9, 11, -7, -9]) : one([0, 0, 5, -5]), cal: n % 2 ? { x0: 100, px: 400 } : null };
  const a = PGExam.solve(q, H);
  if (!a.ok || !a.hole || !a.replay) continue; // ลงหลุมแบบเฉียดฉิว: ไม่เหมาะเป็นข้อสอบ
  Q.push({ ...q, want: a }); n++;
}
writeFileSync(new URL("exam.json", import.meta.url), "[\n" + Q.map(q => JSON.stringify(q)).join(",\n") + "\n]\n");
for (const q of Q) console.log(q.style, q.hole ?? "", PGExam.title(q), JSON.stringify(q.want));
