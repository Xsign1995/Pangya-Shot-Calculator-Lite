/* เปิดไฟล์แผนที่พื้น (.pgmap) ที่ผู้ใช้เลือกเองจากในเครื่อง · ในโค้ดนี้ไม่มีข้อมูลแผนที่
   พิกัดเป็นหน่วยของฉาก (3.2 ต่อหลา) */
const PGMap = (() => {
  // blob = File หรือ Blob · คืน { holes, load(hole) } · ไฟล์ผิดรูปแบบ = โยนข้อผิดพลาด
  async function open(blob) {
    const h = new DataView(await blob.slice(0, 8).arrayBuffer());
    if (h.byteLength < 8 || h.getUint32(0) !== 0x50474d31) throw Error("ไม่ใช่ไฟล์แผนที่");
    const at = 8 + h.getUint32(4, true);
    if (at > blob.size) throw Error("ไฟล์แผนที่ไม่ครบ");
    const head = JSON.parse(await blob.slice(8, at).text()), last = head.holes[head.holes.length - 1];
    if (head.format !== 1) throw Error("ไฟล์แผนที่คนละรุ่น");
    if (!last || at + last.off + last.len !== blob.size) throw Error("ไฟล์แผนที่ไม่ครบ");
    return { holes: head.holes, load: e => load(blob.slice(at + e.off, at + e.off + e.len)) };
  }
  async function load(part) {
    const buf = await new Response(part.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const { nv, nt, q } = meta, d = new Int32Array(buf, 4 + n, 3 * nv + 3 * nt), xyz = new Float32Array(3 * nv);
    for (let a = 0; a < 3; a++) for (let i = 0, s = 0; i < nv; i++) xyz[i * 3 + a] = (s += d[a * nv + i]) / q;
    const tri = new Float32Array(9 * nt);
    for (let i = 0, s = 0; i < 3 * nt; i++) { s += d[3 * nv + i]; tri.set(xyz.subarray(s * 3, s * 3 + 3), i * 3); }
    return grid({ ...meta, tri, kind: new Uint8Array(buf, 4 + n + 12 * (nv + nt), nt) });
  }
  // ตารางช่องไว้หาสามเหลี่ยมใต้จุดได้เร็ว
  function grid(m) {
    const t = m.tri, N = m.nt, lo = [1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0];
    for (let i = 0; i < t.length; i += 3) for (let a = 0; a < 2; a++) { const v = t[i + a * 2]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    const cell = Math.max((hi[0] - lo[0]) / 128, (hi[1] - lo[1]) / 128, 4), nx = Math.floor((hi[0] - lo[0]) / cell) + 1, nz = Math.floor((hi[1] - lo[1]) / cell) + 1;
    const each = f => {
      for (let i = 0; i < N; i++) {
        const k = i * 9, r = a => [Math.min(t[k + a], t[k + a + 3], t[k + a + 6]), Math.max(t[k + a], t[k + a + 3], t[k + a + 6])], x = r(0), z = r(2);
        for (let c = Math.floor((z[0] - lo[1]) / cell); c <= Math.floor((z[1] - lo[1]) / cell); c++)
          for (let b = Math.floor((x[0] - lo[0]) / cell); b <= Math.floor((x[1] - lo[0]) / cell); b++) f(c * nx + b, i);
      }
    };
    const start = new Int32Array(nx * nz + 1);
    each(c => start[c + 1]++);
    for (let i = 0; i < nx * nz; i++) start[i + 1] += start[i];
    const pos = start.slice(), list = new Int32Array(start[nx * nz]);
    each((c, i) => { list[pos[c]++] = i; });
    // พื้นทุกชั้นที่จุด (x, z) สูงสุดก่อน: [{ y, kind: [ชนิด, roll, bound, แรงต่ำสุด, แรงสูงสุด], n: [x, y, z] }]
    m.at = (x, z) => {
      const b = Math.floor((x - lo[0]) / cell), c = Math.floor((z - lo[1]) / cell), out = [];
      if (b < 0 || c < 0 || b >= nx || c >= nz) return out;
      for (let j = start[c * nx + b]; j < start[c * nx + b + 1]; j++) {
        const i = list[j], k = i * 9, ax = t[k], az = t[k + 2], cx = t[k + 6], cz = t[k + 8], bx = t[k + 3], bz = t[k + 5];
        const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(D) < 1e-9) continue;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D, w = 1 - u - v;
        if (Math.min(u, v, w) < -1e-5) continue;
        const e = [bx - ax, t[k + 4] - t[k + 1], bz - az], f = [cx - ax, t[k + 7] - t[k + 1], cz - az];
        let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
        out.push({ y: u * t[k + 1] + v * t[k + 4] + w * t[k + 7], kind: m.kinds[m.kind[i]], n: n.map(q => q / l) });
      }
      return out.sort((p, q) => q.y - p.y);
    };
    // เขตของหลุม: outline = เขตเล่น, ib = เขต OB ย่อย · น้ำ = กล่องน้ำ ทะเล และแม่น้ำ (พื้นต่ำกว่าระดับน้ำ)
    const inside = (p, x, z) => {
      let r = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][2] > z !== p[j][2] > z && x < (p[j][0] - p[i][0]) * (z - p[i][2]) / (p[j][2] - p[i][2]) + p[i][0]) r = !r;
      return r;
    };
    const named = re => m.nodes.filter(n => re.test(n[0]) && n[2].length > 2).map(n => n[2]);
    const play = named(/^outline/), ob = named(/^\*?ib/), wet = named(/^sea/).map(p => [p, p[0][1] - 1]);
    // riverex: จุดเป็นคู่ซ้าย-ขวาตามลำน้ำ
    for (const p of named(/^riverex/)) for (let i = 0; i + 3 < p.length; i += 2) wet.push([[p[i], p[i + 1], p[i + 3], p[i + 2]], Math.min(p[i][1], p[i + 1][1], p[i + 2][1], p[i + 3][1]) - 1]);
    for (const [x0, z0, x1, z1, y] of m.boxes || []) wet.push([[[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], y]);
    m.out = (x, z) => play.length > 0 && !play.some(p => inside(p, x, z)) || ob.some(p => inside(p, x, z));
    // ชนิดพื้นชั้นบนสุดที่ไม่สูงกว่า below
    m.ground = (x, z, below = 1 / 0) => {
      const s = m.at(x, z).find(a => a.y <= below);
      if (!s) return "outOfBounds";
      if (wet.some(([p, y]) => s.y < y && inside(p, x, z))) return "water";
      return m.out(x, z) ? "outOfBounds" : s.kind[0];
    };
    // จุดแรกที่เส้นตรง a → b แตะพื้น: { p, n } หรือ null
    m.hit = (a, b) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], col = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / cell)));
      let best = null;
      for (let c = col(Math.min(a[2], b[2]), lo[1], nz); c <= col(Math.max(a[2], b[2]), lo[1], nz); c++)
        for (let e = col(Math.min(a[0], b[0]), lo[0], nx); e <= col(Math.max(a[0], b[0]), lo[0], nx); e++)
          for (let j = start[c * nx + e]; j < start[c * nx + e + 1]; j++) {
            const k = list[j] * 9, u = [t[k + 3] - t[k], t[k + 4] - t[k + 1], t[k + 5] - t[k + 2]], v = [t[k + 6] - t[k], t[k + 7] - t[k + 1], t[k + 8] - t[k + 2]];
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], D = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]);
            if (Math.abs(D) < 1e-9) continue;
            const w = [a[0] - t[k], a[1] - t[k + 1], a[2] - t[k + 2]], f = (w[0] * n[0] + w[1] * n[1] + w[2] * n[2]) / D;
            if (f < 0 || f > 1 || best && f >= best.f) continue;
            const q = [w[1] * d[2] - w[2] * d[1], w[2] * d[0] - w[0] * d[2], w[0] * d[1] - w[1] * d[0]], g = (v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) / D, h = -(u[0] * q[0] + u[1] * q[1] + u[2] * q[2]) / D;
            if (g < -1e-6 || h < -1e-6 || g + h > 1 + 1e-6) continue;
            const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
            best = { f, p: [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f], n: n.map(x => x / l) };
          }
      return best;
    };
    return m;
  }
  return { open, load };
})();
