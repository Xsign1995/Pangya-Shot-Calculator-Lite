/* เปิดไฟล์แผนที่พื้น (.pgmap) ที่ผู้ใช้เลือกเองจากในเครื่อง · ในโค้ดนี้ไม่มีข้อมูลแผนที่
   พิกัดเป็นหน่วยของฉาก (3.2 ต่อหลา) */
const PGMap = (() => {
  // blob = File หรือ Blob · คืน { holes, load(hole), objects(hole) = ก้อนสิ่งปลูกสร้างของหลุมนั้น หรือ null (ไฟล์รุ่นเก่า) } · ไฟล์ผิดรูปแบบ = โยนข้อผิดพลาด
  async function open(blob) {
    const h = new DataView(await blob.slice(0, 8).arrayBuffer());
    if (h.byteLength < 8 || h.getUint32(0) !== 0x50474d31) throw Error("ไม่ใช่ไฟล์แผนที่");
    const at = 8 + h.getUint32(4, true);
    if (at > blob.size) throw Error("ไฟล์แผนที่ไม่ครบ");
    const head = JSON.parse(await blob.slice(8, at).text()), last = head.holes[head.holes.length - 1];
    if (head.format !== 1) throw Error("ไฟล์แผนที่คนละรุ่น");
    if (!last || at + last.off + last.len !== blob.size) throw Error("ไฟล์แผนที่ไม่ครบ");
    return { rev: head.rev, holes: head.holes, load: e => load(blob.slice(at + e.off, at + e.off + e.len)), objects: async e => e.objLen ? unzip(blob.slice(at + e.obj, at + e.obj + e.objLen)) : null };
  }
  // คลาย gzip ด้วยเบราว์เซอร์ก่อน · เบราว์เซอร์เก่าหรือคลายไม่ได้ ใช้โค้ดข้างล่าง
  async function unzip(part) {
    try { return await new Response(part.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch (e) { return inflate(new Uint8Array(await part.arrayBuffer())); }
  }
  function inflate(b) {
    if (b[0] !== 31 || b[1] !== 139 || b[3] || b.length < 18) // ไฟล์ของโปรแกรมไม่มีส่วนหัวเสริม
      throw Error("ไฟล์แผนที่ไม่ถูกต้อง");
    const end = b.length - 8, size = new DataView(b.buffer, b.byteOffset).getUint32(end + 4, true), o = new Uint8Array(size);
    let p = 10, n = 0, hold = 0, have = 0;
    const bits = k => { while (have < k) { if (p >= end) throw Error("ไฟล์แผนที่ไม่ครบ"); hold |= b[p++] << have; have += 8; } const v = hold & (1 << k) - 1; hold >>>= k; have -= k; return v; };
    const tree = len => { // รหัส Huffman แบบเรียงตามความยาว
      const count = new Uint16Array(16), at = new Uint16Array(16), sym = new Uint16Array(len.length);
      for (const l of len) if (l) count[l]++;
      for (let i = 1; i < 15; i++) at[i + 1] = at[i] + count[i];
      len.forEach((l, i) => { if (l) sym[at[l]++] = i; });
      return () => { for (let l = 1, code = 0, first = 0, i = 0; l < 16; l++) { code |= bits(1); if (code - first < count[l]) return sym[i + code - first]; i += count[l]; first = first + count[l] << 1; code <<= 1; } throw Error("ไฟล์แผนที่เสีย"); };
    };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = i => i < 8 || i === 28 ? 0 : (i >> 2) - 1, DX = i => i < 4 ? 0 : (i >> 1) - 1, DB = i => i < 4 ? i + 1 : (2 + (i & 1) << DX(i)) + 1;
    for (let last = 0; !last;) {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        hold = have = 0;
        const l = b[p] + b[p + 1] * 256; p += 4;
        if (p + l > end || n + l > size) throw Error("ไฟล์แผนที่ไม่ครบ");
        o.set(b.subarray(p, p + l), n); p += l; n += l;
        continue;
      }
      if (type === 3) throw Error("ไฟล์แผนที่เสีย");
      let len = [], nl = 288, lit, dist;
      if (type === 1) { for (let i = 0; i < 288; i++) len.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8); for (let i = 0; i < 30; i++) len.push(5); }
      else {
        nl = bits(5) + 257;
        const nd = bits(5) + 1, nc = bits(4) + 4, c = new Array(19).fill(0);
        for (let i = 0; i < nc; i++) c[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
        const next = tree(c);
        while (len.length < nl + nd) { const s = next(); if (s < 16) len.push(s); else { const v = s === 16 ? len[len.length - 1] : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r--;) len.push(v); } }
      }
      lit = tree(len.slice(0, nl)); dist = tree(len.slice(nl));
      for (let s; (s = lit()) !== 256;) {
        if (s < 256) { o[n++] = s; continue; }
        const l = LB[s - 257] + bits(LX(s - 257)), q = dist(), d = DB(q) + bits(DX(q));
        if (d > n || n + l > size) throw Error("ไฟล์แผนที่เสีย");
        for (let i = 0; i < l; i++, n++) o[n] = o[n - d];
      }
    }
    if (n !== size) throw Error("ไฟล์แผนที่ไม่ครบ");
    return o.buffer;
  }
  async function load(part) {
    return parse(await unzip(part));
  }
  // buf เก็บไว้ส่งให้เธรดคำนวณ (style.js)
  function parse(buf) {
    const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const { nv, nt, q } = meta, d = new Int32Array(buf, 4 + n, 3 * nv + 3 * nt), xyz = new Float32Array(3 * nv);
    for (let a = 0; a < 3; a++) for (let i = 0, s = 0; i < nv; i++) xyz[i * 3 + a] = (s += d[a * nv + i]) / q;
    const tri = new Float32Array(9 * nt);
    for (let i = 0, s = 0; i < 3 * nt; i++) { s += d[3 * nv + i]; tri.set(xyz.subarray(s * 3, s * 3 + 3), i * 3); }
    return grid({ ...meta, buf, tri, kind: new Uint8Array(buf, 4 + n + 12 * (nv + nt), nt) });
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
    // ฝนตก: พื้นเปียกเด้งน้อยลง ฝืดขึ้น และ % พื้นลดลง (ตารางของเกม อยู่ในไฟล์แผนที่) · ไฟล์รุ่นเก่าไม่มี = เหมือนพื้นแห้ง
    const dry = m.kinds;
    m.rain = on => { m.kinds = on ? dry.map(([k, r, b, lo, hi, B = 1, R = 1, d = 0]) => [k, r * R, b * B, lo + d, hi + d, B, R, d, true]) : dry; };
    // โซนลมพิเศษ (สูตรเดียวกับ pgengine.py: _zone_wind, wind_at): ลูกอยู่ในกล่องใช้ลมของกล่องแทนลมหลุม ซ้อนกันเฉลี่ยตามระยะจากกลางกล่อง
    // คืน f(x, y, z) → ลม [x, y, z] ในแกนแผนที่ หรือ null = อยู่นอกกล่อง · ไม่มีโซน = null
    m.gust = speed => {
      if (!m.zones) return null;
      const Z = m.zones.map(z => {
        const v = z[7], n = z[6] === "*" ? speed * v : z[6] === "-" ? Math.max(0, speed - v) : z[6] === "=" ? v : speed + v, a = z[8] * Math.PI / 180, p = z[9] * Math.PI / 180, r = Math.cos(p) * n;
        return { z, w: [-Math.sin(a) * r, Math.sin(p) * n, Math.cos(a) * r] };
      });
      const has = (z, x, y, w) => z[0] <= x && x <= z[3] && z[1] <= y && y <= z[4] && z[2] <= w && w <= z[5];
      const near = (z, x, y, w) => 1 - 2 * Math.hypot((z[0] + z[3]) / 2 - x, (z[1] + z[4]) / 2 - y, (z[2] + z[5]) / 2 - w) / Math.hypot(z[3] - z[0], z[4] - z[1], z[5] - z[2]);
      return (x, y, w) => {
        const a = Z.find(a => has(a.z, x, y, w)), b = a && Z[a.z[10]];
        if (!a) return null;
        if (!b || !has(b.z, x, y, w)) return a.w;
        const s = near(a.z, x, y, w), t = near(b.z, x, y, w);
        return s + t ? a.w.map((v, i) => (v * s + b.w[i] * t) / (s + t)) : a.w;
      };
    };
    // ลมโซนในแกนของ PGEngine (ขวา, สูง, ไปตามแนว phi) สำหรับลูกที่ยิงจาก ball
    m.flow = (ball, phi, speed) => {
      const f = m.gust(speed), c = Math.cos(phi * Math.PI / 180), s = Math.sin(phi * Math.PI / 180);
      return f && ((x, y, z) => { const w = f(ball[0] + z * c - x * s, ball[1] + y, ball[2] - z * s - x * c); return w && [-w[0] * s - w[2] * c, w[1], w[0] * c - w[2] * s]; });
    };
    // เขตของหลุม: outline = เขตเล่น, ib = เขต OB ย่อย · น้ำ = กล่องน้ำ ทะเล และแม่น้ำ (พื้นต่ำกว่าระดับน้ำ)
    const frame = new Map(); // กรอบของแต่ละเขต: อยู่นอกกรอบไม่ต้องไล่เช็คทุกด้าน
    const inside = (p, x, z) => {
      let f = frame.get(p);
      if (!f) { const X = p.map(v => v[0]), Z = p.map(v => v[2]); frame.set(p, f = [Math.min(...X) - 1, Math.max(...X) + 1, Math.min(...Z) - 1, Math.max(...Z) + 1]); }
      if (x < f[0] || x > f[1] || z < f[2] || z > f[3]) return false;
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
      const s = m.under(x, z, below, -1e-5); // เผื่อขอบเท่ากับ m.at
      if (!s) return "outOfBounds";
      if (wet.some(([p, y]) => s.y < y && inside(p, x, z))) return "water";
      return m.out(x, z) ? "outOfBounds" : m.kinds[m.kind[s.t]][0];
    };
    // ชั้นบนสุดที่จุดนั้น: ความสูง · น้ำ OB หรือไม่มีพื้น = null
    m.safe = (x, z) => {
      const g = m.under(x, z, 1 / 0);
      if (!g || /^(water|outOfBounds|hazard|none)$/.test(m.kinds[m.kind[g.t]][0]) || wet.some(([p, y]) => g.y < y && inside(p, x, z)) || m.out(x, z)) return null;
      return g.y;
    };
    // ชนพื้นแบบเกม (กติกาเดียวกับ terrain.py ของโปรแกรม PC) · ระนาบหันขึ้นเสมอ ด้านเดิมหันลง = ชนได้จากข้างใต้ด้วย
    let pl = null, two = null, wall = null, near = null, span = null; // near = กรอบแนวราบที่ลูกจะชนสามเหลี่ยมนี้ได้ [x ต่ำสุด, สูงสุด, z ต่ำสุด, สูงสุด]
    const col = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / cell)));
    function planes() {
      near = new Float32Array(4 * N); span = new Float32Array(2 * N); pl = new Float64Array(4 * N); two = new Uint8Array(N); wall = new Uint8Array(nx * nz);
      for (let i = 0, k = 0; i < N; i++, k += 9) {
        const ux = t[k + 3] - t[k], uy = t[k + 4] - t[k + 1], uz = t[k + 5] - t[k + 2], vx = t[k + 6] - t[k], vy = t[k + 7] - t[k + 1], vz = t[k + 8] - t[k + 2];
        const a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx, L = Math.sqrt(a * a + b * b + c * c), q = L > 1e-12 ? (b < 0 ? -1 : 1) / L : 0;
        two[i] = b < 0 ? 1 : 0;
        span[2 * i] = Math.min(t[k + 1], t[k + 4], t[k + 7]); span[2 * i + 1] = Math.max(t[k + 1], t[k + 4], t[k + 7]);
        // sweep เผื่อขอบ 0.05 · ที่มุมแหลมจึงยื่นออกไปได้ถึง 0.05 / sin(ครึ่งมุม)
        const sharp = (o, p, q) => { let d = 0, P = 0, Q = 0; for (let j = 0; j < 3; j++) { const e = t[k + p + j] - t[k + o + j], f = t[k + q + j] - t[k + o + j]; d += e * f; P += e * e; Q += f * f; } const s = Math.sqrt((1 - d / Math.sqrt(P * Q)) / 2); return s > 1e-6 ? 0.0501 / s : 1e9; };
        const e = 0.01 + Math.max(sharp(0, 3, 6), sharp(3, 6, 0), sharp(6, 0, 3));
        for (let a = 0; a < 3; a += 2) { near[i * 4 + a] = Math.min(t[k + a], t[k + a + 3], t[k + a + 6]) - e; near[i * 4 + a + 1] = Math.max(t[k + a], t[k + a + 3], t[k + a + 6]) + e; }
        pl.set([a * q, b * q, c * q, -(a * q * t[k] + b * q * t[k + 1] + c * q * t[k + 2])], i * 4);
      }
      for (let c = 0; c < nx * nz; c++) for (let j = start[c]; j < start[c + 1]; j++) if (pl[list[j] * 4 + 1] < 0.5 || two[list[j]]) wall[c] = 1;
    }
    /* ตารางที่ under กับ sweep ใช้ · refine() = เปลี่ยนเป็นช่องเล็กลง 8 เท่า ช่องหนึ่งเก็บเฉพาะสามเหลี่ยมที่พาดผ่านช่องนั้นจริง (เผื่อขอบเท่าที่ sweep ยอมให้)
       ผลเหมือนตารางเดิม ลูกที่ไหลบนน้ำแข็งคิดเร็วขึ้นราวหนึ่งในสาม · ใช้เวลาสร้างหลายสิบ ms จึงเรียกเฉพาะในเธรดที่ยิงลูกจำนวนมาก (ลายพิเศษ) */
    const EDGE = 0.06;
    let ts = start, tl = list, tx = nx, tz = nz, tc = cell;
    const spot = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / tc)));
    m.refine = () => {
      if (tc < cell) return;
      if (!pl) planes();
      const f = Math.max(cell / 8, 1), X = Math.floor((hi[0] - lo[0]) / f) + 1, Z = Math.floor((hi[1] - lo[1]) / f) + 1, A = new Float64Array(9), at = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / f)));
      const each = put => {
        for (let i = 0, k = 0; i < N; i++, k += 9) {
          for (let j = 0; j < 9; j += 3) { // เส้นตรงของแต่ละด้าน: ในสามเหลี่ยม (เผื่อขอบ) = ไม่ติดลบทั้งสามด้าน · ตั้งฉากจนเป็นเส้น = ใช้แค่กรอบ
            const x = t[k + j], z = t[k + j + 2], n = (j + 3) % 9, o = (j + 6) % 9, ex = t[k + n] - x, ez = t[k + n + 2] - z, L = Math.sqrt(ex * ex + ez * ez) || 1, d = (ex * (t[k + o + 2] - z) - ez * (t[k + o] - x)) / L, s = Math.abs(d) < 1e-3 ? 0 : d < 0 ? -1 / L : 1 / L;
            A[j] = -ez * s; A[j + 1] = ex * s; A[j + 2] = (ez * x - ex * z) * s + EDGE;
          }
          // กรอบที่ลูกจะชนได้ แต่ไม่เกินช่องใหญ่ที่สามเหลี่ยมนี้อยู่
          const big = (a, q) => { const u = Math.min(t[k + a], t[k + a + 3], t[k + a + 6]), v = Math.max(t[k + a], t[k + a + 3], t[k + a + 6]), o = lo[q]; return [Math.max(near[i * 4 + a], o + Math.floor((u - o) / cell) * cell), Math.min(near[i * 4 + a + 1], o + (Math.floor((v - o) / cell) + 1) * cell)]; }, [x0, x1] = big(0, 0), [z0, z1] = big(2, 1);
          for (let c = at(z0, lo[1], Z), c1 = at(z1, lo[1], Z); c <= c1; c++) for (let b = at(x0, lo[0], X), b1 = at(x1, lo[0], X); b <= b1; b++) {
            const x = lo[0] + b * f, z = lo[1] + c * f;
            let ok = true;
            for (let j = 0; j < 9 && ok; j += 3) ok = A[j] * (A[j] > 0 ? x + f : x) + A[j + 1] * (A[j + 1] > 0 ? z + f : z) + A[j + 2] >= -1e-6;
            if (ok) put(c * X + b, i);
          }
        }
      }, s = new Int32Array(X * Z + 1);
      each(c => s[c + 1]++);
      for (let i = 0; i < X * Z; i++) s[i + 1] += s[i];
      const pos = s.slice(), l = new Int32Array(s[X * Z]);
      each((c, i) => { l[pos[c]++] = i; });
      ts = s; tl = l; tx = X; tz = Z; tc = f;
    };
    m.up = i => { if (!pl) planes(); return [pl[i * 4], pl[i * 4 + 1], pl[i * 4 + 2]]; };
    // สามเหลี่ยมชั้นสูงสุดที่ไม่สูงกว่า below: { t, y } หรือ null
    m.under = (x, z, below, eps = -1e-6) => {
      const b = Math.floor((x - lo[0]) / tc), c = Math.floor((z - lo[1]) / tc);
      let best = -1, by = 0;
      if (b < 0 || c < 0 || b >= tx || c >= tz) return null;
      for (let j = ts[c * tx + b], e = ts[c * tx + b + 1]; j < e; j++) {
        const i = tl[j], k = i * 9, x1 = t[k], z1 = t[k + 2], x2 = t[k + 3], z2 = t[k + 5], x3 = t[k + 6], z3 = t[k + 8], d = (z2 - z3) * (x1 - x3) + (x3 - x2) * (z1 - z3);
        if (Math.abs(d) < 1e-9) continue;
        const u = ((z2 - z3) * (x - x3) + (x3 - x2) * (z - z3)) / d, v = ((z3 - z1) * (x - x3) + (x1 - x3) * (z - z3)) / d, w = 1 - u - v;
        if (u < eps || v < eps || w < eps) continue;
        const y = u * t[k + 1] + v * t[k + 4] + w * t[k + 7];
        if (y <= below && (best < 0 || y > by)) { best = i; by = y; }
      }
      return best < 0 ? null : { t: best, y: by };
    };
    // ช่องที่ส่วนของเส้นผ่านมีผนังหรือเพดานไหม
    m.steep = (x0, z0, x1, z1) => {
      if (!pl) planes();
      for (let c = col(Math.min(z0, z1) - 0.3, lo[1], nz); c <= col(Math.max(z0, z1) + 0.3, lo[1], nz); c++)
        for (let b = col(Math.min(x0, x1) - 0.3, lo[0], nx); b <= col(Math.max(x0, x1) + 0.3, lo[0], nx); b++) if (wall[c * nx + b]) return true;
      return false;
    };
    // ลูกรัศมี rad วิ่ง a → b ชนพื้นตรงไหนก่อน: { t, tri, normal, point } หรือ null
    m.sweep = (a, b, rad) => {
      if (!pl) planes();
      const mg = 0.0501 + 2 * rad, mc = 0.05 + rad, y0 = Math.min(a[1], b[1]) - mg, y1 = Math.max(a[1], b[1]) + mg;
      const x0 = Math.min(a[0], b[0]) - rad, x1 = Math.max(a[0], b[0]) + rad, z0 = Math.min(a[2], b[2]) - rad, z1 = Math.max(a[2], b[2]) + rad;
      let best = null;
      const c1 = spot(Math.max(a[2], b[2]) + mc, lo[1], tz), e0 = spot(Math.min(a[0], b[0]) - mc, lo[0], tx), e1 = spot(Math.max(a[0], b[0]) + mc, lo[0], tx);
      for (let c = spot(Math.min(a[2], b[2]) - mc, lo[1], tz); c <= c1; c++)
        for (let e = e0; e <= e1; e++)
          for (let j = ts[c * tx + e], z = ts[c * tx + e + 1]; j < z; j++) {
            const i = tl[j], k = i * 9, p = i * 4;
            if (x1 < near[p] || x0 > near[p + 1] || z1 < near[p + 2] || z0 > near[p + 3]) continue;
            if (span[2 * i] > y1 || span[2 * i + 1] < y0) continue;
            const X = pl[p], Y = pl[p + 1], Z = pl[p + 2], S = X * a[0] + Y * a[1] + Z * a[2] + pl[p + 3], C = X * b[0] + Y * b[1] + Z * b[2] + pl[p + 3];
            const w = Y >= 0.5 ? 0 : rad * (1 - Y), T = rad * (1 + Y), down = S >= -1e-4;
            if (down ? !(C - w < -1e-4 && C < S) : !(two[i] && C + T > 1e-4 && C > S)) continue;
            const s = down ? S - w : S + T, f = down ? C - w : C + T, g = (down ? s <= 0 : s >= 0) ? 0 : s / (Math.abs(s - f) > 1e-12 ? s - f : 1);
            if (best && (g > best.t || g === best.t && (tc === cell || i >= best.tri))) continue; // เสมอกัน (ตรงขอบร่วม) = ชิ้นที่มาก่อน
            const o = down ? w : -T, q = [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g], r = [q[0] - X * o, q[1] - Y * o, q[2] - Z * o], sg = two[i] ? -1 : 1;
            let ok = true;
            for (let h = 0; h < 9 && ok; h += 3) { // ต้องอยู่ในสามเหลี่ยม เผื่อขอบ 0.05
              const n = (h + 3) % 9, ex = t[k + n] - t[k + h], ey = t[k + n + 1] - t[k + h + 1], ez = t[k + n + 2] - t[k + h + 2], dx = r[0] - t[k + h], dy = r[1] - t[k + h + 1], dz = r[2] - t[k + h + 2];
              ok = ((ey * dz - ez * dy) * X + (ez * dx - ex * dz) * Y + (ex * dy - ey * dx) * Z) * sg / (Math.sqrt(ex * ex + ey * ey + ez * ez) || 1) >= -0.05;
            }
            if (ok) best = { t: g, tri: i, normal: down ? [X, Y, Z] : [-X, -Y, -Z], point: q };
          }
      return best;
    };
    // ของที่ตัวยิงของลายพิเศษใช้ คิดเมื่อเรียกเท่านั้น
    m.sky = () => {
      const tops = new Float32Array(nx * nz).fill(-1 / 0), sea = Math.max(-1 / 0, ...wet.map(w => w[1]));
      for (let c = 0; c < nx * nz; c++) for (let j = start[c]; j < start[c + 1]; j++) { const k = list[j] * 9; tops[c] = Math.max(tops[c], t[k + 1], t[k + 4], t[k + 7]); }
      return {
        // ระดับน้ำสูงสุดที่จุดนั้น (ไม่ดูพื้น) หรือ -Infinity · ลูกที่ยังอยู่สูงกว่าน้ำทุกแห่งไม่ต้องไล่ดู
        water(x, y, z) { let top = -1 / 0; if (y < sea) for (const [p, h] of wet) if (h > top && y < h && inside(p, x, z)) top = h; return top; },
        // ลูกเดินจาก a ไป b สูงกว่าพื้นทุกแห่งแถวนั้นไหม = ไม่ต้องหาจุดชน
        over(a, b, rad) {
          const y = Math.min(a[1], b[1]) - 0.0502 - 2 * rad, mc = 0.05 + rad, e2 = col(Math.max(a[0], b[0]) + mc, lo[0], nx), c2 = col(Math.max(a[2], b[2]) + mc, lo[1], nz);
          for (let c = col(Math.min(a[2], b[2]) - mc, lo[1], nz); c <= c2; c++) for (let e = col(Math.min(a[0], b[0]) - mc, lo[0], nx); e <= e2; e++) if (tops[c * nx + e] >= y) return false;
          return true;
        },
        bottom: t.reduce((y, v, i) => i % 3 === 1 && v < y ? v : y, 1 / 0)
      };
    };
    return m;
  }
  return { open, load, unzip, parse, inflate };
})();
