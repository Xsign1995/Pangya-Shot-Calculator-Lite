/* โซนลายพิเศษจากแท่นที: บริเวณที่ลูกไปโดนครั้งแรกแล้วลงหลุมบ่อย จาก PangyaTrickLab (สร้างด้วย tools/make_zones.py)
   บอกแค่ว่าควรเล็งไปทางไหนด้วยท่าอะไร แรงและมุมคิดใหม่จากลม ธง และไม้จริงทุกครั้ง */
const PGZones = (() => {
  const SIDE = v => (v & 3) - 1;
  // all = ข้อมูลทั้งหมด → [{ x, z (หน่วยฉาก), hit: พบกี่รอบ, how: [{ shot, ss, spin, curve (-1, 0, 1), n: กี่ลาย }] }] ของหลุม · ไม่มีข้อมูล = []
  function of(all, model, hole) {
    const m = all && all[model] || {}, v = m[hole], list = typeof v === "number" ? m[v] : v;
    return (list || []).map(([x, z, hit, ...h]) => ({ x: x * 3.2, z: z * 3.2, hit, how: h.flatMap((c, i) => i % 2 ? [] : [{ shot: c & 3, ss: !!(c & 4), spin: SIDE(c >> 3), curve: SIDE(c >> 5), n: h[i + 1] }]) }));
  }
  return { of };
})();
