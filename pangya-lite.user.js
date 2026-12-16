// ==UserScript==
// @name         Pangya Shot Calculator Lite
// @namespace    https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/
// @version      2.0.0
// @description  แสดงแรงและทิศในหน้าเกม PangyaXlab อ่านอย่างเดียว
// @match        https://play.pangyaxlab.com/*
// @run-at       document-idle
// @noframes
// @inject-into  content
// @grant        GM_getValue
// @updateURL    https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/pangya-lite.user.js
// @downloadURL  https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/pangya-lite.user.js
// ==/UserScript==
/* Pangya Shot Calculator Lite · shot physics adapted from smart_calculator.js by Acrisio Fragoso Vieira Filho
   (SuperSS-Dev, https://github.com/Acrisio-Filho/SuperSS-Dev), MIT License, Copyright (c) 2021. Full text: https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/ */
(() => {
const PGEngine = (() => {
const SCALE_TO_YARD = 0.3125 / 1.5, STEP = 0.02, GRAV = 34.295295715332, MAGNUS = 0.00008, MASS = 0.045926999;
const K_CURVE = 0.75, K_LIFT = 3, K01 = 0.1, K05 = 0.5, RAD20 = 0.349065847694874, RAD4 = 0.0698131695389748;
const SPIKE_WIND = 0.01, SLOPE_K = 0.00875, SLOPE_SPIKE = 0.15, YARDS_TO_PB = 0.2167;
const SECANT_N = 12, SECANT_ILL = 40, SECANT_STEP = 0.002, SECANT_OK = 1.05;
const SHOT = { DUNK: 0, TOMAHAWK: 1, SPIKE: 2, COBRA: 3 }, WOOD = 0, IRON = 1, PW = 2;
const CLUBS = [
["1W", WOOD, .55, 1.61, 236, 10, 230], ["2W", WOOD, .50, 1.41, 204, 13, 210], ["3W", WOOD, .45, 1.26, 176, 16, 190],
["2I", IRON, .45, 1.07, 161, 20, 180], ["3I", IRON, .45, .95, 149, 24, 170], ["4I", IRON, .45, .83, 139, 28, 160],
["5I", IRON, .45, .73, 131, 32, 150], ["6I", IRON, .41, .67, 124, 36, 140], ["7I", IRON, .36, .61, 118, 40, 130],
["8I", IRON, .30, .57, 114, 44, 120], ["9I", IRON, .25, .53, 110, 48, 110], ["PW", PW, .18, .49, 107, 52, 100],
["SW", PW, .17, .42, 93, 56, 80]
].map(([name, type, rs, rc, pf, deg, pb]) => ({ name, type, rs, rc, pf, deg, pb }));
const COBRA_PM = { 230: 74, 210: 76, 190: 80 };
const SPIKE_P = { 230: [344, 112, 21.5, -8], 210: [306, 105, 20.5, -10.3], 190: [273, 100, 20.2, -10.8] };
const psBonus = ps => ({ 1: 10, 2: 20, 3: 15 })[ps] || 0;
const typeDist = d => d >= 58 ? 4 : d < 10 ? 0 : d < 15 ? 1 : d < 28 ? 2 : 3;
const extraTotal = (ex, ps) => ex.ring + ex.mascot + ex.card + (ps ? ex.psCard : 0);
function clubPower(c, td, ex, pwr, ps, spin) {
const ext = extraTotal(ex, ps), f = psBonus(ps);
if (c.type === WOOD) return ((ext + f + (pwr - 15) * 2) * 1.5 / c.pb + 1) * c.pf;
if (c.type === IRON) return (f / c.pb + 1) * c.pf + ext * c.pf * 1.3 / c.pb;
const byDeg = 0.5 + (0.5 * (c.deg * Math.PI / 180 + spin * RAD4)) / (56 / 180 * Math.PI);
if (td <= 2) return byDeg * (52 + (ps ? 28 : 0)) + ext * c.pf / c.pb;
if (td === 3) return byDeg * (80 + (ps ? 18 : 0)) + ext * c.pf / c.pb;
return (f / c.pb + 1) * c.pf + ext * c.pf / c.pb;
}
function clubRotation(ex, pwr, ps) {
let p = (ex.ring + ex.mascot + ex.card) / 2 + (pwr - 15);
if (ps) p += ex.psCard / 2;
return p / 170 + 1.5;
}
function clubRange(c, td, ex, pwr, ps) {
const ext = extraTotal(ex, ps);
if (c.type === PW && td <= 2) return 30 + (ps ? 30 : 0) + ext;
if (c.type === PW && td === 3) return 60 + (ps ? 20 : 0) + ext;
return c.pb + ext + psBonus(ps) + (c.type === WOOD ? (pwr - 15) * 2 : 0);
}
function simulate(st, o, targetY, distScale) {
const c = st.club, shot = o.shot, isSpike = shot === SHOT.SPIKE, isCobra = shot === SHOT.COBRA, td4 = st.td === 4;
const pf = clubPower(c, st.td, o.ex, o.pwr, o.ps, o.spin), rangeShot = clubRange(c, st.td, o.ex, o.pwr, o.ps);
const ps = Math.sqrt(o.pct);
let pwr = pf * ps;
if (shot === SHOT.TOMAHAWK || isSpike) pwr *= 1.3;
pwr *= Math.sqrt(o.ground * 0.01);
const pfShot = pwr, yaw = o.aim - o.curve * RAD20, spin = o.spin;
let curve = o.curve + o.curveMiss;
const pitch = c.deg * Math.PI / 180 + (td4 ? 0 : spin * RAD4);
curve -= (o.slopeX * Math.cos(o.aim) + o.slopeZ * Math.sin(o.aim)) * (isSpike ? SLOPE_SPIKE : K05);
pwr *= Math.abs(curve) * 0.1 + 1;
const ay = Math.sin(pitch) * pwr, az = Math.cos(pitch) * pwr;
let vx = -Math.sin(yaw) * az, vy = ay, vz = Math.cos(yaw) * az;
const rotC = curve * o.pct;
let rotS = td4 ? clubRotation(o.ex, o.pwr, o.ps) * o.pct * o.pct : 0;
let px = 0, py = 0, pz = 0, count = 0, apex = -1, spikeInit = -1, spikeMed = -1, cobraInit = -1;
const wk = isSpike ? SPIKE_WIND : STEP, gm = GRAV * MASS, rsk = c.rs * K_LIFT, kc = K_CURVE * rotC * c.rc, km = 1 / MASS;
const path = [];
const unit = () => {
const L = Math.sqrt(vx * vx + vy * vy + vz * vz), k = L ? 1 / L : 0;
vx *= k; vy *= k; vz *= k;
};
const mul = k => { vx *= k; vy *= k; vz *= k; };
let n = 0, final = null;
for (;;) {
const back = [px, py, pz, vx, vy, vz, count, apex];
if (!(isSpike && apex >= 0 && apex + 60 > count)) {
let fx = 0, fy = 0, fz = 0;
if (rotC !== 0) {
let bx = -vz, bz = vx;
const L = Math.sqrt(bx * bx + bz * bz), k = L ? 1 / L : 0;
bx *= k; bz *= k;
if (cobraInit < 0 || spikeInit < 0) { bx *= kc; bz *= kc; }
fx = bx; fz = bz;
}
if (isSpike && spikeInit < 0) fx = fy = fz = 0;
else if (!(isCobra && cobraInit < 0)) {
fx += o.windX * wk; fz += o.windZ * wk;
fy -= gm;
if (rotS !== 0) fy += rsk * rotS;
const m = Math.sqrt(vx * vx + vy * vy + vz * vz) * MAGNUS;
fx -= vx * m; fy -= vy * m; fz -= vz * m;
}
vx += fx * km * STEP; vy += fy * km * STEP; vz += fz * km * STEP;
const d = final !== null ? final : STEP;
px += vx * d; py += vy * d; pz += vz * d;
}
if (isCobra && cobraInit < 0) {
if (count === 0) { vy = 0; unit(); mul(pfShot); }
if (Math.hypot(px, pz) > (rangeShot * ps - 100) * 3.2) {
cobraInit = count; unit(); mul(c.type === WOOD ? COBRA_PM[c.pb] || 0 : 0); mul(ps); rotS = 2.5;
}
} else {
if (spikeInit < 0 && cobraInit < 0 && td4) rotS -= (K05 - spin * K01) * STEP;
else if ((isSpike && spikeInit >= 0) || (isCobra && cobraInit >= 0)) rotS -= STEP;
if (isSpike && count === 0) {
vy = 0; unit(); mul(pfShot); unit(); mul(72.5); mul(ps * 2);
rotS = 3.1; spikeInit = count;
}
if (isSpike && apex >= 0 && apex + 60 < count && spikeMed < 0) {
spikeMed = count;
const P = c.type === WOOD && SPIKE_P[c.pb];
if (P) vy = P[3] - (pf * ps < P[0] ? P[0] - pf * ps : 0) / P[1] * P[2];
mul(ps * 7); rotS = spin;
}
}
if (vy < 0 && apex < 0) apex = count;
count++;
if (final !== null) break;
if (o.trace && n % 3 === 0) path.push([px, py, pz]);
const more = (py > targetY || apex === -1) && n < 3000;
n++;
if (!more) {
const dy = py - back[1];
final = STEP * (dy !== 0 ? Math.abs((targetY - back[1]) / dy) : 1);
[px, py, pz, vx, vy, vz, count, apex] = back;
}
}
if (o.trace) path.push([px, py, pz]);
st.x = px; st.z = pz; st.path = path;
const miss = distScale - pz;
return Math.abs(miss) <= 0.05 ? 0 : miss;
}
function secant(o, miss) {
const start = o.pct, ok = p => p <= SECANT_OK ? 1 : 2;
let a = start > 1.3 ? 1.3 : start < 0 ? 0.1 : start, ra = miss(a);
if (ra === 0) return ok(a);
const up = ra > 0;
let h = SECANT_STEP, b = a, rb = ra, got = false;
for (let i = 0; i < SECANT_N; i++) {
const p = Math.min(1.3, Math.max(0.1, up ? a + h : a - h));
if (p === a) break;
const r = miss(p);
if (r === 0) return ok(p);
if ((r > 0) !== up) { b = p; rb = r; got = true; break; }
a = p; ra = r;
if (up && a > SECANT_OK) return 2;
h *= 2;
}
if (!got) { if (up && a === 1.3) return 2; o.pct = start; return 0; }
let side = 0;
for (let i = 0; i < SECANT_ILL; i++) {
const p = (a * rb - b * ra) / (rb - ra), r = miss(p);
if (r === 0) return ok(p);
if ((r > 0) === (rb > 0)) { b = p; rb = r; if (side === -1) ra *= 0.5; side = -1; }
else { a = p; ra = r; if (side === 1) rb *= 0.5; side = 1; }
}
o.pct = start;
return 0;
}
function bisect(miss) {
let lo = 0.1, hi = 1.3;
if (miss(hi) > 0) return "over";
if (miss(lo) < 0) return "near";
for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (miss(mid) > 0) lo = mid; else hi = mid; }
const best = Math.abs(miss(lo)) <= Math.abs(miss(hi)) ? lo : hi;
return Math.abs(miss(best)) <= 3.2 ? 1 : 0;
}
function setup(inp, aim, pctStart) {
const c = CLUBS[inp.club], td = typeDist(inp.pin || inp.distance), wr = inp.windDeg * Math.PI / 180;
const o = {
ex: inp.ex, pwr: inp.pwr, ps: inp.ps, shot: inp.shot, ground: inp.ground || 100,
spin: inp.spin / 30 , curve: inp.curve / 30, curveMiss: (inp.curveMiss || 0) / 30, aim: aim || 0, pct: pctStart || 1,
windX: -inp.wind * Math.sin(wr), windZ: inp.wind * Math.cos(wr),
slopeX: -inp.slope * SLOPE_K, slopeZ: inp.slopeFwd || 0, trace: false
};
return { o, st: { club: c, td } };
}
function findPower(inp, aim, pctStart) {
const { o, st } = setup(inp, aim, pctStart), c = st.club, td = st.td;
const targetY = inp.height * 1.094 * 3.2, distScale = inp.distance * 3.2;
const miss = p => { o.pct = p; return simulate(st, o, targetY, distScale); };
const sec = secant(o, miss);
if (sec === 2) return { power: -1, overMax: true };
let found = sec === 1, ret = 0;
if (!found && o.shot === SHOT.COBRA) {
const start = o.pct;
found = bisect(miss) === 1;
if (!found) o.pct = start;
}
let side = 0, feed = 0.00006;
for (let i = 0; !found && i < 1001; i++) {
if (o.pct > 1.3) o.pct = 1.3; else if (o.pct < 0) o.pct = 0.1;
ret = miss(o.pct);
if (ret === 0) { found = true; break; }
if ((o.pct === 1.3 && ret > 0) || (o.pct === 0.1 && ret < 0)) break;
if (side === 0) side = ret < 0 ? -1 : 1;
else if ((ret < 0 && side === 1) || (ret > 0 && side === -1)) { feed *= 0.5; if (feed < 1e-12) break; }
o.pct += ret * feed;
}
if (!found) {
const b = bisect(miss);
if (b !== 1) return { power: -1, overMax: b === "over" || (b === 0 && ret > 0) };
}
return {
power: o.pct, desvio: (st.x + Math.tan(o.aim) * distScale) * SCALE_TO_YARD,
range: clubRange(c, td, inp.ex, inp.pwr, inp.ps), o, st, targetY, distScale
};
}
function calculate(inp) {
const D = inp.distance;
let prev = findPower(inp), r = prev, k = 0;
if (prev.power !== -1) for (;;) {
k++;
r = findPower(inp, Math.atan2(prev.desvio * 1.5, D), prev.power);
if (!(r.power !== -1 && Math.abs(prev.desvio - r.desvio) >= 0.05 && k < 40)) break;
prev = r;
}
if (r.power === -1) return { ok: false, overMax: !!r.overMax };
const yardsSide = Math.sin(Math.atan2(r.desvio * -1.5, D)) * D / 1.5, side = yardsSide * 1.5;
r.o.trace = true;
simulate(r.st, r.o, r.targetY, r.distScale);
return {
ok: true, pct: r.power, range: r.range, yards: r.range * r.power, pb: yardsSide / YARDS_TO_PB, desvio: r.desvio,
side, deg: Math.asin(Math.max(-1, Math.min(1, side / D))) * 180 / Math.PI,
path: r.st.path.map(([x, y, z]) => [x / 3.2, y / 3.2 / 1.094, z / 3.2])
};
}
const rangeOf = inp => clubRange(CLUBS[inp.club], typeDist(inp.pin || inp.distance), inp.ex, inp.pwr, inp.ps);
function fullCarry(inp) {
const { o, st } = setup({ ...inp, wind: 0, slope: 0, slopeFwd: 0, curve: 0 }, 0, 1);
simulate(st, o, 0, 0);
return st.z / 3.2;
}
const PUTT_V = { 10: 21, 20: 30, 30: 36, 40: 42 }, PFRIC = 0.18, PSLOPE = 1.1, HOP = 12;
function puttRoll(speed, aim, dist, up, side) {
const ny = 1 / Math.sqrt(1 + up * up + side * side), tan = Math.hypot(up, side);
const g = PSLOPE * GRAV * Math.sqrt(Math.max(0, 1 - ny * ny)), fr = PFRIC * GRAV * ny;
const dx = tan ? side / tan * ny : 0, dz = tan ? -up / tan * ny : 0, dy = -tan * ny;
let x = 0, z = 0, vx = speed * Math.sin(aim), vz = speed * Math.cos(aim), vy = up * vz - side * vx;
const path = [[0, 0]];
for (;;) {
const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
if (v < fr * STEP || path.length > 3000 || vz <= 0) return { ok: false, x, end: -2 * (fr + PSLOPE * GRAV * up * ny) * Math.max(0, dist - z), path };
vx += (dx * g - vx / v * fr) * STEP; vy += (dy * g - vy / v * fr) * STEP; vz += (dz * g - vz / v * fr) * STEP;
if (z + vz * STEP >= dist) {
const t = (dist - z) / vz;
path.push([x + vx * t, dist]);
return { ok: true, x: x + vx * t, end: v * v + (vx * vx + vy * vy + vz * vz - v * v) * t / STEP, path };
}
x += vx * STEP; z += vz * STEP; path.push([x, z]);
}
}
function puttSolve(d, up, side, v2) {
let s2 = Math.max(1, v2 + 2 * GRAV * (PFRIC + PSLOPE * up) * d), aim = 0;
for (let i = 0; i < 60; i++) {
const q = puttRoll(Math.sqrt(s2), aim, d, up, side);
if (q.ok && Math.abs(q.x) < 0.01 && Math.abs(q.end - v2) < 0.5) return { s2, aim, path: q.path };
const end = !q.ok && q.end > -0.5 ? -0.5 : q.end;
s2 = Math.max(0.5, s2 + (v2 - end));
if (q.ok) aim = Math.max(-1.2, Math.min(1.2, aim - Math.atan2(q.x, d) * 0.8));
}
return null;
}
const puttScale = d => d < 10 ? 10 : d < 15 ? 20 : d < 28 ? 30 : 40;
function putt(dist, height, brk = 0, scale) {
if (!(dist > 0)) return { ok: false, overMax: false };
if (!PUTT_V[scale]) scale = puttScale(dist);
const d = dist * 3.2, full = PUTT_V[scale] ** 2, up = height * 3.2 * 1.094 / d;
const side = Math.tan(Math.asin(Math.max(-0.7, Math.min(0.7, brk * SLOPE_K))));
let b = null;
for (const v of [Math.min(2 * GRAV * PFRIC * 3.2, (HOP * 0.7) ** 2), 70, 100, 130]) if ((b = puttSolve(d, up, side, v))) break;
if (!b) return { ok: false, overMax: up > 0 };
const pct = b.s2 / full, base = 2 * GRAV * (PFRIC + PSLOPE * up) * d, off = Math.tan(b.aim) * dist;
return {
ok: true, putt: true, pct, range: scale, yards: pct * scale, side: off, deg: b.aim * 180 / Math.PI, pb: off / 1.5 / YARDS_TO_PB, desvio: -off / 1.5,
lo: Math.max(0, base / full), hi: Math.max(0, (base + HOP * HOP) / full), path: b.path.map(([x, z]) => [-x / 3.2, height * z / d, z / 3.2])
};
}
return { calculate, rangeOf, fullCarry, putt, puttScale, CLUBS, SHOT };
})();
const PGReader = (() => {
const q = s => document.querySelector(s);
const text = s => { const e = q(s); return e ? (e.textContent || "").trim() : ""; };
const shown = e => { for (; e && e !== document.body; e = e.parentElement) if (e.hidden || getComputedStyle(e).display === "none") return false; return !!e; };
const pick = (s, re) => { const m = re.exec(s); return m ? +m[1] : null; };
const attrNum = (s, a, lim) => {
const e = q(s), t = e && e.getAttribute(a), v = t === null || t === "" ? NaN : +t;
return Number.isFinite(v) && Math.abs(v) <= lim ? v : null;
};
const SHOTS = { tomahawk: 1, spike: 2, cobra: 3 };
function aim() {
const box = q(".aim-readout"), b = box && shown(box) && box.querySelector("strong");
if (!b) return null;
const t = b.textContent || "", m = /(\d+(?:[.,]\d+)?)\s*°/.exec(t);
if (!m) return /\d/.test(t) ? null : 0;
const left = t.includes("◀"), right = t.includes("▶");
return left === right ? null : +m[1].replace(",", ".") * (left ? 1 : -1);
}
function read() {
const hud = q(".shot-hud"), pin = q(".pin-mark"), arrow = q(".wind .arrow");
const label = (q("pb-socket.club") || hud || document.body).getAttribute("label") || "";
const putt = /^PT(?:\s+(\d+)y)?/.exec(label), nums = ((q("pb-gauge") || document.body).getAttribute("title") || "").match(/\d+(?:\.\d+)?/g) || [];
const spin = attrNum("pb-gauge", "spin", 1), curve = attrNum("pb-gauge", "curve", 1), special = q(".tc-special"), on = special && special.querySelector(".chosen[data-special]");
const deg = arrow ? pick(arrow.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null;
return {
game: !!hud,
turn: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying") && !!pin && shown(pin),
dist: pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
ws: pick(text(".wind .speed"), /^(\d+(?:\.\d+)?)\s*m$/), arrow: deg, aim: aim(),
club: putt ? "PT" : label || null, scale: putt && putt[1] ? +putt[1] : null,
spin: spin === null ? null : spin * 30, curve: curve === null ? null : -curve * 30,
ps: attrNum("pb-gauge", "ps", 2), pwr: nums.length === 1 && +nums[0] <= 60 ? +nums[0] : null,
shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
};
}
return { read };
})();
(() => {
const ID = "pangya-lite", old = document.getElementById(ID), KEY = "pangya-lite";
if (old) { old.remove(); return; }
const E = PGEngine, SHOT = ["ปกติ", "Tomahawk", "Spike", "Cobra"], SETTLE = 600;
let cfg = {};
try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {  }
const man = { ground: 100, brk: 0, spin: 0, curve: 0, shot: 0, ps: 0, ring: +cfg.ring || 0, pwr: +cfg.pwr || 15 };
let G = null, wind = null, since = 0, lastDist = null, first = true, drawn = "";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ring: man.ring, pwr: man.pwr, x: cfg.x, y: cfg.y, open: cfg.open })); } catch (e) {  } };
const host = document.createElement("div");
host.id = ID;
const root = host.attachShadow({ mode: "open" });
root.innerHTML = `<style>
:host{all:initial;position:fixed;z-index:99990;left:0;top:0;touch-action:none;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}
.p{width:min(400px,calc(100vw - 16px));background:#0e3f66f2;color:#fff;border-radius:12px;font:14px/1.4 "Noto Sans Thai",system-ui,sans-serif;box-shadow:0 3px 12px #0006}
.s{display:flex;align-items:center;gap:12px;min-height:50px;padding:4px 4px 4px 14px;cursor:grab}
.s b{font-size:22px;line-height:1.15;white-space:nowrap;font-variant-numeric:tabular-nums}.pw{color:#ffcc29}
.s span{font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}.s i{margin-left:auto;width:40px;text-align:center;font-style:normal;flex:none}
.m{display:none;padding:0 14px 12px;overflow:auto;touch-action:pan-y}.o .m{display:block}
.w{color:#ffd9a8;font-weight:600;padding:0 14px 8px}.w:empty{display:none}
.r{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:13px;font-variant-numeric:tabular-nums}
.f{display:flex;align-items:center;gap:6px;margin-top:6px}.f label{flex:1}.f output{width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
button{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#1f6aa3;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.b{display:flex;gap:8px;margin-top:10px}.b button{flex:1;font-size:14px}
</style><div class="p"><div class="s"><b class="pw"></b><b class="d"></b><span class="x"></span><i>▾</i></div><div class="w"></div>
<div class="m"><div class="r"></div><div class="fs"></div><div class="b"><button data-a="wind">อ่านลมใหม่ (เล็งตรงธงก่อน)</button><button data-a="close">ปิดแผง</button></div></div></div>`;
const $ = s => root.querySelector(s), P = $(".p");
const F = [
["ground", "พื้นที่ลูกอยู่ (%)", 1, 1, 100, () => !putt()], ["brk", "Break (+ ขวา)", 0.5, -60, 60, () => true],
["rng", "ระยะไม้ที่เกมแสดง (y)", 1, 30, 450, () => !putt()], ["pwr", "Power รวม", 1, 0, 60, g => !putt() && g.pwr === null],
["shot", "ท่าตี", 1, 0, 3, g => !putt() && g.shot === null], ["ps", "Power Shot", 1, 0, 3, g => !putt() && g.ps === null],
["spin", "Spin (+ แบ็ก)", 1, -30, 30, g => !putt() && g.spin === null], ["curve", "Curve (+ ขวา)", 1, -30, 30, g => !putt() && g.curve === null]
];
const putt = () => !!G && G.club === "PT";
$(".fs").innerHTML = F.map(([k, t]) => `<div class="f" data-f="${k}"><label>${t}</label><button tabindex="-1" data-k="${k}" data-d="-1" aria-label="ลด ${t}">−</button><output></output><button tabindex="-1" data-k="${k}" data-d="1" aria-label="เพิ่ม ${t}">+</button></div>`).join("");
const val = k => G && G[k] !== null && G[k] !== undefined ? G[k] : man[k];
function inputs() {
const club = E.CLUBS.findIndex(c => c.name === G.club);
return { club, shot: val("shot"), ps: val("ps"), pwr: val("pwr"), ex: { ring: man.ring, mascot: 0, card: 0, psCard: 0 }, distance: G.dist, height: G.hgt,
ground: man.ground, wind: G.ws, windDeg: -(wind || 0), spin: val("spin"), curve: -val("curve"), slope: -man.brk };
}
function windNow(now) {
if (G.arrow === null) return;
if (G.aim !== null) wind = G.arrow - G.aim;
else if (since && now - since >= SETTLE) { wind = G.arrow; since = 0; }
}
function result() {
if (!G.game) return { wait: "รอเข้าหลุม" };
if (!G.turn) return { wait: "รอตาตี" };
if (G.dist === null || G.hgt === null) return { wait: "อ่านระยะจากเกมไม่ได้" };
if (putt()) {
const R = E.putt(G.dist, G.hgt, man.brk, G.scale);
return R.ok ? { R, warn: R.pct > 1 ? "เกิน 100% เพิ่มสเกลพัตเตอร์" : "" } : { wait: "คำนวณพัตต์นี้ไม่ได้" };
}
if (G.ws === null) return { wait: "อ่านลมจากเกมไม่ได้" };
const I = inputs();
if (I.club < 0) return { wait: "อ่านไม้จากเกมไม่ได้" };
if (G.ws > 0 && wind === null) return { wait: since ? "กำลังอ่านลม" : "เล็งตรงธง แล้วกดอ่านลมใหม่" };
const R = E.calculate(I);
if (!R.ok) return { wait: R.overMax ? "ไม้นี้ตีไม่ถึงธง" : "ใกล้เกินไปสำหรับไม้นี้" };
return { R, warn: R.pct > 1 ? "เกิน 100% ตีเต็มก็ไม่ถึง" : I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : "" };
}
const n1 = v => String(Math.round(v * 10) / 10);
function draw() {
const S = result(), R = S.R, side = R && Math.abs(R.deg) >= 0.005;
const view = {
pw: R ? (R.pct * 100).toFixed(1) + "%" : "–", d: !R ? "" : side ? (R.deg < 0 ? "ซ้าย " : "ขวา ") + Math.abs(R.deg).toFixed(2) + "°" : "ตรงธง",
x: R ? R.yards.toFixed(1) + "y" + (putt() ? "" : " · พื้น " + man.ground + "%") : S.wait, w: S.warn || "", r: [], f: {}
};
if (G.turn) {
if (G.dist !== null) view.r.push("ระยะ " + G.dist.toFixed(2) + "y");
if (G.hgt !== null) view.r.push("สูง " + G.hgt.toFixed(2) + "m");
if (G.ws !== null && !putt()) view.r.push("ลม " + n1(G.ws) + "m" + (wind === null ? "" : " " + (Math.round(wind) % 360 + 360) % 360 + "°"));
if (G.club) view.r.push("ไม้ " + G.club + (G.scale ? " " + G.scale + "y" : ""));
if (!putt()) {
if (G.spin !== null) view.r.push("Spin " + n1(G.spin));
if (G.curve !== null) view.r.push("Curve " + n1(G.curve));
if (G.shot !== null) view.r.push(SHOT[G.shot]);
if (G.ps) view.r.push(G.ps + " PS");
if (G.pwr !== null) view.r.push("Power " + G.pwr);
}
if (R) view.r.push(Math.abs(R.pb).toFixed(2) + " PB");
}
const known = G.dist !== null && E.CLUBS.some(c => c.name === G.club);
for (const [k, , , , , when] of F) view.f[k] = !when(G) || k === "rng" && !known ? null : k === "rng" ? n1(E.rangeOf(inputs())) : k === "shot" ? SHOT[man.shot] : k === "ps" ? ["ไม่ใช้", "1 PS", "2 PS", "ไอเทม"][man.ps] : n1(man[k]);
const s = JSON.stringify(view);
if (s === drawn) return;
drawn = s;
$(".pw").textContent = view.pw; $(".d").textContent = view.d; $(".x").textContent = view.x; $(".w").textContent = view.w;
$(".r").replaceChildren(...view.r.map(t => Object.assign(document.createElement("span"), { textContent: t })));
for (const k in view.f) { const e = $(`[data-f="${k}"]`); e.style.display = view.f[k] === null ? "none" : ""; e.querySelector("output").textContent = view.f[k] ?? ""; }
}
function tick() {
const now = performance.now();
G = PGReader.read();
if (G.turn && G.dist !== null && G.dist !== lastDist) {
man.ground = 100; man.brk = 0; wind = null; since = first ? 0 : now; lastDist = G.dist;
}
if (G.game) first = false;
if (G.turn) windNow(now);
draw();
}
function step(k, d) {
const [, , size, lo, hi] = F.find(f => f[0] === k);
if (k === "rng") man.ring = Math.round((man.ring + d) * 10) / 10;
else man[k] = Math.min(hi, Math.max(lo, Math.round((man[k] + d * size) * 10) / 10));
save(); draw();
}
function place(x, y) {
const w = P.offsetWidth, cs = getComputedStyle(probe), l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, t = parseFloat(cs.paddingTop) || 0;
cfg.x = Math.min(innerWidth - w - r - 8, Math.max(l + 8, x ?? (innerWidth - w) / 2));
cfg.y = Math.min(innerHeight / 2 - 54, Math.max(t + 8, y ?? 0));
host.style.transform = `translate(${cfg.x}px,${cfg.y}px)`;
$(".m").style.maxHeight = Math.max(96, innerHeight * 0.64 - cfg.y - 52) + "px";
}
const probe = document.createElement("div");
probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)";
root.appendChild(probe);
const open = v => { cfg.open = v; P.classList.toggle("o", v); $(".s i").textContent = v ? "▴" : "▾"; save(); };
let drag = null, hold = 0;
const stop = () => { clearTimeout(hold); hold = 0; };
$(".s").addEventListener("pointerdown", e => { drag = { id: e.pointerId, dx: e.clientX - cfg.x, dy: e.clientY - cfg.y, x: e.clientX, y: e.clientY, moved: false }; try { $(".s").setPointerCapture(e.pointerId); } catch (_) {  } });
$(".s").addEventListener("pointermove", e => {
if (!drag || drag.id !== e.pointerId) return;
if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
if (drag.moved) place(e.clientX - drag.dx, e.clientY - drag.dy);
});
$(".s").addEventListener("pointerup", () => { if (drag && !drag.moved) open(!cfg.open); else save(); drag = null; });
$(".s").addEventListener("pointercancel", () => { drag = null; });
root.addEventListener("mousedown", e => e.preventDefault());
root.addEventListener("contextmenu", e => e.preventDefault());
root.addEventListener("pointerdown", e => {
const b = e.target.closest("[data-k]");
if (!b || e.button) return;
const go = () => step(b.dataset.k, +b.dataset.d), rep = () => { go(); hold = setTimeout(rep, 80); };
go(); stop(); hold = setTimeout(rep, 400);
});
for (const n of ["pointerup", "pointercancel", "pointerleave"]) host.addEventListener(n, stop);
root.addEventListener("click", e => {
const b = e.target.closest("[data-a]");
if (!b) return;
if (b.dataset.a === "close") host.remove();
else if (G && G.arrow !== null) { wind = G.arrow - (G.aim || 0); since = 0; draw(); }
});
const onSize = () => place(cfg.x, cfg.y);
document.body.appendChild(host);
place(cfg.x, cfg.y);
open(!!cfg.open);
tick();
addEventListener("resize", onSize);
const timer = setInterval(() => { if (host.isConnected) tick(); else { clearInterval(timer); stop(); removeEventListener("resize", onSize); } }, 200);
})();
})();
