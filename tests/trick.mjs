// ลำดับการแสดงลายพิเศษ: ลาย "ยากที่สุด" (last) ต้องขึ้นเฉพาะเมื่อค้นหาจบแล้วไม่มีลายอื่นเลย · node tests/trick.mjs
import { readFileSync } from "node:fs";
const text = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
const engine = /window\.PGEngine = (\(\(\) => \{[\s\S]*?\n\}\)\(\);)/.exec(text("index.html"))[1];
const make = new Function("Worker", "URL", "matchMedia", "const PGEngine = " + engine + ["map", "roll", "style", "objects", "trick"].map(f => "\n" + text(`src/${f}.js`)).join("") + "\nreturn PGTrick;");
const I = { club: 0, shot: 0, ps: 0, pwr: 45, ex: { ring: 46, mascot: 0, card: 0, psCard: 0 }, curve: 0, wind: 3, windDeg: 10, ground: 100, height: 0, distance: 420, slope: 0, slopeFwd: 0 };
const q = { I, ball: [0, 0, 0], pin: [1344, 0, 0], phi: 0, wet: false, cal: null, spin: 0, max: 23, bmax: 9, mast: false, ring: [46, 46, 46, 46], at: "a" };
const e = (deg, width, x) => ({ club: 0, shot: 0, ss: false, spin: 0, curve: 0, ps: 0, deg, pct: 0.9, width, ease: width, ...x });
async function run(first) { // first = ลายที่งานแรกส่งมา
  let sent = false; const during = [];
  class W { constructor() { queueMicrotask(() => this.onmessage({ data: 1 })); } terminate() { this.dead = true; }
    postMessage(m) { if (!m.job) return; setTimeout(() => { if (this.dead) return; if (!sent) { sent = true; for (const x of first) this.onmessage({ data: { e: x } }); } if (!this.dead) this.onmessage({ data: { done: { n: 9000, near: 0, thin: 0.015, holes: 1, dull: false, warm: [], alive: [] } } }); }, 0); } }
  const PG = make(W, { createObjectURL: () => "x", revokeObjectURL() { } }, () => ({ matches: false }));
  return new Promise(done => { const R = PG.runner("x", () => { if (R.state.busy) during.push(R.state.list.length); else done({ list: R.state.list, during, holes: R.state.holes }); }, 1); R.start(null, null, q); });
}
let bad = 0; const is = (name, got, want) => { const ok = got === want; bad += !ok; console.log(ok ? "ผ่าน" : "ไม่ผ่าน", "·", name, ok ? "" : `ได้ ${got} ต้องได้ ${want}`); };
let r = await run([e(5, 0.01, { last: true }), e(-20, 0.015, { last: true })]);
is("ไม่มีลายอื่น: แสดงลายยากที่สุด กว้างสุดก่อน", r.list.map(x => x.width).join(), "0.015,0.01"); is("ไม่แสดงระหว่างค้นหา", Math.max(...r.during), 0); is("นับจุดที่ลงหลุม", r.holes > 0, true);
r = await run([e(5, 0.015, { last: true }), e(-20, 0.03, { tight: true, spare: true })]); is("มีลายอื่นแม้ยากมาก: ไม่แสดงลายยากที่สุด", r.list.map(x => x.width).join(), "0.03");
r = await run([e(5, 0.1, { plain: true }), e(-20, 0.015, { last: true }), e(40, 0.012, { last: true }), e(-60, 0.011, { last: true })]); is("ช็อตธรรมดาต่อท้ายลายยากที่สุด และมีที่เสมอ", r.list.map(x => x.width).join(), "0.015,0.012,0.1");
r = await run([e(5, 0.1, { plain: true })]); is("มีแต่ช็อตธรรมดา: แสดงหลังค้นหาจบ", r.list.length + "," + Math.max(...r.during), "1,0");
r = await run([e(5, 0.1, { plain: true }), e(-20, 0.03, { tight: true, spare: true })]); is("มีลายพิเศษ: ไม่แสดงช็อตธรรมดา", r.list.map(x => x.width).join(), "0.03");
r = await run([]); is("ไม่มีเลย", r.list.length, 0);
process.exit(bad ? 1 : 0);
