/* วัดเครื่อง: ชนิดคอร์ คำสั่งที่ใช้ได้ แรม การเร่งความเร็ว และ GPU · กับทำข้อสอบ 60 ข้อในเธรดแยก · ใช้ใน phone.html
   เบราว์เซอร์ไม่บอกชนิดคอร์หรือแรมจริง จึงวัดจากความเร็วแล้วเดา · งานที่ใช้วัด = จำลองทางบินลูกแบบเดียวกับ PGEngine (fly.c) */
const PGDevice = (() => {
  const WASM = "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", wait = ms => new Promise(r => setTimeout(r, ms)), n0 = v => Math.round(v).toLocaleString("en-US"), mb = v => (v / 1048576).toFixed(1) + " MB";
  const mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[s.length - 1 >> 1] + s[s.length >> 1]) / 2 : 0; };

  // ---- ส่วนที่ใช้ทั้งหน้าหลักและเธรดแยก ----
  function kernel() {
    // K: windX windZ rsk kc km spinStep targetY · in: vx vy vz rotS rotC ต่อช็อต · out: x z
    function fly(K, a, out, n) {
      const GM = 34.295295715332 * 0.045926999, [wx, wz, rk, kk, km, rs, ty] = K;
      for (let s = 0; s < n; s++) {
        const j = s * 5, kc = kk * a[j + 4];
        let vx = a[j], vy = a[j + 1], vz = a[j + 2], r = a[j + 3], x = 0, y = 0, z = 0, top = false;
        for (let i = 0; i < 3000; i++) {
          const L = Math.sqrt(vx * vx + vz * vz), k = L ? kc / L : 0, m = Math.sqrt(vx * vx + vy * vy + vz * vz) * 0.00008, by = y;
          const fx = wx - vz * k - vx * m, fy = rk * r - GM - vy * m, fz = vx * k + wz - vz * m;
          vx += fx * km; vy += fy * km; vz += fz * km; y += vy * 0.02; r -= rs;
          if (vy < 0) top = true;
          if (top && y <= ty) { const d = Math.abs((ty - by) / (y - by)) * 0.02; x += vx * d; z += vz * d; break; }
          x += vx * 0.02; z += vz * 0.02;
        }
        out[s * 2] = x; out[s * 2 + 1] = z;
      }
    }
    // n ช็อต: แรง 70–100% ทิศ ±3 องศา รอบช็อต 1W ในข้อสอบ
    function shots(B, n) {
      const a = new Float64Array(n * 5), w = Math.ceil(Math.sqrt(n));
      for (let i = 0; i < n; i++) {
        const p = 0.7 + 0.3 * Math.floor(i / w) / w, t = (i % w / w - 0.5) * 0.105, k = Math.sqrt(p / B.p), c = Math.cos(t), s = Math.sin(t), [x, y, z] = B.launch;
        a.set([(x * c - z * s) * k, y * k, (x * s + z * c) * k, B.rot * p * p, B.curve * p], i * 5);
      }
      return a;
    }
    // ทำซ้ำ ms มิลลิวินาที แล้วคืนความเร็ว (ช็อตต่อวินาที) ค่ากลางของช่วงละ 60 ms
    function rate(B, ms) {
      const n = 64, a = shots(B, n), out = new Float64Array(n * 2), R = [], end = performance.now() + ms;
      fly(B.K, a, out, n);
      while (performance.now() < end) { const t = performance.now(); let c = 0, e; do { fly(B.K, a, out, n); c += n; e = performance.now() - t; } while (e < 60); R.push(1000 * c / e); }
      R.sort((x, y) => x - y);
      return R[R.length >> 1];
    }
    return { fly, shots, rate };
  }
  const { fly, shots, rate } = kernel();
  const spawn = src => { const u = URL.createObjectURL(new Blob([src], { type: "text/javascript" })), w = new Worker(u); setTimeout(() => URL.revokeObjectURL(u), 5000); return w; };
  const ask = (w, m, ms = 60000) => new Promise((ok, bad) => { const t = setTimeout(() => bad(Error("เธรดไม่ตอบ")), ms); w.onmessage = e => { clearTimeout(t); ok(e.data); }; w.onerror = e => { e.preventDefault(); clearTimeout(t); bad(Error(e.message || "เปิดเธรดไม่ได้")); }; w.postMessage(m); });

  // สูตรชุดเดียวกับแผง: ดึง PGEngine จาก index.html และไฟล์ใน src/
  let code = "";
  async function source() {
    if (code) return code;
    const get = async f => { const r = await fetch(f + "?" + Date.now()); if (!r.ok) throw Error("โหลดไม่ได้: " + f); return r.text(); };
    const [page, ...rest] = await Promise.all(["../index.html", "../src/map.js", "../src/roll.js", "../src/style.js", "exam.js"].map(get));
    return code = "const PGEngine = " + /window\.PGEngine = (\(\(\) => \{[\s\S]*?\n\}\)\(\);)/.exec(page)[1] + "\n" + rest.join("\n");
  }
  async function base() {
    const E = new Function(await source() + "\nreturn PGEngine;")(), I = { ex: { ring: 0, mascot: 0, card: 0, psCard: 0 }, pwr: 15, ps: 0, club: 0, shot: 0, distance: 200, height: 2, wind: 5, windDeg: 60, ground: 100, spin: 3, curve: 6, slope: 0, slopeFwd: 0 };
    const Q = E.calculate(I), w = I.windDeg * Math.PI / 180, end = Q.path[Q.path.length - 1];
    const B = { p: Q.pct, launch: Q.land.launch, rot: 1.5, curve: I.curve / 30, K: [-I.wind * Math.sin(w) * 0.02, I.wind * Math.cos(w) * 0.02, 0.55 * 3, 0.75 * 1.61, 0.02 / 0.045926999, (0.5 - I.spin / 30 * 0.1) * 0.02, I.height * 1.094 * 3.2] };
    const o = new Float64Array(2); fly(B.K, new Float64Array([...B.launch, B.rot * B.p * B.p, B.curve * B.p]), o, 1);
    B.off = Math.hypot(o[0] / 3.2 - end[0], o[1] / 3.2 - end[2]); // ต่างจาก PGEngine กี่หลา
    return B;
  }

  // ---- CPU ----
  // จัดกลุ่มความเร็วจากมากไปน้อย: ช้าลงเกิน 10% จากคอร์ก่อนหน้า = คอร์อีกแบบ · ช้ากว่าครึ่งของคอร์แรงสุด = Efficiency core (รวมเป็นแบบเดียว)
  function groups(r) {
    const s = [...r].sort((a, b) => b - a), low = v => v < s[0] * 0.5, out = [];
    for (const v of s) { const g = out[out.length - 1], u = g && g[g.length - 1]; if (g && (v > u * 0.9 || low(u))) g.push(v); else out.push([v]); }
    return out.map(g => ({ n: g.length, v: mid(g) }));
  }
  // Prime core ของชิปมือถือมีแค่ 1–2 คอร์ · กลุ่มเร็วสุดใหญ่กว่านั้น (เช่น พีซี) = Performance core ที่ความเร็วต่างกัน · iPhone มีแค่ Performance กับ Efficiency
  const label = (G, i) => {
    const big = G.filter(g => g.v >= G[0].v * 0.5).length, prime = big > 1 && G[0].n <= 2, many = big - (prime ? 1 : 0) > 1;
    return G.length === 1 ? "คอร์แบบเดียว" : i >= big ? "Efficiency core" : prime && !i ? "Prime core" : "Performance core" + (many ? " กลุ่มที่ " + (i + (prime ? 0 : 1)) : "");
  };
  async function cpu(B, L, say) {
    const N = Math.min(16, navigator.hardwareConcurrency || 4), src = "const k = (" + kernel + ")(); onmessage = e => { const w = e.data.at - Date.now(); setTimeout(() => postMessage(k.rate(e.data.B, e.data.ms)), Math.max(0, w)); };";
    const W = Array.from({ length: N }, () => spawn(src)), all = (k, ms) => { const at = Date.now() + 150; return Promise.all(W.slice(0, k).map(w => ask(w, { B, ms, at }, 30000))); };
    try {
      say("วัดคอร์ CPU…");
      await all(N, 300);
      const main = rate(B, 500), [solo] = await all(1, 1000), rounds = [];
      for (let i = 0; i < 3; i++) { rounds.push((await all(N, 1000)).sort((a, b) => b - a)); await wait(200); }
      const each = rounds[0].map((_, i) => mid(rounds.map(r => r[i]))), G = groups(each);
      L.push(`CPU: ${navigator.hardwareConcurrency || "?"} คอร์ · แยกได้ ${G.length} แบบ (เดาจากความเร็วตอนใช้ทุกคอร์พร้อมกัน)`);
      G.forEach((g, i) => L.push(`  ${label(G, i)} ${g.n} คอร์ · ${n0(g.v)} ช็อต/วินาที${i ? ` (${Math.round(100 * g.v / G[0].v)}% ของแบบแรก)` : ""}`));
      L.push("  ความเร็วรายคอร์: " + each.map(n0).join(", "));
      const which = v => { let b = 0; G.forEach((g, i) => { if (Math.abs(Math.log(v / g.v)) < Math.abs(Math.log(v / G[b].v))) b = i; }); return G.length > 1 ? " → น่าจะอยู่บน " + label(G, v >= G[0].v ? 0 : b) : ""; };
      L.push(`  เธรดหน้าเว็บ (ที่แผงวาดหน้าจอ): ${n0(main)} ช็อต/วินาที${which(main)}`, `  เธรดแยก (ที่แผงคิดปล่อยไหล/สปินช็อต): ${n0(solo)} ช็อต/วินาที${which(solo)}`);
      if (G.length === 1) L.push("  ทุกคอร์เร็วใกล้กัน จึงแยกแบบไม่ได้ หรือเครื่องมีคอร์แบบเดียว");
      const T = [];
      for (const k of [2, 4, N]) if (k <= N && !T.some(t => t[0] === k)) T.push([k, (k === N ? mid(rounds.map(r => r.reduce((a, b) => a + b))) : (await all(k, 700)).reduce((a, b) => a + b)) / solo]);
      return { N, solo, main, T };
    } finally { W.forEach(w => w.terminate()); }
  }

  // ---- คำสั่งที่ทำงานได้/ไม่ได้: ลองเรียกจริงทุกข้อ ----
  async function commands(L) {
    const yes = [], no = [], must = (v, t) => { if (!v) throw Error(t || "ไม่มี"); };
    const test = async (name, f) => { try { const r = await Promise.race([f(), wait(6000).then(() => { throw Error("ไม่ตอบ"); })]); yes.push(name + (typeof r === "string" ? " (" + r + ")" : "")); } catch (e) { no.push(name + ": " + (e.message || e)); } };
    const cv = (w = 8, h = 8) => Object.assign(document.createElement("canvas"), { width: w, height: h }), wasm = b => must(WebAssembly.validate(new Uint8Array(b)), "ไม่รองรับ");
    await test("เธรดแยก (Worker)", async () => must(await ask(spawn("onmessage=()=>postMessage(7)"), 0, 5000) === 7));
    await test("อ่านภาพจาก canvas", async () => { const c = cv().getContext("2d", { willReadFrequently: true }); c.fillStyle = "#123456"; c.fillRect(0, 0, 8, 8); must(c.getImageData(1, 1, 1, 1).data[1] === 0x34, "สีเพี้ยน"); });
    await test("createImageBitmap", async () => must((await createImageBitmap(cv())).width === 8));
    await test("วาดภาพในเธรดแยก (OffscreenCanvas)", async () => must(await ask(spawn("onmessage=()=>{const c=new OffscreenCanvas(4,4).getContext('2d');c.fillRect(0,0,4,4);postMessage(c.getImageData(0,0,1,1).data[3])}"), 0, 5000) === 255));
    await test("คลาย gzip (DecompressionStream)", async () => { const z = new Blob(["ok"]).stream().pipeThrough(new CompressionStream("gzip")).pipeThrough(new DecompressionStream("gzip")); must(await new Response(z).text() === "ok"); });
    await test("localStorage", async () => { localStorage.setItem("pgtest", "1"); must(localStorage.getItem("pgtest") === "1"); localStorage.removeItem("pgtest"); });
    await test("IndexedDB", () => new Promise((ok, bad) => { const r = indexedDB.open("pgtest"); r.onsuccess = () => { r.result.close(); indexedDB.deleteDatabase("pgtest"); ok(); }; r.onerror = () => bad(Error("เปิดไม่ได้")); }));
    await test("Shadow DOM", async () => must(document.createElement("div").attachShadow({ mode: "open" })));
    await test("ResizeObserver", async () => must(new ResizeObserver(() => {})));
    await test("Pointer Events", async () => must(window.PointerEvent));
    await test("คลิปบอร์ด", async () => must(navigator.clipboard && navigator.clipboard.writeText));
    await test("กันจอดับ (Wake Lock)", async () => (await navigator.wakeLock.request("screen")).release());
    await test("เต็มจอ", async () => must(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen));
    await test("WebGL2", async () => must(cv().getContext("webgl2")));
    await test("WebAssembly", async () => wasm([0, 97, 115, 109, 1, 0, 0, 0]));
    await test("WebAssembly SIMD", async () => wasm([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    await test("แชร์แรมข้ามเธรด (SharedArrayBuffer)", async () => must(window.crossOriginIsolated && window.SharedArrayBuffer, "ปิดอยู่ เพราะเว็บไม่ได้ส่งค่าหัวที่เบราว์เซอร์กำหนด ไม่ใช่เครื่องไม่รองรับ"));
    await test("WebGPU", async () => must(navigator.gpu && await navigator.gpu.requestAdapter(), navigator.gpu ? "มีคำสั่งแต่ไม่พบ GPU" : "ไม่มี"));
    L.push(`คำสั่ง: ทำงานได้ ${yes.length}/${yes.length + no.length}`, "  ✓ " + yes.join(" · "), ...no.map(x => "  ✗ " + x));
  }

  // ---- แรม ----
  const heap = () => performance.memory ? performance.memory.usedJSHeapSize : 0;
  async function ram(L) {
    const g = navigator.deviceMemory, m = performance.memory;
    L.push("แรม: " + (g ? `เบราว์เซอร์แจ้งว่าเครื่องมีราว ${g} GB${g >= 8 ? " ขึ้นไป (อาจมากกว่านี้)" : ""}` : "เบราว์เซอร์นี้ไม่บอกขนาดแรมของเครื่อง"));
    if (m) L.push(`  หน้าเว็บใช้ได้สูงสุด ${mb(m.jsHeapSizeLimit)}`);
    const A = []; let speed = 0;
    try { for (let i = 0; i < 8; i++) { const a = new Uint8Array(33554432); for (let k = 0; k < a.length; k += 4096) a[k] = 1; A.push(a); await wait(0); } } catch (e) { /* แรมไม่พอ */ }
    if (A.length > 1) { const t = performance.now(); for (let i = 0; i < 12; i++) A[i % 2].set(A[1 - i % 2]); speed = 12 * 33554432 / (performance.now() - t) / 1e6; }
    L.push(`  ลองจองแรม: ได้ ${A.length * 32}/256 MB · คัดลอกข้อมูล ${speed.toFixed(1)} GB/วินาที`);
  }

  // ---- การเร่งความเร็ว: งานเดียวกัน 16,384 ช็อต ทุกวิธีต้องได้จุดตกตรงกัน ----
  const best = async (f, k = 3) => { let t = 1 / 0; for (let i = 0; i < k; i++) { const a = performance.now(); await f(); t = Math.min(t, performance.now() - a); } return t; };
  const far = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 2) d = Math.max(d, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1])); return Number.isFinite(d) ? d / 3.2 : 1 / 0; };
  const agree = d => d < 0.1 ? `ตรงกับ JavaScript (ต่างไม่เกิน ${d < 0.001 ? "0.001" : d.toFixed(3)}y)` : `คำตอบเพี้ยน ${d.toFixed(2)}y ใช้ไม่ได้`;
  async function speed(B, C, L, say) {
    say("วัดการเร่งความเร็ว…");
    const n = 16384, a = shots(B, n), ref = new Float64Array(n * 2), js = await best(() => fly(B.K, a, ref, n)), x = t => (js / t).toFixed(1) + " เท่า";
    const ns = js * 1e6 / (n * 260); // หนึ่งช็อตราว 260 ก้าว
    L.push(`เร่งความเร็ว (งานเดียวกัน ${n0(n)} ช็อต)`, `  JavaScript เธรดเดียว: ${js.toFixed(1)} ms · ตัวเร่งโค้ด (JIT) ${ns < 200 ? "ทำงาน" : "น่าจะปิดอยู่ โค้ดจะช้ากว่าปกติหลายเท่า"}`);
    try {
      const { instance: { exports: E } } = await WebAssembly.instantiate(Uint8Array.from(atob(WASM), c => c.charCodeAt(0))), h = E.__heap_base.value + 15 & ~15, o = h + 64 + n * 40;
      const M = E.memory; if (M.buffer.byteLength < o + n * 16) M.grow(Math.ceil((o + n * 16 - M.buffer.byteLength) / 65536));
      new Float64Array(M.buffer, h, 7).set(B.K); new Float64Array(M.buffer, h + 64, n * 5).set(a);
      let t = await best(() => E.one(h, h + 64, o, n)); L.push(`  WebAssembly: ${t.toFixed(1)} ms · เร็วขึ้น ${x(t)} · ${agree(far(new Float64Array(M.buffer, o, n * 2), ref))}`);
      new Float32Array(M.buffer, h + 64, n * 5).set(a);
      t = await best(() => E.four(h, h + 64, o, n)); L.push(`  WebAssembly SIMD (คิดทีละ 4 ช็อต): ${t.toFixed(1)} ms · เร็วขึ้น ${x(t)} · ${agree(far(new Float32Array(M.buffer, o, n * 2), ref))}`);
    } catch (e) { L.push("  WebAssembly: ใช้ไม่ได้ (" + (e.message || e) + ")"); }
    if (C) L.push("  หลายคอร์พร้อมกัน: " + (C.T.map(([k, v]) => `${k} เธรด เร็วขึ้น ${v.toFixed(1)} เท่า`).join(" · ") || "มีคอร์เดียว"));
    return { js, x };
  }

  // ---- GPU ----
  const WGSL = `struct P { w: vec4f, q: vec4f }
@group(0) @binding(0) var<uniform> K: P; @group(0) @binding(1) var<storage, read> a: array<f32>; @group(0) @binding(2) var<storage, read_write> o: array<vec2f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  let j = g.x * 5u; if (g.x >= arrayLength(&o)) { return; }
  var v = vec3f(a[j], a[j + 1u], a[j + 2u]); var r = a[j + 3u]; let kc = K.w.w * a[j + 4u]; var p = vec3f(0.0); var top = false;
  for (var i = 0; i < 3000; i++) {
    let k = kc / length(v.xz); let b = p;
    let f = vec3f(K.w.x - v.z * k, K.w.z * r - ${(34.295295715332 * 0.045926999).toFixed(9)}, v.x * k + K.w.y) - v * (length(v) * 0.00008);
    v += f * K.q.x; p += v * 0.02; r -= K.q.y;
    if (v.y < 0.0) { top = true; }
    if (top && p.y <= K.q.z) { p = b + v * (abs((K.q.z - b.y) / (p.y - b.y)) * 0.02); break; }
  }
  o[g.x] = p.xz;
}`;
  async function gpu(B, L, say) {
    say("ลองคำนวณด้วย GPU…");
    let name = "";
    try { const g = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl"), x = g.getExtension("WEBGL_debug_renderer_info"); name = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch (e) { /* ไม่มี WebGL */ }
    L.push("GPU: " + (name || "ไม่ทราบชื่อ"));
    let dev = null;
    try {
      if (!navigator.gpu) throw Error("เบราว์เซอร์นี้ไม่มี WebGPU");
      const ad = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" }); if (!ad) throw Error("มี WebGPU แต่เบราว์เซอร์ไม่ให้ใช้ GPU ของเครื่องนี้");
      const i = ad.info || {}, soft = i.isFallbackAdapter || ad.isFallbackAdapter || /swiftshader|llvmpipe|basic render/i.test([i.vendor, i.architecture, i.device, i.description, name].join(" "));
      dev = await ad.requestDevice(); let lost = ""; dev.lost.then(e => { lost = e.message || "GPU หลุด"; }); dev.pushErrorScope("validation");
      const pipe = await dev.createComputePipelineAsync({ layout: "auto", compute: { module: dev.createShaderModule({ code: WGSL }), entryPoint: "main" } });
      const go = async n => {
        const a = shots(B, n), ref = new Float64Array(n * 2), js = await best(() => fly(B.K, a, ref, n), 2), f = new Float32Array(a), U = GPUBufferUsage, mk = (size, usage) => dev.createBuffer({ size, usage });
        const k = mk(32, U.UNIFORM | U.COPY_DST), i = mk(f.byteLength, U.STORAGE | U.COPY_DST), o = mk(n * 8, U.STORAGE | U.COPY_SRC), m = mk(n * 8, U.MAP_READ | U.COPY_DST); let got = null;
        dev.queue.writeBuffer(k, 0, new Float32Array([B.K[0], B.K[1], B.K[2], B.K[3], B.K[4], B.K[5], B.K[6], 0]));
        const bind = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [k, i, o].map((buffer, binding) => ({ binding, resource: { buffer } })) });
        const t = await best(async () => {
          dev.queue.writeBuffer(i, 0, f);
          const e = dev.createCommandEncoder(), c = e.beginComputePass(); c.setPipeline(pipe); c.setBindGroup(0, bind); c.dispatchWorkgroups(Math.ceil(n / 64)); c.end(); e.copyBufferToBuffer(o, 0, m, 0, n * 8); dev.queue.submit([e.finish()]);
          await Promise.race([m.mapAsync(GPUMapMode.READ), wait(15000).then(() => { throw Error("GPU ไม่ตอบใน 15 วินาที"); })]); got = new Float32Array(m.getMappedRange()).slice(); m.unmap();
        }, 4);
        [k, i, o, m].forEach(b => b.destroy());
        return { n, js, t, d: far(got, ref) };
      };
      const R = [await go(64), await go(4096), await go(65536)], err = await dev.popErrorScope();
      if (err || lost) throw Error(err ? err.message : lost);
      const ok = R.every(r => r.d < 0.1);
      L.push(`  ใช้ GPU ช่วยคำนวณ: ${!ok ? "ไม่ได้ (คำตอบเพี้ยน)" : soft ? "ได้ แต่ไม่ใช่ GPU จริง เบราว์เซอร์จำลองด้วย CPU" : "ได้"} · ${[i.vendor, i.architecture, i.description].filter(Boolean).join(" ")}`);
      for (const r of R) L.push(`  ${n0(r.n)} ช็อต: GPU ${r.t.toFixed(1)} ms · JavaScript ${r.js.toFixed(1)} ms → ${Math.min(r.t, r.js) < 0.05 ? "สั้นเกินจะเทียบ (เบราว์เซอร์นี้จับเวลาได้หยาบ)" : r.t < r.js ? "GPU เร็วกว่า " + (r.js / r.t).toFixed(1) + " เท่า" : "GPU ช้ากว่า " + (r.t / Math.max(r.js, 0.1)).toFixed(1) + " เท่า"} · ${agree(r.d)}`);
    } catch (e) { L.push("  ใช้ GPU ช่วยคำนวณ: ไม่ได้ · " + (e.message || e)); }
    if (dev) dev.destroy();
  }

  async function machine(L, say) {
    try { const u = await navigator.userAgentData.getHighEntropyValues(["model", "platformVersion", "architecture", "bitness"]); L.push(`เครื่อง: ${u.model || "ไม่ทราบรุ่น"} · ${u.platform || ""} ${u.platformVersion || ""}${u.architecture ? ` · ${u.architecture} ${u.bitness} บิต` : ""}`); } catch (e) { /* Safari ไม่มี */ }
    let B = null, C = null;
    const part = async (name, f) => { try { await f(); } catch (e) { L.push(`${name}: วัดไม่สำเร็จ (${e.message || e})`); } };
    await part("เตรียมข้อมูล", async () => { B = await base(); if (!(B.off < 0.05)) throw Error("ตัวจำลองที่ใช้วัดไม่ตรงกับสูตรหลัก " + B.off.toFixed(3) + "y"); });
    if (B) await part("CPU", async () => { C = await cpu(B, L, say); });
    say("ตรวจคำสั่งและแรม…"); await part("คำสั่ง", () => commands(L)); await part("แรม", () => ram(L));
    if (B) { await part("เร่งความเร็ว", () => speed(B, C, L, say)); await part("GPU", () => gpu(B, L, say)); }
  }

  // ---- ข้อสอบ: เธรดแยกแบบเดียวกับที่แผงใช้ · จับเวลาทุกข้อ แล้วทำซ้ำแบบแบ่งหลายเธรด ----
  const WORK = `
const H = {}; let bytes = 0;
onmessage = async e => { const m = e.data; try {
  if (m.map) { for (const [i, b] of m.map) { const h = PGMap.parse(b); h.steep(0, 0, 1, 1); H[i] = h; bytes = Math.max(bytes, b.byteLength + 85 * h.nt); } postMessage({ bytes }); }
  else { const t = performance.now(), a = PGExam.solve(m.q, H[m.q.hole]); postMessage({ a, ms: performance.now() - t }); }
} catch (x) { postMessage({ a: { ok: false, why: String(x.message || x) }, ms: 0, error: String(x.message || x) }); } };`;
  async function exam(L, detail, say) {
    const src = await source() + WORK;
    const X = new Function(src.slice(0, src.lastIndexOf("\nconst H = {}")) + "\nreturn { PGExam, PGMap };")(), E = X.PGExam, qs = await (await fetch("exam.json?" + Date.now())).json();
    say("ข้อสอบ: โหลดแผนที่…");
    const map = await Promise.all([...new Set(qs.map(q => q.hole).filter(i => i !== undefined))].map(async i => { const r = await fetch(`../maps/holes/${i}.gz`); if (!r.ok) throw Error("โหลดแผนที่ไม่ได้"); const h = await X.PGMap.load(await r.blob()); return [i, h.buf]; }));
    const w = spawn(src), R = [];
    try {
      const { bytes } = await ask(w, { map }), t0 = performance.now();
      for (const [k, q] of qs.entries()) { say(`ข้อสอบ ${k + 1}/${qs.length}: ${E.title(q)}`); const r = await ask(w, { q }); R.push({ q, ...r, pass: E.same(r.a, q.want) }); }
      const one = performance.now() - t0;
      L.push(`ข้อสอบคำนวณวิถี: ถูก ${R.filter(r => r.pass).length}/${R.length} ข้อ · ${(one / 1000).toFixed(1)} วินาที`);
      for (const s of Object.keys(E.NAME)) {
        const a = R.filter(r => r.q.style === s), t = a.map(r => r.ms), slow = a.reduce((p, r) => r.ms > p.ms ? r : p), f = v => v < 10 ? v.toFixed(1) : n0(v);
        L.push(`  ${E.NAME[s]}: ถูก ${a.filter(r => r.pass).length}/${a.length} · เฉลี่ย ${f(t.reduce((p, v) => p + v, 0) / t.length)} ms/ข้อ · ค่ากลาง ${f(mid(t))} ms · ช้าสุด ${f(slow.ms)} ms (${E.title(slow.q)})`);
      }
      for (const r of R) if (!r.pass) L.push(`  ✗ ${E.title(r.q)}: ได้ ${E.show(r.a)} · เฉลย ${E.show(r.q.want)}`);
      R.forEach((r, i) => detail.push(`${r.pass ? "✓" : "✗"} ${i + 1}. ${E.title(r.q)} · ${E.show(r.a)} · ${r.ms.toFixed(1)} ms`));
      const k = Math.min(4, navigator.hardwareConcurrency || 1); // สี่เธรดพอเห็นผล และไม่กินแรมมือถือเกินไป
      if (k > 1) {
        say(`ข้อสอบ: ทำซ้ำด้วย ${k} เธรด…`);
        const W = [w, ...Array.from({ length: k - 1 }, () => spawn(src))]; let bad = 0;
        try {
          await Promise.all(W.slice(1).map(v => ask(v, { map })));
          const todo = R.slice().sort((a, b) => a.ms - b.ms), t = performance.now();
          await Promise.all(W.map(async v => { for (let r; (r = todo.pop());) if (!E.same((await ask(v, { q: r.q })).a, r.a)) bad++; }));
          const many = performance.now() - t; L.push(`  แบ่ง ${k} เธรด: ${(many / 1000).toFixed(1)} วินาที เร็วขึ้น ${(one / many).toFixed(1)} เท่า · ${bad ? `คำตอบต่างจากรอบแรก ${bad} ข้อ` : "คำตอบเหมือนเดิมทุกข้อ"}`);
        } finally { W.slice(1).forEach(v => v.terminate()); }
      }
      L.push(`  แรมของแผนที่หลุมใหญ่สุดในข้อสอบ: ราว ${mb(bytes)} ต่อเธรด`);
    } finally { w.terminate(); }
  }
  // ---- เทียบรุ่น: รุ่นก่อนปรับการค้นหาพื้น (2.11.9) กับรุ่นปัจจุบัน สลับกันทีละข้อในรอบเดียว ความร้อนและโหมดเครื่องจึงกระทบเท่ากัน ----
  const OLD = "https://raw.githubusercontent.com/Xsign1995/Pangya-Shot-Calculator-Lite/fc66a71/src/";
  async function versus(L, say) {
    say("เทียบรุ่น: โหลดโค้ดและแผนที่…");
    const now = await source(), text = async u => { const r = await fetch(u); if (!r.ok) throw Error("โหลดไม่ได้: " + u); return r.text(); };
    const files = ["map.js", "roll.js", "style.js"], neu = await Promise.all(files.map(f => text("../src/" + f + "?" + Date.now()))), old = await Promise.all(files.map(f => text(OLD + f)));
    let before = now; neu.forEach((t, i) => { if (!before.includes(t)) throw Error("สลับโค้ดไม่ได้"); before = before.replace(t, () => old[i]); });
    const X = new Function(now + "\nreturn { PGExam, PGMap };")(), qs = (await (await fetch("exam.json?" + Date.now())).json()).filter(q => q.style !== "dunk");
    const map = await Promise.all([...new Set(qs.map(q => q.hole))].map(async i => [i, (await X.PGMap.load(await (await fetch(`../maps/holes/${i}.gz`)).blob())).buf]));
    const W = [before, now].map(c => spawn(c + WORK)), T = { roll: [0, 0], spin: [0, 0] }; let bad = 0;
    try {
      for (const w of W) { await ask(w, { map }); await ask(w, { q: qs[0] }); await ask(w, { q: qs[20] }); } // อุ่นเครื่อง ไม่นับ
      for (const [k, q] of qs.entries()) {
        say(`เทียบรุ่น ${k + 1}/${qs.length}: ${X.PGExam.title(q)}`); const a = [];
        for (const i of k % 2 ? [1, 0] : [0, 1]) { const r = await ask(W[i], { q }); T[q.style][i] += r.ms; a[i] = r.a; }
        if (JSON.stringify(a[0]) !== JSON.stringify(a[1])) bad++;
      }
      L.push("เทียบรุ่น 2.11.9 กับรุ่นนี้ (สลับกันทีละข้อ)");
      for (const k of ["roll", "spin"]) L.push(`  ${X.PGExam.NAME[k]}: ${(T[k][0] / 1000).toFixed(1)} → ${(T[k][1] / 1000).toFixed(1)} วินาที · เร็วขึ้น ${(T[k][0] / T[k][1]).toFixed(2)} เท่า`);
      L.push(`  คำตอบต่างกัน ${bad} ข้อ (ตั้งแต่ 2.13 ค้นหากว้างขึ้นและเล็งละเอียดขึ้น คำตอบจึงต่างได้)`);
    } finally { W.forEach(w => w.terminate()); }
  }
  return { versus, machine, exam, heap, mb, groups, label };
})();
