/* วงเป้าเล็งบนจอเกมแบบโปรแกรมบนคอม: เหลือง = หันต่อ เขียว = ทิศถูกแล้ว ลูกศร = เป้าอยู่นอกจอ · วงบอกทิศ ไม่ใช่จุดตก
   ไม่ได้อ่านกล้องของเกม: ใช้ตำแหน่งกล้องแบบเดียวกับเกม (วัดเป็นหลา) แล้วหาค่าที่เหลือจากป้ายธง กากบาท และเส้นเล็งบนจอ (คลิกทะลุได้) */
const PGAim = (() => {
  const RAD = Math.PI / 180, OK = "#3DDC84", TURN = "#F2C14E", DARK = "#0F1D17";
  const FOC = 1 / (1.5 * Math.tan(27.5 * RAD)), U = 3.2; // ระยะโฟกัสต่อความสูงจอ · หน่วยของเกมต่อหลา
  const TILT = 0.12, N2 = 1 + TILT * TILT, N = Math.sqrt(N2); // มุมสูง: กล้องถอยหลัง 0.12 เท่าของความสูง แล้วมองจุดใต้แนวเล็ง

  // แก้สมการเชิงเส้น 3 ตัวแปรแบบถ่วงน้ำหนัก · คืน {p, ความแปรปรวนของตัวที่สอง} หรือ null
  function solve(rows) {
    const M = [0, 1, 2].map(i => [0, 1, 2].map(j => rows.reduce((t, r) => t + r[4] * r[i] * r[j], 0)).concat(rows.reduce((t, r) => t + r[4] * r[i] * r[3], 0), i === 1 ? 1 : 0));
    for (let i = 0; i < 3; i++) {
      let k = i; for (let j = i + 1; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
      [M[i], M[k]] = [M[k], M[i]];
      if (Math.abs(M[i][i]) < 1e-12) return null;
      for (let j = 0; j < 3; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c < 5; c++) M[j][c] -= f * M[i][c]; }
    }
    return { p: [0, 1, 2].map(i => M[i][3] / M[i][i]), varH: M[1][4] / M[1][1] };
  }
  // มุมสูง: หา a = กล้องมองจุดที่ไกลจากลูกกี่หลา, h = สูงกี่หลา, s = เลื่อนข้างกี่หลา (ตอนดูกรีน)
  function high(v, off, dz) {
    const f = FOC * v.h, cx = v.x + v.w / 2, cy = v.y + v.h / 2, o = off * RAD, l = v.line, pts = [[v.pinX, v.pinY, v.dist * Math.cos(o), v.dist * Math.sin(o), 0, 0, v.dist * 1e-4]];
    if (v.mark) pts.push([v.mark.x, v.mark.y, v.mark.r, 0, 0, 3, 0]); // ไม่รู้ความสูงพื้นตรงกากบาท เผื่อ 3 หลา
    if (l && l.x1 > v.x - 63 && l.x1 < v.x + v.w + 63 && l.y1 > v.y - 63 && l.y1 < v.y + v.h + 63) pts.push([l.x1, l.y1, 0, 0, -dz, 0.3, 0]); // ปลายเส้น = ลูก ถ้าไม่ถูกตัดที่ขอบจอ
    // เส้นเล็งตรงแถวเดียวกับธง (เส้นลากตรงจากลูกถึงกากบาท เอียงตามเนิน จุดอื่นบนเส้นจึงสูงไม่เท่าธง)
    const ly = l && Math.min(Math.max(l.y1, l.y2), Math.max(Math.min(l.y1, l.y2), v.pinY)), lx = l && (Math.abs(l.y2 - l.y1) > 1 ? l.x1 + (l.x2 - l.x1) * (ly - l.y1) / (l.y2 - l.y1) : l.x1);
    let h = 100, m = null; // น้ำหนักของแต่ละสมการ = 1/ความคลาด² (อ่านพลาดครึ่งพิกเซล + ความสูงพื้นที่ไม่รู้ + ปัดเศษมุม) ขึ้นกับความสูงกล้อง จึงวนหา
    for (let i = 0; i < 6; i++) {
      const e = 0.5 * h / f, rows = [];
      for (const [x, y, u, w, z, dv, dw] of pts) {
        const q = (cy - y) / f, r = (x - cx) / f, g = 1 + Math.abs(q) * TILT;
        rows.push([1 - q * TILT, N2 * q, 0, u * (1 - q * TILT) + z * (TILT + q), 1 / (e * e * g * g + ((TILT + q) * dv) ** 2)],
          [-r * TILT, N2 * r, N, N * w - r * (TILT * u - z), 1 / (e * e * g * g + (r * dv) ** 2 + dw * dw)]);
      }
      if (l) rows.push([0, (lx - cx) / f * N2 / (1 - (cy - ly) / f * TILT), N, 0, 1 / (e * e)]);
      else rows.push([0, 0, N, 0, v.mark ? 0.01 : 1 / (e * e)]);
      m = solve(rows); if (!m || !(m.p[1] > 1)) return null;
      h = m.p[1];
    }
    return h > 3 && h < 1100 && Math.sqrt(m.varH) < 0.2 * h ? { a: m.p[0], h, s: m.p[2] } : null; // ความสูงไม่แน่นอนเกิน 20% = ยังบอกไม่ได้
  }
  // มุมปกติ: กล้องอยู่หลังลูกตามแนวเล็ง · ผู้เล่นยกกล้องได้ ดูจากความสูงของป้ายสีเขียว
  function low(v, dz, mem) {
    const f = FOC * v.h, b = (v.putt ? 15 : 20) / U, up = (v.putt ? 7 : 5) / U, pitch = c => v.putt ? -0.22689 : c > 0 ? -Math.atan2(c, b + 60 / U) : 0;
    let c = v.putt ? 0 : mem.c || 0; // ยกจนป้ายสีเขียวพ้นจอ ใช้ค่าล่าสุด
    if (!v.putt && v.land && v.land.r > 40) {
      c = 0;
      const z = dz * Math.min(1, v.land.r / v.dist), want = Math.atan((v.y + v.h / 2 - v.land.y) / f), at = c => Math.atan2(z - up - c, v.land.r + b) - pitch(c);
      let lo = 0, hi = 50 / U;
      if (want > at(0)) { for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; at(m) < want ? lo = m : hi = m; } c = lo < 1.5 ? 0 : lo; }
      mem.c = c; // ยกน้อยกว่านี้แยกจากเนินไม่ออก
    }
    const P = pitch(c), C = Math.cos(P), S = Math.sin(P), z = dz - up - c;
    return (u, w) => { const d = (u + b) * C + z * S; return { x: f * w / d, y: v.y + v.h / 2 - f * (z * C - (u + b) * S) / d, d }; };
  }

  // v = PGReader.sight() · deg = ทิศที่ต้องเล็งเทียบธง (+ = ขวา) · off = ที่เล็งอยู่ (+ = ซ้าย) · mem = ค่าที่วัดไว้จากป้ายธง
  function spot(v, deg, off, mem) {
    const mid = v.x + v.w / 2, u = Math.max(9, v.h / 72), edge = v.w / 2 - 3 * u, left = deg + off, L = left * RAD, o = off * RAD, dir = Math.sign(left);
    const ok = Math.abs(left) <= 0.0501, dz = (v.hgt || 0) * 1.094, top = v.y + 4 * u, end = v.y + 0.8 * v.h, fit = y => Math.min(end, Math.max(top, y)); // เกมหันได้ละเอียดสุด 0.1 องศา
    const out = (x, y) => Math.abs(x - mid) > edge ? { kind: "arrow", x: mid + dir * edge, y: fit(y), u, ok, dir } : { kind: "ring", x, y: fit(y), u, ok, dir };
    const l = v.line, my = v.y + v.h / 2, axis = v.aerial && l && Math.abs(l.y2 - l.y1) > 1 ? l.x1 + (l.x2 - l.x1) * (my - l.y1) / (l.y2 - l.y1) : mid; // ตอนดูกรีน แนวเล็งไม่อยู่กลางจอ
    const arrow = () => ok ? out(axis, my) : { kind: "arrow", x: Math.min(mid + edge, Math.max(mid - edge, axis + dir * 6 * u)), y: my, u, ok, dir }; // ยังไม่รู้สเกล บอกแค่ทิศ
    if (!v.dist || Math.abs(left) >= 85) return arrow();
    if (v.aerial) {
      mem.k = null;
      const c = high(v, off, dz); if (!c) return arrow();
      const f = FOC * v.h, cy = v.y + v.h / 2, y0 = y => (cy - y) / f;
      const put = (A, w) => { const d = TILT * A + N2 * c.h; return { x: mid + f * N * (w - c.s) / d, y: cy - f * A / d }; };
      const p = put(v.dist * Math.cos(L) - c.a, v.dist * Math.sin(L));
      if (p.y >= top && p.y <= end) return out(p.x, p.y);
      const q = y0(fit(p.y)), A = q * N2 * c.h / (1 - q * TILT), far = A + c.a; // ธงพ้นจอ: วางบนแนวที่ต้องเล็ง ตรงขอบที่ใกล้ธง
      return far > 0 ? out(put(A, far * Math.tan(L)).x, p.y) : arrow();
    }
    const key = [v.putt, v.dist, v.w, v.h].join(); if (mem.key !== key) { mem.key = key; mem.k = null; mem.c = 0; }
    const at = low(v, dz, mem), p = at(v.dist * Math.cos(o), v.dist * Math.sin(o)), t = at(v.dist * Math.cos(L), v.dist * Math.sin(L)), dx = v.pinX - mid;
    if (p.d > 0 && Math.abs(dx) >= 20 && Math.abs(dx) < v.w / 2 - 49) { const k = dx / p.x; if (k > 0.5 && k < 2) mem.k = k; } // ป้ายธงบนจอแก้ส่วนที่สูตรไม่รู้ เช่น ตัวละครตัวใหญ่
    return t.d > 0.5 ? out(mid + t.x * (mem.k || 1), t.y) : { kind: "arrow", x: mid + dir * edge, y: v.y + v.h / 2, u, ok, dir };
  }
  function mount(id) {
    const e = document.createElement("div"), R = e.attachShadow({ mode: "open" });
    e.id = id; e.setAttribute("aria-hidden", "true");
    const ring = '<circle r="1.1"/><path d="M1.2 0h.6M-1.2 0h-.6M0 1.2v.6M0-1.2v-.6"/>';
    R.innerHTML = `<style>:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:99989;pointer-events:none}svg{position:absolute;left:0;top:0;pointer-events:none;fill:none;stroke:currentColor;will-change:transform}</style>
<svg class="m" viewBox="-2.5 -2.5 5 5" style="display:none"><g class="ring"><g stroke="${DARK}" stroke-width=".6">${ring}</g><g stroke-width=".25">${ring}</g><circle r=".25" fill="currentColor" stroke="${DARK}" stroke-width=".08"/></g><path class="arrow" d="M2 0L-1-2V2Z" fill="currentColor" stroke="${DARK}" stroke-width=".25"/></svg>`;
    document.body.appendChild(e);
    const m = R.querySelector(".m"), part = { ring: R.querySelector(".ring"), arrow: R.querySelector(".arrow") };
    let last = "", size = 0; // ภาพเล็กเท่าวงเป้า เลื่อนด้วย transform จึงไม่ต้องวาดทั้งจอใหม่
    return {
      remove: () => e.remove(),
      show(p) { // p = null ซ่อน
        const k = p ? [p.kind, p.x.toFixed(1), p.y.toFixed(1), p.u, p.ok, p.dir].join() : "";
        if (k === last) return false;
        last = k; m.style.display = p ? "" : "none";
        if (!p) return true;
        m.style.color = p.ok ? OK : TURN;
        if (p.u !== size) { size = p.u; m.style.width = m.style.height = 5 * p.u + "px"; m.style.margin = -2.5 * p.u + "px"; }
        m.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` + (p.kind === "arrow" && p.dir < 0 ? " scaleX(-1)" : "");
        for (const n in part) part[n].style.display = n === p.kind ? "" : "none";
        return true;
      }
    };
  }
  return { spot, mount };
})();
