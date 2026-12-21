/* อ่านพื้น (%) กับความเอียงตรงลูกจากหน้าปัดที่เกมวาด (อ่านพิกเซลของ canvas อย่างเดียว)
   เกมวาดวงแหวนเขียวรัศมี .17 รอบลูกรัศมี .157 กล้องห่าง 1.8 ตั้งฉากกับพื้น แล้วหมุนตัวเลขไปรอบวง
   จึงแปลงพิกเซลกลับเป็นจุด 3 มิติ หาระนาบของวงแหวน แล้วคลี่แถบตัวเลขออกมาเทียบแม่แบบ */
const PGLie = (() => {
  const S = 1.8, R = 0.17, TOP = 0.051, HALF = 0.0064, ROWS = 48, CELL = 2 * TOP / ROWS, SIDE = 1.08, COLS = 2 * Math.round(SIDE * R / CELL), GW = 12, GH = 16, THIN = 0.5;
  const FOC = 28 / Math.tan(Math.asin(0.157 / S));
  const T = [...PGDigits, ["%", 0.68, "Ke9xBBAA3//pK6UA/77/v8YA/yT//6EA/6r//yAA3///+yAAK///+BAAACLPsAAAAADP2ZlxAAHf///7AAX//+7+AAj//1fvAE7t/0auAJ9S////ACcgTv/qAAAAFYxz"]].map(([c, ar, s]) => {
    const b = atob(s), t = new Float32Array(GW * GH);
    for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); t[i * 2] = (v >> 4) / 15; t[i * 2 + 1] = (v & 15) / 15; }
    // ตัวถัดไปทับขอบขวาของตัวก่อนหน้า จึงเทียบแบบที่ขอบขวาหายไปด้วย
    const cut = t.map((_, i) => { const x = (i % GW) * 0.86, j = Math.floor(x), q = i - i % GW + j; return t[q] * (1 - x + j) + t[Math.min(q + 1, i - i % GW + GW - 1)] * (x - j); });
    return { c, v: c === "%" ? [[t, ar]] : [[t, ar * THIN], [cut, ar * THIN * 0.86]] };
  });
  let ctx = null;
  // สัดส่วนของพิกเซลที่เป็นสีวงแหวน rgb(0, 255, 150) เมื่อพื้นหลังเป็นสีเทา ขาว หรือดำ
  const green = (d, p) => { const v = d[p + 1] - d[p]; return v > 50 && d[p + 1] > 100 && (d[p + 2] - d[p]) * 255 > v * 110 && (d[p + 2] - d[p]) * 255 < v * 190 ? v / 255 : 0; };

  // ตำแหน่งหน้าปัดบน canvas: เกมใช้จอสูง 480 หน่วย ศูนย์กลางลูกอยู่ที่ (58, ล่างสุด - 58)
  function place(cv) {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h || !cv.width) return null;
    const s = Math.min(h / 480, w / 700), k = cv.width / w * s, n = Math.ceil(k * 68), x = 58 * k, y = (h / s - 58) * k, x0 = Math.round(x - n / 2), y0 = Math.round(y - n / 2);
    if (n < 60 || n > 1200) return null;
    return { x0, y0, n, f: FOC * k, cx: x - x0, cy: y - y0 };
  }
  // พิกเซลของหน้าปัด · im = canvas ของเกม หรือภาพที่ตัดมาแล้ว (x0 = y0 = 0)
  function pixels(im, x0, y0, n) {
    if (!ctx) ctx = (typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas")).getContext("2d", { willReadFrequently: true });
    if (ctx.canvas.width !== n) ctx.canvas.width = ctx.canvas.height = n;
    ctx.clearRect(0, 0, n, n);
    ctx.drawImage(im, x0, y0, n, n, 0, 0, n, n);
    return ctx.getImageData(0, 0, n, n).data;
  }
  // จุดด้านหน้าของวงแหวนที่พิกเซลนี้มองเห็น
  function lift(g, i, j) {
    const a = (i + 0.5 - g.cx) / g.f, b = (g.cy - j - 0.5) / g.f, q = a * a + b * b + 1, e = S * S - q * (S * S - R * R);
    if (e < 0) return null;
    const l = (S - Math.sqrt(e)) / q, x = a * l;
    return Math.abs(x) > 0.9 * R ? null : [x, b * l, l - S];
  }
  // ระนาบ y = -a·x - b·z ที่เข้ากับจุดมากที่สุด
  const off = (p, a, b, m) => Math.abs(p[1] + a * p[0] + b * p[2]) / m;
  function solve(ps) {
    let xx = 0, xz = 0, zz = 0, xy = 0, zy = 0;
    for (const [x, y, z, w] of ps) { xx += w * x * x; xz += w * x * z; zz += w * z * z; xy -= w * x * y; zy -= w * z * y; }
    const D = xx * zz - xz * xz;
    return D > 1e-12 * ps.length * ps.length ? [(xy * zz - zy * xz) / D, (zy * xx - xy * xz) / D] : null;
  }
  let seen = null; // ระนาบครั้งก่อน: หน้าปัดยังเอียงเท่าเดิมก็ไม่ต้องค้นใหม่ทั้งตาราง
  function plane(ps) {
    const sure = ps.filter(p => p[3] > 0.6), some = sure.filter((_, i) => i % Math.ceil(sure.length / 400) === 0);
    let best = [-1, 0, 0];
    const fit = (a, b) => { const m = Math.hypot(1, a, b); let n = 0; for (const p of some) if (off(p, a, b, m) < HALF) n++; return n; };
    if (seen && fit(seen[0], seen[1]) >= seen[2] * some.length) best = [0, seen[0], seen[1]];
    else for (let a = -0.8; a <= 0.801; a += 0.04) for (let b = -0.8; b <= 0.801; b += 0.04) {
      const n = fit(a, b);
      if (n > best[0]) best = [n, a, b];
    }
    let [, a, b] = best, used = [];
    for (let r = 0; r < 6; r++) {
      // ช่วงที่มีตัวเลข (มีสีเขียวนอกเส้น) ไม่ใช้หาระนาบ
      const m = Math.hypot(1, a, b), bins = {};
      for (const p of ps) { const k = Math.round(Math.atan2(p[0], -p[2]) * 18), o = bins[k] || (bins[k] = [0, 0, []]), far = off(p, a, b, m); if (far < HALF * 1.6) { o[0]++; o[2].push(p); } else if (far < TOP) o[1]++; }
      used = Object.values(bins).filter(o => o[1] < o[0] * 0.15);
      const q = used.length >= 8 && solve(used.flatMap(o => o[2]));
      if (!q) return null;
      [a, b] = q;
    }
    seen = [a, b, 0.9 * fit(a, b) / some.length];
    return { a, b, bins: used.length };
  }
  function strip(g, N) {
    const out = new Float32Array(COLS * ROWS), k = Math.hypot(N[0], N[1]), A = [N[1] / k, -N[0] / k, 0];
    const F = [-A[1] * N[2], A[0] * N[2], A[1] * N[0] - A[0] * N[1]];
    for (let c = 0; c < COLS; c++) {
      const e = ((c + 0.5) * CELL / R) - COLS * CELL / R / 2, s = Math.sin(e) * R, o = Math.cos(e) * R;
      for (let r = 0; r < ROWS; r++) {
        const t = TOP - (r + 0.5) * CELL, z = t * N[2] + s * A[2] + o * F[2] + S;
        const x = g.cx + g.f * (t * N[0] + s * A[0] + o * F[0]) / z - 0.5, y = g.cy - g.f * (t * N[1] + s * A[1] + o * F[1]) / z - 0.5;
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
        if (i < 0 || j < 0 || i + 1 >= g.n || j + 1 >= g.n) continue;
        const q = (a, b) => { const p = (b * g.n + a) * 4; return green(g.d, p); };
        out[r * COLS + c] = (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
      }
    }
    return out;
  }
  // ก้อนสีเขียวที่สูงพอ เรียงจากซ้ายไปขวา · ชิ้นที่ซ้อนกันในแนวตั้งคือตัวเดียวกัน
  function glyphs(m, th) {
    const lab = new Int16Array(COLS * ROWS), list = [];
    for (let s = 0; s < m.length; s++) {
      if (m[s] < th || lab[s]) continue;
      const id = list.length + 1, st = [s], b = { ids: [id], x0: COLS, x1: 0, y0: ROWS, y1: 0, n: 0 };
      lab[s] = id;
      while (st.length) {
        const p = st.pop(), x = p % COLS, y = (p - x) / COLS;
        b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
        for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < COLS - 1], [p - COLS, y > 0], [p + COLS, y < ROWS - 1]]) if (ok && m[q] >= th && !lab[q]) { lab[q] = id; st.push(q); }
      }
      list.push(b);
    }
    const out = [];
    for (const b of list.filter(b => b.n > 12).sort((p, q) => p.x0 - q.x0)) {
      const a = out.find(a => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1 >= 0.5 * Math.min(a.x1 - a.x0 + 1, b.x1 - b.x0 + 1));
      if (a) { a.ids.push(...b.ids); a.x0 = Math.min(a.x0, b.x0); a.x1 = Math.max(a.x1, b.x1); a.y0 = Math.min(a.y0, b.y0); a.y1 = Math.max(a.y1, b.y1); } else out.push(b);
    }
    return out.filter(b => b.y1 - b.y0 >= ROWS * 0.5).map(b => { b.m = match(lab, b); return b; });
  }
  function match(lab, b) {
    const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, g = new Float32Array(GW * GH), Q = 5, res = [];
    for (let j = 0; j < GH * Q; j++) for (let i = 0; i < GW * Q; i++) if (b.ids.includes(lab[(b.y0 + Math.floor((j + 0.5) * h / GH / Q)) * COLS + b.x0 + Math.floor((i + 0.5) * w / GW / Q)])) g[Math.floor(j / Q) * GW + Math.floor(i / Q)] += 1 / Q / Q;
    const hole = holes(lab, b, false) + holes(lab, b, true); // ขอบขวาที่โดนทับทำให้รูเปิด จึงยอมรับทั้งสองแบบ แล้วให้รูปร่างตัดสิน
    for (const { c, v } of T) for (const [t, ar] of v) {
      let d = 0;
      for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - t[i]);
      res.push([d / g.length + 0.1 * Math.abs(Math.log(w / h / ar)) + (c !== "%" && !hole.includes(c) ? 0.2 : 0), c]);
    }
    b.g = g; b.ar = w / h;
    res.sort((x, y) => x[0] - y[0]);
    return res.filter((x, i) => res.findIndex(y => y[1] === x[1]) === i); // ตัวละหนึ่งแบบที่ใกล้ที่สุด
  }
  // ตัวเลขที่เป็นไปได้ตามจำนวนและตำแหน่งของรู
  function holes(lab, b, wall) {
    const w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3, see = new Uint8Array(w * h), out = [];
    const ink = (x, y) => wall && x === w - 1 && y > 0 && y < h - 1 || x > 0 && y > 0 && x < w - 1 && y < h - 1 && b.ids.includes(lab[(b.y0 + y - 1) * COLS + b.x0 + x - 1]);
    for (let s = 0; s < w * h; s++) {
      if (see[s] || ink(s % w, Math.floor(s / w))) continue;
      const st = [s];
      let n = 0, y0 = h, y1 = 0;
      see[s] = 1;
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p - x) / w;
        n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && !see[q] && !ink(q % w, Math.floor(q / w))) { see[q] = 1; st.push(q); }
      }
      if (s && n >= 6) out.push([(y0 + y1) / 2 / h, (y1 - y0 + 1) / h]);
    }
    if (!out.length) return "12357";
    if (out.length > 1) return "8";
    const [at, tall] = out[0];
    return tall > 0.45 ? "0" : at > 0.56 ? "6" : at < 0.44 ? "9" : "469";
  }
  // เลขพื้นจากแถบ: หา % ก่อน แล้วอ่านสองตัวข้างหน้า · ไม่ชัด = null
  function number(st) {
    // ต้องอ่านได้เลขเดียวกันอย่างน้อยสองระดับความเข้ม และไม่มีระดับไหนอ่านได้เลขอื่น
    const v = [0.22, 0.35, 0.5, 0.65].map(th => numberAt(st, th)).filter(x => x !== null);
    return v.length > 1 && v.every(x => x === v[0]) ? v[0] : null;
  }
  function numberAt(st, th) {
    {
      const G = glyphs(st, th), at = G.findIndex(b => b.m[0][1] === "%" && b.m[0][0] < 0.28);
      if (at < 1 || G[at].x1 > COLS - 3) return null;
      // 5 ต้องชัดกว่าตัวอื่น: 9 กับ 6 ที่รูโดนตัวถัดไปทับดูเหมือน 5 (90% เคยอ่านเป็น 50%)
      const sure = b => b.m[0][1] !== "%" && b.m[0][0] < (b.m[0][1] === "5" ? 0.26 : 0.34) && b.m[1][0] - b.m[0][0] > 0.04 && !(b.m[0][1] === "5" && b.m.some(x => "689".includes(x[1]) && x[0] - b.m[0][0] < 0.12)), near = (p, q) => q.x0 - p.x1 < ROWS / 8;
      const u = G[at - 1], t = G[at - 2];
      if (!sure(u) || !near(u, G[at]) || u.x0 < 3) return null;
      if (t && near(t, u)) {
        if (!sure(t) || t.x0 < 3) return null;
        if (t.m[0][1] !== "0") return +(t.m[0][1] + u.m[0][1]);
        if (u.m[0][1] === "0") return 100;
        return null;
      }
      let clear = u.x0 >= ROWS / 2 + 3;
      for (let x = u.x0 - ROWS / 3; clear && x < u.x0 - 1; x++) for (let y = 0; y < ROWS; y++) if (st[y * COLS + Math.floor(x)] > 0.3) { clear = false; break; }
      if (clear && u.m[0][1] !== "0") return +u.m[0][1];
    }
    return null;
  }
  function parse(g) {
    const ps = [];
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const w = green(g.d, (j * g.n + i) * 4), p = w && lift(g, i, j); if (p) ps.push([...p, w]); }
    if (ps.length < g.n) return null;
    const P = plane(ps);
    if (!P) return null;
    const m = Math.hypot(1, P.a, P.b), N = [P.a / m, 1 / m, P.b / m], st = strip(g, N);
    return { side: N[0], fwd: N[2], pct: number(st) };
  }
  // ในหน้าเกม (ช้า ทำให้เกมสะดุด) ใช้เมื่อเปิดเธรดแยกไม่ได้เท่านั้น
  function read(cv) { const b = place(cv); return b && parse({ ...b, d: pixels(cv, b.x0, b.y0, b.n) }); }
  // ฝั่งเธรดแยก: รับ { box, im: ภาพ หรือ d: พิกเซล } ส่ง { read: ผล } หรือ { blind } = เธรดนี้เปิดภาพไม่ได้
  function work(m, send) {
    let r = null;
    if (m.im && typeof OffscreenCanvas === "undefined") return send({ blind: true });
    try { r = parse({ ...m.box, d: m.im ? pixels(m.im, 0, 0, m.box.n) : new Uint8ClampedArray(m.d) }); } catch (e) { if (m.im) return send({ blind: true }); }
    if (m.im) m.im.close();
    send({ read: r });
  }
  // อ่านในเธรดแยก: เธรดของเกมแค่ตัดภาพลูกส่งไป ไม่ต้องรอพิกเซลและไม่ต้องคิด เกมจึงไม่สะดุด · source = โค้ดทั้งก้อน
  // read(canvas, done) → done(ผล, ms ทั้งหมด, ms ที่เธรดของเกมเสียไป) · ผล null = มองไม่เห็นหน้าปัด, undefined = รอบนี้ใช้ไม่ได้ ลองใหม่
  function scanner(source) {
    let w = null, job = null, tries = 0, how = typeof Worker !== "function" ? 0 : typeof createImageBitmap === "function" ? 2 : 1; // 2 = ส่งภาพ, 1 = ส่งพิกเซล, 0 = อ่านในหน้าเกม
    const finish = r => { const j = job; job = null; if (j) { clearTimeout(j.late); j.done(r, performance.now() - j.at, j.cost); } };
    const shut = () => { if (w) w.terminate(); w = null; };
    const fail = () => { shut(); if (++tries > 1) how = 0; finish(); }; // เธรดตายหรือเงียบ: เปิดใหม่หนึ่งครั้ง
    function open() {
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" })), me = w = new Worker(url);
      w.onmessage = e => {
        if (me !== w) return;
        if (e.data.blind) { how = 1; finish(); } else if (e.data.read !== undefined) { tries = 0; finish(e.data.read); } else URL.revokeObjectURL(url);
      };
      w.onerror = e => { e.preventDefault(); if (me === w) fail(); };
    }
    return {
      busy: () => !!job, slow: () => !how,
      read(cv, done) {
        const b = place(cv), j = job = { done, at: performance.now(), cost: 0, late: setTimeout(fail, 5000) };
        if (!b) return finish(null);
        try {
          if (!how) return finish(read(cv));
          if (!w) open();
          const spend = f => { const t = performance.now(); f(); j.cost += performance.now() - t; };
          if (how > 1) { let cut; spend(() => { cut = createImageBitmap(cv, b.x0, b.y0, b.n, b.n); }); cut.then(im => { if (job === j && w) spend(() => w.postMessage({ box: b, im }, [im])); else im.close(); }).catch(() => { how = 1; if (job === j) finish(); }); }
          else spend(() => { const d = pixels(cv, b.x0, b.y0, b.n).buffer; w.postMessage({ box: b, d }, [d]); });
        } catch (e) { fail(); }
      },
      close() { if (job) clearTimeout(job.late); job = null; shut(); }
    };
  }
  return { read, work, scanner };
})();
