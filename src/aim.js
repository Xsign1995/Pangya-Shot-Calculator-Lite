/* วงเป้าเล็งบนจอเกมแบบโปรแกรมบนคอม: เหลือง = หันต่อ เขียว = ทิศถูกแล้ว ลูกศร = เป้าอยู่นอกจอ · วงบอกทิศ ไม่ใช่จุดตก
   แนวเล็งของเกมอยู่กลางจอเสมอ · ไม่รู้กล้องของเกม จึงหาสเกลจากป้ายธง: ห่างกลางจอกี่พิกเซลเมื่อหันจากธงกี่องศา (คลิกทะลุได้) */
const PGAim = (() => {
  const RAD = Math.PI / 180, OK = "#3DDC84", TURN = "#F2C14E", DARK = "#0F1D17";
  const FRONT = 1.32; // มุมมองปกติ: พิกเซลต่อ sin(มุม) เทียบความสูงจอ (วัดจากภาพเกมจริง) ใช้จนกว่าจะหันพอให้วัดเอง

  // v = PGReader.sight() · deg = ทิศที่ต้องเล็งเทียบธง (+ = ขวา) · off = ที่เล็งอยู่ (+ = ซ้าย) · mem = สเกลที่วัดไว้
  function spot(v, deg, off, mem) {
    const mid = v.x + v.w / 2, dx = v.pinX - mid, top = v.pinY - v.y > 0.15 * v.h, sin = Math.sin(off * RAD), u = Math.max(9, v.h / 72);
    if (mem.top !== top) { mem.top = top; mem.s = null; } // สลับมุมมอง สเกลคนละค่า
    if (Math.abs(dx) >= 20 && Math.abs(dx) < 0.47 * v.w && dx * sin > 0) mem.s = dx / sin;
    const left = deg + off, dir = Math.sign(left), ok = Math.abs(left) <= 0.0501, s = mem.s || (top ? null : FRONT * v.h); // เกมหันได้ละเอียดสุด 0.1 องศา
    const y = Math.min(v.y + 0.8 * v.h, Math.max(v.y + 4 * u, top ? v.pinY : v.markY === null ? v.y + v.h / 2 : v.markY));
    if (s === null) return ok ? { kind: "ring", x: mid, y, u, ok, dir } : { kind: "arrow", x: mid + dir * 6 * u, y, u, ok, dir }; // ยังไม่รู้สเกล บอกแค่ทิศ
    const x = s * Math.sin(left * RAD), edge = v.w / 2 - 3 * u;
    return Math.abs(x) > edge || Math.abs(left) >= 90 ? { kind: "arrow", x: mid + dir * edge, y, u, ok, dir } : { kind: "ring", x: mid + x, y, u, ok, dir };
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
