/* ข้อสอบคำนวณวิถี: คิดหนึ่งข้อ และตรวจกับเฉลย · ใช้ทั้งในเบราว์เซอร์ (เธรดแยก) และ exam.mjs · ต้องมี PGEngine, PGRoll, PGStyle */
const PGExam = (() => {
  const NAME = { dunk: "Dunk", roll: "ปล่อยไหล", spin: "สปินช็อต" }, CLUB = "1W 2W 3W 2I 3I 4I 5I 6I 7I 8I 9I PW SW".split(" "), SHOT = ["", " Tomahawk", " Spike", " Cobra"];
  const cut = (v, d) => +v.toFixed(d);
  // คืน { ok, pct, deg, hole?, replay: เอาคำตอบไปยิงซ้ำแล้วจบถูกที่ไหม }
  function solve(q, H) {
    if (q.style === "dunk") {
      const r = PGEngine.dunk(q.I, null);
      if (!r.ok) return { ok: false };
      // ปลายทางบินต้องเลยธงนิดเดียวตามแนวที่ลูกวิ่งเข้า (BEAM) หรือสั้นกว่านั้นถ้าชน 100% และแนวนั้นต้องผ่านหลุม
      const e = r.path[r.path.length - 1], v = r.land.vel, a = Math.atan2(v[0], v[2]), z = e[2] - q.I.distance, over = z * Math.cos(a) + e[0] * Math.sin(a), by = e[0] * Math.cos(a) - z * Math.sin(a);
      return { ok: true, pct: cut(r.pct, 5), deg: cut(r.deg, 3), replay: over > (q.I.shot === 3 ? -1 : -0.06) && over < (q.I.shot === 3 ? 1 : PGEngine.BEAM + 0.1) && Math.abs(by) < (q.I.shot === 3 ? 1 : 0.1) && Math.abs(e[1] - q.I.height) < 0.1 };
    }
    const ss = q.style === "spin"; H.rain(false);
    const it = PGStyle.find(H, { I: q.I, ball: q.ball, pin: q.pin, phi: q.phi, ss, cal: q.cal }, q.spin);
    let n; do n = it.next(); while (!n.done);
    const z = n.value;
    if (!z.R) return { ok: false, why: z.why || "ตีเต็มแรงไม่ถึง" };
    const a = { ok: true, pct: cut(z.R.pct, 5), deg: cut(z.R.deg, 3), hole: z.hole };
    a.replay = ss ? z.hole && !z.early : PGRoll.run({ ball: q.ball, pin: q.pin, phi: q.phi, hole: H }, z.R, z.phi, q.I.shot, q.pin).hole === z.hole;
    return a;
  }
  // แรงคลาดได้ 0.05% ของหลอด ทิศ 0.02 องศา
  const same = (a, b) => a.ok === b.ok && a.replay === b.replay && a.hole === b.hole && Math.abs(a.pct - b.pct) <= 0.0005 && Math.abs(a.deg - b.deg) <= 0.02;
  const title = q => `${NAME[q.style]} ${CLUB[q.I.club]}${SHOT[q.I.shot]} ${q.I.distance.toFixed(0)}y`;
  const show = a => a.ok ? `${(a.pct * 100).toFixed(2)}% ${a.deg.toFixed(2)}°${a.hole ? " ลงหลุม" : ""}${a.replay ? "" : " (ยิงซ้ำไม่ตรง)"}` : "คิดไม่ได้" + (a.why ? ": " + a.why : "");
  return { NAME, solve, same, title, show };
})();
