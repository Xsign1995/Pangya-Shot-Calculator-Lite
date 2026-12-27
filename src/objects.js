/* สิ่งปลูกสร้างของหลุม (กำแพง บ้าน ต้นไม้ หิน แท่นดีด กังหัน) และการชนของลูก ใช้กับลายพิเศษ (คำนวณอย่างเดียว)
   แปลงจาก terrain.Obstacles / cpu_accel._k_ball, _k_objects ของโปรแกรม PC ซึ่งทำตามโค้ดเกม · รูปแบบไฟล์ดู tools/make_objects.py · ตรวจด้วย tools/test_trick.py */
const PGObjects = (() => {
  const R = 0.14698039, CELL = 16, FALL = 34.2953 * 0.02, FLAT = Math.cos(Math.PI / 9);
  const PASS = 1, KICK = 4, ROTOR = 8, BOOST = 16; // ธงของวัสดุ: ทะลุได้ / แท่นดีดหรือวงแหวน / บริเวณใบพัดหมุน / วงแหวนเร่ง

  // buf = ก้อนของหลุมที่คลายแล้ว · คืนสิ่งปลูกสร้างพร้อมใช้ (step = ลูกเดินหนึ่งก้าวชนอะไรไหม)
  function parse(buf) {
    const n = new DataView(buf).getUint32(0, true), { mats, models, el } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const M = new Float32Array(buf, 4 + n, 12 * el.length), b = new Uint8Array(buf, 4 + n + 48 * el.length), k = b.length / 4;
    let at = 0;
    const read = (out, m) => { for (let i = 0, s = 0; i < m; i++, at++) out[i] = s += b[at] | b[at + k] << 8 | b[at + 2 * k] << 16 | b[at + 3 * k] << 24; return out; };
    const shapes = models.map(([q, nv, parts]) => {
      const V = [0, 1, 2].map(() => read(new Float64Array(nv), nv).map(v => v / q)), nt = parts.reduce((s, p) => s + p[1], 0);
      return { V, idx: read(new Int32Array(3 * nt), 3 * nt), parts, nt };
    });
    const N = el.reduce((s, e) => s + shapes[e[0]].nt, 0), T = new Float32Array(9 * N), mat = new Uint8Array(N), own = new Uint16Array(N);
    let t = 0;
    el.forEach(([s], e) => {
      const { V: [X, Y, Z], idx, parts } = shapes[s], m = M.subarray(12 * e, 12 * e + 12);
      let i = 0;
      for (const [kind, count] of parts) for (let j = 0; j < count; j++, t++) {
        for (let c = 0; c < 9; c += 3) {
          const p = idx[i++], x = X[p], y = Y[p], z = Z[p];
          for (let a = 0; a < 3; a++) T[9 * t + c + a] = x * m[a] + y * m[3 + a] + z * m[6 + a] + m[9 + a];
        }
        mat[t] = kind; own[t] = e;
      }
    });
    return build({ T, mat, own, N, mats, el: el.map(([, push, gate, layered], e) => ({ push, gate, layered, up: [...M.subarray(12 * e + 3, 12 * e + 6)], fwd: [...M.subarray(12 * e + 6, 12 * e + 9)] })) });
  }

  function build({ T, mat, own, N, mats, el }) {
    const P = new Float32Array(4 * N), lo = new Float32Array(N), hi = new Float32Array(N), box = [1 / 0, -1 / 0, 1 / 0, -1 / 0], cell = v => Math.floor(v / CELL);
    const flag = mats.map(([kind, bound, pass, code]) => (pass ? PASS : 0) | (code === 12 || code === 13 ? KICK : 0) | (kind === "rotor" ? ROTOR : 0) | (code === 13 ? BOOST : 0)), bounds = mats.map(m => m[1]);
    const span = i => { const k = 9 * i; return [cell(Math.min(T[k], T[k + 3], T[k + 6])), cell(Math.max(T[k], T[k + 3], T[k + 6])), cell(Math.min(T[k + 2], T[k + 5], T[k + 8])), cell(Math.max(T[k + 2], T[k + 5], T[k + 8]))]; };
    for (let i = 0; i < N; i++) {
      const k = 9 * i, ux = T[k + 3] - T[k], uy = T[k + 4] - T[k + 1], uz = T[k + 5] - T[k + 2], vx = T[k + 6] - T[k], vy = T[k + 7] - T[k + 1], vz = T[k + 8] - T[k + 2];
      const a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx, L = Math.sqrt(a * a + b * b + c * c);
      if (L >= 1e-9) { P[4 * i] = a / L; P[4 * i + 1] = b / L; P[4 * i + 2] = c / L; P[4 * i + 3] = -(a * T[k] + b * T[k + 1] + c * T[k + 2]) / L; }
      lo[i] = Math.min(T[k + 1], T[k + 4], T[k + 7]); hi[i] = Math.max(T[k + 1], T[k + 4], T[k + 7]);
      const s = span(i);
      box[0] = Math.min(box[0], s[0]); box[1] = Math.max(box[1], s[1]); box[2] = Math.min(box[2], s[2]); box[3] = Math.max(box[3], s[3]);
    }
    const [a0, , b0] = box, na = N ? box[1] - a0 + 1 : 0, nb = N ? box[3] - b0 + 1 : 0, start = new Int32Array(na * nb + 1), low = new Float32Array(na * nb).fill(1 / 0), high = new Float32Array(na * nb).fill(-1 / 0);
    const each = f => { for (let i = 0; i < N; i++) { const s = span(i); for (let z = s[2]; z <= s[3]; z++) for (let x = s[0]; x <= s[1]; x++) f((z - b0) * na + x - a0, i); } };
    each((c, i) => { start[c + 1]++; if (lo[i] < low[c]) low[c] = lo[i]; if (hi[i] > high[c]) high[c] = hi[i]; });
    for (let i = 0; i < na * nb; i++) start[i + 1] += start[i];
    const pos = start.slice(), list = new Int32Array(start[na * nb]);
    each((c, i) => { list[pos[c]++] = i; });

    // จุดบนระนาบอยู่ฝั่งเดียวกับมุม p ของด้าน q-r ไหม
    const side = (x, y, z, p, q, r) => {
      const i0 = T[r] - T[q], i1 = T[r + 1] - T[q + 1], i2 = T[r + 2] - T[q + 2], e0 = x - T[q], e1 = y - T[q + 1], e2 = z - T[q + 2], t0 = T[p] - T[q], t1 = T[p + 1] - T[q + 1], t2 = T[p + 2] - T[q + 2];
      return (i1 * e2 - i2 * e1) * (i1 * t2 - i2 * t1) + (i2 * e0 - i0 * e2) * (i2 * t0 - i0 * t2) + (i0 * e1 - i1 * e0) * (i0 * t1 - i1 * t0) >= 0;
    };
    // จุดบนสามเหลี่ยม k ที่ใกล้ (x, y, z) ที่สุด → sx, sy, sz
    let sx = 0, sy = 0, sz = 0;
    function near(x, y, z, k) {
      const ax = T[k], ay = T[k + 1], az = T[k + 2], bx = T[k + 3], by = T[k + 4], bz = T[k + 5], cx = T[k + 6], cy = T[k + 7], cz = T[k + 8];
      const i0 = bx - ax, i1 = by - ay, i2 = bz - az, a0 = cx - ax, a1 = cy - ay, a2 = cz - az, to = (x, y, z) => { sx = x; sy = y; sz = z; };
      const s = i0 * (x - ax) + i1 * (y - ay) + i2 * (z - az), c = a0 * (x - ax) + a1 * (y - ay) + a2 * (z - az);
      if (s <= 0 && c <= 0) return to(ax, ay, az);
      const u = i0 * (x - bx) + i1 * (y - by) + i2 * (z - bz), d = a0 * (x - bx) + a1 * (y - by) + a2 * (z - bz);
      if (u >= 0 && d <= u) return to(bx, by, bz);
      const f = s * d - u * c;
      if (f <= 0 && s >= 0 && u <= 0) { const k = s / (s - u); return to(ax + i0 * k, ay + i1 * k, az + i2 * k); }
      const m = i0 * (x - cx) + i1 * (y - cy) + i2 * (z - cz), h = a0 * (x - cx) + a1 * (y - cy) + a2 * (z - cz);
      if (h >= 0 && m <= h) return to(cx, cy, cz);
      const g = m * c - s * h;
      if (g <= 0 && c >= 0 && h <= 0) { const k = c / (c - h); return to(ax + a0 * k, ay + a1 * k, az + a2 * k); }
      const q = u * h - m * d;
      if (q <= 0 && d - u >= 0 && m - h >= 0) { const k = (d - u) / (d - u + (m - h)); return to(bx + (cx - bx) * k, by + (cy - by) * k, bz + (cz - bz) * k); }
      const v = 1 / (q + g + f), a = g * v, b = f * v;
      to(ax + i0 * a + a0 * b, ay + i1 * a + a1 * b, az + i2 * a + a2 * b);
    }
    /* ลูก (ทรงกลม จุดศูนย์กลางสูงกว่าตำแหน่งลูก R) เดินจาก 0 ไป 1 ชนชิ้นไหนก่อน → ลำดับสามเหลี่ยม หรือ -1 · ผลอยู่ใน at (สัดส่วนของก้าว), nx ny nz
       special = ท่าพิเศษ ทะลุใบไม้ · skip = ใบไม้ที่เพิ่งทะลุ · cross = ชิ้นที่เพิ่งดีดลูก · walls = นับแต่ของแข็ง · spun = ผ่านบริเวณใบพัดหมุน */
    let at = 1, nx = 0, ny = 0, nz = 0, spun = false;
    function touch(x0, y0, z0, x1, y1, z1, special, skip, cross, walls) {
      const a1 = Math.max(0, cell(Math.min(x0, x1) - R) - a0), a2 = Math.min(na - 1, cell(Math.max(x0, x1) + R) - a0), b1 = Math.max(0, cell(Math.min(z0, z1) - R) - b0), b2 = Math.min(nb - 1, cell(Math.max(z0, z1) + R) - b0);
      const yl = Math.min(y0, y1), yh = Math.max(y0, y1) + 2 * R, ox = x1 - x0, oy = y1 - y0, oz = z1 - z0, ay = y0 + R;
      let hit = -1; at = 1;
      for (let b = b1; b <= b2; b++) for (let a = a1; a <= a2; a++) {
        const c = b * na + a;
        if (high[c] < yl || low[c] > yh) continue;
        for (let j = start[c]; j < start[c + 1]; j++) {
          const t = list[j];
          if (hi[t] < yl || lo[t] > yh || t === skip) continue;
          const f = flag[mat[t]];
          if (f && (f & KICK && cross === own[t] || f & PASS && special || walls && f & (PASS | KICK))) continue;
          let hx = P[4 * t], hy = P[4 * t + 1], hz = P[4 * t + 2], w = P[4 * t + 3];
          let far = hx * x0 + hy * ay + hz * z0 + w;
          if (far < 0) { hx = -hx; hy = -hy; hz = -hz; w = -w; far = -far; }
          const dn = ox * hx + oy * hy + oz * hz;
          if (dn > 0 || far - R + dn > 1e-6 || hx === 0 && hy === 0 && hz === 0) continue; // ยังไปไม่ถึงระนาบ
          const px = x0 + hx * -R, py = ay + hy * -R, pz = z0 + hz * -R, i0 = px * hx + py * hy + pz * hz + w, i1 = px * hx + py * hy + pz * hz + dn + w;
          if (i0 * i1 > 0 || i0 === 0 && i1 === 0) continue;
          const v = Math.abs(i0) / (Math.abs(i1) + Math.abs(i0)), lim = f & ROTOR ? 1 : at;
          if (v >= lim) continue;
          const qx = px + ox * v, qy = py + oy * v, qz = pz + oz * v, k = 9 * t;
          let g = v;
          if (!(side(qx, qy, qz, k, k + 3, k + 6) && side(qx, qy, qz, k + 3, k, k + 6) && side(qx, qy, qz, k + 6, k, k + 3))) {
            near(qx, qy, qz, k);
            const e0 = sx - x0, e1 = sy - ay, e2 = sz - z0, o = ox * ox + oy * oy + oz * oz;
            g = 1;
            if (o !== 0) {
              const s = e0 * -ox + e1 * -oy + e2 * -oz, e = s * s - (e0 * e0 + e1 * e1 + e2 * e2 - R * R) * o;
              if (e >= 0) { const l = Math.sqrt(e), u = (-s - l) / o, h = (l - s) / o; if (u >= 0) g = u < 1 ? u : 1; else if (h > 0 && h < 1) g = h; }
            }
          }
          if (g >= lim) continue;
          if (f & ROTOR) { spun = true; continue; }
          at = g; hit = t; nx = hx; ny = hy; nz = hz;
        }
      }
      return hit;
    }
    // พ้นกรอบของแท่นดีดที่เพิ่งดีดแล้ว ดีดได้อีก
    const inside = (e, x, y, z) => { const g = e < 0 ? 0 : el[e].gate; return g && (x < g[0] - R || x > g[3] + R || y < g[1] - 2 * R || y > g[4] || z < g[2] - R || z > g[5] + R) ? -1 : e; };

    // ก้าวนี้ชนอะไรไหม โดยยังไม่เปลี่ยนอะไร → สัดส่วนของก้าวที่ชน หรือ 2 = ไม่ชน · S.spun = ผ่านบริเวณใบพัดหมุน
    function probe(S, x, y, z, q0, q1, q2, special) {
      S.cross = inside(S.cross, x, y, z); spun = false;
      const t = touch(x, y, z, q0, q1, q2, special, S.leaf, S.cross, false);
      S.spun = spun;
      return t < 0 ? 2 : at;
    }

    /* ลูกเดินหนึ่งก้าวจาก (x, y, z) ไป (q0, q1, q2) ด้วยความเร็ว (vx, vy, vz) · S = สถานะที่จำข้ามก้าว { leaf, cross } และช่องรับผล
       shot 4 = ท่าพิเศษที่ยังไม่เด้งแบบฝัง (Spike ก่อนถึงจุดสูงสุด, Cobra เลียดพื้น): ทะลุใบไม้ แต่เด้งเต็มแรง · ground = ก้าวนี้แตะพื้นด้วย
       คืน 0 = ไปถึงหรือทะลุ, 1 = เด้ง, 2 = ค้างบนชิ้นนั้น, 3 = ไถลออก · S.x..vz = ตำแหน่งและความเร็วใหม่, struck = นับเป็นการชน, mat = วัสดุของแข็งที่ชนหรือ -1, spun, wipe */
    function step(S, x, y, z, q0, q1, q2, vx, vy, vz, spin, shot, rolling, ground) {
      S.cross = inside(S.cross, x, y, z);
      const special = shot === 1 || shot === 2 || shot === 4;
      spun = false;
      let t = touch(x, y, z, q0, q1, q2, special, S.leaf, S.cross, false);
      S.leaf = -1; S.struck = S.wipe = false; S.mat = -1;
      const put = (code, a, b, c, d, e, f) => { S.x = a; S.y = b; S.z = c; S.vx = d; S.vy = e; S.vz = f; S.spun = spun; return code; };
      if (t < 0) return put(0, q0, q1, q2, vx, vy, vz);
      if (!rolling && !ground && flag[mat[t]] & KICK) {
        const e = own[t], E = el[e];
        if (E.push) {
          let [a, b] = E.push;
          if (flag[mat[t]] & BOOST) { a /= 3; b += a; if (a < 0.1) a = 1; }
          const o = Math.abs(vy) + a, s = Math.abs(vz) + b;
          vx = E.up[0] * o + E.fwd[0] * s; vy = E.up[1] * o + E.fwd[1] * s; vz = E.up[2] * o + E.fwd[2] * s;
        }
        const old = S.cross;
        t = touch(x, y, z, q0, q1, q2, special, -1, old, true);
        S.cross = E.layered ? -1 : e; S.wipe = true;
        if (t < 0) return put(0, q0, q1, q2, vx, vy, vz);
      }
      const m = mat[t], b = bounds[m], d0 = q0 - x, d1 = q1 - y, d2 = q2 - z;
      S.struck = true;
      if (flag[m] & PASS) { // ทะลุใบไม้
        const L = Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2), a = L > 0 ? at + R / L : at;
        S.leaf = t;
        return put(0, x + d0 * a, y + d1 * a, z + d2 * a, vx * b, vy * b, vz * b);
      }
      S.mat = m; if (!rolling) S.wipe = true;
      let hx = x + d0 * at, hy = y + d1 * at, hz = z + d2 * at, c0, c1, c2;
      const dn = vx * nx + vy * ny + vz * nz;
      if (rolling) { c0 = (vx - nx * (2 * dn)) * b; c1 = (vy - ny * (2 * dn)) * b; c2 = (vz - nz * (2 * dn)) * b; }
      else {
        const k = 1 - (1 - b) * (0.3 + 0.1 * spin), q = special && shot !== 4 ? 0.25 : 1;
        c0 = ((vx - nx * dn) * k - nx * dn * b) * q; c1 = ((vy - ny * dn) * k - ny * dn * b) * q; c2 = ((vz - nz * dn) * k - nz * dn * b) * q;
      }
      if (c0 * nx + (c1 - FALL) * ny + c2 * nz >= 0) return put(1, hx, hy, hz, c0, c1, c2);
      if (ny > FLAT) return put(2, hx, hy, hz, 0, 0, 0);
      if (c1 > 0) { c0 = -c0; c1 = -c1; c2 = -c2; }
      const s = c0 * nx + c1 * ny + c2 * nz;
      if (s < 0) { c0 -= nx * s; c1 -= ny * s; c2 -= nz * s; }
      return put(3, hx + nx * 0.01, hy + ny * 0.01, hz + nz * 0.01, c0, c1, c2);
    }
    return { N, mats, T, mat, own, el, probe, step, state: () => ({ leaf: -1, cross: -1 }) };
  }
  return { parse };
})();
