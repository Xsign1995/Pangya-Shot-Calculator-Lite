// ==UserScript==
// @name         Pangya Shot Calculator Lite
// @namespace    https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/
// @version      2.6.0
// @description  แสดงแรงและทิศในหน้าเกม PangyaXlab อ่านอย่างเดียว
// @match        https://play.pangyaxlab.com/*
// @run-at       document-idle
// @noframes
// @inject-into  content
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      xsign1995.github.io
// @updateURL    https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/pangya-lite.user.js
// @downloadURL  https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/pangya-lite.user.js
// ==/UserScript==
/* Pangya Shot Calculator Lite · shot physics adapted from smart_calculator.js by Acrisio Fragoso Vieira Filho
   (SuperSS-Dev, https://github.com/Acrisio-Filho/SuperSS-Dev), MIT License, Copyright (c) 2021. Full text: https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/ */
(() => {
const PGMapWeb = "https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/maps/";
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
function fullPath(inp, aimDeg) {
const { o, st } = setup(inp, aimDeg * Math.PI / 180, 1);
o.trace = true;
simulate(st, o, -600, 0);
return st.path.map(([x, y, z]) => [x / 3.2, y / 3.2 / 1.094, z / 3.2]);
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
return { calculate, rangeOf, fullCarry, fullPath, putt, puttScale, CLUBS, SHOT };
})();
const PGDigits = [["0",0.864,"ABjf/YEAAt////0gDP/rvv/AT/0gAt/0j/YAAG/4v/IAAC/7z+AAAA7839AAAA7939AAAA79z+AAAA78v/IAAC/7j/YAAG/4P/0gAu/zC//8z/+wAt////0gABfO7HEA"],["1",0.377,"EjRXiavKv//////8v//////8iYds///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8AAAK///8"],["2",0.686,"GL3v7ZIAT/////9QT/7d///iJiAAGf/3AAAAAf/6AAAAAO/6AAAABP/3AAAALf/hAAAD3/5AAABe/+QAAAf//CAAAJ//oQAACP/5AAAAX//5mZmYz//////93//////9"],["3",0.689,"OL3/7IIAj/////9gj/3M7//zRBAAGP/4AAAAAf/5AAAAA//2ABVWjf/RAD////wgAF////+QAAERKP/4AAAAAL/9AAAAAL/+YwAABf/83+3M7//23/////+AWc3/7IMA"],["4",0.798,"AAAACv9wAAAAb/9wAAAD7/9wAAAc//9wAACf9v9wAAX/gv9wAC77Av9wAM/RAv9wCP9AAv9wT/cAAv+C3//////93//////9iZmZnf/IAAAACv9wAAAACv9wAAAACv9w"],["5",0.686,"b//////Af/////+gj/2ZmZlQr/kAAAAAv/gAAAAAv/cREAAAz////scQ3//////BeIiInf/3AAAAAe/8AAAAAL/+AAAAAM/+UxAAF//7v/3d///0v/////9gSc7/7IIA"],["6",0.774,"AASt/9tAAK////9wCf/+zN9wP/5gAAIgn/cAAAAAz/ImiGEA3/v///5Q3//////z3/xRA7/53/IAAC/93/IAAA7+v/MAAA79j/kAAG/6Lv+3ev/0Bv////+AADnf/aQA"],["7",0.692,"7//////97//////9mZmZmv/6AAAAB//zAAAAHv/AAAAAb/9QAAAA3/0AAAAF//YAAAAL/+EAAAA//4AAAACv/hAAAAL/+QAAAAn/8gAAAB7/oAAAAI//MAAAAe/8AAAA"],["8",0.802,"AErf/aQABv////9wLv/JnP/yb/oAAK/3f/YAAG/4X/kAAI/2Hf+UJu/hAt////1ACv/+//+Ab/sgN9/3v/IAAC/83/EAAA/+v/YAAF/8f/+5m//4C/////+xAGvv/rYA"],["9",0.774,"ADrf/aMAB/////9gP/+ne//zn/cAAI/5z/EAAC/83+EAAB/+v/QAAB/+j/1TN9/+Hv/////+A9///p/+AANmQR/9AAAAAG/6AiAABe/0Bv7M7/+gBv////oQA63/61AA"],["0",0.757,"AAfP/HAAAc////sQCv/Xff+gP/wQAc/zj/UAAF/4z/EAAB/879AAAA3+/8AAAAz//8AAAAz/79AAAA3+z/EAAB/8j/UAAF/4P/0QAd/zCv/pnv+gAc////sQAAfP/HAA"],["1",0.544,"AAFb7kAAA57//1AAr////1AAb/7v/1AAKlC//1AAAAC//1AAAAC//1AAAAC//1AAAAC//1AAAAC//1AAAAC//1AAAAC//1AAAAC//1AAOqrv/8qqX///////X///////"],["2",0.684,"ABfO/YEAA9////0gLv/rv/+wr/wQBP/yfuEAAN/zAUAAAe/xAAAACf+wAAAAb/8wAAAE//gAAABP/6AAAATv+wAAAE7/sAAAA+/7EAAAPv/7qqqpn//////+P//////+"],["3",0.702,"Df/////0Df/////kCaqqz/5AAAAC3+QAAAAc/kAAAAHP9wAAABz//+gAAB////+wAAiENu/3AAAAAE/9AAAAAB//A3AAAC/+j/gAAK/6T//IfP/iBf////5AACnf/IEA"],["4",0.805,"AAAAHecAAAAAv/cAAAAI//cAAABP//cAAALv7/cAAAz/X/cAAI/2L/cABf+gL/cALv0QL/cAz/qIn/uIn///////L///////ARERP/gRAAAAL/cAAAAAL/cAAAAAL/cA"],["5",0.69,"BP/////2Bv/////2CP+YiIiDC/8QAAAADf0AAAAAH/2Ly3EAL/////5ACf/Kv//iAHIAAt/6AAAAAF/+AAAAAB//AxAAAE/9TsIAAt/5v/+4rv/RG/////0wAFrv7HEA"],["6",0.693,"AABP/hAAAAHf9QAAAAj/oAAAAD/+EAAAAM/1AAAABf/s7aMADf////9QX//Yjf/zr/oAAK/67/EAAB/+/+AAAA7/3/IAAB/9n/oQAK/4Lv/Znf/hA9////4wABfP/YEA"],["7",0.646,"///////7///////+qqqqqu/5AAAABP/iAAAAC/+AAAAAT/4QAAAAz/gAAAAF/+EAAAAN/4AAAABv/hAAAAHf+AAAAAf/4QAAAB7/gAAAAH/+EAAAAe/4AAAAB+7RAAAA"],["8",0.69,"ABjf/YEABO////5AHv/Yjf/hf/wQAc/3j/kAAJ/4T/0QAd/0Cf/qrv+QAL////oAG//93/+gj/0wA9/37/MAAD/9//IAAC//z/kAAI/8X//IjP/1Bv////9gACnf/ZIA"],["9",0.702,"ABjP/IEAA9////4wHv/Ynv/ij/oAAc/53/IAAF/+//AAAD//7/QAAG/9n/0gBO/6Lv/83//1A9/////QABaafP9wAAAAT/4QAAAAz/cAAAAF/9EAAAAM/2AAAABf/QAA"],["0",0.818,"ABjf/YEAA+////4wDP/qrv/AX/0gAt/1n/YAAG/5z/IAAC/87+AAAA7+/+AAAA7//+AAAA7/7+AAAA7+z/IAAC/8n/YAAG/5X/0gAt/1DP/qrv/AA+////4wABjf/YIA"],["1",0.402,"AAJr////N8////////////////6W////2EAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////AAAC////"],["2",0.67,"A4zv7ZMAr/////9g3+yr7//yyBAACf/4EAAAAf/6AAAAAO/5AAAABP/1AAAADP/AAAAAn/4gAAAH/+MAAACP/TAAABr/sQAABN/3AAAAn//+7u7u////////////////"],["3",0.645,"Fq3/22EAj/////0wj9qa3//QMgAACP/0AAAAAf/1AAAABf/iAEd3r/5QAI////UAAI7u//+AAAAAFu/3AAAAAG/9AAAAAE//lAAAAa/979l3nf/23/////+AFq3/7IIA"],["4",0.785,"AAAAj/0AAAAE//0AAAAu//0AAADP//0AAAj+f/0AAF/2T/0AAu+QT/0AHPwQT/0An+MRX/0R////////////////iIiIr/6IAAAAT/0AAAAAT/0AAAAAT/0AAAAAT/0A"],["5",0.685,"Dv////+gH/////+gP/7MzMyAX/YAAAAAj/QAAAAAr/iaqFEAz/////1Aj//////zCJUzS//6AAAAAM/+AAAAAJ//AAAAAK/+pxAABv/7v/yq3//0v/////5gFq3/7IIA"],["6",0.745,"AAF77+xQAF7///+QBP//yq2QHf/TAAAQb/8wAAAAr/kDVCAA3/fP//sw7//////i//5yJe/5//YAAH/93/YAAE//v/kAAF/+b/4wAc/7Hf/qrf/0BO////9gACnf/ZMA"],["7",0.71,"///////////////////////8AAAAAv/1AAAACf/QAAAAL/9gAAAAn/4QAAAC7/cAAAAI/+EAAAAe/5AAAACP/yAAAAHv+gAAAAj/8wAAAB7/sAAAAH//QAAAAd7rAAAA"],["8",0.764,"AFvv/aQACf////9gP//qrv/yf/0QAu/1j/kAAL/2b/wAAd/0DP+1bP+gAc////wQGv/Znf+hj/sQAb/47/UAAF/+//YAAG//3/wQAc/9f//qrv/3Cf////+gAErf/aQA"],["9",0.745,"ADrf/YIAB/////4wT//arv/Rv/wQA+/27/UAAJ/6//QAAG/93/cAAH//n/5zOP//Lv///+/+Aq//+n/9AAE0IJ/6AAAAAu/2AQAAPf/QCdqc//9ACf///+UABc7+txAA"],["0",0.851,"AAfP/HAAAb////sQCf/rvv+QL/0gAt/yf/QAAE/4v9AAAA3736AAAAr975AAAAn+75AAAAj+36AAAAr9v9AAAAz7f/MAAD/4L/wQAc/yCf/Znf+QAb////sQAAbP/HAA"],["1",0.402,"AAAEr//8ACff///8Sv/////83//Xr//83pQAn//8UQAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8"],["2",0.726,"AXvv7HEALv////0gT/673/+wTEAABv/yEAAAAM/0AAAAAL/0AAAAAO/xAAAACP+QAAAAb/0QAAAI/9IAAAGv/CAAACz/sQAAA9/6AAAATv/WZmZl7//////97//////9"],["3",0.711,"BZ3v7JIAj/////9QjHMiS//hEAAAAM/1AAAAAK/2AAAAAd/zABZmnv+QAD////cAAD3d7/5wAAAAA8/2AAAAAE/8AAAAAC/9AAAAAH/8yFMiSf/27/////+QSc7/7JQA"],["4",0.821,"AAAAT/oAAAAB3/oAAAAJ//oAAABP/foAAAHfmfoAAAr9GfoAAF/0CfoAAe+QCfoACv0QCfoAX/QACfoA3//////9///////9IiIiP/siAAAAD/oAAAAAD/oAAAAAD/oA"],["5",0.708,"H//////AL//////AT/xmZmZQX/kAAAAAb/gAAAAAj/lXdjAAn/////wgf+yqz//iAhAAA9/5AAAAAF/9AAAAAC//AAAAAD/+MAAAAK/77IVEbP/07/////5gOM7/63IA"],["6",0.763,"AAFr7+sAAD3///4AAu/6U0YACv9QAAAAL/kAAAAAf/Imh1EAv+j///1A3//qnf/i7/wQAJ/57/MAAB793/EAAAz+r/EAAA39X/gAAE/6DP+CJu/zAs////9gABfP/ZMA"],["7",0.705,"3//////+3//////+ZmZmZq/6AAAAAM/zAAAABP+wAAAAC/9AAAAAP/sAAAAAr/QAAAAD/8AAAAAK/1AAAAAv/AAAAACf9QAAAAL/0AAAAAn/YAAAAC79AAAAAI/3AAAA"],["8",0.754,"ADnf/ZMABf////9QHv9yJ//hX/cAAH/1b/QAAE/2P/gAAI/zCf+VWf+QAb////sAHP+3e//Bj/YAAG/43+AAAA7979AAAA3+z/MAAD/8b/5iJu/2Cf////+QAErf/aQA"],["9",0.763,"ADnf/HEABv////wgP/5iKP/Ar/QAAH/139AAAB/679AAAB/9z/IAAF/+f/wgBO/+HP/97//9AZ7//F77AAEzID/3AAAAAJ/yAAAABv+gAGQ1r/4gAO///9MAAL7+thAA"],["0",0.812,"AAbP7FAAAL////oACP/Yjf9wL/sQAc/hj/IAAE/2z8AAAA3676AAAAv9/5AAAAr+/5AAAAr976AAAAv8v9AAAA76f/MAAE/2L/sQAc/hCP/Yjf9wAK////kAAAbP7FAA"],["1",0.327,"AAACv//8ABWv///8i+/////8v//////8fbhd///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8AAAM///8"],["2",0.609,"AWvf/ZMAbv////5An/66z//hbmAACP/0IQAAAv/1AAAABP/zAAAACv/QAAAAT/9QAAAC7/sAAAAL/9EAAACf/zAAAAX/9gAAAD7/kAAAAd//qqqqC///////j///////"],["3",0.615,"FZzv7JIAT/////5QH+qHnv/hBAAABP/0AAAAAf/0AAAABv/hAAeZz/9QAAz//+QAAAz///5wAAABOP/2AAAAAK/8AAAAAI/9EgAAAd/7f9l3nv/1z/////9gN73/7IIA"],["4",0.796,"AAAAAu8gAAAAC/8gAAAAb/8gAAAC7/8gAAAL//8gAABv+/8gAALviP8gAAv9CP8gAG/zCP8gAu+RGP8xC///////b///////RVVVWv9lAAAACP8gAAAACP8gAAAACP8g"],["5",0.626,"AM/////xAO/////wAv/szMywBP+wAAAABv+QAAAACP9xEAAACv///qMADP////9wBlQ0ff/0AAAAAd/7AAAAAI/9AAAAAJ/9KCAABO/5f/yqz//iv/////5AFq3/63EA"],["6",0.644,"AAAAKZEAAAAH7/0QAAGv/5IAABz/0wAAAL/7EAAAB/+xAAAALv5Gd0AAj/7///0wz//93//j7/5AAr/6//cAAC/+3/UAAB//n/sAAG/8Lv+2Wf/2BO////+AACjP/aQA"],["7",0.655,"///////6///////zqqqqr/+wAAAAP/9AAAAAr/wAAAAD//UAAAAK/8AAAAAv/2AAAACf/QAAAALv9gAAAAj/4QAAAB7/cAAAAH/+EAAAAe/4AAAAB//hAAAADO6AAAAA"],["8",0.669,"ABjN3HEAA+////0gDP+lWv+gL/oAAM/hP/gAAK/xHv4gA+/QBv/83/9QAc////wQHf/rvv/Rn/kQAZ/57+EAAB7+/+AAAA7/z/YAAG/8b/+nev/2Cf////+QAErf/aQA"],["9",0.652,"AErf/IEACP////5AX//Inf/iz/kAAc/5//EAAG/9//IAAH//v/sQA+//T//s3//8Bu/////5ACerpt/yAAAACf+QAAAAn/0QAAAr/9IAAAbv/SAAAK//oQAAAAjEAAAA"],["0",0.733,"ABjf/HEAAt////wQC//83/+gT/9gB//zn/0AAO/4z/kAAL/77/cAAJ/8//cAAI/9//cAAI/97/cAAJ/8z/kAAL/6n/0AAe/3T/9gCP/yC//83/+QAd////wQABjP/HAA"],["1",0.675,"AABs+wAAAEz//yAAK////yAAz////yAAr+iv/yAABBCv/yAAAACv/yAAAACv/yAAAACv/yAAAACv/yAAAACv/yAAAACv/yAAAACv/yAAXMzv/9zHz///////fv/////5"],["2",0.722,"Anvv7HEAbv////0g3//u//+wbZMAPf/xAAAAB//yAAAAB//xAAAADP/AAAAAj/9QAAAH//oAAABv/7EAAAb//BAAAG//sQAABv/7EAAAP//8zMzHf///////Pf/////6"],["3",0.709,"AWvv/ZMAPv////9gj//t7//yK5MAGP/2AAAAAf/3AAAABP/zAANnnv+gAB7///kAAB7///+AAAJFWf/2AAAAAK/8AAAAAJ/9bIMABO/83//t7//2f/////+AAovv/ZQA"],["4",0.783,"AAAALOcAAAAAv/0AAAAG//0AAAAu//0AAAC///0AAAb/v/0AAC77b/0AAL/ib/0AB/9gb/0ALvsAb/0Ar/y7z/6m7///////fu7u7//pAAAAb/0AAAAAX/0AAAAAHOYA"],["5",0.719,"Lf////+wb//////yb//czMyQb/8gAAAAb/8gAAAAb/8jZSAAb//v//sgb//////Rb/+nff/5KqMAAd/9AAAAAJ//AAAAAK/+jqQQF//67//+///zf/////5QAnvv7IIA"],["6",0.716,"AAKM79pAAF7////6Bf//7v/+Hv/UABa1b/8wAAAAr/sAIxAA3/hN//oQ//r////B///5e//47/9gAK/9z/8QAF//j/8QAG/+P/+AAc/7Cf/8rf/0Ab////9wAAW+/qQA"],["7",0.737,"n//////3///////+fMzMzf/7AAAACP/0AAAALv+wAAAAr/8wAAAD//oAAAAL//IAAABP/4AAAADP/hAAAAb/9wAAAB3/0QAAAH//YAAAAe/8AAAABv/0AAAAAs1wAAAA"],["8",0.741,"ADrf/aMAB/////9wP//qrv/zj/0QAe/4j/oAAK/4b/wAAM/2Hf+2a//RAt////0gCf////+Qf/50R+/33/YAAG/9//MAAE//3/kAAJ/9j//arf/4G/////+xAFrf/aUA"],["9",0.716,"ADrv62AAB/////sQT//az/+gv/wQCP/z7/YAAf/4//UAAf/83/oABP/+j/+Vfv//Hf///8//As//5o/9AANUEL/6AAAAA//2W2EATf/h7//u//9Qr////+UABK3+yCAA"],["0",0.744,"ABe93HEAAt////0wDP/XfP/QT/0QAd/1n/cAAG/6z/QAAD/83/IAAB/+7/EAAB//7/EAAB//3/IAAB/+z/QAAD/8n/cAAG/6T/0QAc/1DP/GbP/QAt////4wABfO7IEA"],["1",0.47,"AAAEne/nAAXP////Bc//////f//+n///3/6CH///zoEAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAAH///AAAACO/n"],["2",0.647,"BZve3JMAb/////+Qn/yprv/2FRAAA+/8AAAAAK/+AAAAAL/9AAAAAe/5AAAACf/zAAAAb/9wAAAH//kAAAGv/4AAAD3/5QAAB//9MAAAn//nZmZi7//////9n//////5"],["3",0.655,"fv/////lz//////5J3d3fv/0AAABv/5QAAA9/9MAAAbv+xAAAE//51EAAH////5gABiZz//1AAAAAt/7AAAAAI/9AAAAAJ/8AQAAAu/5r8mIrv/zn/////5QGL3u23EA"],["4",0.795,"AAAAXeUAAAAD//kAAAAM//kAAAB///kAAAL/r/kAAAz8P/kAAH/zP/kAAu+AP/kADPwAP/kAb/MAP/kA3+qqv/2l///////9a7u7z/62AAAAP/kAAAAAP/kAAAAAHPUA"],["5",0.655,"Lf////+gf//////hj/13d3cwn/oAAAAAr/kAAAAAr/k2ZSAAv/////sgz//97//RS5UQBf/4AAAAAK/8AAAAAI/9AAAAAL/7AAAABf/4vrh4v//hz/////0wKc3uymEA"],["6",0.727,"AAKM7ccAAG////8gBf/6ZXgAHv9QAAAAb/oAAAAAr/VImWEAz/3///5Q7//IjP/z//oAAK/5//IAAD/97/AAAB/+v/IAAD/9f/kAAJ/5Hv+lWv/yBO////5QACjO7IIA"],["7",0.684,"nv/////o7//////+N3d3d7/7AAAAAd/0AAAACP+gAAAAP/4gAAAAv/gAAAAF/+EAAAAM/3AAAABf/hAAAADf+AAAAAX/8gAAAAv/oAAAAD//QAAAAJ/9AAAAAJ/lAAAA"],["8",0.744,"ADnO7JMABv////9wL/+ESP/zb/kAAH/3b/cAAF/3L/0gAc/iB//pnv5AAF////YABe/83/+gT/0wBN/3z/IAAC/97+AAAA7/z/QAAE/9f/50R+/3Cf////+gAEne7aQA"],["9",0.736,"ACjN3IEABO////4wLv+ma//Rn/kAAJ/2z/IAAC/63/EAAB/9z/MAAD/+j/oAAL/+Lv/HfP/9BO///9/7ABaahU/5AAAAAI/1AAAAA+/QAYdVnv9QBf////cAAJ3uyTAA"],["0",0.794,"AAa+62AAAb////sQCf/pnv+QP/4gAu/zj/gAAI/4z/MAAD/87/EAAB/+//AAAA////AAAA//7/EAAB/+z/MAAD/8n/cAAH/4P/4gAu/zCv/Yjv+gAc////wQABfP/HAA"],["1",0.45,"AAFHvv6zKM/////73//////8v/2mr//8BCAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAn//8AAAAPO/q"],["2",0.687,"Aozv7JIAPv////9wX/yYr//0BzAAA//6AAAAAM/8AAAAAN/7AAAABv/2AAAATv/AAAAG//0gAACf/9IAABv/+hAAAs//gAAAPv/lAAAA3/+4iIiG////////n//////7"],["3",0.696,"A5zu23EAX/////0wj+qIv//QFQAAB//0AAAAAf/1AAAABf/yACZnnv+QAI////gAAG////5gAAEROf/1AAAAAL/7AAAAAJ/9VQAAAt/779l3rv/1r/////9wBa3/7IIA"],["4",0.84,"AAABz9QAAAAJ//oAAABP//sAAAHf3fsAAAn/XfsAAE/6DfsAAd/iDfsACf9wDfsAT/wADfsAz/YzPfsy///////+v//////+FVVVX/xTAAAAD/sAAAAAD/sAAAAAC/kA"],["5",0.7,"Cf/////zL//////0T/6IiIhgX/sAAAAAf/oAAAAAj/klVBAAn/7//+kQj//////BGthDS//4AAAAAM/9AAAAAH//AAAAAJ/+eyAAA+/67/uIrv/zn/////5QBK3v7IIA"],["6",0.735,"AAKM7tkgAG7///+wBf/9mK6gHv+AAAAQb/wAAAAAr/YCRCAA3/fP//sg7//////S//+EN//57/UAAH/93/QAAE//r/cAAF/+T/4gAL/7C//ofP/0Ac////9wABfO/aQA"],["7",0.704,"ru7u7u7p////////eZmZme/9AAAABP/2AAAADP/QAAAAX/9gAAAAz/0QAAAF//cAAAAN/+EAAABv/3AAAAHf/hAAAAf/9wAAAB7/4QAAAH//cAAAAL/+EAAAAF34AAAA"],["8",0.755,"AErf/ZMACP////9gT//IjP/yn/sAAM/3r/cAAJ/4f/sAAd/1Hf/Gbf+wAc////gACf/73/9wf/0gBO/13/UAAH/7//IAAF/93/gAAK/7j/+3jP/2Cv////+QAFrf/aQA"],["9",0.735,"ADne62AABv////wQT//Inv+wv/sAAu/07/QAAJ/5//QAAF/83/gAAH/+j/+VWv//Hf//////AZ7/+3/9AAAjEG/7AAAAAM/3AQAACP/hHcl43/9gHv////cAA63/2TAA"],["0",0.75,"AAfP/HEAAc////wQCf+SKf+gL/wAAL/yf/YAAG/4r/MAAC/7z/EAAB/93/EAAA7+3/EAAA/+3/EAAB/9v/MAAD/7f/cAAG/4L/wAAM/zCf+iKf+gAc////wQABfP/HEA"],["1",0.36,"AANq7//9au/////93//s///9qWMB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9AAAB7//9"],["2",0.626,"Ba3v7ZMAr/////+AX6UhOv/2AwAAAM/7AAAAAK/9AAAAAN/7AAAABv/2AAAAX/+wAAAF//0QAABv/9IAAAb//BAAAH//oQAACP/4AAAAj/+BERERz//////5v//////3"],["3",0.647,"Fq3v7IEAr/////5ATXMhS//iAAAAAd/2AAAAAL/2AAAABP/yABiJz/5gAC///+UAABia3/+gAAAABO/3AAAAAI/9AAAAAG/+AQAAAK/8ToQhOf/2r/////+AFq3v7IMA"],["4",0.763,"AAAB3/8QAAAH//8QAAAv//8QAAC/zf8QAAX/Pf8QAB35Df8QAI/hDf8QA/9wDf8QDPwADf8Qb/QADf8Q7/u7vv+6///////9VVVVXv9kAAAADf8QAAAADf8QAAAADf8Q"],["5",0.652,"C//////zDP/////xDf9BEREQDv8gAAAADv8QAAAAH/8TQwAAH//v/+gAL//s3/+wK+kQBe/2AAAAAI/8AAAAAF/+AAAAAG/9AgAAAM/6b6UiS//zv/////5QBIzv7IIA"],["6",0.739,"AAAAn/wQAAAG/9IAAAA//jAAAALf9QAAABz/cAAAAJ/7QxAABv///+kQHv/8z//Bj/wgAs/33/MAAD/9//AAAA7/7/EAAB/+v/UAAG/7T/5iJu/0Bv////9gACnf/ZMA"],["7",0.632,"z//////93//////9EiIiJP/4AAAACf/yAAAAHv+gAAAAb/9AAAAAz/wAAAAD//YAAAAK/+EAAAAe/4AAAAB//yAAAADf+gAAAAT/9AAAAAv/wAAAAC//YAAAAI/+EAAA"],["8",0.698,"AErf/ZMACf////+AX/1RJd/0n/IAAE/4r/EAAC/4b/YAAH/0C/+CKP+gAI////kABu/7z/5gb/wgA9/0z+EAAD/7/9AAAA797+EAAD/8j/xBJd/2Cv////+QAFrf/aQA"],["9",0.748,"ADnf/YIAB/////5QT/5iJu/yv/QAAG/57+AAAC/87+AAAC/9v/QAAG/7X/5SJu/2Cf/////QAFvv7/9AAAAB3/cAAAAK/7AAAAB//RAAAAT/8wAAAC7/cAAAAM/6AAAA"],["0",0.775,"ABfP/HAAAc////wQCv/7v/+gP/9ABP/zj/oAAK/4z/UAAF/87/IAAC/+//EAAB////EAAB//7/IAAC/+z/UAAF/8j/kAAK/4P/9ABP/zCv/7v/+gAc////wQABfP/HEA"],["1",0.444,"AABb///+Ao7////+n///7//+3/6jj//+3XEAj//+QAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+AAAAj//+"],["2",0.697,"ADnf/ZMAB/////9gX//Znv/0v/wQAd/67/YAAI/9ERAAAJ/7AAAAAu/3AAAAHP/BAAACz/4gAAA9/+MAAATv/SAAAG//wQAACP/8EAAAn//7qqqq3///////3///////"],["3",0.733,"ACnf/YIABe////5AP//Znv/hn/sQAe/1aIMAAL/3AAAAAd/0AABFff+gAADP/9YAAADP//5wAAARJ//3AAAAAJ/9mZMAAH//3/oQAd/9b//rvv/2CP////+AAErf/ZMA"],["4",0.795,"AAAB7/8wAAAJ//8wAAA///8wAADP/v8wAAb/nP8wAB7+HP8wAJ/2DP8wA//ADP8wDP8wDP8wb/kADP8w7/qZnv+p////////////////IiIiLP9CAAAADP8wAAAADP8w"],["5",0.714,"Dv/////yH//////yL/6qqqqhP/wAAAAAX/oAAAAAb/knmVEAj/vv//0wn//83//iSKkQBO/5AAAAAH/9AAAAAE//mZIAAG/+3/oAAc/6b//Inf/iCP////5AADrf/IIA"],["6",0.742,"AAW+/ZIAAJ////5QB//+zv/yHv+AAc/5f/wAADd2v/cDeFEA3/Wv//5A//z+3//i//+BA+/57/wAAF/+3/gAAC//n/oAAD/+T/8wAL/6C//pjP/zAc////9QAAbO/ZIA"],["7",0.692,"////////////////u7u7u+//AAAAAu/5AAAACf/hAAAAP/+AAAAAv/4QAAAE//YAAAAM/9AAAABf/1AAAADf/AAAAAb/9AAAAB3/sAAAAH//MAAAAe/6AAAACP/yAAAA"],["8",0.744,"ABjO7HEABO////4wHv/pnv/hb/4gAu/1f/sAAL/2T/0AAe/zCv+1W/+gAH7//+cABd////1QT/+DOP/0z/gAAI/8//UAAF//3/oAAK/9f/+2a//3Cf////+QAErf/aQA"],["9",0.744,"ACnf7GAABf////wQP//Inv+wr/oAA//07/MAAK/5//EAAI/83/UAAM/+n/5AGf//Lv/+/7/+A9//+U/9AARmIH/6eIMAAM/2n/wQCP/hLv/s7/9wBe////kAACnf60AA"],["0",0.991,"ABfP/YEAAc////0gCv/8z/+wP/4wCf/zf/cALv/4v/MAr7/7z/ED/R/93+AL9g7+3+BfwA7+z/LfQA79v/v7AC/7f//zAG/4P/+gA+/zCv/8z/+wAc////0gABfP/YEA"],["1",0.661,"AAGO/kAAAX7//3AAbf///3AAv////3AALuf//3AAAhDv/3AAAADv/3AAAADv/3AAAADv/3AAAADv/3AAAADv/3AAAADv/3AAAADv/3AAO8z//9zIb//////9T//////7"],["2",0.745,"A4zv/aUAn/////+gb/7M3//3ClEABv/9AAAAAO//AAAAAO/9AAAACP/4AAACr//BAAB+//sQACz//nAAA+//ogAALv/1AAAAn/9gAAAA3//MzMzJ7//////+z//////8"],["3",0.784,"A5zv7ZIAf/////5QP/7L3//iBkAAB//2AAAAAv/3AAAAB//1AAfM3//AAAz///8wAAnu7//iAAAABf/6AAAAAL/+AAAAAL/+GUAABf/7f/7L3//1r/////+ABZzv/aQA"],["4",0.872,"AAAAPvwAAAAB3/4AAAAJ//4AAABf//4AAAHv/f4AAAv/fP4AAG/7DP4AA+/iDP4ADP9gDP4Aj/wzPP4x3//////+7///////eZmZz/+XAAAAb/4AAAAAb/4AAAAAX/wA"],["5",0.836,"Df/////iH//////0L/7MzMyxP/sAAAAAT/sBEAAAX/7f/sYAX/////+gP/6pnv/2AkAAAd/7AAAAAJ/9AAAAAI/+AAAAAK/8K1EABf/4n/7M3//in/////4wBJzv7HEA"],["6",0.847,"AAKd/scQAF/////AA//+vO+ADP+RABYQP/wCMxAAj/rf//oQv//////Bz/+SJ//33/wAAK/83/gAAG//z/gAAG/+n/oAAI/9X/8wA+/5DP/8z//yAt////9QABjP/ZIA"],["7",0.817,"3//////97//////+rMzMzf/4AAAACv/yAAAAP/+gAAAAn/8wAAAC//oAAAAI//MAAAAe/7AAAACP/0AAAAHv/AAAAAf/9QAAAA3/0AAAAG//YAAAAM/+EAAAA//3AAAA"],["8",0.847,"ADrf/aQABv////9wL//8vv/yb/8wAu/3f/0AAM/5b/8wAu/3Hf/9z//hA+////9AHf/+7//ij/5AA9/6z/gAAH/+3/gAAG/+v/0gAc/8X//svv/2CP////+QAErf/aQA"],["9",0.847,"ACnf/YEABf////0wLv/8z//Qj/4wA+/1v/oAAK/63/cAAH/83/gAAI/+r/wAAN/+T/+2bP/9CP/////8AEvu2m/5AAAAAI/1AHIABf/hBv/L3/9gCv////kAAGvv60AA"],["1",0.368,"ABJ57/+ka9//////////////z///////FZmu////AAAc////AAAc////AAAc////AAAc////AAAc////AAAc////AAAc////AAAc////AAAc////AAAc///3AAAHr/+i"],["5",0.722,"j//////Cj//////3j/2qqqqhj/QAAAAAj/qIhCAAj/////tA3//////0IiIiKN/+AAAAAC3/AAAAAAz/AAAAAAz/AAAAAD//VCAABt/7//uqv//j//////0wWf///oMA"]];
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
function facing() {
const p = q(".pin-distance"), b = p && p.getBoundingClientRect(), c = q(".original-hud"), w = c && c.getBoundingClientRect();
return !!b && b.width > 0 && !!w && w.width > 0 && Math.abs(b.left + b.width / 2 - w.left - w.width / 2) < 4;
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
course: text(".mf-course-name") || null, hole: pick(text(".mf-course-hole"), /(\d+)\s*$/),
ws: pick(text(".wind .speed"), /^(\d+(?:\.\d+)?)\s*m$/), arrow: deg, aim: aim(), facing: facing(), dial: q(".original-hud"),
rng: attrNum("pb-bar", "max", 500) || null,
club: putt ? "PT" : label || null, scale: putt && putt[1] ? +putt[1] : null,
spin: spin === null ? null : spin * 30, curve: curve === null ? null : -curve * 30,
ps: attrNum("pb-gauge", "ps", 2), pwr: nums.length === 1 && +nums[0] <= 60 ? +nums[0] : null,
shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
};
}
function sight() {
const box = e => { const b = e && e.getBoundingClientRect(); return b && b.width > 0 ? b : null; };
const c = box(q(".original-hud")), p = box(q(".pin-distance")), m = box(q(".landing-label")), a = q(".wind .arrow");
if (!c || !p) return null;
return { x: c.left, y: c.top, w: c.width, h: c.height, pinX: p.left + p.width / 2, pinY: p.top + p.height / 2, markY: m ? m.bottom : null,
aim: aim(), arrow: a ? pick(a.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null };
}
return { read, sight };
})();
const PGLie = (() => {
const S = 1.8, R = 0.17, TOP = 0.051, HALF = 0.0064, ROWS = 48, CELL = 2 * TOP / ROWS, SIDE = 1.08, COLS = 2 * Math.round(SIDE * R / CELL), GW = 12, GH = 16, THIN = 0.5;
const FOC = 28 / Math.tan(Math.asin(0.157 / S));
const T = [...PGDigits, ["%", 0.68, "Ke9xBBAA3//pK6UA/77/v8YA/yT//6EA/6r//yAA3///+yAAK///+BAAACLPsAAAAADP2ZlxAAHf///7AAX//+7+AAj//1fvAE7t/0auAJ9S////ACcgTv/qAAAAFYxz"]].map(([c, ar, s]) => {
const b = atob(s), t = new Float32Array(GW * GH);
for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); t[i * 2] = (v >> 4) / 15; t[i * 2 + 1] = (v & 15) / 15; }
const cut = t.map((_, i) => { const x = (i % GW) * 0.86, j = Math.floor(x), q = i - i % GW + j; return t[q] * (1 - x + j) + t[Math.min(q + 1, i - i % GW + GW - 1)] * (x - j); });
return { c, v: c === "%" ? [[t, ar]] : [[t, ar * THIN], [cut, ar * THIN * 0.86]] };
});
let ctx = null;
const green = (d, p) => { const v = d[p + 1] - d[p]; return v > 50 && d[p + 1] > 100 && (d[p + 2] - d[p]) * 255 > v * 110 && (d[p + 2] - d[p]) * 255 < v * 190 ? v / 255 : 0; };
function grab(cv) {
const w = cv.clientWidth, h = cv.clientHeight;
if (!w || !h || !cv.width) return null;
const s = Math.min(h / 480, w / 700), k = cv.width / w * s, n = Math.ceil(k * 68), x = 58 * k, y = (h / s - 58) * k, x0 = Math.round(x - n / 2), y0 = Math.round(y - n / 2);
if (n < 60 || n > 1200) return null;
if (!ctx) ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
if (ctx.canvas.width !== n) ctx.canvas.width = ctx.canvas.height = n;
ctx.clearRect(0, 0, n, n);
ctx.drawImage(cv, x0, y0, n, n, 0, 0, n, n);
return { d: ctx.getImageData(0, 0, n, n).data, n, f: FOC * k, cx: x - x0, cy: y - y0 };
}
function lift(g, i, j) {
const a = (i + 0.5 - g.cx) / g.f, b = (g.cy - j - 0.5) / g.f, q = a * a + b * b + 1, e = S * S - q * (S * S - R * R);
if (e < 0) return null;
const l = (S - Math.sqrt(e)) / q, x = a * l;
return Math.abs(x) > 0.9 * R ? null : [x, b * l, l - S];
}
const off = (p, a, b, m) => Math.abs(p[1] + a * p[0] + b * p[2]) / m;
function solve(ps) {
let xx = 0, xz = 0, zz = 0, xy = 0, zy = 0;
for (const [x, y, z, w] of ps) { xx += w * x * x; xz += w * x * z; zz += w * z * z; xy -= w * x * y; zy -= w * z * y; }
const D = xx * zz - xz * xz;
return D > 1e-12 * ps.length * ps.length ? [(xy * zz - zy * xz) / D, (zy * xx - xy * xz) / D] : null;
}
function plane(ps) {
const sure = ps.filter(p => p[3] > 0.6), some = sure.filter((_, i) => i % Math.ceil(sure.length / 400) === 0);
let best = [-1, 0, 0];
for (let a = -0.8; a <= 0.801; a += 0.04) for (let b = -0.8; b <= 0.801; b += 0.04) {
const m = Math.hypot(1, a, b);
let n = 0;
for (const p of some) if (off(p, a, b, m) < HALF) n++;
if (n > best[0]) best = [n, a, b];
}
let [, a, b] = best, used = [];
for (let r = 0; r < 6; r++) {
const m = Math.hypot(1, a, b), bins = {};
for (const p of ps) { const k = Math.round(Math.atan2(p[0], -p[2]) * 18), o = bins[k] || (bins[k] = [0, 0, []]), far = off(p, a, b, m); if (far < HALF * 1.6) { o[0]++; o[2].push(p); } else if (far < TOP) o[1]++; }
used = Object.values(bins).filter(o => o[1] < o[0] * 0.15);
const q = used.length >= 8 && solve(used.flatMap(o => o[2]));
if (!q) return null;
[a, b] = q;
}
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
const hole = holes(lab, b, false) + holes(lab, b, true);
for (const { c, v } of T) for (const [t, ar] of v) {
let d = 0;
for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - t[i]);
res.push([d / g.length + 0.1 * Math.abs(Math.log(w / h / ar)) + (c !== "%" && !hole.includes(c) ? 0.2 : 0), c]);
}
b.g = g; b.ar = w / h;
res.sort((x, y) => x[0] - y[0]);
return res.filter((x, i) => res.findIndex(y => y[1] === x[1]) === i);
}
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
function number(st) {
const v = [0.22, 0.35, 0.5, 0.65].map(th => numberAt(st, th)).filter(x => x !== null);
return v.length > 1 && v.every(x => x === v[0]) ? v[0] : null;
}
function numberAt(st, th) {
{
const G = glyphs(st, th), at = G.findIndex(b => b.m[0][1] === "%" && b.m[0][0] < 0.28);
if (at < 1 || G[at].x1 > COLS - 3) return null;
const sure = b => b.m[0][1] !== "%" && b.m[0][0] < 0.34 && b.m[1][0] - b.m[0][0] > 0.04 && !(b.m[0][1] === "5" && b.m.some(x => "689".includes(x[1]) && x[0] - b.m[0][0] < 0.12)), near = (p, q) => q.x0 - p.x1 < ROWS / 8;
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
function read(cv) {
const g = grab(cv);
if (!g) return null;
const ps = [];
for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const w = green(g.d, (j * g.n + i) * 4), p = w && lift(g, i, j); if (p) ps.push([...p, w]); }
if (ps.length < g.n) return null;
const P = plane(ps);
if (!P) return null;
const m = Math.hypot(1, P.a, P.b), N = [P.a / m, 1 / m, P.b / m], st = strip(g, N);
return { side: N[0], fwd: N[2], pct: number(st) };
}
return { read };
})();
const PGMap = (() => {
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
async function unzip(part) {
try { return await new Response(part.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch (e) { return inflate(new Uint8Array(await part.arrayBuffer())); }
}
function inflate(b) {
if (b[0] !== 31 || b[1] !== 139 || b.length < 18) throw Error("ไฟล์แผนที่ไม่ถูกต้อง");
const end = b.length - 8, size = new DataView(b.buffer, b.byteOffset).getUint32(end + 4, true), flag = b[3], o = new Uint8Array(size);
let p = 10, n = 0, hold = 0, have = 0;
if (flag & 4) p += 2 + b[p] + b[p + 1] * 256;
for (const f of [8, 16]) if (flag & f) while (b[p++]);
if (flag & 2) p += 2;
const bits = k => { while (have < k) { if (p >= end) throw Error("ไฟล์แผนที่ไม่ครบ"); hold |= b[p++] << have; have += 8; } const v = hold & (1 << k) - 1; hold >>>= k; have -= k; return v; };
const tree = len => {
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
const buf = await unzip(part);
const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
const { nv, nt, q } = meta, d = new Int32Array(buf, 4 + n, 3 * nv + 3 * nt), xyz = new Float32Array(3 * nv);
for (let a = 0; a < 3; a++) for (let i = 0, s = 0; i < nv; i++) xyz[i * 3 + a] = (s += d[a * nv + i]) / q;
const tri = new Float32Array(9 * nt);
for (let i = 0, s = 0; i < 3 * nt; i++) { s += d[3 * nv + i]; tri.set(xyz.subarray(s * 3, s * 3 + 3), i * 3); }
return grid({ ...meta, tri, kind: new Uint8Array(buf, 4 + n + 12 * (nv + nt), nt) });
}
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
const inside = (p, x, z) => {
let r = false;
for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][2] > z !== p[j][2] > z && x < (p[j][0] - p[i][0]) * (z - p[i][2]) / (p[j][2] - p[i][2]) + p[i][0]) r = !r;
return r;
};
const named = re => m.nodes.filter(n => re.test(n[0]) && n[2].length > 2).map(n => n[2]);
const play = named(/^outline/), ob = named(/^\*?ib/), wet = named(/^sea/).map(p => [p, p[0][1] - 1]);
for (const p of named(/^riverex/)) for (let i = 0; i + 3 < p.length; i += 2) wet.push([[p[i], p[i + 1], p[i + 3], p[i + 2]], Math.min(p[i][1], p[i + 1][1], p[i + 2][1], p[i + 3][1]) - 1]);
for (const [x0, z0, x1, z1, y] of m.boxes || []) wet.push([[[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], y]);
m.out = (x, z) => play.length > 0 && !play.some(p => inside(p, x, z)) || ob.some(p => inside(p, x, z));
m.ground = (x, z, below = 1 / 0) => {
const s = m.at(x, z).find(a => a.y <= below);
if (!s) return "outOfBounds";
if (wet.some(([p, y]) => s.y < y && inside(p, x, z))) return "water";
return m.out(x, z) ? "outOfBounds" : s.kind[0];
};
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
return { open, load, inflate };
})();
const PGCourse = (() => {
const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, SHOWN = 0.0075, WHOLE = 0.06, BRK = 0.00875;
async function index(map, step) {
const out = [];
for (let i = 0; i < map.holes.length; i++) {
const h = await map.load(map.holes[i]), on = (p, k) => { const a = h.at(p[0], p[2]); return (a.find(s => s.kind[0] === k) || a[0] || { y: p[1] }).y; };
const set = (a, k) => a.map(p => [p[0], on(p, k), p[2]]), tees = set(h.tees, "tee"), pins = set(h.pins, "green");
for (const t of tees) for (const p of pins) out.push([i, Math.hypot(p[0] - t[0], p[2] - t[2]) / Y, (p[1] - t[1]) / M, t, p]);
if (step && i % 8 === 0) { step(i / map.holes.length); await new Promise(r => setTimeout(r)); }
}
return out;
}
const same = (a, b) => a[3].every((v, i) => Math.abs(v - b[3][i]) < 0.05) && a[4].every((v, i) => Math.abs(v - b[4][i]) < 0.05);
function label(holes, list) {
const by = new Map();
for (const i of new Set(list.map(m => m[0]))) {
const e = holes[i], c = e.courses.filter(n => !/TEST/.test(n)), k = (c.length ? c : [e.model]).join("/");
by.set(k, [...(by.get(k) || []), e.hole]);
}
return [...by].map(([k, n]) => k + " " + n.sort((a, b) => a - b).join("/")).join(", ");
}
const bearing = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]) / RAD;
const usable = q => q.ws > 0 && q.wind !== null && Math.abs(((q.wind + 540) % 360 + 360) % 360 - 180) > 0.03;
const tilt = (n, phi) => { const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD); return { side: -n[0] * s - n[2] * c, fwd: n[0] * c - n[2] * s }; };
const floor = (h, x, y, z, room) => h.at(x, z).filter(a => Math.abs(a.y - y) < room).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
function lie(S) {
const g = floor(S.hole, S.ball[0], S.ball[1], S.ball[2], 0.5);
return !g ? null : g.kind[0] === "tee" ? { side: null, fwd: null, pct: g.kind[4] } : { ...tilt(g.n, S.phi), pct: g.kind[4] };
}
const plain = s => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
function track(map, idx, changed) {
const me = { state: null, update, choose };
let key = "", cur = null, seq = 0;
function update(q) {
const page = q.course && q.no ? plain(q.course) + " " + q.no : "", k = [q.dist, q.hgt, q.wind, q.ws, page, !!q.lie].join();
if (k === key) return;
key = k;
if (cur && page && cur.page && page !== cur.page) { cur = null; seq++; }
const here = i => page && map.holes[i].courses.some(c => plain(c) + " " + map.holes[i].hole === page);
let hit = idx.filter(m => Math.abs(m[1] - q.dist) <= SHOWN && Math.abs(m[2] - q.hgt) <= SHOWN);
if (hit.length) {
const named = hit.filter(m => here(m[0]));
if (named.length) hit = named;
if (usable(q)) { const w = hit.filter(m => { const a = bearing(m[3], m[4]) + q.wind; return Math.abs(a - Math.round(a)) < WHOLE; }); if (w.length) hit = w; }
const again = cur && hit.filter(m => cur.ids.includes(m[0]));
if (again && again.length) hit = again;
const groups = [];
for (const m of hit) { const g = groups.find(g => same(g[0], m)); if (g) g.push(m); else groups.push([m]); }
if (groups.length > 1) { cur = null; seq++; me.state = { options: groups.slice(0, 8).map(g => ({ name: label(map.holes, g), g })), q, page }; return; }
return start(groups[0], q, page);
}
if (!cur) {
const i = map.holes.findIndex((h, i) => here(i));
if (i < 0) { seq++; me.state = null; return; }
return open(i, page);
}
if (cur.find) search(q); else place(q);
}
function choose(i) { const s = me.state; if (s && s.error) { key = ""; me.state = null; } else if (s && s.options) start(s.options[i].g, s.q, s.page); }
const loaded = (i, c, n, done) => map.load(map.holes[i]).then(h => { c.hole = h; done(); }, e => { if (n === seq) { cur = null; me.state = { error: String(e && e.message || e).slice(0, 80), name: c.name }; changed(); } });
function open(i, page) {
const pins = [], n = ++seq;
for (const m of idx) if (m[0] === i && !pins.some(p => p.every((v, a) => Math.abs(v - m[4][a]) < 0.05))) pins.push(m[4]);
const c = cur = { ids: [i], name: label(map.holes, [[i]]), page, pins, find: true, seen: null, pin: null, north: null, hole: null };
me.state = { name: c.name, loading: true };
loaded(i, c, n, () => { if (cur === c) { key = ""; me.state = { name: c.name, lost: true, find: true }; changed(); } });
}
function search(q) {
seq++;
me.state = { name: cur.name, lost: true, find: true };
if (!cur.hole || !usable(q) || !q.lie) return;
const H = cur.hole, d = q.dist * Y, shot = [q.dist, q.hgt].join(), got = [];
cur.pins.forEach((p, i) => {
for (let north = 0; north < 360; north++) {
const phi = north - q.wind, x = p[0] - d * Math.cos(phi * RAD), z = p[2] + d * Math.sin(phi * RAD), y = p[1] - q.hgt * M, g = floor(H, x, y, z, 0.15 + d * 0.0005);
if (!g || Math.abs(g.y - y) > 0.04 + d * 0.0002 * (1 + Math.hypot(g.n[0], g.n[2])) || /^(water|outOfBounds)$/.test(H.ground(x, z, y + 0.5))) continue;
const t = tilt(g.n, phi);
if (Math.max(Math.abs(t.side - q.lie.side), Math.abs(t.fwd - q.lie.fwd)) > 0.8 * BRK || q.lie.pct !== null && g.kind[4] !== q.lie.pct) continue;
got.push({ id: i * 360 + north, north, pin: p, x, z });
}
});
const old = cur.seen;
if (old && old.shot === shot) return;
const both = old ? got.filter(a => old.ids.has(a.id)) : [], a = both[0];
if (a && both.every(b => Math.hypot(a.x - b.x, a.z - b.z) < 1)) { cur.pin = a.pin; cur.north = a.north; cur.find = false; place(q); return; }
cur.seen = { shot, ids: new Set((a ? both : got).map(b => b.id)) };
}
function start(g, q, page) {
const m = g[0], ids = g.map(x => x[0]), old = cur && cur.ids.includes(m[0]) ? cur : null;
cur = { ids, name: old ? old.name : label(map.holes, g), page: page || old && old.page || "", tee: m[3], pin: m[4], north: old ? old.north : null, hole: old ? old.hole : null };
if (usable(q)) { const a = bearing(m[3], m[4]) + q.wind; if (Math.abs(a - Math.round(a)) < WHOLE) cur.north = Math.round(a); }
const c = cur, n = ++seq, done = () => { if (n === seq) { me.state = { name: c.name, hole: c.hole, ball: c.tee, pin: c.pin, phi: bearing(c.tee, c.pin) }; changed(); } };
if (c.hole) { done(); return; }
me.state = { name: c.name, loading: true };
loaded(m[0], c, n, done);
}
function place(q) {
seq++;
me.state = { name: cur.name, lost: true };
if (cur.north === null || !cur.hole || !usable(q)) return;
const phi = cur.north - q.wind, d = q.dist * Y, x = cur.pin[0] - d * Math.cos(phi * RAD), z = cur.pin[2] + d * Math.sin(phi * RAD), y = cur.pin[1] - q.hgt * M;
const s = floor(cur.hole, x, y, z, 0.15 + d * 0.0005);
if (s && !cur.hole.out(x, z)) me.state = { name: cur.name, hole: cur.hole, ball: [x, s.y, z], pin: cur.pin, phi };
}
return me;
}
function land(S, path, shot, plan) {
const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), b = S.ball;
const P = [b, ...path.map(([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] - (z * s + x * c) * Y])];
const flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), end = P[P.length - 1], near = plan ? Math.max(8, 0.03 * flat(b, end)) : 0;
for (let i = 1; i < P.length; i++) {
const h = S.hole.hit(P[i - 1], P[i]);
if (!h || flat(h.p, b) < 3 * Y) continue;
if (shot === 3 && Math.abs(P[i][1] - b[1]) < 0.01 && Math.abs(h.n[1]) > 0.94) continue;
if (plan && flat(h.p, end) <= near) break;
return out(S, h.p, true);
}
if (plan) return out(S, end, false);
return { kind: "outOfBounds", carry: flat(end, b) / Y, left: flat(end, S.pin) / Y, short: false };
}
function out(S, p, short) {
const flat = q => Math.hypot(p[0] - q[0], p[2] - q[2]) / Y;
return { kind: S.hole.ground(p[0], p[2], p[1] + 0.5), carry: flat(S.ball), left: flat(S.pin), short };
}
return { index, track, land, lie };
})();
const PGAim = (() => {
const RAD = Math.PI / 180, OK = "#3DDC84", TURN = "#F2C14E", DARK = "#0F1D17";
const FRONT = 1.32;
function spot(v, deg, off, mem) {
const mid = v.x + v.w / 2, dx = v.pinX - mid, top = v.pinY - v.y > 0.15 * v.h, sin = Math.sin(off * RAD), u = Math.max(9, v.h / 72);
if (mem.top !== top) { mem.top = top; mem.s = null; }
if (Math.abs(dx) >= 20 && Math.abs(dx) < 0.47 * v.w && dx * sin > 0) mem.s = dx / sin;
const left = deg + off, dir = Math.sign(left), ok = Math.abs(left) <= 0.0501, s = mem.s || (top ? null : FRONT * v.h);
const y = Math.min(v.y + 0.8 * v.h, Math.max(v.y + 4 * u, top ? v.pinY : v.markY === null ? v.y + v.h / 2 : v.markY));
if (s === null) return ok ? { kind: "ring", x: mid, y, u, ok, dir } : { kind: "arrow", x: mid + dir * 6 * u, y, u, ok, dir };
const x = s * Math.sin(left * RAD), edge = v.w / 2 - 3 * u;
return Math.abs(x) > edge || Math.abs(left) >= 90 ? { kind: "arrow", x: mid + dir * edge, y, u, ok, dir } : { kind: "ring", x: mid + x, y, u, ok, dir };
}
function mount(id) {
const e = document.createElement("div"), R = e.attachShadow({ mode: "open" });
e.id = id; e.setAttribute("aria-hidden", "true");
const ring = '<circle r="1.1"/><path d="M1.2 0h.6M-1.2 0h-.6M0 1.2v.6M0-1.2v-.6"/>';
R.innerHTML = `<style>:host{all:initial;position:fixed;inset:0;z-index:99989;pointer-events:none;overflow:hidden}svg{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;fill:none;stroke:currentColor}</style>
<svg><g class="m" style="display:none"><g class="ring"><g stroke="${DARK}" stroke-width=".6">${ring}</g><g stroke-width=".25">${ring}</g><circle r=".25" fill="currentColor" stroke="${DARK}" stroke-width=".08"/></g><path class="arrow" d="M2 0L-1-2V2Z" fill="currentColor" stroke="${DARK}" stroke-width=".25"/></g></svg>`;
document.body.appendChild(e);
const m = R.querySelector(".m"), part = { ring: R.querySelector(".ring"), arrow: R.querySelector(".arrow") };
let last = "";
return {
remove: () => e.remove(),
show(p) {
const k = p ? [p.kind, p.x.toFixed(1), p.y.toFixed(1), p.u, p.ok, p.dir].join() : "";
if (k === last) return;
last = k; m.style.display = p ? "" : "none";
if (!p) return;
m.style.color = p.ok ? OK : TURN;
m.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.kind === "arrow" && p.dir < 0 ? -p.u : p.u} ${p.u})`);
for (const n in part) part[n].style.display = n === p.kind ? "" : "none";
}
};
}
return { spot, mount };
})();
(() => {
const ID = "pangya-lite", old = document.getElementById(ID), KEY = "pangya-lite";
if (old) { old.remove(); return; }
const E = PGEngine, SHOT = ["ปกติ", "Tomahawk", "Spike", "Cobra"], SETTLE = 600, LIE_WAIT = 7000;
let cfg = {};
try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {  }
const man = { ground: 100, brk: 0, spin: 0, curve: 0, shot: 0, ps: 0, ring: +cfg.ring || 0, pwr: +cfg.pwr || 15 };
let G = null, wind = null, since = 0, lastDist = null, first = true, drawn = "", lie = null, own = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ring: man.ring, pwr: man.pwr, x: cfg.x, y: cfg.y, open: cfg.open, noMap: cfg.noMap, noAim: cfg.noAim, size: cfg.size })); } catch (e) {  } };
const host = document.createElement("div");
host.id = ID;
const root = host.attachShadow({ mode: "open" });
root.innerHTML = `<style>
:host{all:initial;transform-origin:0 0;position:fixed;z-index:99990;left:0;top:0;touch-action:none;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}
.p{width:min(400px,calc((100vw - 16px) / var(--s,1)));background:#0e3f66f2;color:#fff;border-radius:12px;font:14px/1.4 "Noto Sans Thai",system-ui,sans-serif;box-shadow:0 3px 12px #0006}
.s{display:flex;align-items:center;gap:14px;min-height:52px;padding:4px 4px 4px 14px;cursor:grab}
.s div{line-height:1.2;white-space:nowrap}.s small{display:block;font-size:11px;color:#bfe6ff}
.s b{font-size:18px;font-variant-numeric:tabular-nums}.s .pw{color:#ffcc29}.n .s div{display:none}.x:empty{display:none}
.s span{font-size:14px;white-space:nowrap}.s i{margin-left:auto;width:40px;text-align:center;font-style:normal;flex:none}
.m{display:none;padding:0 14px 12px;overflow:auto;touch-action:pan-y}.o .m{display:block}
.w{color:#ffd9a8;font-weight:600;padding:0 14px 8px}.w:empty{display:none}
.g{color:#bfe6ff;padding:0 14px 8px;font-size:13px}.g:empty{display:none}.g.bad{color:#ffd9a8;font-weight:600}.c{display:none;flex-wrap:wrap;gap:6px;padding:0 14px 8px}.c button{font-size:13px;padding:0 10px}
.r{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:13px;font-variant-numeric:tabular-nums}
.f{display:flex;align-items:center;gap:6px;margin-top:6px}.f label{flex:1}.f small{color:#8fe3b4;font-size:12px}.f output{width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
button{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#1f6aa3;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.b{display:flex;gap:8px;margin-top:10px}.b button{flex:1;font-size:14px}
</style><div class="p"><div class="s"><div><small>ไม้</small><b class="k"></b></div><div><small>ต้องตี</small><b class="pw"></b></div><div><small>หัน</small><b class="d"></b></div><div><small>พื้น</small><b class="l"></b></div><span class="x"></span><i>▾</i></div><div class="w"></div><div class="g"></div><div class="c"></div>
<div class="m"><div class="r"></div><div class="fs"></div><div class="b"><button data-a="wind">อ่านใหม่ (เล็งตรงธงก่อน)</button><button data-a="close">ปิดแผง</button></div><div class="f"><label>ขนาดแผง</label><button data-a="size" data-d="-1" aria-label="ลดขนาดแผง">−</button><output class="z"></output><button data-a="size" data-d="1" aria-label="เพิ่มขนาดแผง">+</button></div><div class="b"><button data-a="aim"></button></div><div class="b"><button data-a="web" style="display:none">โหลดแผนที่</button><button data-a="map">เลือกไฟล์แผนที่</button><button data-a="unmap" style="display:none">ลบแผนที่</button></div><input type="file" style="display:none"></div></div>`;
const $ = s => root.querySelector(s), P = $(".p");
const F = [
["ground", "พื้นที่ลูกอยู่ (%)", 1, 1, 100, () => !putt()], ["brk", "Break (+ ขวา)", 0.5, -60, 60, () => true],
["rng", "ระยะไม้ที่เกมแสดง (y)", 1, 30, 450, g => !putt() && g.rng === null], ["pwr", "Power รวม", 1, 0, 60, g => !putt() && g.pwr === null],
["shot", "ท่าตี", 1, 0, 3, g => !putt() && g.shot === null], ["ps", "Power Shot", 1, 0, 3, g => !putt() && g.ps === null],
["spin", "Spin (+ แบ็ก)", 1, -30, 30, g => !putt() && g.spin === null], ["curve", "Curve (+ ขวา)", 1, -30, 30, g => !putt() && g.curve === null]
];
const putt = () => !!G && G.club === "PT";
$(".fs").innerHTML = F.map(([k, t]) => `<div class="f" data-f="${k}"><label>${t} <small></small></label><button tabindex="-1" data-k="${k}" data-d="-1" aria-label="ลด ${t}">−</button><output></output><button tabindex="-1" data-k="${k}" data-d="1" aria-label="เพิ่ม ${t}">+</button></div>`).join("");
const val = k => G && G[k] !== null && G[k] !== undefined ? G[k] : man[k];
const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const BRK = 0.00875, dial = () => lie && lie.side.length ? { side: mid(lie.side), fwd: mid(lie.fwd) } : null;
let lieOf = null, lieMap = null;
function under() {
const C = course && course.state;
if (!C || !C.ball) return null;
if (C !== lieOf) { lieOf = C; lieMap = PGCourse.lie(C); }
const d = lieMap && lieMap.side !== null && lie && lie.side.length > 4 ? dial() : null;
return d && Math.hypot(d.side - lieMap.side, d.fwd - lieMap.fwd) > 2 * BRK ? null : lieMap;
}
const slope = () => { const m = under(), d = dial(); return m && m.side !== null ? { ...m, map: true } : d; };
const pct = () => { const m = under(); return lie && lie.pct !== null ? { v: lie.pct } : m ? { v: m.pct, map: true } : null; };
const ground = () => { const p = own.ground ? null : pct(); return p ? p.v : man.ground; };
const brk = () => { const s = own.brk ? null : slope(), k = s && s.map ? 100 : 10; return s ? Math.round(s.side / BRK * k) / k + 0 : man.brk; };
const offOf = g => g.aim !== null ? g.aim : wind !== null && g.arrow !== null ? ((g.arrow - wind + 540) % 360 + 360) % 360 - 180 : null, aimOff = () => offOf(G) ?? 0;
function watchLie(now) {
if (!lie || lie.pct !== null && lie.side.length > 8 || now - lie.at < 400 || lie.miss > 40) return;
const off = aimOff(), still = off === lie.off, r = still && G.dial ? PGLie.read(G.dial) : null;
lie.off = off;
if (!still) return;
if (!r) { lie.miss++; return; }
const a = -off * Math.PI / 180;
lie.side.push(r.side * Math.cos(a) + r.fwd * Math.sin(a)); lie.fwd.push(r.fwd * Math.cos(a) - r.side * Math.sin(a));
if (lie.side.length > 15) { lie.side.shift(); lie.fwd.shift(); }
if (r.pct === null) return;
lie.votes[r.pct] = (lie.votes[r.pct] || 0) + 1;
const [x, y] = Object.entries(lie.votes).sort((p, q) => q[1] - p[1]);
if (x[1] >= 3 && (!y || x[1] > 2 * y[1])) lie.pct = +x[0];
}
const gaveUp = () => !G.dial || lie.miss > 8 && !lie.side.length || performance.now() - lie.at > LIE_WAIT;
function inputs() {
const club = E.CLUBS.findIndex(c => c.name === G.club);
const I = { club, shot: val("shot"), ps: val("ps"), pwr: val("pwr"), ex: { ring: man.ring, mascot: 0, card: 0, psCard: 0 }, distance: G.dist, height: G.hgt,
ground: ground(), wind: G.ws, windDeg: -(wind || 0), spin: val("spin"), curve: -val("curve"), slope: -brk(), slopeFwd: own.brk ? 0 : (slope() || { fwd: 0 }).fwd };
if (G.rng !== null && club >= 0 && !own.rng) { I.ex.ring = 0; I.ex.ring = G.rng - E.rangeOf(I); }
return I;
}
function windNow(now) {
if (G.arrow === null) return;
if (G.aim !== null) wind = G.arrow - G.aim;
else if (since && now - since >= SETTLE) { wind = G.arrow; since = 0; }
else if (!since && wind === null && G.facing) wind = G.arrow;
}
let reachKey = "", reachClub = null;
function reach(I) {
const k = JSON.stringify(I);
if (k !== reachKey) {
reachKey = k; reachClub = null;
for (let c = I.club - 1; c >= 0 && !reachClub; c--) {
if (I.shot > 1 && E.CLUBS[c].type) continue;
const R = E.calculate({ ...I, club: c });
if (R.ok && R.pct <= 1) reachClub = E.CLUBS[c].name;
}
}
return `${E.CLUBS[I.club].name} ตีไม่ถึงธง ` + (reachClub ? "เปลี่ยนเป็น " + reachClub : I.club ? "ไม้อื่นก็ไม่ถึง" : "ไม่มีไม้ที่ไกลกว่านี้");
}
function result() {
if (!G.game) return { wait: "รอเข้าหลุม" };
if (!G.turn) return { wait: "รอตาตี" };
if (G.dist === null || G.hgt === null) return { wait: "อ่านระยะจากเกมไม่ได้" };
const noBrk = !own.brk && !slope(), noPct = !putt() && !own.ground && !pct();
if ((noBrk || noPct) && lie && !gaveUp()) return { wait: "กำลังอ่านพื้น" };
const check = noBrk && noPct ? "อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี" : noPct ? "อ่านพื้น (%) ไม่ได้ ตรวจก่อนตี" : noBrk ? "อ่าน Break ไม่ได้ ตรวจก่อนตี" : "";
if (putt()) {
const R = E.putt(G.dist, G.hgt, brk(), G.scale);
return R.ok ? { R, warn: R.pct > 1 ? "เกิน 100% เพิ่มสเกลพัตเตอร์" : check } : { wait: "คำนวณพัตต์นี้ไม่ได้" };
}
if (G.ws === null) return { wait: "อ่านลมจากเกมไม่ได้" };
const I = inputs();
if (I.club < 0) return { wait: "อ่านไม้จากเกมไม่ได้" };
if (G.ws > 0 && wind === null) return { wait: since ? "กำลังอ่านลม" : "เล็งตรงธง แล้วกดอ่านใหม่" };
const R = E.calculate(I);
if (R.ok ? R.pct > 1 : R.overMax) return { over: true, warn: reach(I) };
if (!R.ok) return { wait: "ใกล้เกินไปสำหรับไม้นี้" };
return { R, warn: I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : check };
}
let course = null, mapNote = "", mapJob = 0;
const store = (mode, f) => new Promise((ok, no) => {
const o = indexedDB.open(KEY, 1);
o.onupgradeneeded = () => o.result.createObjectStore("map");
o.onerror = () => no(o.error);
o.onsuccess = () => { const t = o.result.transaction("map", mode), q = f(t.objectStore("map")); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
});
const useMap = (map, idx) => { course = PGCourse.track(map, idx, () => draw()); mapNote = ""; };
const gm = typeof GM !== "undefined" && GM.xmlHttpRequest ? o => GM.xmlHttpRequest(o) : typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null;
const canLoad = !!gm && !!PGMapWeb;
const request = (path, type) => new Promise((ok, no) => {
const late = setTimeout(() => no(Error("หมดเวลา")), 30000), bad = () => { clearTimeout(late); no(Error("โหลดไม่สำเร็จ")); };
const r = gm({ method: "GET", url: PGMapWeb + path, responseType: type, anonymous: true, timeout: 30000, onload: e => { if (e.status !== 200 || !e.response) return bad(); clearTimeout(late); ok(e.response); }, onerror: bad, ontimeout: bad, onabort: bad });
if (r && r.catch) r.catch(bad);
});
async function download(path, type) {
for (let i = 0; ; i++) try { return await request(path, type); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 1000 + 2000 * i)); }
}
const unpack = t => new Blob([Uint8Array.from(atob(t.trim()), c => c.charCodeAt(0))]);
const notes = () => {
const job = ++mapJob, say = t => { if (job === mapJob) { mapNote = t; draw(); } };
return [job, say, t => { say(t); setTimeout(() => { if (mapNote === t) say(""); }, 8000); }];
};
async function webMap() {
const [job, say, fail] = notes();
say("กำลังโหลดแผนที่");
try {
const m = JSON.parse(await download("index.json?" + Date.now().toString(36), "text"));
if (job !== mapJob) return;
cfg.noMap = false; save();
useMap({ holes: m.holes, load: async e => PGMap.load(unpack(await download(`holes/${m.holes.indexOf(e)}.txt?${m.tag}`, "text"))) }, m.pairs);
draw();
} catch (e) { fail("โหลดแผนที่จากเว็บไม่ได้ ลองใหม่หรือเลือกไฟล์เอง"); }
}
async function pickMap(file) {
const [job, say, fail] = notes();
say("กำลังเปิดแผนที่");
try {
const buf = await file.arrayBuffer(), map = await PGMap.open(new Blob([buf]));
const idx = await PGCourse.index(map, p => say("กำลังเตรียมแผนที่ " + Math.round(p * 100) + "%"));
if (job !== mapJob) return;
cfg.noMap = false; save();
useMap(map, idx);
try { await store("readwrite", t => t.put({ v: 1, buf, idx }, "file")); } catch (e) { fail("จำไฟล์ไว้ไม่ได้ ครั้งหน้าต้องเลือกใหม่"); }
} catch (e) { fail("เปิดไฟล์แผนที่ไม่ได้ ต้องเป็นไฟล์ .pgmap"); }
draw();
}
async function savedMap() {
const job = mapJob;
try {
const m = await store("readonly", t => t.get("file"));
if (m && m.v === 1 && !(m.tag && canLoad)) {
const map = await PGMap.open(new Blob([m.buf]));
if (job === mapJob) { useMap(map, m.idx); draw(); }
return;
}
if (m) await store("readwrite", t => t.delete("file"));
} catch (e) {  }
if (canLoad && !cfg.noMap && job === mapJob && host.isConnected) webMap();
}
async function dropMap() {
mapJob++; course = null; mapNote = ""; cfg.noMap = true; save();
try { await store("readwrite", t => t.delete("file")); } catch (e) { mapNote = "ลบไฟล์ที่จำไว้ไม่ได้"; }
draw();
}
const GROUND = { green: "กรีน", fairway: "แฟร์เวย์", tee: "แท่นที", rough: "รัฟ", highRough: "รัฟหนา", tallGrass: "รัฟหนา", iceRough: "รัฟหิมะ", snowRough: "รัฟหิมะ", bunker: "บังเกอร์", sand: "ทราย", water: "น้ำ", outOfBounds: "OB", ice: "น้ำแข็ง", heavyIce: "น้ำแข็ง", road: "ถนน", rock: "หิน", cliff: "หน้าผา" };
let landKey = "", landed = null;
function mapLine(S) {
if (mapNote) return [mapNote, false];
if (!course || !G.turn) return ["", false];
const C = course.state;
if (!C) return ["แผนที่: ยังไม่รู้หลุม จะรู้เองบนแท่นทีหลุมถัดไป", false];
if (C.options) return ["อยู่หลุมไหน", false, C.options.map(o => o.name)];
if (C.error) return [`เปิดแผนที่ ${C.name} ไม่ได้ (${C.error})`, false, ["ลองใหม่"]];
if (C.loading || putt()) return [C.name, false];
if (C.find) return [C.name + " · รอช็อตถัดไปเพื่อหาตำแหน่งลูก", false];
if (C.lost || !under()) return [C.name + (wind === null && G.ws > 0 ? "" : " · ไม่ทราบตำแหน่งลูก"), false];
const far = !!S.over;
if (!far && !S.R) return [C.name, false];
const I = inputs(), off = far ? aimOff() : 0, k = JSON.stringify([C.name, C.ball, C.phi, I, off, far]);
if (k !== landKey) { landKey = k; landed = PGCourse.land(C, far ? E.fullPath(I, off) : S.R.path, I.shot, !far); }
const L = landed, on = GROUND[L.kind] || "พื้นอื่น", risky = /^(water|outOfBounds|bunker|sand|cliff)$/.test(L.kind);
if (far) return [`${C.name} · ตีเต็มตามที่เล็ง ตก${on} ${L.carry.toFixed(0)}y เหลือ ${L.left.toFixed(0)}y`, risky];
return L.short ? [`${C.name} · ชนพื้นก่อนถึงธง ${L.left.toFixed(0)}y (${on})`, true] : [`${C.name} · ตก${on}`, risky];
}
let aimAt = null;
const n1 = v => String(Math.round(v * 10) / 10);
function draw() {
const S = result(), R = S.R;
aimAt = R && R.pct <= 1 ? R.deg : null;
const side = R && Math.abs(R.deg) >= 0.005;
const view = {
k: G.club || "", pw: R ? R.yards.toFixed(1) + "y" : S.over ? "ไม่ถึง" : "", d: !R ? "–" : side ? (R.deg < 0 ? "ซ้าย " : "ขวา ") + Math.abs(R.deg).toFixed(2) + "°" : "ตรงธง",
l: putt() ? "กรีน" : n1(ground()) + "%", x: S.wait || "", w: S.warn || "", r: [], f: {}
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
if (G.rng !== null) view.r.push("ระยะไม้ " + n1(G.rng) + "y");
}
if (R) view.r.push("แรง " + (R.pct * 100).toFixed(1) + "%");
if (R) view.r.push(Math.abs(R.pb).toFixed(2) + " PB");
}
const known = G.dist !== null && E.CLUBS.some(c => c.name === G.club);
for (const [k, , , , , when] of F) view.f[k] = !when(G) || k === "rng" && !known ? null : k === "rng" ? n1(E.rangeOf(inputs())) : k === "shot" ? SHOT[man.shot] : k === "ps" ? ["ไม่ใช้", "1 PS", "2 PS", "ไอเทม"][man.ps] : k === "ground" ? n1(ground()) : k === "brk" ? n1(brk()) : n1(man[k]);
const from = (mine, v) => mine || !v ? "" : v.map ? "จากแผนที่" : "อ่านจากเกม";
view.auto = { ground: from(own.ground, pct()), brk: from(own.brk, slope()) };
[view.g, view.bad, view.c] = mapLine(S); view.map = !!course; view.aim = !cfg.noAim;
const s = JSON.stringify(view);
if (s === drawn) return;
drawn = s;
P.classList.toggle("n", !!view.x);
$(".k").textContent = view.k; $(".l").textContent = view.l; $(".pw").textContent = view.pw; $(".d").textContent = view.d; $(".x").textContent = view.x; $(".w").textContent = view.w;
$(".r").replaceChildren(...view.r.map(t => Object.assign(document.createElement("span"), { textContent: t })));
$(".g").textContent = view.g; $(".g").classList.toggle("bad", view.bad);
$(".c").style.display = view.c ? "flex" : ""; $(".c").replaceChildren(...(view.c || []).map((t, i) => { const b = Object.assign(document.createElement("button"), { textContent: t }); b.dataset.a = "hole"; b.dataset.i = i; return b; }));
$('[data-a="aim"]').textContent = view.aim ? "ซ่อนเป้าเล็งบนจอ" : "แสดงเป้าเล็งบนจอ";
$('[data-a="web"]').style.display = canLoad && !view.map ? "" : "none";
$('[data-a="map"]').textContent = view.map ? "เปลี่ยนไฟล์แผนที่" : "เลือกไฟล์แผนที่"; $('[data-a="unmap"]').style.display = view.map ? "" : "none";
for (const k in view.auto) $(`[data-f="${k}"] small`).textContent = view.auto[k];
for (const k in view.f) { const e = $(`[data-f="${k}"]`); e.style.display = view.f[k] === null ? "none" : ""; e.querySelector("output").textContent = view.f[k] ?? ""; }
}
function tick() {
const now = performance.now();
G = PGReader.read();
if (G.turn && G.dist !== null && G.dist !== lastDist) {
man.ground = 100; man.brk = 0; own = {}; wind = null; lie = { at: now, side: [], fwd: [], votes: {}, pct: null, miss: 0, off: null }; since = first ? 0 : now; lastDist = G.dist;
}
if (G.game) first = false;
if (G.turn) { windNow(now); watchLie(now); if (course && G.dist !== null && G.hgt !== null) course.update({ dist: G.dist, hgt: G.hgt, wind, ws: G.ws || 0, course: G.course, no: G.hole, lie: lie && lie.side.length > 4 && (putt() || lie.pct !== null) ? { ...dial(), pct: putt() ? null : lie.pct } : null }); }
draw();
}
function step(k, d) {
const [, , size, lo, hi] = F.find(f => f[0] === k);
if (k === "ground" || k === "brk") { man[k] = k === "ground" ? ground() : brk(); own[k] = true; }
if (k === "rng") man.ring = Math.round((man.ring + d) * 10) / 10;
else man[k] = Math.min(hi, Math.max(lo, Math.round((man[k] + d * size) * 10) / 10));
save(); draw();
}
const zoomOf = () => Math.min(Math.max(1, Math.floor((innerWidth - 16) / 34) / 10), Math.min(1.6, Math.max(0.7, +cfg.size || 1)));
function place(x, y) {
const z = zoomOf();
host.style.setProperty("--s", z); $(".z").textContent = Math.round(z * 100) + "%";
const w = P.offsetWidth * z, cs = getComputedStyle(probe), l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, t = parseFloat(cs.paddingTop) || 0;
cfg.x = Math.min(innerWidth - w - r - 8, Math.max(l + 8, x ?? (innerWidth - w) / 2));
cfg.y = Math.min(innerHeight / 2 - 54 * z, Math.max(t + 8, y ?? 0));
host.style.transform = `translate(${cfg.x}px,${cfg.y}px) scale(${z})`;
$(".m").style.maxHeight = Math.max(96 / z, (innerHeight * 0.64 - cfg.y) / z - 52) + "px";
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
else if (b.dataset.a === "aim") { cfg.noAim = !cfg.noAim; save(); draw(); }
else if (b.dataset.a === "size") { cfg.size = Math.min(1.6, Math.max(0.7, Math.round(zoomOf() * 10 + +b.dataset.d) / 10)); place(cfg.x, cfg.y); save(); }
else if (b.dataset.a === "map") $("input").click();
else if (b.dataset.a === "web") webMap();
else if (b.dataset.a === "unmap") dropMap();
else if (b.dataset.a === "hole") { if (course) course.choose(+b.dataset.i); draw(); }
else if (G && G.arrow !== null) { wind = G.arrow - (G.aim || 0); since = 0; if (lie) Object.assign(lie, { at: performance.now(), side: [], fwd: [], votes: {}, pct: null, miss: 0 }); own = {}; draw(); }
});
$("input").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) pickMap(f); });
const onSize = () => place(cfg.x, cfg.y);
document.body.appendChild(host);
place(cfg.x, cfg.y);
open(!!cfg.open);
tick();
savedMap();
addEventListener("resize", onSize);
const mark = PGAim.mount(ID + "-aim"), scale = {};
const point = () => {
const v = aimAt === null || cfg.noAim || !G.turn ? null : PGReader.sight(), off = v && offOf(v);
mark.show(v && off !== null ? PGAim.spot(v, aimAt, off, scale) : null);
};
(function follow() { if (host.isConnected) { point(); requestAnimationFrame(follow); } else mark.remove(); })();
const timer = setInterval(() => { if (host.isConnected) { tick(); point(); } else { mark.remove(); clearInterval(timer); stop(); removeEventListener("resize", onSize); } }, 200);
})();
})();
