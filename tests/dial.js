/* วาดหน้าปัดลูกจำลองตามรูปทรงที่เกมใช้ (ฟอนต์ของเครื่อง ไม่ใช่ฟอนต์ของเกม) สำหรับทดสอบ src/lie.js */
window.drawDial = (c, k, cx, cy, { side = 0, fwd = 0, pct = 100, spin = 0, font = "Arial Rounded MT Bold", ball = "#999", point = true, paint = null }) => {
  const S = 1.8, F = 28 / Math.tan(Math.asin(0.157 / S)) * k, ny = Math.sqrt(1 - side * side - fwd * fwd), N = [side, ny, fwd], q = Math.hypot(side, ny);
  const A = [ny / q, -side / q, 0], B = [-A[1] * fwd * -1 * -1, 0, 0];
  B[0] = A[1] * N[2]; B[1] = -A[0] * N[2]; B[2] = A[0] * N[1] - A[1] * N[0];
  const at = (e, t) => [0, 1, 2].map(i => t * N[i] + 0.17 * (-Math.sin(e) * A[i] + Math.cos(e) * B[i])), px = p => [cx + F * p[0] / (p[2] + S), cy - F * p[1] / (p[2] + S)];
  const back = p => { const z = p[2] + S, i = p[0] ** 2 + p[1] ** 2 + z * z, a = -2 * S * z, o = a * a - 4 * i * (S * S - 0.157 ** 2); if (o < 0) return false; const s = (-a - Math.sqrt(o)) / 2 / i; return s > 0 && s < 1; };
  c.fillStyle = "#111"; c.beginPath(); c.arc(cx, cy, 30 * k, 0, 7); c.fill();
  c.fillStyle = ball; c.beginPath(); c.arc(cx, cy, 28 * k, 0, 7); c.fill();
  if (paint) { const q = paint[1] / 100 - 0.05; c.globalAlpha = 128 / 255; c.fillStyle = paint[0]; c.fillRect(cx - 32 * k, cy + (q * 64 - 32) * k, 64 * k, (1 - q) * 64 * k); c.globalAlpha = 1; } // แถบสีบนลูกตอนอยู่ในทราย หญ้า หิมะ
  const O = pct === 100 ? 12 : 16, u = Math.PI * 2 / O;
  c.strokeStyle = "rgb(0,255,150)"; c.lineWidth = F * 0.01275 / S; c.beginPath();
  for (let i = 0; i < O; i++) if (i % (O / 2) >= 2) for (let j = 0; j < 6; j++) { const a = at((i + j / 6) * u + spin, 0), b = at((i + (j + 1) / 6) * u + spin, 0); if (!back(at((i + (j + 0.5) / 6) * u + spin, 0))) { c.moveTo(...px(a)); c.lineTo(...px(b)); } }
  c.stroke();
  const sp = [...(pct + "%")].map(ch => {
    const s = document.createElement("canvas"), g = s.getContext("2d"), z = 48 / 16; s.height = 48; g.font = `900 ${12 * z}px "${font}"`;
    const w = Math.min(ch === "%" ? 8 : 5.4, g.measureText(ch).width / z) + 2.6; s.width = Math.round(w * z);
    g.font = `900 ${12 * z}px "${font}"`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 2.6 * z; g.strokeStyle = "#000"; g.fillStyle = "rgb(0,255,150)";
    const fit = Math.min(1, (w - 2.4) * z / g.measureText(ch).width); g.translate(s.width / 2, 25); g.scale(fit, 1); g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0);
    return [s, w];
  });
  const all = sp.reduce((a, x) => a + x[1], 0) - 3 * (sp.length - 1), arc = 0.1 * all / Math.PI;
  for (const t of [0, Math.PI]) { let s = 0; for (const [im, w] of sp) {
    const f = (s / all - 0.5) * arc + u + t + spin, p = ((s + w) / all - 0.5) * arc + u + t + spin; s += w - 3;
    if (back(at((f + p) / 2, 0))) continue;
    const m = px(at(f, 0.051)), h = px(at(p, 0.051)), g = px(at(f, -0.051)), a = h[0] - m[0], b = h[1] - m[1], x = g[0] - m[0], y = g[1] - m[1];
    if (a * y - b * x <= 0) continue;
    c.save(); c.transform(a, b, x, y, m[0], m[1]); c.drawImage(im, 0, 0, 1, 1); c.restore();
  } }
  if (point) { c.fillStyle = "#28f"; c.beginPath(); c.arc(cx, cy, 5 * k, 0, 7); c.fill(); }
};
// หน้าปัดลมแบบเกมรุ่น 2026-12-29: วงแหวนทึบ พื้นโปร่งแสง ลูกศร 3 มิติหมุนรอบแกน และเลขลมขอบดำ · u = พิกเซลต่อหน่วย (x, y) = แกนลูกศร
// deg = ทิศลมเทียบทิศที่กล้องหัน (+ = ขวา) roll = หมุนรอบแกน (เรเดียน) top = มุมสูง · คำนวณแยกจาก src/wind.js
window.drawWind = (c, u, x, y, { deg = 0, roll = 0, ws = 0, top = false, color = "#fff", font = "Arial Rounded MT Bold", calm = false }) => {
  c.save(); c.translate(x, y); c.scale(u, u);
  c.fillStyle = "rgba(48,48,48,.463)"; c.beginPath(); c.arc(0, 0, 33, 0, 7); c.fill(); c.strokeStyle = "#e1e1e1"; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 37, 0, 7); c.stroke();
  if (ws >= 0.1) {
    const w = -deg * Math.PI / 180, T = 70 * Math.PI / 180, see = ([a, b, z]) => { const p = a * Math.cos(roll) - b * Math.sin(roll), h = a * Math.sin(roll) + b * Math.cos(roll), X = p * Math.cos(w) + z * Math.sin(w), Z = z * Math.cos(w) - p * Math.sin(w), k = 300 / (212.5 - (top ? h : h * Math.sin(T) + Z * Math.cos(T))); return [X * k, (top ? Z : Z * Math.sin(T) - h * Math.cos(T)) * k]; };
    const loop = (z, pts) => [...pts.map(([a, b]) => [a, b, z]), ...pts.slice().reverse().map(([a, b]) => [-a, b, z]), ...pts.map(([a, b]) => [-a, -b, z]), ...pts.slice().reverse().map(([a, b]) => [a, -b, z])];
    const face = p => { c.beginPath(); p.map(see).forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); c.stroke(); }, skin = (a, b) => a.forEach((_, i) => { const j = (i + 1) % a.length; face([a[i], a[j], b[j], b[i]]); });
    const tail = loop(14.67, [[8.55, 1.12], [5.28, 3.38], [0, 4.03]]), neck = loop(-0.98, [[6.6, 0.98], [4.05, 2.74], [0, 3.21]]), wing = loop(-0.98, [[13.17, 0.2], [7.22, 2.01], [0, 3.21]]), tip = loop(-13.23, [[0, 0.95], [0, 0.95], [0, 0.95]]), end = tip.map(p => [0, p[1] * 0.2, -15.79]);
    c.fillStyle = c.strokeStyle = "#1e96e1"; c.lineWidth = 0.05; face(tail); skin(tail, neck); face(wing); skin(wing, tip); skin(wing, end); skin(tip, end);
  }
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = "#000"; c.fillStyle = color; c.lineWidth = 3;
  if (calm) { c.font = "800 12px sans-serif"; c.fillStyle = "#1afd00"; c.textAlign = "right"; c.strokeText("Wind 1m", 34, 24); c.fillText("Wind 1m", 34, 24); }
  else { // เลขสูง 12 กว้าง 8 ตัว m สูง 9.5 กว้าง 14 หน่วย ขอบล่างเท่ากัน (วัดจากภาพหน้าจอจริง)
    const put = (ch, x0, x1, h) => { c.save(); c.font = `900 40px "${font}"`; c.textAlign = "left"; c.textBaseline = "alphabetic"; const m = c.measureText(ch), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a = m.actualBoundingBoxAscent, b = m.actualBoundingBoxDescent; c.translate(x0, 32); c.scale((x1 - x0) / w, h / (a + b)); c.translate(m.actualBoundingBoxLeft, -b); c.lineWidth = 9; c.strokeText(ch, 0, 0); c.fillText(ch, 0, 0); c.restore(); };
    let p = 21; for (const ch of [...(Math.round(ws) + "")].reverse()) { const w = ch === "1" ? 4.5 : 8; put(ch, p - w, p, 12); p -= w + 1.8; } put("m", 23, 37, 9.5);
  }
  c.restore();
};
