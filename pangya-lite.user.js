// ==UserScript==
// @name         Pangya Shot Calculator Lite
// @namespace    https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/
// @version      2.20.0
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
(function PGLite() {
const PGVersion = "2.20.0";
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
const RISE = 12;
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
const launch = [vx, vy, vz];
const rotC = curve * o.pct;
let rotS = td4 ? clubRotation(o.ex, o.pwr, o.ps) * o.pct * o.pct : 0;
let px = 0, py = 0, pz = 0, count = 0, apex = -1, spikeInit = -1, spikeMed = -1, cobraInit = -1;
const wk = isSpike ? SPIKE_WIND : STEP, gm = GRAV * MASS, rsk = c.rs * K_LIFT, kc = K_CURVE * rotC * c.rc, km = 1 / MASS;
const path = [], steps = [];
const unit = () => {
const L = Math.sqrt(vx * vx + vy * vy + vz * vz), k = L ? 1 / L : 0;
vx *= k; vy *= k; vz *= k;
};
const mul = k => { vx *= k; vy *= k; vz *= k; };
let n = 0, final = null, low = 0;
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
if (!(isSpike && spikeInit < 0) && !(isCobra && cobraInit < 0)) {
const w = o.zone && o.zone(px, py, pz);
if (w) { fx += w[0] * wk; fy += w[1] * wk; fz += w[2] * wk; } else
{ fx += o.windX * wk; fz += o.windZ * wk; }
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
if (o.trace && isCobra && (cobraInit < 0 || count <= cobraInit + RISE)) steps.push([px, py, pz, cobraInit < 0]);
if (o.trace && n % 3 === 0) { path.push([px, py, pz]); if (isCobra && cobraInit < 0) low = path.length; }
const more = (py > targetY || apex === -1) && n < 3000;
n++;
if (!more) {
const dy = py - back[1];
final = STEP * (dy !== 0 ? Math.abs((targetY - back[1]) / dy) : 1);
[px, py, pz, vx, vy, vz, count, apex] = back;
}
}
if (o.trace) path.push([px, py, pz]);
st.x = px; st.z = pz; st.path = path; st.low = low;
st.land = { vel: [vx, vy, vz], rotS, spin, lift: rsk, wind: [o.windX, 0, o.windZ], pf, launch, last: final / STEP, ...(steps.length ? { rise: steps.slice(Math.max(0, 3 * low - 2)).map(([x, y, z, f]) => [x / 3.2, y / 3.2 / 1.094, z / 3.2, f]) } : {}) };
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
o.zone = inp.zone;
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
return {
ok: true, pct: r.power, range: r.range, yards: r.range * r.power, pb: yardsSide / YARDS_TO_PB, desvio: r.desvio,
side, deg: Math.asin(Math.max(-1, Math.min(1, side / D))) * 180 / Math.PI, ...trace(r, r.o), redo: r
};
}
function trace(r, o) {
o.trace = true;
simulate(r.st, o, r.targetY, r.distScale);
return { land: r.st.land, low: r.st.low, path: r.st.path.map(([x, y, z]) => [x / 3.2, y / 3.2 / 1.094, z / 3.2]) };
}
const inward = R => { const [x, , z] = R.land.vel, L = Math.hypot(x, z) || 1; return [x / L, z / L]; };
function fineAim(R, D, beam) {
if (!R.ok || !R.redo) return R;
const o = { ...R.redo.o, pct: R.pct }, more = {};
let T;
for (let i = 0; i < 6; i++) {
T = trace(R.redo, o);
const { x, z } = R.redo.st;
let to = 0;
if (beam) {
const [r, f] = inward(T), miss = Math.hypot(x, z) / 3.2 - D, side = x / 3.2;
to = r * (Math.abs(f) > 0.2 ? Math.min(0.7, Math.max(-0.2, miss / f)) : BEAM) * 3.2;
more.miss = miss; more.into = Math.abs(miss * f + side * r - BEAM) < 0.5 && Math.abs(side * f - miss * r) < 0.1;
}
if (Math.abs(x - to) < 0.002 || z <= 0) break;
o.aim += Math.atan2(x - to, z);
}
const side = Math.sin(-o.aim) * D;
return { ...R, ...T, ...more, deg: -o.aim * 180 / Math.PI, side, pb: side / 1.5 / YARDS_TO_PB, redo: { ...R.redo, o } };
}
const EDGE = 0.0006, MISS = 0.1;
function withPower(R, D, p) {
const T = trace(R.redo, { ...R.redo.o, pct: p }), e = T.path[T.path.length - 1];
return { ...R, ...T, pct: p, yards: R.range * p, miss: Math.hypot(e[0], e[2]) - D };
}
const BEAM = 0.25;
function intoBeam(R, D) {
const h = BEAM / R.range, a = withPower(R, D, R.pct), k = (withPower(R, D, R.pct + h).miss - a.miss) / h;
return withPower(R, D, Math.min(1, k > 0 ? R.pct + Math.min(4 * h, Math.max(-4 * h, (BEAM * inward(a)[1] - a.miss) / k)) : R.pct + h));
}
function cobraNear(R, D, powers, beam) {
if (!R.ok || R.pct > 1) return R;
const fwd = q => beam ? inward(q)[1] : 1, goal = q => beam ? BEAM * fwd(q) : 0;
let got;
if (powers) got = powers.filter(p => p > 0 && p <= 1).map(p => withPower(R, D, p));
else {
const a = withPower(R, D, R.pct), b = [-EDGE, EDGE].map(d => withPower(R, D, R.pct + d));
if (Math.abs(a.miss) <= MISS && Math.max(...b.map(q => Math.abs(q.miss))) < 1) {
const q = beam ? intoBeam(R, D) : a;
return Math.abs(q.miss - goal(q)) < 0.3 ? q : a;
}
got = b.filter(q => q.pct <= 1);
if (!got.length) got = [a];
}
const cost = q => { const d = q.miss - goal(q); return Math.abs(d) * (d * fwd(q) >= 0 ? 0.5 : 1); };
return got.length ? got.reduce((a, b) => cost(b) < cost(a) ? b : a) : R;
}
function dunk(inp, bar) {
const D = inp.distance;
let R = calculate(inp);
if (inp.shot === SHOT.COBRA) {
const exact = R.ok;
for (const d of exact ? [] : [0.6, -0.6, 1.2, -1.2]) {
const q = calculate({ ...inp, distance: D + d, pin: inp.pin || D });
if (q.ok && q.pct <= 1) { R = q; break; }
}
const value = k => Math.min(1, Math.max(0, (k - bar.x0) / bar.px));
let near = null;
if (bar && exact && R.pct <= 1) { const k = Math.min(Math.ceil(bar.x0 + bar.px), Math.floor(bar.x0 + bar.px * R.pct + 0.5)); near = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => value(k + i)); }
R = cobraNear(R, D, near, true);
} else if (R.ok && R.pct <= 1) R = intoBeam(R, D);
return R.ok && R.pct <= 1 ? fineAim(R, D, true) : R;
}
const rangeOf = inp => clubRange(CLUBS[inp.club], typeDist(inp.pin || inp.distance), inp.ex, inp.pwr, inp.ps);
function fullCarry(inp) {
const { o, st } = setup({ ...inp, wind: 0, slope: 0, slopeFwd: 0, curve: 0 }, 0, 1);
simulate(st, o, 0, 0);
return st.z / 3.2;
}
function stats(inp) {
const { o, st } = setup(inp, 0, 1), c = st.club, td4 = st.td === 4, wood = c.type === WOOD;
return { pf: clubPower(c, st.td, o.ex, o.pwr, o.ps, o.spin), full: clubRange(c, st.td, o.ex, o.pwr, o.ps), rise: c.rs * K_LIFT, bend: K_CURVE * c.rc, td4, shot: o.shot, spin: o.spin, pitch: c.deg * Math.PI / 180 + (td4 ? 0 : o.spin * RAD4),
rot: td4 ? clubRotation(o.ex, o.pwr, o.ps) : 0, hold: Math.sqrt(o.ground * 0.01), curve: o.curve, sx: o.slopeX, sz: o.slopeZ, wx: o.windX, wz: o.windZ, climb: wood ? COBRA_PM[c.pb] || 0 : 0, dive: wood && SPIKE_P[c.pb] || null };
}
function fullPath(inp, aimDeg) {
const { o, st } = setup(inp, aimDeg * Math.PI / 180, 1);
o.trace = true;
simulate(st, o, -600, 0);
return Object.assign(st.path.map(([x, y, z]) => [x / 3.2, y / 3.2 / 1.094, z / 3.2]), { low: st.low, rise: st.land.rise });
}
const PUTT_V = { 10: 21, 20: 30, 30: 36, 40: 42 }, PFRIC = 0.18, PSLOPE = 1.1, HOP = 12;
function puttRoll(speed, aim, dist, up, side, field, mu) {
let g, fr, dx, dz, dy, ny;
const ground = () => {
ny = 1 / Math.sqrt(1 + up * up + side * side);
const tan = Math.hypot(up, side);
g = PSLOPE * GRAV * Math.sqrt(Math.max(0, 1 - ny * ny)); fr = mu * GRAV * ny;
dx = tan ? side / tan * ny : 0; dz = tan ? -up / tan * ny : 0; dy = -tan * ny;
};
if (field) [up, side, mu] = field(0, 0);
ground();
let x = 0, z = 0, vx = speed * Math.sin(aim), vz = speed * Math.cos(aim), vy = up * vz - side * vx;
const path = [[0, 0]];
for (;;) {
if (field) { [up, side, mu] = field(x, z); ground(); vy = up * vz - side * vx; }
const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
if (v < fr * STEP || path.length > 3000 || vz <= 0) return { ok: false, x, end: -2 * (field ? 1 : fr + PSLOPE * GRAV * up * ny) * Math.max(0, dist - z), path };
vx += (dx * g - vx / v * fr) * STEP; vy += (dy * g - vy / v * fr) * STEP; vz += (dz * g - vz / v * fr) * STEP;
if (z + vz * STEP >= dist) {
const t = (dist - z) / vz;
path.push([x + vx * t, dist]);
return { ok: true, x: x + vx * t, end: v * v + (vx * vx + vy * vy + vz * vz - v * v) * t / STEP, path };
}
x += vx * STEP; z += vz * STEP; path.push([x, z]);
}
}
function puttSolve(d, up, side, v2, field, mu) {
if (field) return puttField(d, up, side, v2, field);
let s2 = Math.max(1, v2 + 2 * GRAV * (mu + PSLOPE * up) * d), aim = 0;
for (let i = 0; i < 60; i++) {
const q = puttRoll(Math.sqrt(s2), aim, d, up, side, field, mu);
if (q.ok && Math.abs(q.x) < 0.01 && Math.abs(q.end - v2) < 0.5) return { s2, aim, path: q.path };
const end = !q.ok && q.end > -0.5 ? -0.5 : q.end;
s2 = Math.max(0.5, s2 + (v2 - end));
if (q.ok) aim = Math.max(-1.2, Math.min(1.2, aim - Math.atan2(q.x, d) * 0.8));
}
return null;
}
function puttField(d, up, side, v2, field) {
let aim = 0, a0 = null, x0 = 0;
for (let i = 0; i < 25; i++) {
let lo = 0.5, hi = 60 * 60, q = null;
if (!puttRoll(60, aim, d, up, side, field).ok) return null;
for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, r = puttRoll(Math.sqrt(m), aim, d, up, side, field); if (r.ok && r.end >= v2) { hi = m; q = r; } else lo = m; }
if (!q) return null;
if (Math.abs(q.x) < 0.02) return { s2: hi, aim, path: q.path, end: q.end };
let next = aim - Math.atan2(q.x, d) * 0.8;
if (a0 !== null && Math.abs(q.x - x0) > 1e-6) { const t = aim - q.x * (aim - a0) / (q.x - x0); if (Math.abs(t - aim) < 0.35) next = t; }
a0 = aim; x0 = q.x; aim = Math.max(-1.2, Math.min(1.2, next));
}
return null;
}
const puttScale = d => d < 10 ? 10 : d < 15 ? 20 : d < 28 ? 30 : 40;
function putt(dist, height, brk = 0, scale, field, wet) {
if (!(dist > 0)) return { ok: false, overMax: false };
if (!PUTT_V[scale]) scale = puttScale(dist);
const mu = wet ? PFRIC * 1.13 : PFRIC, d = dist * 3.2, full = PUTT_V[scale] ** 2, up = height * 3.2 * 1.094 / d;
const side = Math.tan(Math.asin(Math.max(-0.7, Math.min(0.7, brk * SLOPE_K))));
let b = null;
for (const v of [Math.min(2 * GRAV * PFRIC * 3.2, (HOP * 0.7) ** 2), 70, 100, 130]) if ((b = puttSolve(d, up, side, v, field, mu))) break;
if (!b) return { ok: false, overMax: up > 0 };
const pct = b.s2 / full, base = 2 * GRAV * (mu + PSLOPE * up) * d, off = Math.tan(b.aim) * dist;
return {
ok: true, putt: true, map: !!field, pct, range: scale, yards: pct * scale, side: off, deg: b.aim * 180 / Math.PI, pb: off / 1.5 / YARDS_TO_PB, desvio: -off / 1.5,
lo: Math.max(0, base / full), hi: Math.max(0, (base + HOP * HOP) / full), path: b.path.map(([x, z]) => [-x / 3.2, height * z / d, z / 3.2])
};
}
return { calculate, dunk, fineAim, withPower, cobraNear, MISS, BEAM, rangeOf, fullCarry, stats, fullPath, putt, puttScale, PUTT_V, CLUBS, SHOT };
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
return { rev: head.rev, holes: head.holes, load: e => load(blob.slice(at + e.off, at + e.off + e.len)), objects: async e => e.objLen ? unzip(blob.slice(at + e.obj, at + e.obj + e.objLen)) : null };
}
async function unzip(part) {
try { return await new Response(part.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch (e) { return inflate(new Uint8Array(await part.arrayBuffer())); }
}
function inflate(b) {
if (b[0] !== 31 || b[1] !== 139 || b[3] || b.length < 18)
throw Error("ไฟล์แผนที่ไม่ถูกต้อง");
const end = b.length - 8, size = new DataView(b.buffer, b.byteOffset).getUint32(end + 4, true), o = new Uint8Array(size);
let p = 10, n = 0, hold = 0, have = 0;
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
return parse(await unzip(part));
}
function parse(buf) {
const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
const { nv, nt, q } = meta, d = new Int32Array(buf, 4 + n, 3 * nv + 3 * nt), xyz = new Float32Array(3 * nv);
for (let a = 0; a < 3; a++) for (let i = 0, s = 0; i < nv; i++) xyz[i * 3 + a] = (s += d[a * nv + i]) / q;
const tri = new Float32Array(9 * nt);
for (let i = 0, s = 0; i < 3 * nt; i++) { s += d[3 * nv + i]; tri.set(xyz.subarray(s * 3, s * 3 + 3), i * 3); }
return grid({ ...meta, buf, tri, kind: new Uint8Array(buf, 4 + n + 12 * (nv + nt), nt) });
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
const dry = m.kinds;
m.rain = on => { m.kinds = on ? dry.map(([k, r, b, lo, hi, B = 1, R = 1, d = 0]) => [k, r * R, b * B, lo + d, hi + d, B, R, d, true]) : dry; };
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
m.flow = (ball, phi, speed) => {
const f = m.gust(speed), c = Math.cos(phi * Math.PI / 180), s = Math.sin(phi * Math.PI / 180);
return f && ((x, y, z) => { const w = f(ball[0] + z * c - x * s, ball[1] + y, ball[2] - z * s - x * c); return w && [-w[0] * s - w[2] * c, w[1], w[0] * c - w[2] * s]; });
};
const frame = new Map();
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
for (const p of named(/^riverex/)) for (let i = 0; i + 3 < p.length; i += 2) wet.push([[p[i], p[i + 1], p[i + 3], p[i + 2]], Math.min(p[i][1], p[i + 1][1], p[i + 2][1], p[i + 3][1]) - 1]);
for (const [x0, z0, x1, z1, y] of m.boxes || []) wet.push([[[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], y]);
m.out = (x, z) => play.length > 0 && !play.some(p => inside(p, x, z)) || ob.some(p => inside(p, x, z));
m.ground = (x, z, below = 1 / 0) => {
const s = m.under(x, z, below, -1e-5);
if (!s) return "outOfBounds";
if (wet.some(([p, y]) => s.y < y && inside(p, x, z))) return "water";
return m.out(x, z) ? "outOfBounds" : m.kinds[m.kind[s.t]][0];
};
m.safe = (x, z) => {
const g = m.under(x, z, 1 / 0);
if (!g || /^(water|outOfBounds|hazard|none)$/.test(m.kinds[m.kind[g.t]][0]) || wet.some(([p, y]) => g.y < y && inside(p, x, z)) || m.out(x, z)) return null;
return g.y;
};
let pl = null, two = null, wall = null, near = null, span = null;
const col = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / cell)));
function planes() {
near = new Float32Array(4 * N); span = new Float32Array(2 * N); pl = new Float64Array(4 * N); two = new Uint8Array(N); wall = new Uint8Array(nx * nz);
for (let i = 0, k = 0; i < N; i++, k += 9) {
const ux = t[k + 3] - t[k], uy = t[k + 4] - t[k + 1], uz = t[k + 5] - t[k + 2], vx = t[k + 6] - t[k], vy = t[k + 7] - t[k + 1], vz = t[k + 8] - t[k + 2];
const a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx, L = Math.sqrt(a * a + b * b + c * c), q = L > 1e-12 ? (b < 0 ? -1 : 1) / L : 0;
two[i] = b < 0 ? 1 : 0;
span[2 * i] = Math.min(t[k + 1], t[k + 4], t[k + 7]); span[2 * i + 1] = Math.max(t[k + 1], t[k + 4], t[k + 7]);
const sharp = (o, p, q) => { let d = 0, P = 0, Q = 0; for (let j = 0; j < 3; j++) { const e = t[k + p + j] - t[k + o + j], f = t[k + q + j] - t[k + o + j]; d += e * f; P += e * e; Q += f * f; } const s = Math.sqrt((1 - d / Math.sqrt(P * Q)) / 2); return s > 1e-6 ? 0.0501 / s : 1e9; };
const e = 0.01 + Math.max(sharp(0, 3, 6), sharp(3, 6, 0), sharp(6, 0, 3));
for (let a = 0; a < 3; a += 2) { near[i * 4 + a] = Math.min(t[k + a], t[k + a + 3], t[k + a + 6]) - e; near[i * 4 + a + 1] = Math.max(t[k + a], t[k + a + 3], t[k + a + 6]) + e; }
pl.set([a * q, b * q, c * q, -(a * q * t[k] + b * q * t[k + 1] + c * q * t[k + 2])], i * 4);
}
for (let c = 0; c < nx * nz; c++) for (let j = start[c]; j < start[c + 1]; j++) if (pl[list[j] * 4 + 1] < 0.5 || two[list[j]]) wall[c] = 1;
}
const EDGE = 0.06;
let ts = start, tl = list, tx = nx, tz = nz, tc = cell;
const spot = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / tc)));
m.refine = () => {
if (tc < cell) return;
if (!pl) planes();
const f = Math.max(cell / 8, 1), X = Math.floor((hi[0] - lo[0]) / f) + 1, Z = Math.floor((hi[1] - lo[1]) / f) + 1, A = new Float64Array(9), at = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / f)));
const each = put => {
for (let i = 0, k = 0; i < N; i++, k += 9) {
for (let j = 0; j < 9; j += 3) {
const x = t[k + j], z = t[k + j + 2], n = (j + 3) % 9, o = (j + 6) % 9, ex = t[k + n] - x, ez = t[k + n + 2] - z, L = Math.sqrt(ex * ex + ez * ez) || 1, d = (ex * (t[k + o + 2] - z) - ez * (t[k + o] - x)) / L, s = Math.abs(d) < 1e-3 ? 0 : d < 0 ? -1 / L : 1 / L;
A[j] = -ez * s; A[j + 1] = ex * s; A[j + 2] = (ez * x - ex * z) * s + EDGE;
}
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
m.steep = (x0, z0, x1, z1) => {
if (!pl) planes();
for (let c = col(Math.min(z0, z1) - 0.3, lo[1], nz); c <= col(Math.max(z0, z1) + 0.3, lo[1], nz); c++)
for (let b = col(Math.min(x0, x1) - 0.3, lo[0], nx); b <= col(Math.max(x0, x1) + 0.3, lo[0], nx); b++) if (wall[c * nx + b]) return true;
return false;
};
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
if (best && (g > best.t || g === best.t && (tc === cell || i >= best.tri))) continue;
const o = down ? w : -T, q = [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g], r = [q[0] - X * o, q[1] - Y * o, q[2] - Z * o], sg = two[i] ? -1 : 1;
let ok = true;
for (let h = 0; h < 9 && ok; h += 3) {
const n = (h + 3) % 9, ex = t[k + n] - t[k + h], ey = t[k + n + 1] - t[k + h + 1], ez = t[k + n + 2] - t[k + h + 2], dx = r[0] - t[k + h], dy = r[1] - t[k + h + 1], dz = r[2] - t[k + h + 2];
ok = ((ey * dz - ez * dy) * X + (ez * dx - ex * dz) * Y + (ex * dy - ey * dx) * Z) * sg / (Math.sqrt(ex * ex + ey * ey + ez * ez) || 1) >= -0.05;
}
if (ok) best = { t: g, tri: i, normal: down ? [X, Y, Z] : [-X, -Y, -Z], point: q };
}
return best;
};
m.sky = () => {
const tops = new Float32Array(nx * nz).fill(-1 / 0), sea = Math.max(-1 / 0, ...wet.map(w => w[1]));
for (let c = 0; c < nx * nz; c++) for (let j = start[c]; j < start[c + 1]; j++) { const k = list[j] * 9; tops[c] = Math.max(tops[c], t[k + 1], t[k + 4], t[k + 7]); }
return {
water(x, y, z) { let top = -1 / 0; if (y < sea) for (const [p, h] of wet) if (h > top && y < h && inside(p, x, z)) top = h; return top; },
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
const un85 = (s, pad) => {
const o = new Uint8Array(s.length / 5 * 4), d = new DataView(o.buffer);
for (let i = 0, n = 0; i < s.length;) { const c = s.charCodeAt(i++); n = n * 85 + c - 40 - (c > 63) - (c > 92); if (i % 5 === 0) { d.setUint32(i / 5 * 4 - 4, n); n = 0; } }
return o.subarray(0, o.length - pad);
};
const PGDigits = (() => {
const b = PGMap.inflate(un85("23gK0(((((({xJ2Pf_SLY9nNJqLB(WKjJ:^4CHi:-Ajxlo0ZFyeBYI~[q2L/H.S|,e>UJ}h/KAXtiNgaXid)*oWck01x~@v9|NNS(e=x0c1tzA3`I)g(Dgyti6wTkYc^ZOunhV7{TVYY;Y,txAUzgJpe=7tPg{}ZgdsVp6dOFnD=~~h3IqWC2><4mWnEt16q:3CtWU<oegy<>Zmey)H(~X7/,eSB8X_o}=>dD|v<BcDcWi3*E/l|NxK{>cSlS.LJK1F2aNsVYsb/.c;v[`y_`.gbBT/b38z*VHlKyL(5Z>(AsottV5}Ayf@zq1Casn7V,wegJ/R~bT,tP7~/*;wLk9L:8/=H_;HXD5zif.z]|;|8D>ra(i049cx6MGEP2b.Rz|>niD`jixj4*r+}+NQ(~P`@A3a8}P7;jPj@V0<k+9mTxqiskO~6g}*yI6oZI6pn*y3-JLcTH.0@bp~e/4T4FNY`7-0pV9U-w0:3(:fRzTV/{uPzkzDmn3RBiG{2:]8OcAndF8+jPU0Fo0DenX{_eq-vY+u3:Mx4i0lp^@[2Mx-XJ0e|]7KQe^d(+Ww,0T>E@RH`W;et@q<l4rAU/r(7KYbbon4^a3VJ[_LlR9nc5a9Odn)aMgiRleaPU26PS|=Iolg7n7(tTPXyDEl/B6SflM{i.VAd0>cF_w89S1b)VgJgO<,ObY4R<MFwz/v`l.;Y4T86WN[Yauiyj~._g5|(.*Vh5x=jr:ubF;*}NM,`KgbJeIbW=AWVWgHtjHj-r{y[VYXg@LAr_wT|^I}9wY(@WH]Cf6aQ](6pLF}9IZ(80V<R(JvfRRo7Ndq}ID7~w13qxe^v>T]3wEC^VXSvq_F;f)zrftX)7_ds.j]i;[0D]^YhtOw5+C<DMfSZ/O-eGyBza*Bd1Bz*Ra3{yrQ19IY_;Qn<lQAN8L5SibHag8bi{.nt7({~g2`D@=ZGBU4innZR0GZ[;WN.{0;7e9Jjr_Z-|=[sc14~+7=eVVh=sgo/WH<,-:pPRZEbN*Uz0krCN|<;uHuks;dxgsAk)~g,V^xPn:I8DLT;AZtZ.PSAee(*RWlhnlU;Ue8CaFSxOWCdYzi~8ZE3cw*RIu|MgzO]3glm+Mn/u1qi4B>Qx8TVlB+K*FfRVrXn,z**DvTtu`|in<7)}xEMDHV2C<FQbS27t/AP3CYeCW`EOryk|_f^c+`{:pMGosylHSc*kc*_xQvcVyhoS7*B56vHl^.T[ve+Yki`xoi-zCC6;PQaF<Jm[Um7v3);4cTo<Ke-05F4Hcfb*ocAxP+-F6zb^YLS+6cwRk|iG{2xB0./PO]`J[5nO6@~XsLgXRv[Ay.|imb5eNpeAz9JKC>}M0D<^8rveP8wmWBikVrSMC[G2An.{~YC]9^tl;E:FT9*_i:Y6~tIps1y*JtKGed*bY>z6]/d;1*`24wnMoE5Z<sm/zTaA|Whk:8jd.M_IeFIrmQ47lEM*`vAg_U2IPvom4u*3s.6Yt]bzQvVz0]Dpx:4vi*)~pO+I.0G@9iV.JgGtysF@3+>8eFA,F|r-Jw<{/1J9*s7n|i_>pwdQJuT-{8>D6JRo^nwu=Nlqu9h-2]ZvL1=6K+4yBj0:4x{A4]F;zlzuvI.Okda8GeIIWeISwf=W;h=xcY@tMj0R3@-8GB*X9z^M4k]{u`0v8TC@o3s||=q~HK]aFl9l2rLc_n)Q*bzwOaTej,BHg{2a7;Tlacd+jU^jQSAt7702360khzBKe0GdAhr3ATOe[`|,oFfiboMgVw,w;pM:qc[n=69[kU+C]]-<WYtxlPH6UBGX~Kktd6M2_[LH5Nz}h^o;T[36Y^u08c*cSslmHds_2QeUV^Hw.KB~ZEWoC;.|l:CZ,{F83G4jC:dND+HwU({jYf2Ga|{9/twpu7)Sg-ZsQs[WXPji.Tw>2N<IX/sJyhQZ}.HFJEwQt*4>y:rnG8sAJfOTSmJf~KjN86>2ruMpx7Ce8)1X-vx9@L_T=)|;4YhT4Za+wH/IzxsLTL|8iGFVb:CO_:3-[5tNBOq,,^fkCksfdU8Ou=)4ZEJ,2qTj9MH@nOi)SYg:<K*O3.fopShyhwL@Y@,p[a[il-*QxNU1WpcbZ+AVTi+w0arPM>}j2Mk6u^7cj<q9Xf30wPgMbLBrJJlO3qy|=EAoGB)<3P6arisKg@S..4Hj_.{2ZMHNj;v`DX0A9~|fr.`_@l]^R2),urk@)1oD=5N7Fg[7y.uhq_Sz0GF:cgTae<[tb)]FReFMo]jvKMxsoyg]:aEpU}wsyU5Jt3/1NY2UCGz5D|qR6U.E@P0_:Evbzow=3:AcU~rf/7Eq[27W[0HT0OYfDT`luX=_`W9^fQ9a^Pc9i{cN(LHn|4`dVuX@wFl-2lLP8@B5*Gm6A[@gk6/QgDb96]`y_{L,(Y[0Ud_FRQP7K0`a>6q<,@(B1Oqo1u/~3f)QE.|JcnYYDH>4cTCLFuyypOWaD}]CRGI;UgvmQg~B0hl;]+`{ovhGXxv@4L/K7Y~*>ENyCFb{,Uz{C[jB=6>5f|FQP1N7*X]z-k2,Q=87:LmRU}eZXnu3.*TA0hWxCJldZjV:76MSnO/b[in,`@T)vs(1^uvpCGi.RyrruO@(I}tya=|+uCu3UaiSIRUh|;sPT:/Np=sW@j_h*]wyEMBpvfA1Klf2sic4b<80@0F1JuB19X()SKiu^CVO31:kNT~P.0`|ZLL~Heijea`c=v(x3rwGa6L[RiNYOk>_;lSy_8c~bO(Hl6Yy9l=ke=Q7_<<SZGP3sBGQ++;L[BYrZQQ*TX:r;o/q]+l8}0YboE`*+ui-b.RFsM.lE9=gUhbaX_*SHx_g_De`@dR2pSYG6pu.3K/Se};[w0[wum9R5Q`qf6@U:kijU:+^;5dV93;FxJ+E);*j`{dm{FYBfgIXPKI79ltHl]iW3glu<=UVKv][iR:GXm879;Lqg{,9j/f`0/HdnoHo6Z*<6E+;Tt{+yhlG@XPO-VKn:_NWe.1:lsWYkClRc`=S@Bc(O-d4h6Ygox^yb=}P_tj~(>zaw8GW=A<4t{Wd<6]Y6`<8P=nt*^Nj0A{tuL*3Yi6>A3VZji~AZ-.|R/{.Dhugsz*vqztQ:cll9qj~UWCBZaFHB`.y,u3]ZL{EU9DNwE`HjN-UqB7^nT8s:*@NWf=KefyY=}I^{HRKOSgha@3A}QXy_f`H}LqBe(H)cl(/a`S:;Roxta-lNDR[y[n.vcC8Yg|=xw~a+xW3`MhL_u[8aOXUi>>bglwIR729Q4(U;:c~2OL>1AV<+XDX+/I,V3l}[q@vH6Yy>_cga+iO<~e@.JlK2ngc0SFxppDh>k2R-c/bJ~977^vzD5//vTRJc1BKJy8dq70hB}3c4]~iD.miu}CKjDwgNcVCdak4yk9m-jEt_Us144|Ndd0o(XPs@OrtJ^sJEcn^b}Eig]t(LJR+]/NoNA=3-7e3X>`5xwTY>,a3>^6kPC2DLhM,+}_HsHf+E]Dg0LK9l[k61C^Uw`Awka:3X2*z,gxnAlgyTzUMH2;,kn={5aqt<*8rIV6gqg4X+e-)<8Ut)((Mp-}QU+;h)yi(awNeSEvaOfO>||>SpgK^g;O_}P+dvXTh.z8HljlhJ81<w4p3Q[oWgO7(8c;UnD)wI0SZwc;iu}-=LJ@_sJI)5^34(b-=}XA)h^jNQrk:qI{Gvr~j5F/}{/f6@]fO)=AM0E1pri0CdVlifWguWu;b}(Om~D7Zji7xOaAXAbx^tRp8,Qn.[nRUnaz@xNPAu{Z`=zp;9*4u@p[,}Ot1ALHs+`*e`CFQ*1;>rOyWcQX<@_.XR0/w@<Crit.X>9BhE.O(sXXu_lVvnlN.1WML+7F+B>*dFLHM}APE@vH4SeR)03(:gZ324|MAX;SH<uCTwS6z4MM2_5lZ>~7jV4_n9Oq:.vq^YcMuj=f;e2QgOFZM)V{c{xFuS45^c-XbuMO[<@;kb~[iorha>R{vwM9B3oMEStz=jM+mr1gcnkm<26z;H`UtSXFyG=cT;+d(*dwzx6-8FIxDq_Q.<D)l9{upmsdKgtiCCqgb8:U:pWli*u`y7I_CvCnZ/X^yLFVVceC[P=Io1;>63wm;_+~_qK9AEpx=p^Hkx_Nk8le;9sGLsE^:tb}+aE`ZBB]pWq>d<siAg5.-^o8k,,q1Ta3:KMx<FIGR_aq@ng^q@]29mv(`MyR),F4uT8g|Gu6|*lG]RL1y(7N8|UokK6R;qY:[RPm4{)<-QNJyt49-khE9utAX`<Je<X@;/,dy.{v0;yow7w`p]y+coamTrR:_lb=DDpnVb;Il|-JNeZ[eZT)NOWncRuRO|U^Mm^L{l(2XxyVKglFlt8YtUqA@@K`,qH25Kyk(wD31_ykdiTWA|2IyiL43hL(~gYj;fObm*-.pWaQfOggkPjDHA_x;IG=zfKp~r3*=4x[hIXLSJ+L3+M~11+@DnGm4E;<shqT@StYDqMf=VdL1)VzeMJBpt;]zrj6WL.1gHx*<s]Z^tD:ssMhjG:E|3:RFyvyST[07<W`g{U_TxaWK;p>lDt6Kh3)tfS[+2I0`boY{Vz{NxU|4_ltK[/`w]J2lYi>DUcCd8)[-q~u0{nBt+^6NrC^Q-]L1|Z7:6xR^Bt.+Kg*S+5.:U7vwcI<[gz`:4+qs8+>`T.H{1q,G;J*jD/tMP{W^w;]zptOpd3L{Qc8,qVg[(M23P=/Zd+;WBaSw8+9[d_)@Y2y@j|4;0FRAk)^PQZqrTg~s@x6Ol(xThnjIzPQwViv:mYQKqJnT.VE2m5w.7.DLwhhdfJHq5]7rYvC)e/KA@7)^ybD/Y[>Yfpt.=sg@:gi,(I5T`y,RwboHbrQl5+Oo5-2<epSYqn/5M1fUx<Y7CUsXTf4Vw1m3JQF|`YG3)c/GN4~D}WDAkn<u/V8JE:tCRTTy__Q{<;tL^[5oe_wMU=TP`Kb[-+ydaL|3/8M>x}xTh,~47Hf)hKgD.oaQ*p4TEWx1=TELvjJ:V-{=)n6Y4M<cxd@7BX|;QTmH`b=BfS*Z<.*><Fy]OrnI+4pOGjvdQi2>.w57|~z=C^:;mi/oik=zL5wi(+M>G*iw6J]q,Ofg](2>->2}b;fetXtsz/~{>f)n@XVLTqxNdR<4IQ<3E[jEeUW]l7nekfD;6lY87gMLDKwZ[BXm(qLeK4:ZRc`dwT{N~sCUC+VgGmu8dn~{gBG_`=]zl6}Ap~VSQ:)S[g;^7b>QJfcRHJRV@E8JF6Ee>usfs^V~SYo+)fgnK(FB`895>sL(0C(=PP<*sR`k^q_xD8UMUXXXJ6O=u9y_4Br`||U7Cv]4{l7:w3wEYiHlOuSoq=v6Jw],*.m3.1F2<Ib.=Fwq}3,{f^IXSy|*Z;`feyOi.EUAA>iJQ/*>c1:5T3ui5q_DzkKR)TxJIugz*KFKR++5DR=:OEjH^L~hPB8zlfne>y2,@lwtT-VB1W0{<yuhuNC4Gbm8{^Dn9sR8`^dFyB`Ir1>4Q<JJ5n7[zs_9b;n5__|o;cqi`o=w70~+896)^<;]<uzY3gk^mEcA-VL<Kg)rYsPUzb0u1AJxvNqq2C./MW784DbM@D>v=M1gG5Z{4W/Dgcd(YWs(E`zwkxk6c][QK837]e/]Al2x)U2trRl3E=u3CF_p=6-P(_:]GMi.E87>UGexK@61B`{v;{d=;1VLDi_Q(nBSjapQ|Jy`{+-w6g<H>>a3lNLVu2.V_8GR<w8[CCOT3T(ZqKmYOD+K1fV~pzz(c)BRo3JCAU)l<n39;Cz[4[koYaj;e(z8je7{zgYns,SupM0Qs8UNqM}Xa80o|EAg=Lf`vg>[~6wY}^-V)=hxYD`Y9bnu-)4_.>eks,h`7sgWlf>aQC6U3Yc7i7w:|@j~(c}PA5nH-|^]ky)YkyqbbbeL61_b}UxRCeeE7O|6)xFW>Lp@NU0[+~~vG{>uc8mweP|}EuskJ`/E(-<cT-X4ro:ita:bIVEV.ly_O15{BWMe2+PspGp2h^C_nU=iLib<JSrsG~OXdCmQ<}f6zOch`Y>/Huj,=7QK3(r@G[.S9fmidh`WQX=<<T73WsLEs4fB5S;<I[{agY{I~p`VCi>gfv;6)^X@:^R)wa0<YVZ+A4jFBGJYiQl~cs+:WKxJo4*U`69Rndrvyo*fBLK,LeM6.di(*]/lQt|d{;^l+DxBe+y`oFA=zvE)FSzf<Q-mHbk{NjCXBX@9J|_Z2k<k>~}7|.f25:`iEB-`T-32}c@HJEJj<B@mPe3yM.Uu9QuI{rhnbYd~hoYo>}OcZ5nrN8rx6lOuC.t*b^Cca{iv0D*P4DJ)KXhFIPaT}jFVL*Pwwx`5Ch2<J6AD^dzkQ_I]D++yt-q+tmtO1ZR7vQ[yA10KHXS~R4=Qy8/2b9SB_[b~YegEsr6lFio4Yc{u^kGqWwaOYPms>3_zC(WZUR0;/EojE/au;:U=Uplx32;maT74Q*7zTmX^W=nG5sa;;74xZTg.G){C+B`_xo~K|=0Zk:Ggrq~0SS{mb^NB;jE[(^x1r{Ae19;qK9PYXDG_O{-eTLAyx]6ZC=Sk}sSLSY9r08,TEq5ycX}RaxSdK:L/T|/i3+jBRvKBjK0_rH-j=.WA9/@utC5MMhPONQ}<;:P.oS^DP26aLsE7kc=Xcvw4F^jmT5_;=Xteo{=3MMOv.utm6qf}-I[U)I@2;O;.:17|w.J,V2Q|b6;HFvDvNsS(D=c[`v0Wp_+=[m{fn+EIX7sN-~`PN<zcWVkLt`o(8WuDkrk`n^fk]|1ROwPe6aZ:p/Q|VGk/[zoY=1D,trsHoNZlTFnp84hF2PH,Bx]0o}Ynw]PG)oCwU[IR:I(9F@][S:(/[v.Vhf|4<cpka}yOz)wmcrne9h.-{q:yv>PRA;Dh0*EZW1@{9gH<YTaZWD6e|CVKx@ia6/I`>i7knj[cF/kXWgbZ_sXY-d{C=JJ3;k:t.LxG:KVw3(N7BOo[:olgyS.7trp..GIr0DT+RgM:,l*7cteMUKV-f;8[@J{91~z>Mnl2I8mJ[E,vRBqGLvzl/+-,^[4q>(KY(5<EI7D89akBdlPBBvM@I8;X`o,j1-P5/(h60gTP1GgUNHi*hn`{^X7E=IPvt]kyAiOhPod3^|C:d06@kJ@Bn_V}o/JPQyZeB|l+1^U`Qh_3{tJ3jI[0X)pR0;6FS734zQ(cR8d/0wQqygz-gG7pRC74exhxNjg/kHiJbeMYqW=H2Ib0<+d6U=pK@kPrD4A^wni7oR3cIe^y<CJB2e6XefTHm4y:xSOz.8<h4O*.a>_NaJ{Cdc|FUa755w1uh=tHrcfz7sY~.IvfT-Owqs|9`pJ>l5@]hhMoq+-K}(>b{Dht/*w]-K_QwEgm>eHoS<Eil.Z32H,{X9bVk1uZ5<G2z28ZJ>)z*<GbiVA8+l6MnpX|*aVlTUi:=XA=G>k:]36juhQ}LVB{FFbjDdkR/>(M<+,SZU)_q,aOcq**|rCNI`D5rYpois_72g@VpJ7HElBZN_9at,ir,tp6BV6,PM)bGP+0a10KzJ+jioCjz:Jl3Ka|OHi:KfIWu.e8q3mKkX2@e0L{yY/Ri-l26T).Xzh*w`Eu;@imK-djX_h^vS*._HVX|pHo;-GWEx2ptDJqB/A0J_5l.RW|KJ11,u0_LWx/*J<Vb^Yul|9pZmA5L<Ps>{Rw1x2D:Q;}t8s_CdNOx~d8{M*~(,Q|S", 0)), r = [0.864,0.377,0.686,0.689,0.798,0.686,0.774,0.692,0.802,0.774,0.757,0.544,0.684,0.702,0.805,0.69,0.693,0.646,0.69,0.702,0.818,0.402,0.67,0.645,0.785,0.685,0.745,0.71,0.764,0.745,0.851,0.402,0.726,0.711,0.821,0.708,0.763,0.705,0.754,0.763,0.812,0.327,0.609,0.615,0.796,0.626,0.644,0.655,0.669,0.652,0.733,0.675,0.722,0.709,0.783,0.719,0.716,0.737,0.741,0.716,0.744,0.47,0.647,0.655,0.795,0.655,0.727,0.684,0.744,0.736,0.794,0.45,0.687,0.696,0.84,0.7,0.735,0.704,0.755,0.735,0.75,0.36,0.626,0.647,0.763,0.652,0.739,0.632,0.698,0.748,0.775,0.444,0.697,0.733,0.795,0.714,0.742,0.692,0.744,0.744,0.991,0.661,0.745,0.784,0.872,0.836,0.847,0.817,0.847,0.847,0.368,0.722];
return [..."0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678915"].map((c, i) => [c, r[i], btoa(String.fromCharCode(...new Uint8Array(b, i * 96, 96)))]);
})();
const PGZoneData = () => JSON.parse(new TextDecoder().decode(PGMap.inflate(un85("23gK0(((((({v|bpKFWEV_x3pvSYsE5LQ_uR~rP0>WMC62U66@|1e,qUy~K7)Bo+(tWn)FCn:5@_*T-SR,tvY_hDXyoAl4t,z(155RD),u^y@Ztx1_]E8U<Gwquv=CC5BjeI+qzA/OfoytW>I-1xUWWNR0Jz,*eyG[h-Bskr=:A)|No[~b,_vjxVfLbXm<a,{]OsBo/cFiw]rMuRGejE)AkGMbx/v@xw[<jO=L6<DBhg]s[QGO1@xTKh<`8V2w}keXDHbuju2vcqjFhXTTje^0A0{XKyCs@:M+1MQVyH`}OUF5k>l^VjX}/3d7T4g`OlV/dSsm*{`V;HNam0WRrg`Q2dfTqt>Ue;P]xj.4MtZIXQFnKU]fjDwiHwu^B_{RKS>1}@.Db4ITS[a-W4w~tY;m(@5DffrkO1EFrL0yd:{j7Sl=4,8K<g)`9RH[P^}.mo{1>+K4gGYLxuxl(Kh)O@AMga@aDo-R0/d7*lUQDswC>LozTB>7i,o`jK]9cI+eXVVr`1eutr7_@:iGB5nV[0m0X>)4E^DJ+<r5^Wjfi^fO3GIO5P0[e=4NYX>:*J)FfI-FD|kINmWG5^Q0KAp+U8m@-GM7d4sZJ_ipm*LFP<9h(nGGfe,y`,{X8CBkuX1tK.pKdRSR*D95xd(aBKbGC9j:1R9A=_R}WEUcfucJ@O*dd5nk+JR*kwb2vw[5UVpjpmxsjvY6kPL68(BXajXk|RlDTgD.dKGF]HsP[@jexH<ypGCVZJkrNH1V68EO82Zyqfli52mQ5cV,;s=AVD}O8nfp:_PCXM<LRV^@27gi,6nm0@HQ>9879J8L+0Yg9mIF*Lol21M[WV|-Qw`O^VJXTm.souDz@6nRnW}xPwd{a.79dGn-*{h*}f1inDHXr6:.{<Psh]gy+._;Be);Jt]ORCNC`XHl@(MhakEukYx2oKX[:LJJrMP7<=nf+].om@dpI5OC8-uJ*6/k(P,>Yg8[p]kVv<VAP})xC^r`YX/<)=bonV[@NK+R@HXdFrnHx6Dn_ya^LXkKx86u5Qu9km)U^@iPHm5nCjOKWxRQ>T/p[g=Jn1k[lhYbhE2lRT+wc7Q11=;Z0YDKYmo2|]DqA~|b]XB0U+@/JKFwC*{0{@lrjdGM2p>tww4=Yd2t,)aBNAZQ@S)(F0rd1qZ^>aoZ7XuSdqiddbujX]U{L*0sgTv<<j6]{n`u`P>,o149JAuo-O_2BSsaNHV9MS0ZcjGeCt/SqKHArl;Tu8ofpuMF7C)r596}3;N[q`QQby`kBGD*9P@qM|*uPHgL5U{Rqs1[Ld]BYZ[{wJ@OV@49Q^Kx|riEbVNM};0{u]pi<]0pv.N,,@64UNYzV[lD{WWVs>-TC.Q5kA{2FYtnfa+DJ]JR@k@TU~_2g)Y*7Iyl[3)Eu-e@,N.[kfkekM,4PR3RprR3@pdh+K-Pa.8e[P|~NYZG@M:{(ZkPIF8=>YYhA(vTx;nNY]u>ox{_o9JwLw5:PHpy|i::g,)6H=xj,BZSO1BDQB0DPA~bDul<R750veL6Gz+Ddsl~gjbQd4IBWWkSTHnQBRm;nfa[Fac(5Ttyi@F9lv|d)avKCTF~v@)MI41`3tx}r,x6c96ao@./>{swm6@UY@V<Z|OT9.(9+=^U@6Dw)HQ|ABjEbzn9jIDh2RK4s6r1hOC@4yMNUF,Npqy4Jr}a7uXCDa5sgILE(Uh1)6*9_[WAZs(7k6~zB>r];IU34nfl6Q2>xQ,h3tN[EA~v]:IJ:q@7XNr|ic|*}oF_]OSsVx.^a{e_J65SO0vs`[_0(k.-f*eNEl0;K3iFl8(IRN>DnOk;2O*=SI4R/BiVyT_9l1W}-1;@MvllZ,xEelR.iLbWS.0{xNQ-;9vdkzK0JJ^8KEu|C>YaS^N,5z^WOWV~zDGbK(6N4gZ0-tgaqpm4df|}=Jxl8Zi<pMn[L)~-e9xTxJ~ymtt3{yW@u4OzI_k0/C8Imw<R4-NVTKAgZAc6|cFpi0)IVoFb~Wpo:Y3gz<16rJflF1}9)2cN<IYryK=FUILK_sg@Nu_(*/Xu66/|Y=1DYNlYa;hVzrGg7C1Vl~Skr,B0LO>NbH~O9S1W}~VKWOrXqhgv)G208U.rf>6j{qXTN,=44.qiQuGL8(o3~z(w^D|:t1FDEPuy5+Pnk7c@-e_nb}l`++LVif6MAov{TVBw:am)|]z5JV5J1vquw9^qd-7<(V8OEDh>1pY>dM)AdJgBUNS1`rQc4~}4FI)*kZiXv-6mby>}ulIX_IBi]13<~>9k<C.5bq8=UE{xybgqlyfD}>psd7tZF,6g7c9S)6J4,8+(5G)a^B59)KlvERpk|d<[wgw-+_kp/,n.]]cGnAHJb.TvXvrGPUvg+BXd[,+fMy.bJg=3x8EOICzr1-3Y{O7q0/,ek)vBhw~3`0n{+W<8js4pJ50@N>TA);C[QpCNSkx-iv})Y-hb+nW1)bsi~Omt(qwz=YAE=8Ev.aV5~`HgGcS-FH{}6)Bw=u)c;;HtAnD~R,V{+cM./NzW~8,/p=17b=0K8WD668HfFzLmgW8@_M~jw0=}wjg,FsWdc.FVTGbn.SD4iJArZsn1u~c.wmS/u}gh(MnN[@9i|>9Lfb|e*t]F)jE>0f_JH0;Z]-tJ|;40I3;k49Z46oVp9oa-D<0Wv^X|-KeGRBvGPLg>`5n`mzV>Y=Z;]5`QD]fWaMw~Es+jGy;zldnUB@3/Hq4y,MtugX~}ZvfGxj[zLsyqDmGf,U>f,lL]AbJCHu6bGzLv}~hFm/``mo_>;J>r,Hj.+Yhe7Hwp|QP_d=Zj:)7YQT(h@s*}UJ0@D~c0r[FxMyWPDNHuv.5))[HMn7k`Q6Z3ep;~6:9w:pzK1js7*H;@t:z[M0sYnsI:)UK_8BW096*0Ai=EosEb6=3jc^f.VB>O+[2bQw3-gjT4r0;`k>Fj+J)GU}/u_09Tnz.gT`8XQ_)*8a/`K_F_LE44N0P@|e`t]N9-KXbMh*bkUsxdX)V{kg=6RRCS,+W*Vn6)J5<GHlQ)kRRus;+pRd9CvZe{:YmLK+A/:o:^fY~E7e9BHY(b}R(kQ5ogPUpx[1Kd9kgz~Z(AodC6N,`13Mjk-_Pk4Bmr^.p,ACkAOS7=3u>ZY5*UQKa65B)0Bp/F8c-ZpVs0>:2{WC89eKD+-Anpyh2ZtLqsw08|[rHtYd>QXN6U(b36g_k;4^zX{j:zfh^kNEIE1X7v-/yFTaE8q,cBY<o=Xy_KULPq2,.rAI>Y6v>;^VqwCu+~]S<+OJEPe:9c=yhEj/K~sA>z=vbH0-E<If<*mF|s=5h_4T8=q6lkGb/sA<Ad:FYv([ec-MI@aSl3RhvXo/(9y10LNIY+7G>RW>5]eJV}rR,K0gG`t4t)SWpeYa9gUIKLLY(]>v]_bL^zD+,g@Hi6`M})2mjTG_5g*cwRx`54nMcy1Uq4@Ay;a@J46QbsjzIgw/{1=kd,[R<Hw9cWUbgX4+/j|pTYu;+pfHO]HF>|Eq8C1CG@qvZkNt,dHtAjz}@YR9c=0D@z)`zkn_5bl/n~w9n`b8QKD7Z4e=I=7>h=wbLkZpKWm/Hsprr</V]L)F7@`}N0`Ubu>_kGKGM[MX/;]RD_6;r/OTT7VD<q|86[JSpBO|I4K~-CWEX@B084G{baZBZGT3WT7[=><VB}bIb5[MLr:Iwd@8gtusESd9B0EkvUV}-pe|CHTaR(23s>_wl6lVsI]OZ>pWDD[y^GnT1jjPVSqZ55ZzC,LXyEj@rJWNPhM,DmH>bS/{/*W8x/`~J;@<W4[OXpX~sG=I|gD<q0mHPNu8ju)yF8PhyjdgGleC+gJSOKvPwvJTKS^H50Hag7B^rhmT@:GC_vk/U4j,,_yX|f2QKVAh.)MvW;D6{syk~Jz*[taQ^H=@2A-H(SFCRyp{Mj4j)bnk]KZeXeZ-VI7Dl6~lJFv5Gw^G[ylP8Xm9`K;yq)3kRXKf6uM)9x/o*G0]h*xfu:ryTNw+sU>YzgVfJI0|u~UtmL@BcZ3~1},}f|@B-Q9y{5PN=:kkrr;h:-{*^=D=zxnrRja0`p<f]xZQ/CU__Mu^@oXFg;sXKARy0`tE_o}]],l)2lX*4,@m_.xkVn__X_SOn7}VZJyGG;OE42<qic95cNnmvBLzo]0LgueCBfty9NPKcXllXsT3YcWTDP{Yjc/k<r@Tm1I9cu3yog>0ZlB-Ki~dfte7)xL^]n:}hRbD.g:VsK)RZ8vHTTD`G-4[grPKNzt;]TX=Zhi1R>bd1FdqI|EU*fASQ-z0KS])P/J-YYg.@D[HNbAUjunQ]OZf36;MH.PL0X(qJ).(ccTn/c9Kv{on~]HWG)cBzewf~)7jbeaoqoh-x`Gk;57</Cb3HO1_rHofCL8VkuNY[TE*:6*WQeZ@H[u]HD138ZF9ZgAuC`nLL1f,J*JkUJ9ayRBJULZA91b-OY^{Ap.i3l+Y5fOg3<Qca`-nzaN{GUj=[r`Y`6-]y3mg_2kRoNjXSxElHy_.m]B.(s<mt*f=kBrPI<F<g)Bg8I^QKF~+Fhf@@A^N-PM|ZOB/<E:lC2=~22ixyGda{_1.Z9I1L;3uQJ4~n_Cnlyh=`3=(~.>DMhQH>Xn{tnvnKpiJz=h/[)>L[bWgX=(O^k-goA))GdOqZ[Co632p=ks/Pz`Z9vy@+,~Wr4j4qitLnu>yY6PB8zv+QrVUvKhfO{JD.UIp5Dwm*3Z(+sIBx69e`MKh`Et+Yak*I,NDcX=8xd**atWAWKa06zMtF/l]yxUkp<2LCsYO>wOn.E>@G0rL;IuItno1)ls/{L>FgN^vrZ}o=]wJ8)=LKu|+*mdxVSK-1]4`r(4(J9b9/CDCsz^{^=2b>Lyd(xYEPj<6}tlLDx{NS-oGAceL02fJz[9ylK*s<D0z]}U|Rg8.=a73DEZac,K/]V>]Xj{)mZH-Aa3V}w<bn3_OG53pM4_SUP;{hzkpT^VS;lmLjL4PhvQd+=s0sKSDz-WCt(3,GW5f>_lG[>2vq87D(zHBr|e)M.~o<:*HLkMfoHxnf~43bi_8|,ouj0{x8fAcF@0kPl5Y+1YC3bMMhZ@CGJ{-6g(n3wr;AymbIK9T}<``kyY(-U:|W0wu_<qVO_1POyvx0tU.e=b)zVc(4QFCgo];P{dzo:_fg2,SUwXr-nXJQzr9unU.W_oU2wjm^x6x0I,Fi,DIRZnAd6l,f{+BF]h|Yv8Z>1G;O.pZBM3o>+19*xA/bn78H3=1J=.nASg3S-BsbVm>erS-iOT`vGQ,P}2_b>3IvvX06_A^@;r|POH3`[v[SHp2LH;g@qeQX|d/DLbK;pl|2nVA[1r(bSJGh+z}O^F0DC@0ww7UG6-J<cc]p:4W{LgZ2nW9yh@ui`nQkx8U9=<6]ydpm^U6{xU4HOlT2Vp6>jpam4]SRZg{aFnNAJu_e9w]T<tR>iZ_3vZsrCEn9xMlj*]0H:bE>6Ry{eo0AxArx~1PxH0^U5SXMyn<lN+b=1>IeL}NdvAqUnPE;KK~pD//~[S>zL2.gx]P/|q2EHI3lln];ieJcA),V]Vz;jsR:4iNsb_asG=y+@G>XGi8kezBU^t2p@Ic~fxhGTuf|3_jF+tT::3aZ8CHj5q8Hy<9^,a8VyXO_jcNPQOQX1e9x_F1j*kReNB~UI^rpBckTBMKDfMn>ZR-*b.dyu(dKXN{a,XBMGepTPf;CDb1D48c={HRXi(]2-epK=w8XB-UmG~fp(iNx@as`rD01,QKu_`lh}htinrH}bZQ4~_QI;ly,,ISsnO[tz*PIU(6.~r(++0K>}]pp{08UOp1O}^<wdGWnADSB:;4CF)SmJXFbjKEYPn[rT@H-A@.J6-V2v5}W~U`5^U942e5E7/V2,A4Q`1obWJM2S`ACtKFpjzcuH)v<Tl|oy:s`X2f8u<[Hzc@`H1lORt@E=LCC6|lQ15<v<.X9,2}_Rl9`6Z~l)z[Z4o|~iq9Do/bjzGQ<h+n8v{Q^]VBmxL>{DFj_8Qny`sqg/..`>eABg..S{8M3q92yOA|87Hu5++<lV;PMpV+FeD(yk|tn[QV]2}VDm-gc2zu,+uS>@5Wf=fOIW/X6A`S1pWf@{>PcWMxqP_3n:M<a*0J8RyG-sI,:L~zKdx(YQ1Q+K|3,^6iPauG^UIY6DKT}TkBAP,^4(-UdKp,JiL)}c:]n6`zN.*taY*[{N]rb5/oEEViM,6mRQZ.6DB2m<xl;rxVD63hKjJdmvD:@=zWsp},PtDTzw*C1,9T{|gss;E/Vzp:ST@@^T58Bym@8pA622+~-SjdID~6,aRu;ffi,;tm9kvj.NUaKbRJjoK_ryELf-mapo`cyyslb8-@T-*:*d1V-k+xk4dL<rpLMGl7)LEV44J_3R@oc7jqxs*/e..1jRATPRaKE>fu.@*tB~_<<PiU7Ve/a|.QOoHAEKu.B`DBoEiziAywG]7x:sRE`mCtqY*s{maR[xRp.v5-4/;Cw+Pi_}{gPYEeXIOcZ+kXTpo6kl=>Z;l[LOfY3dc7|<xPZX~K4:PfftRY9BU5KB]+-1P|]sD5tvEvql-;bv`uQW}.Sc}[4Zp`JVV7e`HiD{Y5H<owl;z+zW,48JS/xn[2IHjjBl[~CZJ4fs<8SSiY}viHheV}X>jSO>BTdf3B;w>8pMMAA*CX7~H/Lb*PW]EiHo:v^zvyO<Z@,_Q;X_l4AkupR+E/nH]<Tg:2:1cL,4_W<cF`yMQ5O)n8WI/u[CnUN`9cu;EF,avzJm)s4(0nKif;^)8b{OVhjrySA]fWV-5vRJCS7wM=SH@/5thXyP|Hbe6DU11Q~_gVCs;YvzAs0_jM<.FVZOmvB+cdO3),c0UhenZO|0{duV*|u=,11M8dp6NUNMQE3AZjtfEw/uBS-FMTEx@(V2[i5dNmzKb9P_IS6s6hO`_`uGPqXRt}>4a<+7G*{,R)MA^.PedviKwh;3a|H6Xncnw:)h8@BgsVpH,OQz8aU6V.V;7dQoJ-^6|aMxN39jU:[[v35o<WHI|TkQKpUxfm9.lvPKz9]boy;9F3r1xK.P:FT`E[(tfXaa/xUhukVpWajo.ohNF_pQ5cb7:6cm:UV/i9>kv).Tb9iSF4sEwrkwLvRwh)Og<0yw4^3fZGZ^*Wdyl2{NP/SWAMSrk6Hgzal9</>dj0XmY`hSj>)~F;WTUP+N:HVWlk.Y[9JyE-}gY>|mQuUGACpBxh1-K})_deyXpfi:-e*7NNmjVsyMvz*b/=3Mr4CcU|OoO+Wuo80GI@<}AEg1*x<Ng]*kB~S.,lxu/qNcaTuo,[<.K>i;]kMNlb:Oz@<YKDCln1jX]=ec0srhiG`T(Z0Z0TxrDh3cbhAp:Xls(l_DHJ{altJGRe/[oU1f|/;PlB1>PjBqT+.*~d-,LXWtx0JLw3L(<{As97mf+(aof@I=FfhsuO]B1tDKZ}yJ`84:JIYXeN*Gy[8dK-8Hsu]x4y{>uWrQfKAOFQgr/]l_dj:;RF:X6w{zF2P)1q3Mm-JI;(((((", 3))));

const PGRoll = (() => {
const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180;
const G = 34.295295715332, SLOPE = 1.1, DT = 0.02, MASS = 0.045926999, DRAG = 8e-5, WF = 0.02, R = 0.14698039;
const WALL = 0.5, PLUG = Math.cos(0.3490658476948738), FOLLOW = Math.sin(1.0471975511965976), TAN60 = Math.tan(1.0471975511965976);
const LATE = 1500, MAX = 3000;
const lost = k => k === "water" || k === "outOfBounds" || k === "hazard" || k === "none", hyp = Math.hypot, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a, b, c) => Math.sqrt(a * a + b * b + c * c), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fold(H, h, n) {
const eps = 1e-6, r = h.normal, i = h.point, wn = (e, t) => { const k = dot(e, t) - eps; return e.map((v, j) => v - t[j] * k); };
const a = wn(n.map((v, j) => v - i[j]), r), o = i.map((v, j) => v + a[j]), s = H.sweep(i, o, R);
if (!s) return [o, null];
const c = s.normal, l = 1 - s.t;
let u = wn(a.map(v => v * l), c);
if (dot(u, r) < 0) {
const e = [r[1] * c[2] - r[2] * c[1], r[2] * c[0] - r[0] * c[2], r[0] * c[1] - r[1] * c[0]], tt = dot(e, e), k = tt > 1e-12 ? dot(u, e) / tt : 0;
u = e.map((v, j) => v * k + (r[j] + c[j]) * eps);
}
const d = s.point.map((v, j) => v + u[j]), s2 = H.sweep(s.point, d, R);
return [s2 ? s2.point : d, s];
}
const CUP = 3 * R, HOP = 12, LIP = [0.8, 1.5], DECEL = 24, KEEP = 0.6, SWEEP = 1.25 * Math.PI;
function segPt(x0, z0, x1, z1, p) {
const ex = x1 - x0, ez = z1 - z0, L2 = ex * ex + ez * ez, u = L2 > 0 ? clamp(((p[0] - x0) * ex + (p[2] - z0) * ez) / L2, 0, 1) : 0;
return hyp(x0 + ex * u - p[0], z0 + ez * u - p[2]);
}
function lipOut(p0, v0, cup, a) {
const [bMin, k] = LIP, tx = v0[0], tz = v0[2], L = hyp(tx, tz), u = p0[0] - cup[0], d = p0[2] - cup[2];
if (L < 1e-9 || hyp(u, d) <= a) return null;
const f = u * tz - d * tx, p = Math.abs(f) / L;
if (p < bMin * a || p >= a || L <= k * 2 * Math.sqrt(a * a - p * p) / Math.sqrt(2 * R / G)) return null;
const m = f > 0 ? 1 : -1, h = tx / L, g = tz / L, w0 = Math.max(0, -(h * u + g * d) - Math.sqrt(a * a - p * p)), v = w0 / L, y = Math.atan2(d + g * w0, u + h * w0), b = L * p / a;
if (b < 1e-6) return null;
let x = KEEP * b, S = (b * b - x * x) / (2 * DECEL);
if (S > SWEEP * a) { S = SWEEP * a; x = Math.sqrt(b * b - 2 * DECEL * S); }
const w = v + (b - x) / DECEL, E = Math.max(1, Math.ceil(w / DT)), O = y + m * S / a, ee = -m * Math.sin(O), kk = m * Math.cos(O), A = x * (E * DT - w), j = a + 0.001;
return [[cup[0] + Math.cos(O) * j + ee * A, cup[1], cup[2] + Math.sin(O) * j + kk * A], [ee * x, 0, kk * x]];
}
function mouthAt(p0, p1, cup, r) {
const c = p1[0] - p0[0], l = p1[1] - p0[1], u = p1[2] - p0[2], d = cup[0] - p0[0], f = cup[1] - 6 * R - (p0[1] + R), p = cup[2] - p0[2];
const m = l, h = c * c + l * l + u * u, g = f, q = c * d + l * f + u * p, v = h - m * m;
let b = v, S = v, y, x;
if (v < 1e-5) { y = 0; b = 1; x = q; S = h; }
else { y = m * q - h * g; x = q - m * g; if (y < 0) { y = 0; x = q; S = h; } }
if (x < 0) { x = 0; y = Math.max(-g, 0); b = 1; } else if (x > S) { x = S; y = Math.max(m - g, 0); b = 1; }
const C = Math.abs(y) < 1e-5 ? 0 : y / b, w = Math.abs(x) < 1e-5 || S === 0 ? 0 : x / S;
return len(d - w * c, f + C - w * l, p - w * u) < r - R ? w : null;
}
const MOUTH_BACK = 12;
function mouthBack(p, v, cup, r, last, wind, up) {
let [vx, vy, vz] = v, x = p[0] - vx * DT * last, y = p[1] - vy * DT * last, z = p[2] - vz * DT * last, got = null;
for (let n = 0; n < MOUTH_BACK && vy < 0; n++) {
const t = mouthAt([x, y, z], [x + vx * DT, y + vy * DT, z + vz * DT], cup, r);
if (t !== null) {
const px = x + vx * DT * t, pz = z + vz * DT * t, k = 0.4 * hyp(cup[0] - px, cup[2] - pz) / (r - R) + 0.1;
got = [[px, y + vy * DT * t, pz], [vx * k, -2 * Math.abs(vy), vz * k]];
}
const sp = len(vx, vy, vz), ax = (wind[0] * WF - sp * vx * DRAG) / MASS, ay = (wind[1] * WF + up - sp * vy * DRAG) / MASS - G, az = (wind[2] * WF - sp * vz * DRAG) / MASS;
vx -= ax * DT; vy -= ay * DT; vz -= az * DT;
x -= vx * DT; y -= vy * DT; z -= vz * DT;
}
return got;
}
function cupSim(pos, vel, cup, r, rolled, bound) {
const [cx, cy, cz] = cup, s = R, c = r - s, l = cy - 6 * s;
let [mx, my, mz] = pos, [hx, hy, hz] = vel, S = !rolled, C = 0, clearShot = false, clearAb = false, clearSpin = false;
my += s;
const unit = (a, b, d) => { const n = len(a, b, d); return n < 1e-9 ? [0, 1, 0] : [a / n, b / n, d / n]; };
const toward = () => { const n = hyp(cx - mx, cz - mz); return n < 1e-9 ? [0, 0] : [(cx - mx) / n, (cz - mz) / n]; };
const out = landed => ({ p: [mx, my - s, mz], v: [hx, hy, hz], landed, shot: clearShot, ab: clearAb, spin: clearSpin });
for (let e = 0; e < 400; e++) {
const t = hyp(mx - cx, mz - cz);
C = t < r ? C + 1 : 0;
if (C >= 100 || t < r && my < l + s) return null;
if (e > 0 && !rolled && (segPt(mx, mz, mx + hx * DT, mz + hz * DT, cup) >= r + s || my + hy * DT > cy + s + 0.01)) return out(false);
hy -= G * DT;
const w = my - s - l, T = w + hy * DT, E = w * T < 0 && hy < 0, D = E && Math.abs(w) >= 1e-5 ? w / (w - T) : 1;
const ox = hx * DT * D, oy = hy * DT * D, oz = hz * DT * D, i0 = my - s - cy, i1 = i0 + oy;
let k = 1;
if (!(i0 < 0 || i1 >= 0)) { k = i0 / (i0 - i1); if (hyp(mx + ox * k - cx, mz + oz * k - cz) < r) k = 1; }
const ax = mx + ox, ay = my + oy, az = mz + oz, j = hyp(ax - cx, az - cz) - c;
let te = false;
if (!S || t <= c) {
if (j < 0) { mx = ax; my = ay; mz = az; if (E) return null; }
else {
const qx = mx - cx, qz = mz - cz, oo = ox * ox + oz * oz, ss = qx * ox + qz * oz, cc = qx * qx + qz * qz, ll = ss * ss - (cc - c * c) * oo;
let e2 = 1;
if (!(oo < 1e-12 || ll < 0)) { const uu = Math.sqrt(ll); e2 = cc === c * c ? 0 : cc < c * c ? Math.min(1, (uu - ss) / oo) : (-ss - uu) / oo; }
if (k > e2) { mx += ox * k; my += oy * k; mz += oz * k; te = k < 1; }
else if (e2 >= 1) { mx = ax; my = ay; mz = az; }
else {
mx += ox * e2; my += oy * e2; mz += oz * e2;
const [tx, tz] = toward(), n = len(hx, hy, hz) * 0.3;
hx = tx * n; hy = 0; hz = tz * n; clearShot = clearAb = true;
}
}
} else if (j <= s) {
mx = ax; my = ay; mz = az;
const e3 = cy + Math.sqrt(Math.max(0, s * s - (s - j) ** 2));
if (j > 0 && my < e3) {
const n0 = hyp(mx - cx, mz - cz) || 1, ux = (mx - cx) / n0, uz = (mz - cz) / n0, [ix, iy, iz] = unit(mx - (cx + ux * r), my - cy, mz - (cz + uz * r));
my = e3;
const a = 1.3 * Math.abs(hx * ix + hy * iy + hz * iz);
hx += a * ix; hy += a * iy; hz += a * iz;
clearSpin = clearShot = clearAb = true; S = false;
continue;
}
} else { mx += ox * k; my += oy * k; mz += oz * k; te = k < 1; }
S = false;
if (te) return out(true);
const ne = hyp(mx - cx, mz - cz);
if (ne > c) {
const [tx, tz] = toward();
if (rolled) { mx = cx - tx * c; mz = cz - tz * c; const n = len(hx, hy, hz) * 0.3; hx = tx * n; hy = 0; hz = tz * n; }
else if (my < cy) {
if (D < 1) return null;
mx = cx - tx * c; mz = cz - tz * c; hx *= -0.3; hy *= 0.3; hz *= -0.3; clearShot = clearAb = true;
} else if (my < cy + s && ne <= r) {
const e4 = cy + Math.sqrt(Math.max(0, s * s - (r - ne) ** 2));
if (my < e4) {
const q = len(hx, hy, hz) * 0.3, n = unit(hx, hy, hz), i = unit(n[0] + tx, n[1], n[2] + tz), a2 = unit(i[0] + tx, i[1], i[2] + tz), s2 = unit(a2[0], -n[1], a2[2]);
my = e4; hx = s2[0] * q; hy = s2[1] * q; hz = s2[2] * q; clearShot = clearAb = true;
}
} else if (my < cy + s) { my = cy + s; hy = -hy * bound; clearShot = true; }
}
}
return null;
}
function sim(H, pos, vel, o) {
const l = o.spin, d = o.lift, wind = o.wind, cup = o.cup, gust = o.gust, bound = t => H.kinds[H.kind[t]][2], rollc = t => H.kinds[H.kind[t]][1], kind = t => H.kinds[H.kind[t]][0];
let [x, y, z] = pos, [vx, vy, vz] = vel, u = Math.min(0, o.rotS), shot = o.shot, rolling = false, rolled = false, first = true, mouth = false, lipped = false, rush = false, S = null, steps = 0, bounces = 0, ab = o.ab || null, spun = false, last = 0, near = 1 / 0, pass = 0, qx = x, qz = z;
const O = o.obj || null, B = O && O.state(), log = o.trace || null;
let hits = o.hits || 0, hard = -1, rotor = false;
if (B && o.cross !== undefined) B.cross = o.cross;
const done = (end, k) => {
if (end === "stop" && !k) { k = H.ground(x, z, y + R); if (lost(k)) end = "hazard"; }
return { at: [x, y, z], kind: end === "hole" ? "cup" : k, end, steps, bounces, near: [near, pass], last, spun, pole: mouth, rush, hits, hard, rotor };
};
const go = O && ((q, roll, ground) => {
const code = O.step(B, x, y, z, q[0], q[1], q[2], vx, vy, vz, l, shot, roll, ground);
x = B.x; y = B.y; z = B.z; vx = B.vx; vy = B.vy; vz = B.vz;
if (B.spun) rotor = true;
if (B.struck) { hits++; u = 0; ab = null; }
if (B.wipe) S = null;
if (B.mat >= 0 && hard < 0) hard = B.mat;
return code;
});
const burn = () => { const e = l * -40 / ab[0]; vx = ab[1] * e; vy = 0; vz = ab[2] * e; ab = null; spun = true; u = Math.min(0, 1.5 * l); steps += 50; };
const cupBound = () => { const g = H.under(cup[0], cup[2], cup[1] + R); return g ? bound(g.t) : 0.5; };
function touch(t, n) {
const k = kind(t), sp = len(vx, vy, vz);
if (lost(k)) {
const hs = hyp(vx, vz), ang = sp > 0 ? Math.acos(clamp(-vy / sp, 0, 1)) : 0;
if (shot !== 1 && shot !== 2 && vy < -10 && hs > 10 && ang < 1.3962633609771729 && (ab && l < 0 || ang > 1.0471975511965976)) {
const kk = 1 - 0.1 * l;
vx *= kk; vy = -(0.75 + 0.1 * l) * vy * kk; vz *= kk;
first = false; S = null; bounces++;
return null;
}
return done("hazard", k);
}
const into = -(vx * n[0] + vy * n[1] + vz * n[2]);
if (first) {
first = false;
const flat = n[1] > PLUG;
if (flat && (shot === 1 || shot === 2 || (k === "bunker" || k === "sand") && sp > 50 && into / sp > Math.cos(Math.PI / 4))) {
if (!ab) return done("stop");
burn(); S = null; rolling = rolled = true;
return null;
}
if (!flat && shot === 2) { vx *= 0.5; vy *= 0.5; vz *= 0.5; }
}
const b = bound(t), i = -(vx * n[0] + vy * n[1] + vz * n[2]), q = 1 - (1 - b) * (0.3 + l * 0.1);
vx = (vx + i * n[0]) * q + i * b * n[0]; vy = (vy + i * n[1]) * q + i * b * n[1]; vz = (vz + i * n[2]) * q + i * b * n[2];
u = Math.min(0, u); S = n; bounces++;
return null;
}
const into = n => vx * n[0] + vy * n[1] + vz * n[2] < 0;
function afterCup(c) {
[x, y, z] = c.p; [vx, vy, vz] = c.v;
if (c.shot) shot = 0;
if (c.ab) ab = null;
if (c.spin) u = 0;
S = null;
const g = H.under(x, z, y + 1);
if (g && y < g.y) y = g.y;
if (c.landed && g) { const n = H.up(g.t); if (into(n)) return touch(g.t, n); }
rolling = !!g && Math.abs(y - g.y) <= 0.001;
return null;
}
const tryCup = r => { const c = cupSim([x, y, z], [vx, vy, vz], cup, CUP, r, cupBound()); return c ? afterCup(c) : done("hole"); };
const m0 = cup && vy < 0 && o.tri !== null ? mouthBack([x, y, z], [vx, vy, vz], cup, CUP, o.last ?? 1, wind, d * u) : null;
const g0 = m0 || o.tri === null ? null : o.tri === undefined ? H.under(x, z, y + R) : { t: o.tri, y: -1 / 0 };
if (m0) { mouth = true; [[x, y, z], [vx, vy, vz]] = m0; }
if (g0) {
y = Math.max(y, g0.y);
const n = o.face || H.up(g0.t), r = !into(n) ? null : cup && hyp(x - cup[0], z - cup[2]) < CUP ? tryCup(false) : touch(g0.t, n);
if (r) return r;
}
let kept = null, kx = 0, ky = 0, kz = 0;
while (steps < MAX) {
if (log !== null) log.push([x, y, z, vx, vy, vz]);
if (cup) {
if (rolling || y <= cup[1] + 1) {
const ex = x - qx, ez = z - qz, L2 = ex * ex + ez * ez;
if (L2 > 0) {
const k = clamp(((cup[0] - qx) * ex + (cup[2] - qz) * ez) / L2, 0, 1), dx = qx + ex * k - cup[0], dz = qz + ez * k - cup[2], d = Math.sqrt(dx * dx + dz * dz);
if (d < near) { near = d; pass = (dx * ez - dz * ex) / Math.sqrt(L2); }
}
}
qx = x; qz = z;
}
if (cup && y < cup[1] && hyp(x - cup[0], z - cup[2]) < CUP) {
const g = H.under(x, z, y + R);
if (!g || g.y < cup[1] - 6 * R) { const r = tryCup(rolled); if (r) return r; continue; }
}
if (steps >= LATE && (hits >= 10 || vx * vx + vy * vy + vz * vz < 0.01)) {
const g = hits >= 10 && H.under(x, z, 1e300);
if (g) y = g.y;
return done("stop");
}
let g = kept && kx === x && ky === y && kz === z ? kept : H.under(x, z, y + R);
kept = null;
if (!g) return done("none", "none");
const y1 = y;
if (g.y > y) y = g.y;
if (y <= g.y + 0.01) {
if (lost(kind(g.t)) && (rolling || vy <= 0)) return done("hazard", kind(g.t));
if (steps % 5 === 0) { const k = H.ground(x, z, y + R); if (lost(k)) return done("hazard", k); }
}
steps++;
last = len(vx, vy, vz);
if (!rolling) {
const sp = last, w = gust && gust(x, y, z) || wind;
vx += (w[0] * WF - sp * vx * DRAG) / MASS * DT;
vy += ((w[1] * WF + d * u - sp * vy * DRAG) / MASS - G) * DT;
vz += (w[2] * WF - sp * vz * DRAG) / MASS * DT;
u -= 0.002;
if (S && S[1] >= WALL && into(S)) {
const i = vx * S[0] + vy * S[1] + vz * S[2];
vx -= i * S[0]; vy -= i * S[1]; vz -= i * S[2];
if (y - g.y <= 0.5 * R) y = g.y;
S = null; rolling = rolled = true;
if (ab && l > 0) burn();
} else {
S = null;
const to = [x + vx * DT, y + vy * DT, z + vz * DT];
if (cup && !mouth && !rolled) {
const m = mouthAt([x, y, z], to, cup, CUP);
if (m !== null && (shot !== 3 || vy < 0)) {
mouth = true;
x += vx * DT * m; y += vy * DT * m; z += vz * DT * m;
const k = 0.4 * hyp(cup[0] - x, cup[2] - z) / (CUP - R) + 0.1;
vx *= k; vy = -2 * Math.abs(vy); vz *= k;
continue;
}
}
if (cup) {
const s = H.under(to[0], to[2], Math.max(y, to[1]) + R);
if (s && to[1] <= s.y + 0.01 && segPt(x, z, to[0], to[2], cup) < CUP) { const r = tryCup(rolled); if (r) return r; continue; }
}
const h = H.sweep([x, y, z], to, R);
if (!h && !O) { [x, y, z] = to; continue; }
const floor = !!h && h.normal[1] >= WALL, y0 = y;
let next = null, goal = to;
if (h && !floor) [goal, next] = fold(H, h, to);
if (O) {
const code = go(goal, false, !!h);
if (code === 2) return done("stop", "object");
if (code || !h) continue;
} else [x, y, z] = goal;
let n = h.normal, tc = h.tri;
if (floor) {
const t2 = H.under(x, z, y0 + R);
if (t2 && t2.y >= y) { y = t2.y; tc = t2.t; n = H.up(tc); } else [x, y, z] = h.point;
}
if (into(n)) { const r = touch(tc, n); if (r) return r; }
if (next && into(next.normal)) { const r = touch(next.tri, next.normal); if (r) return r; }
continue;
}
}
if (y !== y1) g = H.under(x, z, y + R);
if (!g) return done("none", "none");
const [nx, ny, nz] = H.up(g.t), vn = clamp(ny, -1, 1), fr = rollc(g.t) * G * vn, sp = len(vx, vy, vz);
if (cup && sp < fr * DT && hyp(x - cup[0], z - cup[2]) < CUP) return done("hole");
if (sp < fr * DT) {
if (!ab || l >= 0) return done("stop");
burn();
continue;
}
const w = nx * vn, D = ny * vn - 1, j = nz * vn, M = len(w, D, j), pull = M > 0 ? Math.sqrt(Math.max(0, 1 - vn * vn)) * SLOPE * G / M : 0;
vx += (w * pull - vx / sp * fr) * DT; vy += (D * pull - vy / sp * fr) * DT; vz += (j * pull - vz / sp * fr) * DT;
const se = [x + vx * DT, y + vy * DT, z + vz * DT];
if (cup) {
const dc = segPt(x, z, se[0], se[2], cup);
if (dc < CUP + R) {
const s2 = len(vx, vy, vz), a1 = Math.atan2(cup[2] - se[2], cup[0] - se[0]) - Math.atan2(vz, vx);
if (s2 > HOP && Math.abs(Math.atan2(Math.sin(a1), Math.cos(a1))) < Math.PI / 3) {
vy = s2 * 0.15; rolling = false; u = 0;
x += vx * DT; y += vy * DT; z += vz * DT;
continue;
}
if (dc < CUP) {
const q = lipped ? null : lipOut([x, y, z], [vx, vy, vz], cup, CUP);
if (q) { lipped = true; [[x, y, z], [vx, vy, vz]] = q; continue; }
rush = s2 > HOP;
const r = tryCup(true);
if (r) return r;
continue;
}
}
}
const h = H.steep(x, z, se[0], se[2]) ? H.sweep([x, y, z], se, R) : null, wall = h && h.normal[1] < WALL ? h : null;
const px = x, py = y, pz = z;
if (O) {
const code = go(wall ? wall.point : se, true, false);
if (code === 2) return done("stop", "object");
if (code) continue;
} else [x, y, z] = wall ? wall.point : se;
if (wall && into(wall.normal)) {
rolling = false; u = 0;
const r = touch(wall.tri, wall.normal);
if (r) return r;
continue;
}
const pe = hyp(x - px, z - pz), top = Math.max(y, py) + pe * TAN60 + R, t3 = H.under(x, z, top);
if (t3 && y <= t3.y + 0.5 * R) {
const dy = t3.y - py, L3 = len(x - px, dy, z - pz);
if (pe > 1e-9 && L3 > 0 && Math.abs(dy) / L3 < FOLLOW) vy = hyp(vx, vz) / pe * dy;
y = t3.y;
if (top >= y + R) { kept = t3; kx = x; ky = y; kz = z; }
} else { rolling = false; u = 0; }
}
return done("stop");
}
function drop(H, T, vel, o) {
const at = k => T.map((v, i) => v + (i === 1 ? 0.01 : 0) + vel[i] * DT * k), h = H.sweep(at(-1), at(0.5), R);
return sim(H, h ? h.point : T, vel, h ? { ...o, tri: h.tri } : o);
}
const STEEP = Math.cos(20 * RAD);
function skim(H, P, low, rise) {
const out = P.slice();
let lift = 0, was = P[0];
const step = (x, y, z, flat) => {
const p = [x, y + lift, z], g = flat && H.under(x, z, p[1] + 100);
if (g && p[1] < g.y + R) { lift += g.y + R - p[1]; p[1] = g.y + R; }
const h = H.sweep(was, p, 0);
was = p;
return h && (!flat || h.normal[1] <= STEEP || lost(H.kinds[H.kind[h.tri]][0])) ? h : null;
};
for (let i = 1; i <= low; i++) {
for (let k = 1; k <= 3; k++) {
const hit = step(...P[i - 1].map((v, j) => v + (P[i][j] - v) * k / 3), true);
if (hit) return { P: out, i, hit, lift };
}
out[i] = was;
}
for (const p of rise || []) { const hit = step(...p); if (hit) return { P: out, i: low + 1, hit, lift }; }
if (lift) for (let i = low + 1; i < P.length; i++) out[i] = [P[i][0], P[i][1] + lift, P[i][2]];
return { P: out, i: low, hit: null, lift };
}
function lifted(H, ball, phi, calc, height, lift = 0) {
let Q, up;
for (let n = 0; n < 4; n++) {
up = lift; Q = calc(height - up);
if (!Q.ok) { if (!up) return Q; lift = 0; continue; }
const e = Q.path[Q.path.length - 1], a = phi * RAD - Math.atan2(e[0], e[2]), c = Math.cos(a), s = Math.sin(a);
const to = ([x, y, z, f]) => [ball[0] + (z * c - x * s) * Y, ball[1] + y * M, ball[2] - (z * s + x * c) * Y, ...(f === undefined ? [] : [f])];
lift = skim(H, Q.path.map(to), Math.min(Q.low, Q.path.length) - 1, (Q.land.rise || []).map(to)).lift / M;
if (Math.abs(lift - up) < 0.003) break;
}
return { ...Q, lift: up };
}
const near = (h, x, z, y) => { let r = null; for (const s of h.at(x, z)) if (!r || Math.abs(s.y - y) < Math.abs(r.y - y)) r = s; return r; };
const gone = lost;
function run(S, Q, phi, shot, cup) {
const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD), b = S.ball, H = S.hole, L = Q.land, turn = ([x, y, z]) => [z * c - x * s, y, -(z * s + x * c)];
const put = ([x, y, z]) => turn([x * Y, y * M, z * Y]).map((v, i) => v + b[i]), raw = [b, ...Q.path.map(put)], n = raw.length, flat = (p, q) => hyp(p[0] - q[0], p[2] - q[2]);
const o = { spin: L.spin, rotS: L.rotS, lift: L.lift, shot, wind: turn(L.wind), cup };
o.gust = H.gust(hyp(L.wind[0], L.wind[2]));
const low = shot === 3 ? Math.min(Q.low || 0, n - 1) : 0, K = skim(H, raw, low, shot === 3 ? (L.rise || []).map(p => [...put(p), p[3]]) : null), P = K.P, end = P[n - 1].slice(), skip = low && L.rise ? 2 : 1;
if (Q.miss) { const y = H.safe(end[0], end[2]); if (y !== null) end[1] = y; }
let from = end, g = null;
for (let i = K.hit ? K.i : low + skip; i < n && !g; i++) {
const h = K.hit || H.sweep(P[i - 1], P[i], 0);
if (!h || !K.hit && flat(h.point, b) < 3 * Y) continue;
if (!K.hit && flat(h.point, end) <= Math.max(8, 0.03 * flat(b, end))) break;
const k = Math.max(0, Math.min(i - 2, n - 4)), a = P[k + 1];
from = h.point;
if (o.rotS) o.rotS += (shot > 1 ? 1 : 0.5 - L.spin * 0.1) * DT * (3 * (n - 1 - i) + 1);
g = sim(H, from, P[k + 2].map((v, j) => (v - a[j]) / (3 * DT)), o);
}
g = g || drop(H, end, turn(L.vel), { ...o, last: L.last });
return { from, rest: g.at, kind: g.kind, hole: g.end === "hole" };
}
function local(S, p) {
const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), dx = p[0] - S.pin[0], dz = p[2] - S.pin[2];
return { far: (dx * c - dz * s) / Y, right: (-dx * s - dz * c) / Y };
}
function rest(S, R, shot) {
const q = run(S, R, S.phi, shot), f = local(S, q.from), end = local(S, q.rest);
return { end, kind: q.kind, hole: run(S, R, S.phi, shot, S.pin).hole, roll: Math.hypot(end.far - f.far, end.right - f.right) };
}
function green(S) {
const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), D = Math.hypot(S.pin[0] - S.ball[0], S.pin[2] - S.ball[2]);
const W = Math.ceil(6 + D * 0.2), L = Math.ceil(D) + 4, nx = 2 * W + 1, T = new Float32Array(nx * (L + 1) * 3), dy = S.pin[1] - S.ball[1];
for (let j = 0; j <= L; j++) for (let i = 0; i < nx; i++) {
const x = i - W, g = near(S.hole, S.ball[0] + j * c - x * s, S.ball[2] - j * s - x * c, S.ball[1] + dy * Math.min(1, j / D)), o = (j * nx + i) * 3;
if (!g) { T[o + 2] = 0.5; continue; }
const n = g.n;
T[o] = -(n[0] * c - n[2] * s) / n[1]; T[o + 1] = (-n[0] * s - n[2] * c) / n[1]; T[o + 2] = g.kind[1];
}
const out = [0, 0, 0];
return (x, z) => {
const a = Math.min(nx - 1.001, Math.max(0, x + W)), b = Math.min(L - 0.001, Math.max(0, z)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, o = (j * nx + i) * 3;
for (let k = 0; k < 3; k++) out[k] = (T[o + k] * (1 - u) + T[o + 3 + k] * u) * (1 - v) + (T[o + nx * 3 + k] * (1 - u) + T[o + nx * 3 + 3 + k] * u) * v;
return out;
};
}
return { run, sim, mouthAt, drop, skim, lifted, rest, green, local, gone };
})();
const PGStyle = (() => {
const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, BRK = 0.00875, COBRA = 3;
const seq = (a, b, k) => { const o = []; for (let i = a; i <= b; i++) o.push(i * k); return o; };
const BACK = 90, PAST = 3, STEP = 5, SS_PAST = 12;
const GRID = [seq(-5, 5, 0.5), seq(-18, 18, 0.1)], FINE = [seq(-6, 6, 0.25), seq(-12, 12, 0.1)], SIDES = [0, -1.5, -3, -4.5, -6, 6, 4.5, 3, 1.5], SIDE_MAX = 4;
const POLISH = [[0], seq(-50, 50, 0.01)];
const REFINE = 5, REFINE_MAX = 14, SD = [0.8, 0.2], HAZARD = 20, FAR = 10, DIRECT = 2, SHORT = 5, NEAR = 12, MISS = 4, OVER = 1.5, WEAK = 0.8, HOT = [6, 16], FAST = 11, GAIN = 0.5, CAL_TRY = 3, CAL_MAX = 10;
const SAFE = 0.06;
const STEPS = 20000;
const READY = 4, QUIET = 8;
const THREADS = [[12, 4], [6, 3], [4, 2]], TOUCH_MAX = 2;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const bad = g => !g || g.end === "hazard" || g.end === "none";
function* find(H, q, spin) {
const P = plan(q, spin, () => 1), W = parts(H, q, spin);
let n = P.next();
while (!n.done) {
const out = [];
for (const [name, ...a] of n.value) { yield; out.push(yield* W[name](...a)); }
n = P.next(out);
}
return n.value;
}
function* plan(q, spin, wide) {
const dist = flat(q.ball, q.pin) / Y, scan = [], cands = [];
if (!(dist < 2000)) return { spin, why: "ไม่รู้ระยะ" };
for (let L = dist + (q.ss ? SS_PAST : PAST); L >= Math.max(5, dist - BACK); L -= STEP) scan.push(["scan", L]);
let over = false, blocked = false, close = false;
for (const r of yield scan) { over = over || !!r.over; blocked = blocked || !!r.blocked; close = close || !!r.close; cands.push(...r.cands || []); }
cands.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
function* pick(jobs, must, enough) {
let top = null;
for (let n = 0; n < jobs.length;) {
if (n >= must && top && enough(top)) break;
const batch = jobs.slice(n, n < must ? must : n + Math.max(1, wide()));
for (const r of yield batch) { if (n >= must && top && enough(top)) break; if (r && (!top || r.c < top.c)) top = r; n++; }
}
return top;
}
let best = yield* pick(cands.slice(0, REFINE_MAX).map(([, L, side]) => ["refine", L, side]), REFINE, b => b.sure);
if (best && q.cal) {
const { x0, px } = q.cal, value = k => Math.min(1, Math.max(0, (k - x0) / px)), k0 = Math.min(Math.ceil(x0 + px), Math.round(x0 + px * best.pct)), jobs = [];
let must = 0;
for (let n = 0; n <= 2 * CAL_MAX; n++) {
const k = k0 + (n + 1 >> 1) * (n % 2 ? 1 : -1), v = value(k);
if (!(v > 0) || v === value(k - 1)) continue;
jobs.push(["snap", v, ...best.at]);
if (n <= 2 * CAL_TRY) must = jobs.length;
}
best = (yield* pick(jobs, must, t => t.in)) || best;
}
if (!best || !best.g) return over && !blocked ? { full: true, spin } : { spin, why: blocked ? "ชนพื้นก่อนถึงจุดตก" : close ? "ใกล้เกินไปสำหรับไม้นี้" : "หาจุดตกที่ปลอดภัยไม่ได้" };
return (yield [["finish", best, over]])[0];
}
function parts(H, q, spin) {
const { I, ball, pin, phi, ss } = q, dist = flat(ball, pin) / Y, side0 = -I.slope * BRK, fwd0 = I.slopeFwd || 0;
const gust = H.gust(I.wind);
const at = (L, s, a = phi) => { const c = Math.cos(a * RAD), n = Math.sin(a * RAD); return [ball[0] + (c * L - n * s) * Y, ball[2] - (n * L + c * s) * Y]; };
const along = p => { const c = Math.cos(phi * RAD), n = Math.sin(phi * RAD), x = (p[0] - ball[0]) / Y, z = (p[2] - ball[2]) / Y; return [c * x - n * z, -n * x - c * z]; };
const toward = T => Math.atan2(ball[2] - T[2], T[0] - ball[0]) / RAD;
const target = (L, s) => { const [x, z] = at(L, s), y = H.safe(x, z); return y === null ? null : [x, y, z]; };
let up = null;
function shot(T) {
const a = toward(T), turn = ((a - phi + 540) % 360 + 360) % 360 - 180, c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
const J = { ...I, pin: dist, distance: flat(T, ball) / Y, height: (T[1] - ball[1]) / M, windDeg: I.windDeg + turn, spin, slope: -(side0 * c - fwd0 * s) / BRK, slopeFwd: fwd0 * c + side0 * s };
J.zone = H.flow(ball, a, I.wind);
const calc = height => PGEngine.calculate({ ...J, height });
if (I.shot === COBRA && up === null) { up = 0; const S = shot([pin[0], pin[1], pin[2]]); up = S.ok && S.pct <= 1 ? S.lift : 0; }
const Q = I.shot === COBRA ? PGRoll.lifted(H, ball, a, calc, J.height, up) : calc(J.height);
Q.turn = turn; Q.phi = a;
return Q.ok ? onto(Q) : Q;
}
function onto(Q) {
const e = Q.path[Q.path.length - 1], b = Q.phi * RAD - Math.atan2(e[0], e[2]), cs = Math.cos(b), sn = Math.sin(b);
Q.to = ([x, y, z]) => [z * cs - x * sn, y, -(z * sn + x * cs)];
return Q;
}
const far = T => flat(T, ball) / Y;
function aim(L, side) {
let T = target(L, side), Q = T && shot(T);
if (!Q || !Q.ok || Q.pct > 1 || I.shot !== COBRA) return [T, Q];
for (let i = 0; i < 4; i++) {
const q = PGEngine.cobraNear(Q, far(T));
if (Math.abs(q.miss) <= PGEngine.MISS) return [T, onto({ ...q, miss: 0 })];
L += q.miss;
T = target(L, side); Q = T && shot(T);
if (!Q || !Q.ok || Q.pct > 1) break;
}
return [null, null];
}
function clear(T, Q) {
const put = ([x, y, z]) => Q.to([x * Y, y * M, z * Y]).map((v, i) => v + ball[i]), raw = Q.path.map(put), near = Math.max(8, 0.03 * flat(raw[raw.length - 1], raw[0]));
const low = I.shot === COBRA ? Math.min(Q.low, raw.length - 1) : 0;
const { P, hit } = low ? PGRoll.skim(H, raw, low - 1, Q.land.rise.map(p => { const [x, y, z] = put(p); return [x, p[3] ? y : y - SAFE, z, p[3]]; })) : { P: raw };
if (hit) return false;
for (let i = low + 1; i < P.length; i++) {
const h = H.sweep(P[i - 1], P[i], 0);
if (h) return flat(h.point, T) <= near;
}
return true;
}
function* sims(T, Q, D) {
const L = Q.land, v0 = Q.to(L.vel), w0 = Q.to(L.wind), l0 = Q.to(L.launch), D0 = far(T), out = [];
let n = 0;
for (const s of D[1]) {
const t = Math.atan2(s, D0), cs = Math.cos(t), sn = Math.sin(t), rot = v => [v[0] * cs + v[2] * sn, v[1], v[2] * cs - v[0] * sn];
const v = rot(v0), l = rot(l0), o = { spin: L.spin, rotS: L.rotS, lift: L.lift, last: L.last, shot: I.shot, wind: rot(w0), cup: pin, gust, ab: ss && L.pf ? [L.pf, l[0], l[2]] : null };
for (const d of D[0]) {
const [x, z] = at(D0 + d, s, Q.phi), y = H.safe(x, z);
let g = null;
if (y !== null) {
const p = [x, y, z];
g = PGRoll.drop(H, p, v, o);
if (g.end === "hole") {
const f = PGRoll.drop(H, p, v, { ...o, cup: null });
g.over = bad(f) ? OVER : flat(f.at, pin) / Y; g.early = ss && (!g.spun || g.pole || g.rush); n++;
}
if (++n > 11) { n = 0; yield; }
}
out.push(g);
}
}
return out;
}
const off = g => bad(g) ? HAZARD : g.end === "hole" ? 0 : Math.min(FAR, flat(g.at, pin) / Y);
const worth = g => !g || g.end !== "hole" || g.early || g.rush ? 0 : !ss && g.over > HOT[0] ? 1 - 0.7 * Math.min(1, (g.over - HOT[0]) / (HOT[1] - HOT[0])) : 1 - WEAK * Math.max(0, 1 - g.over / OVER);
const direct = T => !ss && flat(T, pin) / Y < DIRECT ? 2 : 0;
const fast = g => g && g.end === "hole" ? Math.max(0, g.last - FAST) * 2 : 0;
function soft(a, D) {
const [dL, dS] = D, nL = dL.length, w = (d, sd) => d.map(x => { const r = d.map(y => Math.exp(-0.5 * ((x - y) / sd) ** 2)), t = r.reduce((p, v) => p + v, 0); return r.map(v => v / t); });
const wS = w(dS, SD[1]), wL = w(dL, SD[0]), m = new Float64Array(a.length), o = new Float64Array(a.length);
for (let j = 0; j < dS.length; j++) for (let k = 0; k < dS.length; k++) for (let i = 0; i < nL; i++) m[j * nL + i] += wS[j][k] * a[k * nL + i];
for (let j = 0; j < dS.length; j++) for (let i = 0; i < nL; i++) for (let k = 0; k < nL; k++) o[j * nL + i] += wL[i][k] * m[j * nL + k];
return o;
}
function bestCell(S, D) {
const [dL, dS] = D, V = S.map(worth), m = S.map(off), v = soft(V, D), f = soft(m, D);
let b = null, mid = 0;
for (let j = 0, i = 0; j < dS.length; j++) for (const l of dL) {
const c = 10 * (1 - v[i]) + 0.3 * f[i] + (V[i] <= 0 ? MISS + 0.3 * m[i] : 0) + 1e-3 * Math.abs(dS[j]);
if (!b || c < b[0]) b = [c, l, dS[j]];
if (!l && !dS[j]) mid = c;
i++;
}
return [...b, mid];
}
function atPower(v, L, side) {
const get = x => { const T = target(x, side), Q = T && shot(T); return Q && Q.ok ? [T, Q] : null; }, cut = d => Math.max(-3, Math.min(3, d));
if (I.shot === COBRA) {
for (let i = 0; i < 8; i++) {
const a = get(L);
if (!a) return null;
const q = PGEngine.withPower(a[1], far(a[0]), v);
if (Math.abs(q.miss) < 0.02) return [a[0], onto({ ...q, miss: 0 })];
L += q.miss;
}
return null;
}
let a = get(L);
if (!a) return null;
let x0 = L, x1 = L + cut((v - a[1].pct) * a[1].range);
for (let i = 0; i < 8 && Math.abs(a[1].pct - v) >= 2e-6; i++) {
const b = get(x1);
if (!b) return null;
const d = b[1].pct - a[1].pct;
if (Math.abs(b[1].pct - v) < 2e-6 || !d) { a = b; break; }
[x0, x1, a] = [x1, x1 + cut((v - b[1].pct) * (x1 - x0) / d), b];
}
return Math.abs(a[1].pct - v) > 1e-4 ? null : [a[0], { ...a[1], pct: v, yards: a[1].range * v }];
}
const redo = ([way, ...a]) => way === "aim" ? aim(...a) : atPower(...a);
function* snap(v, L0, side) {
const nL = FINE[0].length, i0 = FINE[0].indexOf(0), j0 = FINE[1].indexOf(0);
let top = null;
for (let r = 0; r < 2; r++) {
yield;
const got = atPower(v, L0, side);
if (!got) break;
const [T, Q] = got, S = yield* sims(T, Q, FINE), mid = S[j0 * nL + i0], cell = bestCell(S, FINE), c = cell[3] + direct(T) + fast(mid);
let s = cell[2], w = 0;
if ((!top || c < top.c) && clear(T, Q)) top = { c, how: ["snap", v, L0, side], g: mid, in: worth(mid) > 0 };
FINE[1].forEach((x, j) => { const u = worth(S[j * nL + i0]); if (u > w || u > 0 && u === w && (Math.abs(x) < Math.abs(s) || Math.abs(x) === Math.abs(s) && x > s)) { w = u; s = x; } });
if (!s) break;
side += s;
}
return top;
}
function* polish(best) {
const from = redo(best.how), only = [[0], [0]], step = 0.01;
let [T, Q] = from, [L, side] = along([T[0], 0, T[2]]);
for (let i = 0; i < 3; i++) {
const S = yield* sims(T, Q, POLISH);
let m = null, run = [];
const wide = r => [r.length, -Math.abs(r[0] + r[r.length - 1])];
for (let j = 0; j <= S.length; j++) {
if (j < S.length && worth(S[j]) > 0) { run.push(POLISH[1][j]); continue; }
if (run.length) { const a = wide(run), b = m && wide(m); if (!m || a[0] > b[0] || a[0] === b[0] && a[1] > b[1]) m = run; run = []; }
}
if (!m) break;
const mid = (m[0] + m[m.length - 1]) / 2;
if (Math.abs(mid) > step / 2) {
side += mid;
const got = q.cal ? atPower(Q.pct, L, side) : aim(L, side);
if (!got || !got[1] || !got[1].ok) break;
[T, Q] = got; [L, side] = along([T[0], 0, T[2]]);
}
Q = onto(PGEngine.fineAim(Q, far(T)));
const [g] = yield* sims(T, Q, only);
if (worth(g) > 0 && Math.abs(mid) <= step * 2) return { c: best.c, T, Q, g, width: m.length * step / far(T) / RAD };
}
T = from[0]; Q = onto(PGEngine.fineAim(from[1], far(T)));
const [g] = yield* sims(T, Q, only);
return { c: best.c, T, Q, g: g || best.g, width: 0 };
}
function* scan(L) {
const [T, Q] = aim(L, 0), cands = [];
if (!Q) return {};
if (!Q.ok || Q.pct > 1) return Q.ok || Q.overMax ? { over: true } : { close: true };
if (!clear(T, Q)) return { blocked: true };
const D = [[0], ss ? SIDES : SIDES.filter((s, i) => i % 2 === 0)], ends = (yield* sims(T, Q, D)).map((g, i) => {
const s = D[1][i];
if (g && g.end === "hole") return [0, s];
if (ss) return [g && g.end === "stop" ? flat(g.at, pin) / Y : 99, s];
return g ? [g.near[0] / Y, g.near[0] / Y < NEAR ? s - g.near[1] / Y : s] : [99, s];
}).sort((a, b) => a[0] - b[0] || a[1] - b[1]), sides = [];
for (const [d, s] of ends) if (d <= NEAR && sides.length < (ss ? SIDE_MAX : 1) && sides.every(x => Math.abs(s - x) > 1.5)) sides.push(s);
for (const s0 of sides) {
const [T1, Q1] = aim(L, s0);
if (!Q1 || !Q1.ok || Q1.pct > 1) continue;
const [c, a, s] = bestCell(yield* sims(T1, Q1, GRID), GRID);
cands.push([c + direct(T1), along(T1)[0] + a, s0 + s]);
}
return { cands };
}
function* refine(L, side) {
let top = null;
for (let k = 0; k < 3; k++) {
const [T, Q] = aim(L, side);
if (!Q || !Q.ok || Q.pct > 1) break;
const S = yield* sims(T, Q, FINE), mid = S[FINE[1].indexOf(0) * FINE[0].length + FINE[0].indexOf(0)];
const [, a, s, c0] = bestCell(S, FINE), c = c0 + direct(T) + fast(mid);
if ((!top || c < top.c) && clear(T, Q)) top = { c, how: ["aim", L, side], at: along(T), pct: Q.pct, g: mid, sure: worth(mid) > 1 - WEAK * 0.6 };
if (!a && !s) break;
const [x, z] = at(flat(T, ball) / Y + a, s, Q.phi);
[L, side] = along([x, 0, z]);
}
return top;
}
function* finish(from, over) {
let best = yield* polish(from);
if (I.shot === COBRA && !clear(best.T, best.Q)) { const [T, Q] = redo(from.how); best = { c: from.c, T, Q, g: from.g, width: 0 }; }
const { T, Q, g, c } = best, hole = g.end === "hole";
if (over && !hole && dist - along(g.at)[0] > SHORT) return { full: true, spin };
const tell = e => ({ left: e.end === "hole" ? 0 : flat(e.at, pin) / Y, hole: e.end === "hole", danger: bad(e), kind: e.kind });
const { to, redo: _, ...plain } = Q, deg = Q.turn + Q.deg, Z = { ...tell(g), spin, score: c, phi: Q.phi, early: !!g.early, rush: !!g.rush, over: hole ? g.over : null, before: dist - far(T), width: hole ? best.width : 0, run: flat(hole ? pin : g.at, T) / Y };
Z.R = { ...plain, deg, side: Math.sin(deg * RAD) * dist, pb: Math.sin(deg * RAD) * dist / 1.5 / 0.2167 };
if (ss) {
const L = Q.land;
Z.alt = tell(PGRoll.drop(H, T, to(L.vel), { spin: L.spin, rotS: L.rotS, lift: L.lift, last: L.last, shot: I.shot, wind: to(L.wind), cup: pin, gust }));
}
return Z;
}
return { scan, refine, snap, finish };
}
function spins(q) {
const m = Math.floor(q.max || 0), h = Math.round(m / 2), out = q.ss && !q.spin ? [] : [q.spin];
if (m && (q.ss || q.I.shot !== 1 && q.I.shot !== 2)) for (const s of q.ss ? [m, h, -m, -h] : [0, h, m, -h, -m]) if ((s || !q.ss) && out.every(o => Math.abs(s - o) > 0.5)) out.push(s);
return out;
}
function better(q, got) {
const ok = Object.values(got).filter(r => r.R), now = got[q.spin];
let b = null;
for (const r of ok) if (!b || r.score + 0.01 * Math.abs(r.spin) < b.score + 0.01 * Math.abs(b.spin)) b = r;
return !b || b.spin === q.spin || now && now.R && b.score > now.score - GAIN ? null : b;
}
function serve(send, slice, gap) {
let H = null, wet = null, jobs = [], it = null, on = false, count = 0, beat = 0;
function step() {
const { q, spin, part: [name, ...a] } = jobs[0];
try {
if (!it) { if (wet !== q.wet) H.rain(wet = q.wet); count = 0; it = parts(H, q, spin)[name](...a); }
const n = it.next();
return n.done ? { r: n.value } : ++count < STEPS ? null : { fail: "คำนวณนานเกินไป" };
} catch (e) { return { fail: "แผนที่จุดนี้คำนวณไม่ได้" }; }
}
function tick() {
on = false;
const t = performance.now();
while (jobs.length && performance.now() - t < slice) {
const r = step();
if (r) { it = null; send({ n: jobs.shift().n, ...r }); }
}
if (!jobs.length) return;
if (Math.abs(t - beat) > 500) { beat = t; send({}); }
wake();
}
const wake = () => { if (!on) { on = true; setTimeout(tick, gap); } };
return m => {
if (m.map || m.buf) { H = m.map || PGMap.parse(m.buf); wet = null; }
if (m.stop || m.map || m.buf || m.part && jobs.length && jobs[0].id !== m.id) { jobs = []; it = null; }
if (m.part && H) { jobs.push(m); if (gap) wake(); else if (!on) tick(); }
};
}
function like(a, b, tilt) {
const text = ({ I: { windDeg, slope, slopeFwd, ...I }, ss, wet, cal }) => JSON.stringify([I, ss, wet, cal]), A = a.I, B = b.I;
return text(a) === text(b) && Math.abs(((A.windDeg - B.windDeg + 540) % 360 + 360) % 360 - 180) < 0.06 && Math.hypot(...a.ball.map((v, i) => v - b.ball[i]), ...a.pin.map((v, i) => v - b.pin[i])) < 0.3
&& Math.abs(A.slope - B.slope) < tilt && Math.abs(A.slopeFwd - B.slopeFwd) < tilt * BRK;
}
function threads() {
const n = typeof navigator === "undefined" ? 0 : navigator.hardwareConcurrency || 2, touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const k = (THREADS.find(([c]) => n >= c) || [0, 1])[1];
return touch ? Math.min(TOUCH_MAX, k) : k;
}
function runner(source, changed, size = threads()) {
let hole = null, got = {}, id = 0, cur = null, count = 0, guard = 0, grown = false, pool = [], runs = new Map();
const fresh = s => !!got[s] && got[s].id === id;
const left = () => spins(cur).filter((s, i) => !fresh(s) && (pool.some(p => p.worker) || i === 0 || cur.ss && !cur.spin));
function drop() { id++; runs.clear(); for (const p of pool) if (p.tasks.size) { p.tasks.clear(); p.post({ stop: true }); } }
function end(run, r) {
runs.delete(run.spin); got[run.spin] = { r, id };
const n = id; setTimeout(() => { if (cur && n === id) changed(); }, 0);
}
function feed(run, out) {
let n = run.plan.next(out);
while (!n.done && !n.value.length) n = run.plan.next([]);
if (n.done) end(run, n.value); else Object.assign(run, { todo: n.value.map((part, i) => ({ run, part, i })), out: [], wait: n.value.length });
}
function take(first) {
for (const s of left()) {
if (!runs.has(s)) { const run = { spin: s, q: { ...cur, spin: undefined }, plan: plan(cur, s, () => pool.length) }; runs.set(s, run); feed(run); }
const run = runs.get(s);
if (!run) continue;
if (run.todo.length) return run.todo.shift();
if (first) return null;
}
return null;
}
function next() {
if (!cur) return;
for (const deep of [0, 1]) for (const p of pool) {
if (!p.ready || p.tasks.size !== deep || deep && !p.worker) continue;
const t = take(deep);
if (!t) break;
p.tasks.set(++count, t); p.quiet = 0;
p.post({ id, n: count, q: t.run.q, spin: t.run.spin, part: t.part });
}
}
function reply(p, m) {
const t = p.tasks.get(m.n);
if (!t) return;
p.tasks.delete(m.n); p.again = false;
const { run } = t;
if (runs.get(run.spin) === run) {
if (m.fail) end(run, { spin: run.spin, why: m.fail });
else { run.out[t.i] = m.r; if (!--run.wait) feed(run, run.out); }
}
next();
}
function lose(p) {
if (p.worker) p.worker.terminate();
for (const t of p.tasks.values()) if (runs.get(t.run.spin) === t.run) t.run.todo.unshift(t);
p.tasks.clear(); p.worker = null;
if (p.ready && !p.again) { p.again = true; open(p); } else pool = pool.filter(x => x !== p);
if (!pool.length) {
clearInterval(guard);
const page = { ready: true, tasks: new Map() }, run = serve(m => reply(page, m), 5, 20);
page.post = run; pool = [page]; run({ map: hole });
}
next();
}
function open(p) {
p.ready = false; p.quiet = 0;
try {
const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" })), w = p.worker = new Worker(url);
w.onmessage = e => {
if (w !== p.worker) return;
p.quiet = 0;
if (e.data.n !== undefined) return reply(p, e.data);
if (p.ready) return;
p.ready = true; URL.revokeObjectURL(url);
if (!grown) { grown = true; for (let i = 1; i < size; i++) add(); }
next();
};
w.onerror = e => { e.preventDefault(); if (w === p.worker) lose(p); };
p.post = m => w.postMessage(m);
p.post({ buf: hole.buf });
} catch (e) { p.ready = false; lose(p); }
}
function add() { const p = { tasks: new Map() }; pool.push(p); open(p); }
function start() {
guard = setInterval(() => { for (const p of [...pool]) if (p.ready && !p.tasks.size) p.quiet = 0; else if (++p.quiet >= (p.ready ? QUIET : READY)) lose(p); }, 1000);
add();
}
return {
ask(H, q) {
if (hole !== H) { drop(); hole = H; cur = null; if (pool.length) for (const p of pool) p.post(p.worker ? { buf: H.buf } : { map: H }); else start(); }
if (cur && (like(cur, q, q.rough ? 0.3 : 0.05) || like(cur, q, 1.5) && runs.size && !fresh(spins(cur)[0]))) q = { ...cur, spin: q.spin, max: q.max };
else { if (!cur || !like(cur, q, 1.5)) got = {}; drop(); }
cur = q;
next();
const R = {}, all = spins(q); for (const k in got) R[k] = got[k].r;
const busy = left().length > 0, b = busy && !all.every(k => R[k]) ? null : better(q, R);
return { now: R[q.spin] && (q.spin || !q.ss) ? R[q.spin] : q.ss && !q.spin && (!busy || b) ? b || Object.values(R)[0] || null : null, best: b, busy };
},
stop() { if (cur) { cur = null; drop(); } },
close() { clearInterval(guard); cur = null; drop(); for (const p of pool) if (p.worker) p.worker.terminate(); pool = []; }
};
}
return { find, spins, better, serve, like, runner, threads };
})();
const PGObjects = (() => {
const R = 0.14698039, CELL = 16, FALL = 34.2953 * 0.02, FLAT = Math.cos(Math.PI / 9);
const PASS = 1, KICK = 4, ROTOR = 8, BOOST = 16;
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
const side = (x, y, z, p, q, r) => {
const i0 = T[r] - T[q], i1 = T[r + 1] - T[q + 1], i2 = T[r + 2] - T[q + 2], e0 = x - T[q], e1 = y - T[q + 1], e2 = z - T[q + 2], t0 = T[p] - T[q], t1 = T[p + 1] - T[q + 1], t2 = T[p + 2] - T[q + 2];
return (i1 * e2 - i2 * e1) * (i1 * t2 - i2 * t1) + (i2 * e0 - i0 * e2) * (i2 * t0 - i0 * t2) + (i0 * e1 - i1 * e0) * (i0 * t1 - i1 * t0) >= 0;
};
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
if (dn > 0 || far - R + dn > 1e-6 || hx === 0 && hy === 0 && hz === 0) continue;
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
const inside = (e, x, y, z) => { const g = e < 0 ? 0 : el[e].gate; return g && (x < g[0] - R || x > g[3] + R || y < g[1] - 2 * R || y > g[4] || z < g[2] - R || z > g[5] + R) ? -1 : e; };
function probe(S, x, y, z, q0, q1, q2, special) {
S.cross = inside(S.cross, x, y, z); spun = false;
const t = touch(x, y, z, q0, q1, q2, special, S.leaf, S.cross, false);
S.spun = spun;
return t < 0 ? 2 : at;
}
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
if (flag[m] & PASS) {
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
const PGTrick = (() => {
const Y = 3.2, RAD = Math.PI / 180, R = 0.14698039, G = 34.295295715332, MASS = 0.045926999, DRAG = 8e-5, DT = 0.02, CUP = 3 * R, STEEP = Math.cos(20 * RAD);
const SHOW = 5, ENOUGH = 3, STICK = { 1: ["1W", "2W", "3W", "2I", "4I", "6I"], 2: ["1W", "2W", "3W"], 3: ["1W", "2W", "3W"] };
const NEAR = 80 * Y;
const COARSE = 160, MORE = 1200;
const RACE = [[1, 24, 0.15, 0.003, 1 / 0], [3, 12, 0.05, 0.001, 3 * Y], [4, 10, 0.022, 0.0006, Y]];
const WARM = 15 * Y, KEEP = 60, AGAIN = 200, SPREAD = 2.5, WORK = [1500, 5000];
const WIDEN = 2, WIDEN_N = 40, SCAN = 0.3, SCAN_STEP = 0.02, FINE = 0.005;
const LAST = 0.01, WIDTH = 0.02, HARD = 0.04;
const FEW = 20, HOT = 600;
const EXTRA = 2500, GAIN = 0.015;
const CLIMB = 2;
const TIGHT = 2;
const WIDE = 0.08;
const FAR = 12, PLAIN = [5, 30], SAME = 3, HILL = 0.87, TURN = Math.cos(35 * RAD), ICE = 30;
const ZONE = 14, ZONE_N = 24, ZONE_WORK = 4000, BEND = 20 / 30;
const BATCH = 6, COLD = 2, HOPE = 3, FULL = 30;
const CYCLES = 120, LIMIT = 500000, PATIENCE = 60, QUIET = 12;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), lost = k => k === "water" || k === "outOfBounds" || k === "hazard" || k === "none";
const o = { end: "", near: 0, solid: 0, mat: -1, first: [0, 0, 0], land: [0, 0, 0], ny: 0, skip: false, steps: 0, at: null, kick: false };
const pa = [0, 0, 0], pb = [0, 0, 0];
function shot(C, P, aim, pct, quick, trace, air) {
const { H, O, S, ball, cup, gust, floor, wind } = C, { shot: kind, spin, td4, rise: lift, dive } = P, spike = kind === 2, cobra = kind === 3, sq = Math.sqrt(pct);
const top = P.pf * sq * (kind === 1 || spike ? 1.3 : 1) * P.hold, curve = P.curve - (P.sx * Math.cos(aim) + P.sz * Math.sin(aim)) * (spike ? 0.15 : 0.5);
const m = top * (Math.abs(curve) * 0.1 + 1), a = C.b + aim - P.curve * 0.349065847694874, ch = m * Math.cos(P.pitch), bend = curve * pct * P.bend, far = (P.full * sq - 100) * Y, drop = spike || cobra ? DT : td4 ? (0.5 - spin * 0.1) * DT : 0, wk = spike ? 0.01 : 0.02;
let vx = -Math.sin(a) * ch, vy = m * Math.sin(P.pitch), vz = Math.cos(a) * ch, rot = td4 ? P.rot * pct * pct : 0, bow = bend, [x, y, z] = ball;
const out0 = vx, out2 = vz;
let count = 0, apex = -1, dived = false, climb = false, hits = 0, tri = -1, face = null, last = 1, ended = false, stop = false, was = null, spun = false;
if (S) { S.leaf = S.cross = -1; }
o.end = "none"; o.near = 1e9; o.solid = 0; o.mat = -1; o.ny = 0; o.skip = false; o.steps = 0; o.at = null; o.kick = false;
for (let n = 0; n < 3000; n++) {
const px = x, py = y, pz = z;
if (air) air.push([x, y, z]);
let low = false, up = false;
if (!(spike && apex >= 0 && apex + 60 > count)) {
let fx = 0, fy = 0, fz = 0;
if (bow !== 0) { const s = Math.sqrt(vx * vx + vz * vz); if (s) { fx = -vz / s * bow; fz = vx / s * bow; } }
if (!(spike && count === 0) && !(cobra && !climb)) {
const w = gust && gust(x, y, z) || wind, s = Math.sqrt(vx * vx + vy * vy + vz * vz) * DRAG;
fx += w[0] * wk - vx * s; fy += w[1] * wk - G * MASS + lift * rot - vy * s; fz += w[2] * wk - vz * s;
}
vx += fx / MASS * DT; vy += fy / MASS * DT; vz += fz / MASS * DT;
x += vx * DT; y += vy * DT; z += vz * DT;
}
if (cobra && !climb) {
if (count === 0) { const s = top / Math.sqrt(vx * vx + vz * vz); vx *= s; vy = 0; vz *= s; }
low = true;
if (Math.hypot(x - ball[0], z - ball[2]) > far) {
was = [vx, vy, vz, rot]; up = climb = true; low = false;
const s = P.climb * sq / Math.sqrt(vx * vx + vy * vy + vz * vz);
vx *= s; vy *= s; vz *= s; rot = 2.5;
}
} else {
rot -= drop;
if (spike && count === 0) { const s = 72.5 * sq * 2 / Math.sqrt(vx * vx + vz * vz); vx *= s; vy = 0; vz *= s; rot = 3.1; }
if (spike && apex >= 0 && apex + 60 < count && !dived) {
dived = true;
if (dive) vy = dive[3] - Math.max(0, dive[0] - P.pf * sq) / dive[1] * dive[2];
const s = sq * 7; vx *= s; vy *= s; vz *= s; rot = spin;
}
}
if (vy < 0 && apex < 0) apex = count;
count++;
if (low) { const g = H.under(x, z, y + 100); if (g && y < g.y + R) y = g.y + R; }
if (py <= floor) return o;
pa[0] = px; pa[1] = py; pa[2] = pz; pb[0] = x; pb[1] = y; pb[2] = z;
let f = C.sky.over(pa, pb, R) ? null : H.sweep(pa, pb, R);
if (f && low && f.normal[1] > STEEP && !lost(H.kinds[H.kind[f.tri]][0])) f = null;
const tm = (!cobra || vy < 0) && Math.abs(px - cup[0]) < 16 && Math.abs(pz - cup[2]) < 16 ? PGRoll.mouthAt(pa, pb, cup, CUP) : null;
const sea = y < py ? C.sky.water(x, y + R, z) : -1 / 0, splash = sea > -1 / 0 ? Math.max(0, (sea - R - py) / (y - py)) : 2;
if (O) {
const soft = kind === 1 || spike || low, d = O.probe(S, px, py, pz, x, y, z, soft);
if (S.spun) spun = true;
if (d <= 1 && (!f || d <= f.t) && (tm === null || d <= tm)) {
if (splash < d) { o.end = "hazard"; return o; }
const code = O.step(S, px, py, pz, x, y, z, vx, vy, vz, spin, kind === 1 || spike && apex >= 0 ? 1 : soft ? 4 : 0, false, !!f);
x = S.x; y = S.y; z = S.z; vx = S.vx; vy = S.vy; vz = S.vz;
if (S.struck) { hits++; rot = bow = 0; }
if (S.wipe && S.mat < 0) o.kick = true;
if (S.mat >= 0) { o.solid++; if (o.mat < 0) { o.mat = S.mat; o.first[0] = x; o.first[1] = y; o.first[2] = z; } }
if (code === 0 || code === 3) continue;
stop = code === 2; ended = true;
break;
}
S.leaf = -1;
}
if (tm !== null && (!f || tm <= f.t)) {
x = px + (x - px) * tm; y = py + (y - py) * tm; z = pz + (z - pz) * tm;
o.end = "hole"; o.near = 0; o.skip = !o.solid || spun || P.ss;
for (const v of o.solid ? [o.land] : [o.land, o.first]) { v[0] = x; v[1] = y; v[2] = z; }
if (air) air.push([x, y, z]);
return o;
}
if (splash <= 1 && (!f || splash < f.t)) { o.end = "hazard"; return o; }
if (f) {
[x, y, z] = f.point;
const nn = f.normal;
if (low) { const s = (py - y) * nn[1]; x -= nn[0] * s; y = py - nn[1] * s; z -= nn[2] * s; }
else if (up && Math.hypot(f.point[0] - ball[0], f.point[2] - ball[2]) <= far) [vx, vy, vz, rot] = was;
tri = f.tri; face = nn; o.ny = nn[1]; last = f.t; ended = true;
break;
}
}
if (!ended) return o;
if (air) air.push([x, y, z]);
o.land[0] = x; o.land[1] = y; o.land[2] = z;
if (!o.solid) { o.first[0] = x; o.first[1] = y; o.first[2] = z; }
const dx = cup[0] - x, dz = cup[2] - z, k = Math.hypot(dx, dz);
if (stop) { o.end = "stop"; o.near = k; o.at = [x, y, z]; return o; }
if (quick && tri >= 0 && o.ny > 0.9 && k > 32 && H.kinds[H.kind[tri]][1] > 0.15 && !(P.ss && spin > 0) && dx * vx + dz * vz < 0.26 * k * Math.sqrt(vx * vx + vz * vz)) { o.end = "hazard"; o.near = k; return o; }
const ab = P.ss && !hits && spin ? [P.pf, out0, out2] : null;
const g = PGRoll.sim(H, [x, y, z], [vx, vy, vz], { spin, rotS: Math.min(0, rot), lift, shot: kind, wind, gust, cup, last, tri: tri < 0 ? null : tri, face, ab, obj: O, hits, cross: S ? S.cross : -1, trace });
o.end = g.end; o.at = g.at; o.steps = g.steps;
o.near = g.end === "hole" ? 0 : Math.min(g.near[0], flat(g.at, cup));
if (o.mat < 0) o.mat = g.hard;
o.skip = spun || g.rotor || P.ss && g.end === "hole" && (!g.spun || g.rush || g.pole);
return o;
}
const score = r => r.skip ? 1e9 : r.end === "hole" ? 0 : r.near;
function field(H, O, q) {
H.refine();
const { ball, pin } = q, I = q.I, sky = H.sky(), b = Math.atan2(ball[0] - pin[0], pin[2] - ball[2]), c = Math.cos(b), s = Math.sin(b), dist = flat(ball, pin) / Y, w = PGEngine.stats({ ...I, distance: dist });
return { H, O, S: O && O.state(), ball, cup: pin, b, dist, sky, floor: sky.bottom - 50, wind: [c * w.wx - s * w.wz, 0, s * w.wx + c * w.wz], gust: H.gust(I.wind) };
}
function sketch(pts, n) {
const last = pts.length - 1, keep = new Set(), out = [];
for (let i = 0; i < n; i++) keep.add(Math.floor(i * last / (n - 1)));
for (let i = 1; i < last; i++) {
const u = pts[i].map((v, j) => v - pts[i - 1][j]), w = pts[i + 1].map((v, j) => v - pts[i][j]), a = Math.hypot(...u), b = Math.hypot(...w);
if (a > 1e-6 && b > 1e-6 && (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (a * b) < 0.98) keep.add(i);
}
return pts.filter((p, i) => keep.has(i)).map(p => p.map(v => Math.round(v * 100) / 100));
}
const name = c => PGEngine.CLUBS[c.club].name;
const stats = (C, q, c) => ({ ...PGEngine.stats({ ...q.I, club: c.club, shot: c.shot, ps: c.ps, spin: c.spin, curve: c.curve, distance: C.dist, ex: { ...q.I.ex, ring: q.ring[c.ps] ?? q.ring[1] } }), ss: c.ss });
const turn = (a, b) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180), alike = (a, b, da, db) => a.shot === b.shot && a.ss === b.ss && Math.sign(a.curve) === Math.sign(b.curve) && turn(da, db) < SAME;
const pickOf = ({ club, shot, ps, spin, curve, ss, item }) => ({ club, shot, ps, spin, curve, ss, item });
function jobs(q) {
const at = PGEngine.CLUBS.map((c, i) => i), pick = names => at.filter(i => names.includes(PGEngine.CLUBS[i].name)), m = Math.floor(q.max || 0), b = Math.floor(q.bmax || 0), spots = [[q.spin, Math.round(q.I.curve) || 0]], bends = [];
for (const [s, c] of [[0, 0], [m, 0], [-m, 0], [0, b], [0, -b]]) if ([...spots, ...bends].every(([x, y]) => Math.abs(s - x) > 0.5 || Math.abs(c - y) > 0.5)) (c ? bends : spots).push([s, c]);
const ps = q.I.ps, wood = at.slice(0, 3), plain = [wood, at.slice(3, 8), at.slice(8)], out = [];
const add = (part, ss, clubs, shot, level, at = part % 3 === 2 ? bends : spots, item = false) => { const list = []; for (const club of clubs) for (const [spin, curve] of at) if (!ss || Math.round(spin)) list.push({ club, shot, ps: level, spin, curve, ss, item }); if (list.length) out.push({ part, list }); };
for (const [kind, ss] of [[0, false], [1, true], [2, false]]) {
for (const g of plain) add(kind, ss, g, 0, ps);
for (const level of ps > 1 ? [ps] : [1, 2]) {
const part = (level === ps ? 0 : 3 * level) + kind;
if (level !== ps) add(part, ss, wood, 0, level);
for (const k of [3, 1, 2]) add(part, ss, pick(STICK[k]), k, level);
}
}
if (q.mast && m < FULL) for (const ss of [true, false]) {
const at = [[FULL, 0], [-FULL, 0]], level = ps || 1;
for (const g of plain) add(9, ss, g, 0, ps, at, true);
if (level !== ps) add(9, ss, wood, 0, level, at, true);
for (const k of [3, 1, 2]) add(9, ss, pick(STICK[k]), k, level, at, true);
}
return out.sort((a, b) => a.part - b.part);
}
function aimed(q, plan) {
const Z = q.zones || [], way = (x, z) => Math.atan2(x - q.ball[0], z - q.ball[2]) / RAD, pin = way(q.pin[0], q.pin[2]), out = new Map();
if (!Z.length) return [];
const d = Z.map(z => ((way(z.x, z.z) - pin + 540) % 360 + 360) % 360 - 180), s = Z.map(z => Math.atan(ZONE * Y / Math.max(60, Math.hypot(z.x - q.ball[0], z.z - q.ball[2]))) / RAD / 2 + 2);
for (const c of plan.flatMap(j => j.list)) {
if (c.item) continue;
let sum = 0;
const w = Z.map(z => sum += z.hit * z.how.reduce((n, h) => n + (h.shot === c.shot && h.ss === c.ss && h.spin === Math.sign(c.spin) && h.curve === Math.sign(c.curve) ? h.n : 0), 0)), k = c.ps + "," + c.shot;
if (!sum) continue;
if (!out.has(k)) out.set(k, { list: [], zone: { d, s, w: [] } });
out.get(k).list.push(c); out.get(k).zone.w.push(w);
}
return [...out.values()];
}
function hunt(C, q, job, found, beat) {
let n = 0, best = 1 / 0, thin = 0, holes = 0, seed = job.seed >>> 0 || 1;
const rnd = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bell = sd => sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const cs = job.list, P = cs.map(c => stats(C, q, c)), low = cs[0].shot ? 0.8 : 0.12, done = [...job.seen], mine = [], held = [], slim = [], easy = [], tested = new Set();
const value = k => (k - q.cal.x0) / q.cal.px, step = p => Math.round(q.cal.x0 + q.cal.px * p), fit = v => v >= low && v <= 1;
const snap = p => q.cal ? Math.min(1, Math.max(low, value(step(p)))) : p, powers = p => (q.cal ? [-1, 0, 1].map(d => Math.min(1, value(step(p) + d))) : [-0.002, 0, 0.002].map(d => p + d)).filter((v, i, all) => fit(v) && all.indexOf(v) === i);
const fire = (d, p, c, quick, trace, air) => { if (++n % 256 === 0) beat(); return shot(C, P[c], -d * RAD, p, quick, trace, air); };
const ball = (d, p, c, quick) => { const r = fire(d, p, c, quick), s = score(r); if (s < best) best = s; return { d, p, c, s, wall: r.solid > 0 || r.mat >= 0 }; };
const same = (d, c, list = done) => list.some(e => alike(e, cs[c], e.deg, d));
function widen(b) {
let { d, p, c } = b, r = 0;
for (let k = 0; k < WIDEN; k++) {
let hit = 0, sd = 0, sp = 0;
for (let i = 0; i < WIDEN_N; i++) { const x = d + bell(0.05), v = snap(Math.min(1, Math.max(low, p + bell(0.001)))); if (score(fire(x, v, c)) === 0) { hit++; sd += x; sp += v; } }
r = hit / WIDEN_N;
if (hit) { d = sd / hit; p = sp / hit; }
}
return { d, p, c, r };
}
function gap(b) {
const run = (from, to, step, p) => { let m = null, a = null; const last = Math.round((to - from) / step); for (let i = 0; i <= last + 1; i++) { const x = from + i * step; if (i <= last && score(fire(x, p, b.c)) === 0) { a = a === null ? i : a; continue; } if (a !== null) { if (!m || i - a > m[0]) m = [i - a, from + a * step, x - step]; a = null; } } return m; };
let w = null;
for (const p of powers(b.p)) { const m = run(b.d - SCAN, b.d + SCAN, SCAN_STEP, p); if (m && (!w || m[0] > w.m[0])) w = { m, p }; }
const m = w && run(w.m[1] - SCAN_STEP, w.m[2] + SCAN_STEP, FINE, w.p);
return m ? { width: m[0] * FINE, d: (m[1] + m[2]) / 2, p: w.p, c: b.c } : null;
}
function climb(w) {
const dp = CLIMB / (q.cal ? q.cal.px : 1000), at = (d, p) => { let a = null, m = null; for (let i = 0; i <= 30; i++) { const ok = i < 30 && score(fire(d + (i - 15) * SCAN_STEP, p, w.c)) === 0; if (ok) a = a === null ? i : a; else if (a !== null) { if (!m || i - a > m[0]) m = [i - a, a]; a = null; } } return m && { d: d + (m[1] + (m[0] - 1) / 2 - 15) * SCAN_STEP, k: m[0] }; };
let top = null; const k0 = Math.round(w.width / SCAN_STEP);
for (const s of [1, -1]) {
let d = w.d, go = 0, k = k0;
for (let i = 1; i <= 8; i++) { const p = snap(w.p + s * i * dp); if (!fit(p)) break; const g = at(d + go, p); if (!g || g.k < 0.6 * k) break; go = g.d - d; d = g.d; k = Math.max(k, g.k); if (g.k > Math.max(k0, top ? top.k : 0)) top = { ...g, p }; }
}
const b = top && gap({ d: top.d, p: top.p, c: w.c });
return b && b.width > w.width ? b : w;
}
const ease = w => { const c = cs[w.c]; return Math.min(w.width, 0.25) - (c.ss ? 0.02 : 0) - 0.03 * Math.max(0, c.ps - q.I.ps) - (Math.abs(c.spin - q.spin) > 0.5 || Math.abs(c.curve - q.I.curve) > 0.5 ? 0.02 : 0) - (c.item ? 0.1 : 0) - (c.club !== q.I.club ? 0.01 : 0); };
function entry(w) {
const c = cs[w.c], T = [], A = [];
for (const k of [-0.3, 0.3]) if (score(fire(w.d + k * w.width, w.p, w.c))) return null;
const r = fire(w.d, w.p, w.c, false, T, A);
if (score(r)) return null;
const { H, O } = C, land = r.land.slice(), first = r.first.slice(), steps = r.steps, kick = r.kick, hard = r.mat >= 0 && O ? O.mats[r.mat][0] : null;
let slide = 0, run = 0, steep = r.ny > 0 && r.ny < HILL, a = null, u = null;
for (const p of T) {
if (u && !c.ss) { const s = Math.hypot(u[3], u[5]), t = Math.hypot(p[3], p[5]); if (s > 4 && t > 4 && (u[3] * p[3] + u[5] * p[5]) / (s * t) < TURN) steep = true; }
u = p;
if (a && flat(a, p) <= 2 * Y) continue;
if (a) { const g = H.under(p[0], p[2], p[1] + R), d = flat(a, p) / Y; run += d; if (g && /ice$/i.test(H.kinds[H.kind[g.t]][0])) slide += d; }
a = p;
}
const kind = hard ? "wall" : slide >= ICE ? "ice" : steep ? "hill" : "ground", off = flat(land, C.cup) / Y, e = { ...c, kind, hard, kick, slide, run, deg: w.d, pct: w.p, width: w.width, at: flat(first, C.ball) / Y, off, full: P[w.c].full, pf: P[w.c].pf, ease: ease(w) };
const roll = [land];
for (const p of T) { const q = roll[roll.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.5 * Y) roll.push([p[0], p[1], p[2]]); }
e.way = { hit: first.map(v => Math.round(v * 100) / 100), air: sketch(A, 41), roll: sketch([...roll, C.cup.slice()], 80) };
if (kind === "ground" && off < FAR) e.plain = true;
if (c.ss) {
const g = shot(C, { ...P[w.c], ss: false }, -w.d * RAD, w.p);
if (g.end === "hole" && g.steps === steps) {
for (const k of [-0.3, 0.3]) if (shot(C, { ...P[w.c], ss: false }, -(w.d + k * w.width) * RAD, w.p).end !== "hole") return null;
e.ss = false; e.plain = true;
}
if (e.ss) e.alt = { hole: g.end === "hole", danger: g.end === "hazard" || g.end === "none", left: g.at ? flat(g.at, C.cup) / Y : 0 };
}
const way = p => Math.atan2(p[0] - C.ball[0], p[2] - C.ball[2]) / RAD, side = c.curve ? turn(way(land), way(C.cup)) : Math.abs(e.deg);
e.tight = e.width < HARD; e.spare = e.tight || kind === "ground" && side < PLAIN[0] && off < PLAIN[1] && !c.shot;
return e;
}
function race(b) {
let all = [b];
for (const [keep, m, sd, sp, quit] of RACE) {
if (all[0].s === 0) break;
if (all[0].s > quit) return null;
const add = [];
for (const a of all.slice(0, keep)) for (let i = 0, far = a.s / (C.dist * Y); i < m; i++) {
const wide = i % 3 ? 0 : far, r = ball(a.d + bell(Math.max(sd, 35 * wide)), snap(Math.min(1, Math.max(low, a.p + bell(Math.max(sp, 0.3 * wide))))), a.c);
add.push(r);
if (r.s === 0) return r;
}
all = all.concat(add).sort((a, b) => a.s - b.s);
}
return all[0].s === 0 ? all[0] : null;
}
function settle(b) {
const k = b.c + "," + Math.floor(b.d / 0.1) + "," + Math.floor(b.p / 0.002);
if (tested.has(k)) return;
tested.add(k);
const m = widen(b), w = m.r ? gap(m) : null;
if (!w) return;
if (w.width < WIDTH) { thin = Math.max(thin, w.width); if (w.width > LAST - 1e-6) slim.push(w); return; }
if (w.width < HARD) held.push(w); else report(w);
}
function report(w) {
if (same(w.d, w.c)) return;
const near = mine.findIndex(e => alike(e, cs[w.c], e.deg, w.d));
if (near >= 0 && w.width < mine[near].width + GAIN) return;
w = climb(w);
const e = entry(w);
if (e && e.plain) { easy.push(e); return; }
if (e) { if (near >= 0) mine[near] = e; else mine.push(e); found(e); }
}
if (job.again) {
const was = job.again, ok = w => w && w.width > (was.last ? LAST : WIDTH) - 1e-6 ? w : null;
if (was.pf && Math.abs(was.pf / P[0].pf - 1) > 1e-6) was.pct = snap(was.pct * (was.pf / P[0].pf) ** 2);
let w = ok(gap({ d: was.deg, p: was.pct, c: 0 }));
if (!w) {
let pool = [{ d: was.deg, p: was.pct, c: 0 }];
for (const [m, sd, sp] of [[500, 0.8, 0.01], [20, 0.12, 0.002], [20, 0.03, 0.001]]) pool = pool.flatMap(b => Array.from({ length: m }, () => ball(b.d + bell(sd), snap(Math.min(1, Math.max(low, b.p + bell(sp)))), 0))).sort((a, b) => a.s - b.s).slice(0, 16);
for (const b of pool) if (!w && b.s === 0) w = ok(gap(widen(b)));
}
let e = w && entry(w);
if (e && e.plain && !was.plain) e = null;
return { n, near: best, e: e ? { ...e, id: was.id, spare: false, last: e.width < WIDTH - 1e-6 } : null };
}
const Z = job.zone, into = c => { const w = Z.w[c], r = rnd() * w[w.length - 1], k = w.findIndex(v => v > r); return Z.d[k] - BEND * cs[c].curve + bell(Z.s[k]); };
const any = c => ball(Z ? into(c) : rnd() * 360 - 180, low + rnd() * (1 - low), c, true), alive = [];
const mix = list => { const m = new Map(); return list.sort((a, b) => a.s - b.s).map(b => { const k = Math.floor(b.d / 6), n = m.get(k) || 0; m.set(k, n + 1); return [n, b]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
let warm = (job.warm || []).map(([d, p, c, s]) => ({ d, p, c, s })), queue = [];
if (job.warm) alive.push(...job.alive);
else {
const pool = [], reach = {}, key = c => cs[c].club + "," + cs[c].shot;
for (let c = 0; c < cs.length; c++) for (let i = Z ? ZONE_N : COARSE; i > 0; i--) { const b = any(c); pool.push(b); if (!(b.s > reach[key(c)])) reach[key(c)] = b.s; }
cs.forEach((_, c) => { if (reach[key(c)] <= NEAR) alive.push(c); });
if (!alive.length) return { n, near: best, thin, warm: [], alive };
const w = cs.map(() => 0);
for (const c of alive) w[c] = 0.3;
for (const b of pool) if (w[b.c]) w[b.c] += Math.exp(-Math.min(b.s, 1e4) / (15 * Y));
const all = w.reduce((a, b) => a + b, 0);
w.forEach((v, c) => { for (let i = Math.round(v / all * MORE * (job.far ? 3 : 1)); i > 0; i--) pool.push(any(c)); });
pool.sort((a, b) => a.s - b.s);
queue = pool.filter(b => b.s <= WARM);
if (job.far) { const add = []; for (const b of mix(pool.filter(b => b.s > WARM && b.s <= NEAR && (b.wall || Math.abs(b.d) > 6))).slice(0, 50)) for (let i = 0; i < 12; i++) { const r = ball(b.d + bell(SPREAD), Math.min(1, Math.max(low, b.p + bell(0.05))), b.c, true); if (r.s <= WARM) add.push(r); } queue = add.length ? add : queue; }
if (!queue.length) for (const b of pool.slice(0, 30)) if (b.s <= NEAR) for (let i = 0; i < 12; i++) { const r = ball(b.d + bell(SPREAD), Math.min(1, Math.max(low, b.p + bell(0.05))), b.c, true); if (r.s <= WARM) queue.push(r); }
const hot = job.hot || [];
if (hot.length && queue.length < FEW) for (let i = 0; i < HOT; i++) { const b = ball(hot[Math.floor(rnd() * hot.length)] + bell(SPREAD), low + rnd() * (1 - low), alive[Math.floor(rnd() * alive.length)], true); if (b.s <= WARM) queue.push(b); }
queue.sort((a, b) => a.s - b.s);
warm = queue.slice(0, KEEP);
}
queue = mix(queue);
const stop = n + (job.warm || job.far ? WORK[1] : Z ? ZONE_WORK : WORK[0]);
for (let idle = 0; n < stop && idle < 3 && warm.length;) {
if (!queue.length) {
for (let i = 0; i < AGAIN; i++) {
const a = warm[Math.floor(rnd() * warm.length)], b = ball(a.d + bell(SPREAD), i % 2 ? low + rnd() * (1 - low) : Math.min(1, Math.max(low, a.p + bell(0.05))), i % 2 ? alive[Math.floor(rnd() * alive.length)] : a.c, true);
if (b.s <= WARM) { queue.push(b); if (warm.length < KEEP) warm.push(b); }
}
queue = mix(queue.filter(b => !same(b.d, b.c)));
idle = queue.length ? 0 : idle + 1;
continue;
}
const b = queue.shift();
if (same(b.d, b.c) || same(b.d, b.c, mine.filter(e => e.width >= WIDE))) continue;
const hit = race(b);
if (hit) { holes++; settle(hit); }
}
for (const w of held.sort((a, b) => ease(b) - ease(a))) report(w);
if (!mine.length) for (const s of slim.sort((a, b) => b.width - a.width).slice(0, 2)) {
const w = climb(s);
if (w.width >= WIDTH) { report(w); continue; }
const e = entry(w);
if (e) found({ ...e, last: true });
}
for (const e of easy.sort((a, b) => b.ease - a.ease).slice(0, 2)) found(e);
return { n, near: best, thin, holes, warm: warm.map(b => [b.d, b.p, b.c, b.s]), alive };
}
let C = null, Q = null;
function work(m, send) {
try {
if (m.buf) { const H = PGMap.parse(m.buf); H.rain(m.q.wet); Q = m.q; C = field(H, m.obj ? PGObjects.parse(m.obj) : null, Q); }
if (m.again) { send({ again: m.again.map((e, i) => hunt(C, Q, { list: [pickOf(e)], seed: 31 * (i + 1), seen: [], again: e }, () => { }, () => { }).e) }); return; }
if (!m.job) return;
let t = performance.now();
send({ done: hunt(C, Q, m.job, e => send({ e }), () => { if (performance.now() - t > 500) { t = performance.now(); send({}); } }) });
} catch (e) { send({ fail: true }); }
}
const THREADS = [[16, 8], [12, 6], [8, 4], [4, 2]];
function threads() {
const n = navigator.hardwareConcurrency || 2, k = (THREADS.find(([c]) => n >= c) || [0, 1])[1];
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
return ios || matchMedia("(pointer: coarse)").matches ? ios || n >= 8 ? 4 : 2 : k;
}
function runner(source, changed, size = threads()) {
let pool = [], todo = [], spare = [], slim = [], hot = [], guard = 0, count = 0, total = 0, shots = 0, age = 0, cycle = 0, plan = [], aims = [], ids = 0, fresh = null, enough = 0, timer = 0, later = [], base = 0, rounds = 0;
const state = { list: [], busy: false, check: false, done: 0, why: "", near: 1 / 0, thin: 0, holes: 0, wide: false, hold: 0, cut: false };
function close() { clearInterval(guard); clearTimeout(timer); enough = 0; state.wide = false; for (const p of pool) p.w.terminate(); pool = []; todo = []; later = []; state.busy = state.check = false; }
const cost = c => c.item ? 3 : Math.max(0, c.ps - base), rank = (a, b) => cost(a) - cost(b) || b.ease - a.ease;
const show = e => { if (state.list.length < SHOW && !twin(e)) state.list.push({ ...e, id: ++ids }); };
function polish() { if (enough) return; enough = performance.now(); state.wide = true; todo.unshift(...wider(plan.filter(j => cost(j.list[0]) === 0 || state.list.some(e => e.ps === j.list[0].ps && e.shot === j.list[0].shot)))); timer = setTimeout(() => { if (state.busy) finish(); }, EXTRA); }
const wider = list => { rounds++; return list.filter(j => !j.alive || j.alive.length).slice(0, 12).map(j => ({ list: j.list, far: rounds, base: j })); };
function better(i, e) { const w = state.list[i], d = w ? cost(e) - cost(w) : 1; if (w && !e.spare && w.id !== state.hold && (d < 0 || d === 0 && e.ease >= w.ease + GAIN)) { state.list[i] = { ...e, id: ++ids }; changed(); } }
const worst = () => state.list.reduce((m, e, i) => e.id !== state.hold && (m < 0 || rank(e, state.list[m]) > 0) ? i : m, -1);
function finish() {
for (const e of spare.sort(rank)) show(e);
if (!state.list.length) {
const plain = slim.filter(e => e.plain).sort(rank);
for (const e of slim.filter(e => !e.plain).sort((a, b) => b.width - a.width)) if (state.list.length < ENOUGH - (plain.length ? 1 : 0)) show(e);
for (const e of plain) if (state.list.length < ENOUGH) show(e);
}
close(); state.done = 1; changed();
}
function over() { state.cut = !cycle; finish(); }
const twin = e => state.list.some(s => alike(s, e, s.deg, e.deg));
function more() {
if (later.length) {
if (!rounds) {
todo = wider(plan.filter(j => cost(j.list[0]) === 0));
if (!state.list.length && !spare.length) { const z = later.filter(j => j.zone), l = later.slice(z.length); todo = [...z, ...l.flatMap((j, i) => i < todo.length ? [j, todo[i]] : [j]), ...todo.slice(l.length)]; later = []; }
}
if (todo.length) return true;
for (const e of spare.sort(rank)) show(e);
spare = [];
const free = state.list.filter(e => cost(e) === 0).length;
if (free < ENOUGH) todo = later;
later = [];
if (todo.length) return true;
}
for (const e of spare.sort(rank)) show(e);
spare = [];
const k = state.thin && !state.list.length ? HOPE : 1;
if (state.list.length >= ENOUGH) polish();
if (++cycle >= CYCLES * k) return false;
const rate = j => (j.holes + 0.3) / (j.n + 3000);
const live = [...aims, ...plan].filter(j => j.alive && j.alive.length), few = state.list.length ? COLD : 2 * COLD;
todo = live.filter(j => j.warm.length).sort((a, b) => rate(b) - rate(a)).slice(0, BATCH);
for (const j of plan) j.cold = false;
for (const j of live.filter(j => !j.zone && !todo.includes(j)).sort((a, b) => a.n - b.n).slice(0, few)) { j.cold = true; todo.push(j); }
return todo.length > 0;
}
function next() {
for (const p of pool) if (p.ready && !p.job) {
p.job = todo.shift() || null; p.quiet = 0;
if (p.job && p.job.old) p.w.postMessage({ trick: 1, again: p.job.old });
else if (p.job) p.w.postMessage({ trick: 1, job: { list: p.job.list, zone: p.job.zone, far: !!p.job.far, seed: 7919 * ((p.job.zone ? 500 + aims.indexOf(p.job) : plan.indexOf(p.job.base || p.job)) + 1) + 31 * (p.job.far || 0) + 104729 * cycle, seen: state.list.filter(e => (!enough || e.width >= WIDE) && cost(e) <= cost(p.job.list[0])).map(({ shot, ss, curve, deg }) => ({ shot, ss, curve, deg })), hot: hot.slice(-60), ...(cycle && !p.job.cold && { warm: p.job.warm, alive: p.job.alive }) } });
}
if (state.busy && !todo.length && pool.every(p => !p.job)) { if (pool.length && more()) next(); else finish(); }
}
function lose(p) {
p.w.terminate(); pool = pool.filter(x => x !== p);
if (p.job && !p.job.tried) { p.job.tried = true; todo.unshift(p.job); }
if (!pool.length && !state.list.length) state.why = "เปิดเธรดคำนวณไม่ได้";
next();
}
function open(m) {
let url = "";
try {
url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
const p = { w: new Worker(url), ready: false, job: null, quiet: 0 };
p.w.onmessage = ({ data }) => {
if (!pool.includes(p)) return;
p.quiet = 0;
if (!p.ready) { p.ready = true; URL.revokeObjectURL(url); p.w.postMessage(m); next(); return; }
if (data.fail) return lose(p);
if (data.again) {
const old = p.job.old;
state.list = state.list.map(e => { const i = old.findIndex(o => o.id === e.id); return i < 0 ? e : data.again[i]; }).filter(Boolean); state.check = false; p.job = null;
if (!state.list.length && !todo.length && pool.length < 2) return fresh();
if (state.list.length >= SHOW) return finish();
next(); if (state.busy) changed();
} else if (data.e) {
if (data.e.last || data.e.plain) { slim.push(data.e); return; }
const e = data.e, i = state.list.findIndex(s => alike(s, e, s.deg, e.deg));
if (i >= 0) return better(i, e);
if (state.list.length >= SHOW) return better(worst(), e);
if (data.e.spare && !(data.e.tight && state.list.filter(e => e.tight).length < TIGHT)) { spare.push(data.e); return; }
show(data.e);
if (state.list.length >= SHOW && !state.check) polish();
changed();
} else if (data.done) {
p.job.near = data.done.near; p.job.warm = (p.job.cold ? [...p.job.warm, ...data.done.warm] : data.done.warm).slice(0, KEEP); p.job.holes = (p.job.holes || 0) + (data.done.holes || 0); p.job.n = (p.job.n || 0) + data.done.n; for (const w of data.done.warm.slice(0, 6)) hot.push(w[0]); p.job.alive = data.done.alive; shots += data.done.n; state.near = Math.min(state.near, data.done.near); state.thin = Math.max(state.thin, data.done.thin); state.holes += data.done.holes || 0; p.job = null;
count++;
if (shots >= LIMIT) return over();
state.done = Math.max(state.done, Math.min(0.99, cycle ? 0.5 + Math.max(shots / LIMIT, age / PATIENCE) / 2 : count / (2 * total)));
next(); if (state.busy) changed();
}
};
p.w.onerror = e => { e.preventDefault(); if (pool.includes(p)) lose(p); };
pool.push(p);
} catch (e) { if (url) URL.revokeObjectURL(url); }
}
return {
state,
start(buf, obj, q, old, first = q.I.ps) {
if (first !== q.I.ps) q = { ...q, I: { ...q.I, ps: first } };
close();
fresh = () => this.start(buf, obj, q, null, first);
const kept = old ? old.list.filter(e => (e.item ? q.mast : Math.abs(e.spin) <= Math.max(q.max, Math.abs(q.spin)) + 0.5) && Math.abs(e.curve) <= Math.max(q.bmax, Math.abs(q.I.curve)) + 0.5) : [], full = kept.length > 0 && old.full;
if (full && !old.check) { Object.assign(state, { list: kept, busy: false, done: 1, why: "" }); return; }
plan = jobs(q); aims = aimed(q, plan); base = q.I.ps; rounds = 0; later = full ? [] : plan.filter(j => cost(j.list[0]) > 0).sort((a, b) => cost(a.list[0]) - cost(b.list[0])); todo = full ? [] : plan.filter(j => cost(j.list[0]) === 0);
const paid = aims.filter(j => cost(j.list[0]) > 0).sort((a, b) => cost(a.list[0]) - cost(b.list[0])), free = aims.filter(j => cost(j.list[0]) === 0);
if (!full) { todo.unshift(...(free.length ? free : paid)); if (free.length) later.unshift(...paid); }
if (kept.length && old.check) todo.unshift({ old: kept }); total = plan.length + aims.length; spare = []; hot = []; count = shots = cycle = age = 0;
Object.assign(state, { list: kept, busy: true, check: kept.length > 0 && !!old.check, done: 0, why: "", near: 1 / 0, thin: 0, holes: 0, cut: false }); slim = [];
for (let i = 0; i < (full ? 1 : size); i++) open({ trick: 1, buf, obj, q });
if (!pool.length) { state.busy = false; state.why = "เบราว์เซอร์นี้เปิดเธรดคำนวณไม่ได้"; return; }
guard = setInterval(() => { for (const p of [...pool]) if ((p.job || !p.ready) && ++p.quiet >= QUIET) lose(p); if (state.busy && ++age >= PATIENCE) over(); }, 1000);
},
stop: close
};
}
return { runner, work, field, stats, shot, score, jobs, aimed, hunt, SHOW };
})();
const PGWind = (() => {
const HALF = 43, FACE = 32, RIM = 37, RAD = Math.PI / 180, TILT = 70 * RAD, FAR = 212.5, ZOOM = 300, GW = 12, GH = 16;
const quarter = a => a.flatMap(([x, y, z]) => [[x, y, z], [-x, y, z], [x, -y, z], [-x, -y, z]]);
const NECK = [[4.05, 2.74, -0.98], [0, 3.21, -1]];
const PARTS = [quarter([[8.55, 1.12, 14.67], [5.28, 3.38, 14.67], [0, 4.03, 14.67], [6.62, 0.98, -0.99], ...NECK]), quarter([[13.17, 0.2, -0.97], [7.22, 2.01, -0.98], [0, 0.95, -13.23], [0, 0.19, -15.79], ...NECK])];
function hull(p) {
p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const half = q => { const h = []; for (const c of q) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break; h.pop(); } h.push(c); } h.pop(); return h; };
const h = [...half(p), ...half(p.slice().reverse())];
return h.map((a, i) => { const b = h[(i + 1) % h.length], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l, (x * a[0] + y * a[1]) / l]; });
}
function shape(turn, roll, top) {
const c = Math.cos(turn), s = Math.sin(turn), d = Math.cos(roll), e = Math.sin(roll), u = Math.sin(TILT), v = Math.cos(TILT);
return PARTS.map(P => hull(P.map(([x, y, z]) => {
const a = x * d - y * e, h = x * e + y * d, X = a * c + z * s, Z = z * c - a * s, k = ZOOM / (FAR - (top ? h : h * u + Z * v));
return [X * k, (top ? Z : Z * u - h * v) * k];
})));
}
function field(g, box) {
const N = Math.max(32, Math.min(80, Math.floor(2 * FACE * g.u))), size = 2 * FACE / N, f = new Float32Array(N * N).fill(-1);
const spots = r => { const o = []; for (let i = 0; i < 72; i++) { const a = i * 5 * RAD, x = Math.floor(g.cx + Math.cos(a) * r * g.u), y = Math.floor(g.cy + Math.sin(a) * r * g.u); if (x >= 0 && y >= 0 && x < g.n && y < g.n && !(i > 1 && i < 16)) o.push((y * g.n + x) * 4); } return o; };
const mid = a => a.sort((x, y) => x - y)[a.length >> 1], face = spots(30.5), back = [0, 1, 2, 3].map(c => mid(face.map(p => g.d[p + c]))), rim = mid(spots(RIM).map(p => g.d[p + 3]));
if (!(rim > 60)) return null;
const clear = rim - back[3] > 24, tone = p => g.d[p + 2] - g.d[p], base = back[2] - back[0];
let peak = 0;
if (!clear) for (let y = 0; y < g.n; y++) for (let x = 0; x < g.n; x++) if (Math.hypot(x + 0.5 - g.cx, y + 0.5 - g.cy) < 24 * g.u) peak = Math.max(peak, tone((y * g.n + x) * 4) - base);
if (!clear && peak < 60) return null;
const cover = p => clear ? (g.d[p + 3] - back[3]) / (rim - back[3]) : (tone(p) - base) / 0.5 / peak - 0.3;
let sum = 0;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
const x = (i + 0.5) * size - FACE, y = (j + 0.5) * size - FACE;
if (Math.hypot(x, y) > FACE - 2 || box && x > box[0] - 2 && y > box[1] - 2) continue;
const x0 = Math.max(0, Math.round(g.cx + (x - size / 2) * g.u)), x1 = Math.min(g.n, Math.max(x0 + 1, Math.round(g.cx + (x + size / 2) * g.u))), y0 = Math.max(0, Math.round(g.cy + (y - size / 2) * g.u)), y1 = Math.min(g.n, Math.max(y0 + 1, Math.round(g.cy + (y + size / 2) * g.u)));
let s = 0;
for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) s += Math.min(1, Math.max(0, cover((b * g.n + a) * 4)));
sum += f[j * N + i] = s / (x1 - x0) / (y1 - y0);
}
return { f, N, size, area: sum * size * size, at: (i, j) => [((Math.round(g.cx + i * size * g.u - FACE * g.u) + Math.round(g.cx + (i + 1) * size * g.u - FACE * g.u)) / 2 - g.cx) / g.u, ((Math.round(g.cy + j * size * g.u - FACE * g.u) + Math.round(g.cy + (j + 1) * size * g.u - FACE * g.u)) / 2 - g.cy) / g.u] };
}
const cells = (F, hop) => { const o = []; for (let j = hop >> 1; j < F.N; j += hop) for (let i = hop >> 1; i < F.N; i += hop) { const v = F.f[j * F.N + i]; if (v >= 0) o.push([...F.at(i, j), v]); } return o; };
const seen = (H, x, y, soft) => { let r = -9; for (const h of H) { let d = -99; for (const [a, b, c] of h) { const t = a * x + b * y - c; if (t > d) d = t; } r = Math.max(r, 0.5 - d / soft); } return r < 0 ? 0 : r > 1 ? 1 : r; };
function miss(C, H, soft, out) { let s = 0; for (let i = 0; i < C.length; i++) { const d = seen(H, C[i][0], C[i][1], soft) - C[i][2]; if (out) out[i] = d; s += d * d; } return s; }
const FLAT = [[[-11, -5], [11, -5], [11, 30], [-11, 30]], [[0, -33], [24, -5], [-24, -5]]];
const plain = turn => FLAT.map(P => hull(P.map(([x, y]) => [(x * Math.cos(turn) + y * Math.sin(turn)) * 0.8, (y * Math.cos(turn) - x * Math.sin(turn)) * 0.8])).map(([a, b, c]) => [a, b, c + 2]));
let last = null;
function arrow(F, top) {
const a = last && last.top === top && arrowFrom(F, top, last), c = a && a.bad < 0.07 ? a : arrowFrom(F, top, null, [0]), f = c && c.bad < 0.07 ? null : arrowFrom(F, top, null, [1]), b = f && (!c || f.bad < c.bad) ? f : c;
last = b && { top, a: b.deg * RAD, kind: b.flat };
return b;
}
function arrowFrom(F, top, near, kinds = [near && near.kind]) {
if (F.area < 40) return null;
const few = cells(F, Math.max(1, Math.round(F.N / 27))), all = cells(F, 1), wide = F.size * Math.max(1, Math.round(F.N / 27));
const flat = a => Math.atan2(Math.sin(a), top ? Math.cos(a) : Math.cos(a) * Math.sin(TILT));
const model = (kind, a, r) => kind ? plain(flat(a)) : shape(a, r, top);
const start = [];
for (const kind of kinds) for (let a = near ? near.a / RAD : 0, n = near ? 1 : 30; n--; a += 12) for (let r = 0; r < (kind ? 1 : 180); r += 30) start.push([miss(few, model(kind, a * RAD, r * RAD), wide), kind, a * RAD, r * RAD]);
start.sort((p, q) => p[0] - q[0]);
let best = null;
for (const [, kind, a0, r0] of start.slice(0, 4)) {
let a = a0, r = r0, s = miss(all, model(kind, a, r), F.size), e = new Float64Array(all.length), da = new Float64Array(all.length), dr = new Float64Array(all.length), damp = 0.01;
for (let n = 0; n < 12; n++) {
const h = 0.02;
miss(all, model(kind, a, r), F.size, e); miss(all, model(kind, a + h, r), F.size, da); if (!kind) miss(all, model(kind, a, r + h), F.size, dr);
let aa = 0, ar = 0, rr = 0, ae = 0, re = 0;
for (let i = 0; i < e.length; i++) { const p = (da[i] - e[i]) / h, q = kind ? 0 : (dr[i] - e[i]) / h; aa += p * p; ar += p * q; rr += q * q; ae += p * e[i]; re += q * e[i]; }
const A = aa * (1 + damp), R = rr * (1 + damp) + 1e-6 + aa * 0.001, D = A * R - ar * ar, x = Math.max(-0.2, Math.min(0.2, -(ae * R - re * ar) / D)), y = kind ? 0 : Math.max(-0.4, Math.min(0.4, -(re * A - ae * ar) / D)), t = miss(all, model(kind, a + x, r + y), F.size);
if (t < s) { a += x; r += y; s = t; damp /= 4; if (Math.abs(x) < 2e-5 && Math.abs(y) < 2e-4) break; } else if ((damp = damp * 8 + 0.01) > 100) break;
}
const area = F.area / F.size / F.size, bad = Math.sqrt(s / Math.max(1, area));
if (!best || bad < best.bad) best = { deg: (a / RAD % 360 + 360) % 360, bad, roll: r / RAD, flat: kind };
}
return best.bad < 0.4 ? best : null;
}
const T = PGDigits.map(([c, ar, s]) => { const b = atob(s), t = new Float32Array(GW * GH); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); t[i * 2] = (v >> 4) / 15; t[i * 2 + 1] = (v & 15) / 15; } return { c, ar, t }; });
function speed(g) {
const x0 = Math.max(0, Math.floor(g.cx - 6 * g.u)), y0 = Math.max(0, Math.floor(g.cy + 13 * g.u)), w = Math.min(g.n, Math.ceil(g.cx + 42 * g.u)) - x0, h = Math.min(g.n, Math.ceil(g.cy + 38 * g.u)) - y0, got = [];
if (w < 20 || h < 12) return null;
for (const t of [120, 150, 185, 215]) for (const tint of [false, true]) {
const on = p => { const r = g.d[p], q = g.d[p + 1], b = g.d[p + 2]; return g.d[p + 3] > 90 && (tint ? Math.max(r, q, b) - Math.min(r, q, b) > 45 && r * 0.3 + q * 0.5 + b * 0.2 > t : Math.min(r, q, b) > t); };
const lab = new Int16Array(w * h), list = [];
for (let s = 0; s < w * h; s++) {
if (lab[s] || !on(((y0 + Math.floor(s / w)) * g.n + x0 + s % w) * 4)) continue;
const id = list.length + 1, st = [s], b = { id, x0: w, x1: 0, y0: h, y1: 0, n: 0 }; lab[s] = id;
while (st.length) {
const p = st.pop(), x = p % w, y = (p - x) / w;
b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && !lab[q] && on(((y0 + Math.floor(q / w)) * g.n + x0 + q % w) * 4)) { lab[q] = id; st.push(q); }
}
list.push(b);
}
const wide = b => b.x1 - b.x0 + 1, tall = b => b.y1 - b.y0 + 1, L = list.filter(b => tall(b) > 5 * g.u && tall(b) < 16 * g.u && b.n > 8 && b.y0 > 0 && b.y1 < h - 1);
for (const m of L.filter(b => wide(b) > tall(b) * 1.05 && wide(b) < 22 * g.u)) {
let x = m.x0, txt = "", bad = 0, first = null;
for (const b of L.filter(b => b.x1 < m.x0 + 1).sort((p, q) => q.x0 - p.x0)) {
if (x - b.x1 > 5 * g.u || tall(b) < tall(m) * 1.02 || tall(b) > tall(m) * 1.8 || Math.abs(b.y1 - m.y1) > 2 * g.u || first && Math.abs(tall(b) - tall(first)) > 1.5 * g.u) break;
const c = digit(lab, w, b); if (!c.sure) { first = null; break; }
txt = c.c + txt; bad = Math.max(bad, c.e); first = b; x = b.x0;
}
if (first && txt.length < 3 && +txt < 16) got.push({ v: +txt, bad, box: [(x0 + first.x0 - g.cx) / g.u, (y0 + first.y0 - g.cy) / g.u] });
}
}
if (!got.length) return null;
const best = got.reduce((a, b) => b.bad < a.bad ? b : a);
return got.every(a => a.v === best.v || a.bad > best.bad + 0.06) ? best : null;
}
function digit(lab, W, b) {
const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, g = new Float32Array(GW * GH), Q = 5;
for (let j = 0; j < GH * Q; j++) for (let i = 0; i < GW * Q; i++) if (lab[(b.y0 + Math.floor((j + 0.5) * h / GH / Q)) * W + b.x0 + Math.floor((i + 0.5) * w / GW / Q)] === b.id) g[Math.floor(j / Q) * GW + Math.floor(i / Q)] += 1 / Q / Q;
let best = { c: "", e: 9 }, next = 9;
for (const { c, ar, t } of T) { let d = 0; for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - t[i]); d = d / g.length + 0.2 * Math.abs(Math.log(w / h / ar)); if (d < best.e) { if (c !== best.c) next = best.e; best = { c, e: d }; } else if (c !== best.c) next = Math.min(next, d); }
return { ...best, sure: best.e < 0.21 || best.e < 0.32 && next - best.e > 0.06 };
}
function parse(g) {
const s = speed(g), F = field(g, s ? s.box : [2, 17]);
let a = F && arrow(F, !!g.top);
if (a && a.bad > 0.07 || F && !a) { const b = arrow(F, !g.top); if (b && !b.flat && (!a || b.bad < 0.8 * a.bad)) a = b; }
return F && { ws: s ? s.v : null, deg: a ? (360 - a.deg) % 360 : null, bad: a ? a.bad : null };
}
function place(cv, at, top) {
if (!at || !cv.width || !cv.clientWidth) return null;
const k = cv.width / cv.clientWidth, n = Math.ceil(2 * HALF * at.u * k), x = at.x * k, y = at.y * k, x0 = Math.round(x - n / 2), y0 = Math.round(y - n / 2);
return n < 50 || n > 1200 ? null : { x0, y0, n, u: at.u * k, cx: x - x0, cy: y - y0, top, wind: true };
}
return { parse, place, shape, HALF };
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
function place(cv) {
const w = cv.clientWidth, h = cv.clientHeight;
if (!w || !h || !cv.width) return null;
const s = Math.min(h / 480, w / 700), k = cv.width / w * s, n = Math.ceil(k * 68), x = 58 * k, y = (h / s - 58) * k, x0 = Math.round(x - n / 2), y0 = Math.round(y - n / 2);
if (n < 60 || n > 1200) return null;
return { x0, y0, n, f: FOC * k, cx: x - x0, cy: y - y0 };
}
function pixels(im, x0, y0, n) {
if (!ctx) ctx = (typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas")).getContext("2d", { willReadFrequently: true });
if (ctx.canvas.width !== n) ctx.canvas.width = ctx.canvas.height = n;
ctx.clearRect(0, 0, n, n);
ctx.drawImage(im, x0, y0, n, n, 0, 0, n, n);
return ctx.getImageData(0, 0, n, n).data;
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
let seen = null;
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
const PAINT = [[229, 202, 119, 2], [120, 229, 119, 3], [255, 255, 255, 3]];
function paint(g) {
const k = g.f / FOC, top = g.cy - 32 * k, x0 = Math.ceil(g.cx - 31 * k), x1 = Math.floor(g.cx + 31 * k), h = Math.max(2, Math.round(2.5 * k)), y0 = Math.ceil(top + 28 * k), y1 = Math.floor(top + 60 * k);
if (x0 < 0 || x1 > g.n || y0 - h < 0 || y1 + h > g.n) return null;
const gap = Math.max(1, Math.floor((x1 - x0) / 48)), m = Math.ceil((x1 - x0) / gap), W = m * 3, base = y0 - h, sum = new Float32Array((y1 + h - base + 1) * W), off = new Float32Array(m);
for (let y = base, o = 0; y < y1 + h; y++) for (let c = 0; c < W; c++, o++) sum[o + W] = sum[o] + g.d[(y * g.n + x0 + Math.floor(c / 3) * gap) * 4 + c % 3];
const look = (y, C) => {
const o = (y - base) * W, up = c => (sum[o + c] - sum[o - h * W + c]) / h, low = c => (sum[o + h * W + c] - sum[o + c]) / h;
const each = f => { for (let i = 0; i < m; i++) { let de = 0, ee = 0, dd = 0; for (let c = 0; c < 3; c++) { const u = up(i * 3 + c), e = (C[c] - u) * 128 / 255, d = low(i * 3 + c) - u; de += d * e; ee += e * e; dd += d * d; } f(i, de, ee, dd); } };
each((i, de, ee, dd) => { off[i] = dd - 2 * de + ee; });
const keep = Math.ceil(m * 0.6), far = off.slice().sort()[keep - 1];
let de = 0, ee = 0, dd = 0;
each((i, a, b, c) => { if (off[i] <= far) { de += a; ee += b; dd += c; } });
return { y, s: de / ee, fit: de * de / ee / dd, big: ee / keep / 3 };
};
let best = null;
const step = Math.max(1, h >> 1), test = (y, c) => { const t = look(y, PAINT[c]); t.score = t.fit - 0.2 * Math.abs(t.s - 1); if (t.big > 60 && t.s > 0.5 && t.s < 1.4 && t.fit > 0.6 && (!best || t.score > best.score)) best = { ...t, c }; };
for (let y = y0; y < y1; y += step) for (let c = 0; c < 3; c++) test(y, c);
if (!best) return null;
for (let y = Math.max(y0, best.y - step), to = Math.min(y1 - 1, best.y + step), c = best.c; y <= to; y++) test(y, c);
if (best.s < 0.75 || best.s > 1.25 || best.fit < 0.7) return null;
let a = 0, b = 0;
for (let y = Math.max(y0, best.y - h); y <= Math.min(y1 - 1, best.y + h); y++) { const v = Math.max(0, look(y, PAINT[best.c]).s - 0.4); a += v; b += v * y; }
return { p: (b / a - top) / (64 * k) * 100 + 5, c: best.c, fit: best.fit };
}
function painted(b, may, white) {
if (!b || b.p < 61 || b.c === 2 && !white) return null;
const drop = PAINT[b.c][3], can = may ? may.filter(v => v < 100) : b.c < 2 && b.p > 63 ? [Math.round(b.p / 5) * 5, Math.round((b.p + drop) / 5) * 5 - drop] : [];
const [v, u = 0] = can.sort((x, y) => Math.abs(x - b.p) - Math.abs(y - b.p));
return v !== undefined && Math.abs(u - b.p) - Math.abs(v - b.p) > 0.6 && b.fit > (may ? 0.8 : 0.9) && Math.abs(v - b.p) < (may ? 0.9 : 0.6) ? v : null;
}
function parse(g) {
const ps = [];
for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const w = green(g.d, (j * g.n + i) * 4), p = w && lift(g, i, j); if (p) ps.push([...p, w]); }
if (ps.length < g.n) return null;
const P = plane(ps);
if (!P) return null;
const m = Math.hypot(1, P.a, P.b), N = [P.a / m, 1 / m, P.b / m], st = strip(g, N);
return { side: N[0], fwd: N[2], pct: number(st), bar: paint(g) };
}
const solveBox = g => g.wind ? PGWind.parse(g) : parse(g);
function read(cv, b = place(cv)) { return b && solveBox({ ...b, d: pixels(cv, b.x0, b.y0, b.n) }); }
function work(m, send) {
let r = null;
if (m.im && typeof OffscreenCanvas === "undefined") return send({ blind: true });
try { r = solveBox({ ...m.box, d: m.im ? pixels(m.im, 0, 0, m.box.n) : new Uint8ClampedArray(m.d) }); } catch (e) { if (m.im) return send({ blind: true }); }
if (m.im) m.im.close();
send({ read: r });
}
function scanner(source) {
let w = null, job = null, tries = 0, how = typeof Worker !== "function" ? 0 : typeof createImageBitmap === "function" ? 2 : 1;
const finish = r => { const j = job; job = null; if (j) { clearTimeout(j.late); j.done(r, performance.now() - j.at, j.cost); } };
const shut = () => { if (w) w.terminate(); w = null; };
const fail = () => { shut(); if (++tries > 1) how = 0; finish(); };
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
read(cv, done, b = place(cv)) {
const j = job = { done, at: performance.now(), cost: 0, late: setTimeout(fail, 5000) };
if (!b) return finish(null);
try {
if (!how) return finish(read(cv, b));
if (!w) open();
const spend = f => { const t = performance.now(); f(); j.cost += performance.now() - t; };
if (how > 1) { let cut; spend(() => { cut = createImageBitmap(cv, b.x0, b.y0, b.n, b.n); }); cut.then(im => { if (job === j && w) spend(() => w.postMessage({ box: b, im }, [im])); else im.close(); }).catch(() => { how = 1; if (job === j) finish(); }); }
else spend(() => { const d = pixels(cv, b.x0, b.y0, b.n).buffer; w.postMessage({ box: b, d }, [d]); });
} catch (e) { fail(); }
},
close() { if (job) clearTimeout(job.late); job = null; shut(); }
};
}
return { read, work, scanner, parse, painted };
})();
const PGSource = "(" + PGLite + ")()";
if (typeof document === "undefined") {
const say = m => postMessage(m), run = PGStyle.serve(say, 40, 0);
self.onmessage = e => e.data.trick ? PGTrick.work(e.data, say) : e.data.box ? PGLie.work(e.data, say) : run(e.data);
postMessage({});
return;
}
const PGZones = (() => {
const SIDE = v => (v & 3) - 1;
function of(all, model, hole) {
const m = all && all[model] || {}, v = m[hole], list = typeof v === "number" ? m[v] : v;
return (list || []).map(([x, z, hit, ...h]) => ({ x: x * 3.2, z: z * 3.2, hit, how: h.flatMap((c, i) => i % 2 ? [] : [{ shot: c & 3, ss: !!(c & 4), spin: SIDE(c >> 3), curve: SIDE(c >> 5), n: h[i + 1] }]) }));
}
return { of };
})();
const PGReader = (() => {
const q = s => document.querySelector(s);
const CLUB = ".shot-hud .club[label]", BAR = ".shot-hud [max]", GAUGE = ".shot-hud [ps]";
const text = s => { const e = q(s); return e ? (e.textContent || "").trim() : ""; };
const shown = e => { for (; e && e !== document.body; e = e.parentElement) if (e.hidden || getComputedStyle(e).display === "none") return false; return !!e; };
const pick = (s, re) => { const m = re.exec(s); return m ? +m[1] : null; };
const attrNum = (s, a, lim) => {
const e = q(s), t = e && e.getAttribute(a), v = t === null || t === "" ? NaN : +t;
return Number.isFinite(v) && Math.abs(v) <= lim ? v : null;
};
const SHOTS = { tomahawk: 1, spike: 2, cobra: 3 };
let half = 0.005;
const FRESH = 250;
let seeAt = 0, seeIn = null, see = false, frame = { at: -FRESH };
function aim(quick) {
const box = q(".aim-readout"), now = performance.now();
if (box && !(quick && box === seeIn && now - seeAt < FRESH)) { see = shown(box); seeIn = box; seeAt = now; }
const b = box && see && box.querySelector("strong");
if (!b) return null;
const t = b.textContent || "", m = /(\d+(?:[.,]\d+)?)\s*°/.exec(t);
if (!m) return /\d/.test(t) ? null : 0;
const left = t.includes("◀"), right = t.includes("▶"); half = 0.5 / 10 ** (m[1].split(/[.,]/)[1] || "").length;
return left === right ? null : +m[1].replace(",", ".") * (left ? 1 : -1);
}
const field = () => q(".course-overlay-box") || q(".original-hud");
function facing() {
const p = q(".pin-distance"), b = p && p.getBoundingClientRect(), c = field(), w = c && c.getBoundingClientRect();
return !!b && b.width > 0 && !!w && w.width > 0 && Math.abs(b.left + b.width / 2 - w.left - w.width / 2) < 4;
}
const aerialOn = () => { const l = q(".aim-line"); return !!l && !l.hidden && l.style.display !== "none"; };
function breeze(hud) {
const a = q(".wind .arrow"), t = a ? a.style.transform || "" : "", ws = pick(text(".wind .speed"), /^(\d+(?:\.\d+)?)\s*m$/), deg = pick(t, /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/);
if (deg !== null) return { ws, deg, live: null };
const rad = pick(t, /^rotate\((-?[\d.]+(?:e-?\d+)?)rad\)$/), top = aerialOn();
return { ws: null, deg: null, live: rad === null || !hud || hud.classList.contains("original") ? null : { ws, deg: top ? rad * 180 / Math.PI : Math.atan2(Math.sin(rad) * Math.sin(70 * Math.PI / 180), Math.cos(rad)) * 180 / Math.PI } };
}
function read() {
const hud = q(".shot-hud"), pin = q(".pin-mark"), air = breeze(hud), calm = q(".wind-1m");
const label = (q(CLUB) || hud || document.body).getAttribute("label") || "";
const putt = /^PT(?:\s+(\d+)y)?/.exec(label);
const spin = attrNum(GAUGE, "spin", 1), curve = attrNum(GAUGE, "curve", 1), special = q(".tc-special"), on = special && special.querySelector(".chosen[data-special]");
return {
game: !!hud,
mine: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying"),
turn: !!hud && !hud.classList.contains("waiting") && !hud.classList.contains("flying") && !!pin && shown(pin),
dist: pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
course: text(".mf-course-name") || null, hole: pick(text(".mf-course-hole"), /(\d+)\s*$/),
ws: air.ws, arrow: air.deg, live: air.live, calm: !!calm && !calm.hidden , aim: aim(), half, facing: facing(), top: aerialOn(), dial: q(".original-hud"),
rng: attrNum(BAR, "max", 500) || null,
club: putt ? "PT" : label || null, scale: putt && putt[1] ? +putt[1] : null,
trip: pick(text(".shot-hud .stop .distance"), /(\d+\.\d+)\s*y$/), left: pick(text(".shot-hud .stop .to-pin"), /(\d+\.\d+)\s*y$/),
spin: spin === null ? null : spin * 30, curve: curve === null ? null : -curve * 30,
ps: attrNum(GAUGE, "ps", 2),
shot: !special ? null : !on ? 0 : SHOTS[on.dataset.special] ?? null
};
}
function sight() {
const on = e => !!e && !e.hidden && e.style.display !== "none", num = (e, a) => { const t = e.getAttribute(a); return t ? +t : NaN; };
const now = performance.now(), pin = q(".pin-mark"), a = q(".wind .arrow"), club = q(CLUB);
if (now - frame.at >= FRESH || on(pin) && !pin.getAttribute("transform")) { const c = field(), l = q(".pin-distance"); frame = { at: now, f: c && c.getBoundingClientRect(), b: l && l.getBoundingClientRect() }; }
const { f, b } = frame;
if (!f || !(f.width > 0)) return null;
const spot = e => { const m = on(e) && /^translate\((-?[\d.]+(?:e[-+]?\d+)?)[ ,]+(-?[\d.]+(?:e[-+]?\d+)?)\)$/.exec(e.getAttribute("transform") || ""); return m ? { x: f.left + +m[1], y: f.top + +m[2] } : null; };
const yards = s => pick(text(s), /(\d+(?:\.\d+)?)\s*y/), tip = spot(pin) || (b && b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 - 12 } : { x: NaN, y: NaN });
const x = spot(q(".x-mark")), r = x && yards(".x-label"), l = q(".aim-line"), line = on(l) ? { x1: f.left + num(l, "x1"), y1: f.top + num(l, "y1"), x2: f.left + num(l, "x2"), y2: f.top + num(l, "y2") } : null;
const g = q(".landing-mark:not(.air-note)"), gy = on(g) ? parseFloat(g.style.top) : NaN, gr = gy === gy ? yards(".landing-mark:not(.air-note) .landing-label") : null;
const dist = pick(text(".pin-distance"), /^(\d+(?:\.\d+)?)\s*y$/), putt = /^PT/.test(club ? club.getAttribute("label") || "" : ""), aerial = !!x || !!line || Math.abs(tip.y - f.top - 0.03 * f.height - 38) > 3;
slide();
if (cam.key !== dist + "" + putt || aerial) { cam.key = dist + "" + putt; cam.v = 0; cam.putt = putt; cam.max = document.documentElement.classList.contains("touch") ? 0 : putt ? dist || 0 : 50 / 3.2; }
return { x: f.left, y: f.top, w: f.width, h: f.height, pinX: tip.x, pinY: tip.y, dist, hgt: pick(text(".pin-height"), /^(-?\d+(?:\.\d+)?)\s*m$/),
putt, aerial, moved: cam.v,
mark: r ? { ...x, r } : null, line: line && Object.values(line).every(Number.isFinite) ? line : null, land: gr ? { y: gy, r: gr } : null,
aim: aim(true), half, arrow: a ? pick(a.style.transform || "", /^rotate\((-?[\d.]+(?:e-?\d+)?)deg\)$/) : null };
}
const lim = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
let gaugeKey = "", gaugeWas = null;
const stored = () => { try { return localStorage.getItem("pangyaweb.layout.v1"); } catch (e) { return null; } };
function custom(raw, id, touch, iw, ih) { try { const D = JSON.parse(raw).devices[`${touch ? "touch" : "mouse"}.${!touch ? "desktop" : Math.min(iw, ih) < 600 ? "phone" : "tablet"}.${iw >= ih ? "landscape" : "portrait"}`]; return D.presets[D.active].elements[id] || {}; } catch (e) { return {}; } }
function moved(set, B, C, k, iw, ih) {
const p = q(".hl-safe-probe"), r = p && p.getBoundingClientRect(), P = r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: 0, y: 0, w: iw, h: ih };
const side = { l: 0, c: 0.5, r: 1, t: 0, m: 0.5, b: 1 }, r1 = v => Math.round(v * 10) / 10;
const third = (v, a) => a[v < 1 / 3 ? 0 : v > 2 / 3 ? 2 : 1], at = set.at || (() => { const a = third((B.y - P.y) / P.h, "tmb") + third((B.x - P.x) / P.w, "lcr"), u = side[a[1]], v = side[a[0]]; return { anchor: a, dx: r1(B.x + B.w * (u - 0.5) - P.x - P.w * u), dy: r1(B.y + B.h * (v - 0.5) - P.y - P.h * v) }; })();
const keep = (v, n, a, m) => n >= m ? a + m / 2 : Math.min(a + m - n / 2, Math.max(a + n / 2, v)), u = side[at.anchor[1]], v = side[at.anchor[0]];
return { cx: keep(P.x + P.w * u + at.dx + C.w * k * (0.5 - u), C.w * k, P.x, P.w), cy: keep(P.y + P.h * v + at.dy + C.h * k * (0.5 - v), C.h * k, P.y, P.h) };
}
function vane() {
const c = q(".original-hud"), b = c && c.getBoundingClientRect();
if (!b || b.width < 100 || b.height < 100) return null;
const iw = window.innerWidth, ih = window.innerHeight, s = Math.min(b.height / 480, b.width / 700), W = b.width / s, H = b.height / s, set = custom(stored(), "hud.wind", document.documentElement.classList.contains("touch"), iw, ih), k = lim(set.scale, 0.8, 1.8, 1);
let x = b.left + (W - 50) * s, y = b.top + (H - 57) * s;
if (set.at || k !== 1) {
const x0 = Math.max(0, W - 114), y0 = Math.max(0, H - 122), B = { x: b.left + (x0 + W) / 2 * s, y: b.top + (y0 + H) / 2 * s, w: (W - x0) * s, h: (H - y0) * s }, { cx, cy } = moved(set, B, B, k, iw, ih);
x = cx + k * (x - B.x); y = cy + k * (y - B.y);
}
return { x: x - b.left, y: y - b.top, u: s * k };
}
function gauge() {
const c = q(".original-hud"), b = c && c.getBoundingClientRect();
if (!b || b.width < 100 || b.height < 100) return null;
const touch = document.documentElement.classList.contains("touch"), club = q(CLUB), putt = /^PT/.test(club ? club.getAttribute("label") || "" : ""), iw = window.innerWidth, ih = window.innerHeight;
const raw = stored(), key = [b.left, b.top, b.width, b.height, iw, ih, touch, putt, raw].join();
if (key === gaugeKey) return gaugeWas;
const set = custom(raw, "hud.bar", touch, iw, ih), s = Math.min(b.height / 480, b.width / 700), W = b.width / s, H = b.height / s, Y = H - 62;
const L = touch ? Math.max(360, Math.min(W - 276, 0.6 * W)) : 360, w = lim(set.w, 0.8, 1.6, 1), h = lim(set.h, 0.8, 3, touch ? 1.7 : 1), thin = Math.min(w, h);
let k = lim(set.scale, 0.8, 1.8, 1); if (k * thin < 0.8) k = Math.min(1.8, 0.8 / thin);
const mid = putt ? Y - 0.5 : Y + 4.5, top = putt ? Y - 17 : Y - 6, end = Y + 26, tall = (y, f) => y < top ? y + (top - mid) * (f - 1) : y > end ? y + (end - mid) * (f - 1) : mid + (y - mid) * f;
const box = (g, f) => { const x0 = 90, x1 = Math.min(W, 155 + L * g), y0 = Math.max(0, tall(Y - 36, f)), y1 = Math.min(H, tall(Y + 47, f)); return { x: b.left + (x0 + x1) / 2 * s, y: b.top + (y0 + y1) / 2 * s, w: (x1 - x0) * s, h: (y1 - y0) * s }; };
let X = x => b.left + x * s, V = y => b.top + tall(y, h) * s;
if (set.at || k !== 1 || w !== 1 || h !== 1) {
const C = box(w, h), { cx, cy } = moved(set, box(1, 1), C, k, iw, ih), X0 = X, V0 = V;
X = x => cx + k * (X0(x) - C.x); V = y => cy + k * (V0(y) - C.y);
}
const x0 = X(140);
gaugeKey = key;
return gaugeWas = { x0, px: X(140 + L * w) - x0, y0: V(putt ? Y - 10 : Y), y1: V(Y + 9), set: JSON.stringify(set) };
}
function bar() {
const g = gauge(), b = g && q(".original-hud").getBoundingClientRect(), d = window.devicePixelRatio || 1;
if (!g) return null;
const key = [b.left, b.width, b.height, d, ...(g.set === "{}" ? [] : [g.set])].join(), m = seen && seen.key === key ? seen : recall(key);
const u = m && m.n > 7 && !m.part ? 1 : d;
return m && m.x0 !== null ? { x0: m.x0 * u, px: m.px * u, u } : { x0: g.x0 * u, px: g.px * u, u };
}
const STORE = "pangya-lite-bar";
let seen = null;
function recall(key) {
let m = null;
try { m = JSON.parse(localStorage.getItem(STORE)); } catch (e) {  }
const ok = m && m.key === key && Number.isFinite(m.x0) && m.px > 50;
return seen = { key, a: null, b: null, n: 0, part: false, x0: ok ? m.x0 : null, px: ok ? m.px : null };
}
function measure(e) {
const g = e.pointerType === "touch" ? null : q(BAR), max = g && +g.getAttribute("max"), t = g && g.getAttribute("target"), v = t && max > 0 ? t / max : 0, x = e.clientX;
if (!(v > 0.02 && v < 0.999)) return;
const was = bar(), m = seen;
if (!was || !m) return;
const at = p => m.a[0] + (p - m.a[1]) * (m.b[0] - m.a[0]) / (m.b[1] - m.a[1]);
if (!m.a || m.b[0] > m.a[0] && !(Math.abs(at(v) - x) < 0.1)) { m.a = m.b = [x, v]; m.n = 0; }
m.n++; if (x % 1) m.part = true;
if (x < m.a[0]) m.a = [x, v];
if (x > m.b[0]) m.b = [x, v];
const w = m.b[0] - m.a[0], len = w && w / (m.b[1] - m.a[1]), old = was.px / was.u;
if (m.n < 3 || !(len > 50 && len < 5000)) return;
const px = w >= 40 ? len : Math.abs(len / old - 1) < 0.01 ? old : 0, x0 = x - v * px;
if (!px || m.x0 !== null && Math.abs(x0 - m.x0) < 0.02 && Math.abs(px - m.px) < 0.05) return;
m.x0 = x0; m.px = px;
try { localStorage.setItem(STORE, JSON.stringify({ key: m.key, x0, px })); } catch (_) {  }
}
const cam = { key: "", held: new Set(), at: 0, v: 0, putt: false, max: 0 };
function slide() {
const hud = q(".shot-hud"), swing = !!hud && !/^(idle)?$/.test(hud.dataset.stage || "");
const now = performance.now(), d = [...cam.held], dir = d.some(k => !/^Arrow/.test(k)) ? 0 : +cam.held.has("ArrowUp") - +cam.held.has("ArrowDown");
cam.v = Math.min(cam.max, Math.max(0, cam.v + dir * (cam.putt ? 25 : 30) / 3.2 * (now - cam.at) / 1000)); cam.at = now; if (swing) cam.v = 0;
}
function press(e) {
if (e.type === "blur") { slide(); cam.held.clear(); }
else if (/^(Arrow(Up|Down)|(Shift|Control|Alt|Meta)(Left|Right))$/.test(e.code) && !e.repeat) { slide(); cam.held[e.type === "keydown" ? "add" : "delete"](e.code); }
}
function watch() {
const on = [["pointermove", measure, false], ["keydown", press, true], ["keyup", press, true], ["blur", press, true], ["resize", () => { frame.at = -FRESH; }, true]];
for (const [n, f, capture] of on) addEventListener(n, f, { passive: true, capture });
return () => { for (const [n, f, capture] of on) removeEventListener(n, f, { capture }); };
}
function step(v) {
const b = v > 0 && v < 1 && bar();
return b ? Math.min(1, Math.max(0, (Math.round(b.x0 + v * b.px) - b.x0) / b.px)) : v;
}
function spot(v) {
const b = v > 0 && v <= 1 && bar(), g = b && gauge();
return g ? { x: (b.x0 + v * b.px + 0.5) / b.u, y0: g.y0, y1: g.y1 } : null;
}
return { read, sight, bar, step, spot, watch, vane };
})();
const PGHole = (() => {
const RAD = Math.PI / 180, FILE = /\/assets\/hole-view-[^/?#]+\.js(?:[?#]|$)/, SPOT = "updateAimReadout";
const STATE = "st" + "ate", BALL = "ba" + "ll", POWER = "po" + "wer";
let views = [], tried = new Set(), busy = false, ref = null;
function inside() {
try { const e = document.querySelector(".shot-hud [max]"), C = e && customElements.get(e.localName); return !!C && e.constructor === C; } catch (e) { return false; }
}
const files = () => [...new Set([...performance.getEntriesByType("resource").map(e => e.name), ...[...document.querySelectorAll("link[rel=modulepreload][href], script[src]")].map(e => e.href || e.src)])].filter(u => FILE.test(u) && new URL(u).origin === location.origin && !tried.has(u));
async function find() {
if (busy || !inside()) return;
busy = true;
for (const u of files()) {
tried.add(u);
try {
const m = await import(u);
for (const C of Object.values(m)) if (typeof C === "function" && C.prototype && typeof C.prototype[SPOT] === "function" && !views.includes(C)) { views.push(C); arm(C); }
} catch (e) {  }
}
busy = false;
}
const armed = new Set();
function arm(C) {
if (armed.has(C)) return;
const P = C.prototype, old = P[SPOT];
const once = function (...a) {
if (P[SPOT] === once) { P[SPOT] = old; armed.delete(C); }
try { ref = new WeakRef(this); } catch (e) {  }
return old.apply(this, a);
};
try { P[SPOT] = once; if (P[SPOT] === once) armed.add(C); } catch (e) {  }
}
const ITEM = 402653184, SAFE = [ITEM + 40, ITEM + 45], MAST = [ITEM, ITEM + 17, ITEM + 130];
const TRY = f => { try { return f(); } catch (e) { return null; } };
function more(v, s, b, cup) {
const W = v.world, dx = cup.x - b.x, dz = cup.z - b.z, L = Math.hypot(dx, dz), S = v.shotStatus, item = S && S.armed && !S.failed ? S.armed : 0;
return {
aim: TRY(() => { const a = (v.aim + Math.atan2(dx, dz)) / RAD; return num(a) ? ((a + 540) % 360 + 360) % 360 - 180 : null; }),
rain: typeof v.raining === "boolean" ? v.raining : null,
at: TRY(() => [b.x, b.y, b.z, cup.x, cup.y, cup.z].every(num) ? { p: [b.x, b.y, b.z], cup: [cup.x, cup.y, cup.z] } : null),
lie: TRY(() => {
if (item && !(item >= ITEM && item <= ITEM + 132) || !S || typeof v.raining !== "boolean" || !(L > 0)) return null;
const safe = SAFE.includes(item) || !!v.luckNow().safety, n = !safe && W.lieNormal(s) || { x: 0, z: 0 };
const pct = s.lie === "green" ? 100 : W.dialPower(s, { rain: v.raining, safety: safe, legacyWetSafety: safe && v.raining && !S.wetSafetyFix });
const side = (n.x * dz - n.z * dx) / L, fwd = (n.x * dx + n.z * dz) / L;
return num(side) && num(fwd) && pct > 0 && pct <= 100 ? { side, fwd, pct, safe } : null;
}),
body: TRY(() => {
const P = v.shotProfile, T = P.stats, top = k => P.easySpin ? 30 : Math.min(30, T[k]);
return [T[POWER], T.spin, T.curve].every(k => num(k) && k >= 0) ? { pwr: T[POWER], spin: top("spin"), curve: top("curve"), mast: Array.isArray(S && S.bag) ? S.bag.some(i => MAST.includes(i.typeId) && i.qty > 0) : null } : null;
})
};
}
const alive = v => { const c = v.renderer && v.renderer.domElement; return !!c && c.isConnected; };
const num = Number.isFinite;
function near(dist) {
let v = null;
try {
v = ref && ref.deref();
const s = v && alive(v) && v.active && v.active[STATE], b = s && s[BALL], cup = b && v.world.cup;
if (cup) {
const dx = cup.x - b.x, dz = cup.z - b.z;
if (Math.abs(Math.hypot(dx, dz) / 3.2 - dist) < 0.02) {
const w = typeof v.turnWind === "function" ? v.turnWind() : v.holeWind;
if (w && num(w.speed) && num(w.degree) && w.speed >= 0 && w.speed < 100) {
const deg = Math.atan2(-dx, dz) / RAD - w.degree;
return { ws: w.speed, deg: ((deg + 540) % 360 + 360) % 360 - 180, ...more(v, s, b, cup) };
}
}
}
} catch (e) {  }
for (const C of views) arm(C);
if (!views.length) find();
return null;
}
function far(dist) {
const h = document.getElementById("pangya-lite");
if (!h) return null;
h.setAttribute("data-ask", dist); h.removeAttribute("data-air");
document.dispatchEvent(new Event("pglite-ask"));
const t = h.getAttribute("data-air") || "", [ws, deg] = t.split(",", 2).map(parseFloat), j = t.indexOf("{");
h.removeAttribute("data-ask"); h.removeAttribute("data-air");
return num(ws) && num(deg) ? { ...(j > 0 && TRY(() => JSON.parse(t.slice(j)))), ws, deg } : null;
}
const read = dist => near(dist) || (inside() ? null : far(dist));
return { read, near };
})();
const PGCourse = (() => {
const Y = 3.2, M = 3.2 * 1.094, RAD = Math.PI / 180, SHOWN = 0.0075, WHOLE = 0.06, BRK = 0.00875;
async function index(map, step) {
const out = [];
for (let i = 0; i < map.holes.length; i++) {
const h = await map.load(map.holes[i]), on = (p, k) => { const a = h.at(p[0], p[2]); return (a.find(s => s.kind[0] === k) || a[0] || { y: p[1] }).y; };
const set = (a, k) => a.map(p => [p[0], on(p, k), p[2]]), tees = set(h.tees, "tee"), pins = set(h.pins, "green");
for (const t of tees) for (const p of pins) out.push([i, Math.hypot(p[0] - t[0], p[2] - t[2]) / Y, (p[1] - t[1]) / M, t, p]);
if (step) { if (i % 8 === 0) step(i / map.holes.length); await new Promise(r => setTimeout(r)); }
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
const gap = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const turned = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
const bearing = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]) / RAD;
const usable = q => q.ws > 0 && q.wind !== null && Math.abs(turned(q.wind, 0)) > 0.03 + (q.tol || 0);
const tilt = (n, phi) => { const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD); return { side: -n[0] * s - n[2] * c, fwd: n[0] * c - n[2] * s }; };
const floor = (h, x, y, z, room) => h.at(x, z).filter(a => Math.abs(a.y - y) < room).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
const SUNK = { "70/80": [70, 60], "75/85": [75, 65, 80, 70], "80/85": [80, 75] };
function lie(S) {
const g = floor(S.hole, S.ball[0], S.ball[1], S.ball[2], 0.5);
if (!g) return null;
const k = g.kind, d = k[7] || 0, w = k[8] ? d : 0, hi = k[4] - w, deep = !S.tee && k[0] === "bunker" && SUNK[k[3] - w + "/" + hi] || [];
return { ...(S.tee ? { side: 0, fwd: 0 } : tilt(g.n, S.phi)), pct: k[4], may: [...new Set([hi, ...deep].flatMap(v => [v, v + d]).concat(100))], sink: deep.length > 0, white: /snow|ice/i.test(k[0]) || k[0] === "bunker" && d === -3 };
}
const plain = s => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
function fix(q, seen, near) {
const H = q.hole, P = q.pin, F = q.from, d = q.dist * Y, D = q.trip * Y, w = Math.hypot(F[0] - P[0], F[2] - P[2]), e = 0.0051 * Y, got = [];
if (!(d > 0.1 && D > 0.1 && w > 0.1)) return null;
const cos = r => Math.min(1, Math.max(-1, (d * d + w * w - r * r) / (2 * d * w)));
if (D + e < Math.abs(w - d) - e || D - e > w + d + e) return null;
const base = Math.atan2(F[2] - P[2], F[0] - P[0]), lo = Math.acos(cos(D - e)), hi = Math.acos(cos(D + e)), n = Math.min(400, Math.max(2, Math.ceil((hi - lo) * d / 0.1)));
for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
const t = base + side * (lo + (hi - lo) * i / n), x = P[0] + d * Math.cos(t), z = P[2] + d * Math.sin(t), y = P[1] - q.hgt * M, g = floor(H, x, y, z, 0.1);
if (!g || H.out(x, z)) continue;
const phi = bearing([x, 0, z], P), k = tilt(g.n, phi);
if (near && Math.abs(turned(phi, near.phi)) > near.tol) continue;
if (Math.abs(g.y - y) > 0.006 * M + 0.02 + 0.06 * Math.hypot(g.n[0], g.n[2])) continue;
if (seen && Math.hypot(k.side - seen.side, k.fwd - seen.fwd) > 1.5 * BRK) continue;
got.push({ ball: [x, g.y, z], phi, k, kind: g.kind, miss: Math.abs(g.y - y) });
}
if (!got.length) return null;
const a = got.reduce((p, c) => c.miss < p.miss ? c : p);
return got.every(c => c.kind[4] === a.kind[4] && Math.hypot(c.k.side - a.k.side, c.k.fwd - a.k.fwd) < 0.5 * BRK && Math.hypot(c.ball[0] - a.ball[0], c.ball[2] - a.ball[2]) < 2 * Y) ? { ball: a.ball, phi: a.phi } : null;
}
function track(map, idx, changed) {
const me = { state: null, update, choose, rain: v => { wet = v; if (cur && cur.hole) cur.hole.rain(v); } };
let key = "", cur = null, seq = 0, wet = false;
function update(q) {
const page = q.course && q.no ? plain(q.course) + " " + q.no : "", k = [q.dist, q.hgt, q.wind, q.tol, q.ws, page, q.at && [...q.at.p, ...q.at.cup].map(v => v.toFixed(2)), !!q.lie, !!q.putt, !!q.tilt, (q.trips || []).join("/")].join();
if (k === key) return;
key = k;
const turn = q.dist + "," + q.hgt;
if (cur && cur.turn !== turn) { cur.prev = cur.at || null; cur.at = null; cur.turn = turn; }
if (cur && page && cur.page && page !== cur.page) { cur = null; seq++; }
const here = i => page && map.holes[i].courses.some(c => plain(c) + " " + map.holes[i].hole === page);
let hit = idx.filter(m => Math.abs(m[1] - q.dist) <= SHOWN && Math.abs(m[2] - q.hgt) <= SHOWN);
if (q.at && hit.length) {
const on = hit.filter(m => gap(m[3], q.at.p) < 1 && gap(m[4], q.at.cup) < 1);
if (on.length || idx.some(m => (here(m[0]) || cur && cur.ids.includes(m[0])) && gap(m[4], q.at.cup) < 1)) hit = on;
}
if (hit.length) {
const named = hit.filter(m => here(m[0]));
if (named.length) hit = named;
if (usable(q)) { const w = hit.filter(m => { const a = bearing(m[3], m[4]) + q.wind; return Math.abs(a - Math.round(a)) < WHOLE + (q.tol || 0); }); if (w.length) hit = w; }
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
if (exactly(q)) return;
if (cur.find) search(q); else place(q);
if (q.putt && q.lie && cur.hole && !me.state.ball) me.state.spots = guess(q);
}
function exactly(q) {
if (!q.at || !cur.hole) return false;
const pin = (cur.pin ? [cur.pin] : cur.pins).find(p => gap(p, q.at.cup) < 1), [x, y, z] = q.at.p, g = pin && floor(cur.hole, x, y, z, 1);
if (!g) return false;
const ball = [x, g.y, z], phi = bearing(ball, pin);
seq++; cur.pin = pin; cur.find = false; cur.at = ball;
if (usable(q) && !q.tol && Math.abs(phi + q.wind - Math.round(phi + q.wind)) < WHOLE) cur.north = Math.round(phi + q.wind);
me.state = { name: cur.name, hole: cur.hole, ball, pin, phi, wind: null };
return true;
}
const gusty = () => !!cur.hole && !!cur.hole.zones;
function choose(i) { const s = me.state; if (s && s.error) { key = ""; me.state = null; } else if (s && s.options) start(s.options[i].g, s.q, s.page); }
const loaded = (i, c, n, done) => map.load(map.holes[i]).then(h => { c.hole = h; h.rain(wet); done(); }, e => { if (n === seq) { cur = null; me.state = { error: String(e && e.message || e).slice(0, 80), name: c.name }; changed(); } });
function open(i, page) {
const pins = [], n = ++seq;
for (const m of idx) if (m[0] === i && !pins.some(p => p.every((v, a) => Math.abs(v - m[4][a]) < 0.05))) pins.push(m[4]);
const c = cur = { ids: [i], name: label(map.holes, [[i]]), page, pins, find: true, seen: null, pin: null, north: null, hole: null };
me.state = { name: c.name, loading: true };
loaded(i, c, n, () => { if (cur === c) { key = ""; me.state = { name: c.name, lost: true, find: true }; changed(); } });
}
function search(q) {
seq++;
me.state = { name: cur.name, lost: true, find: true, gusty: gusty() };
if (!cur.hole || !usable(q) || !q.lie) return;
const H = cur.hole, d = q.dist * Y, shot = [q.dist, q.hgt].join(), got = [];
cur.pins.forEach((p, i) => {
for (let north = 0; north < 360; north++) {
const phi = north - q.wind, x = p[0] - d * Math.cos(phi * RAD), z = p[2] + d * Math.sin(phi * RAD), y = p[1] - q.hgt * M, g = floor(H, x, y, z, 0.15 + d * 0.0005);
if (!g || Math.abs(g.y - y) > 0.04 + d * 0.0002 * (1 + Math.hypot(g.n[0], g.n[2])) + d * (q.tol || 0) * RAD * Math.hypot(g.n[0], g.n[2]) || /^(water|outOfBounds)$/.test(H.ground(x, z, y + 0.5))) continue;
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
function guess(q) {
const d = q.dist * Y, got = [], out = [];
for (const p of cur.pin ? [cur.pin] : cur.pins) for (let phi = 0; phi < 360; phi += d > 40 ? 0.25 : 0.5) {
const x = p[0] - d * Math.cos(phi * RAD), z = p[2] + d * Math.sin(phi * RAD), y = p[1] - q.hgt * M, g = floor(cur.hole, x, y, z, 0.1);
if (!g || g.kind[0] !== "green") continue;
const t = tilt(g.n, phi), miss = Math.hypot((g.y - y) / 0.03, (t.side - q.lie.side) / 0.3 / BRK, (t.fwd - q.lie.fwd) / 0.3 / BRK);
if (miss < 3) got.push({ hole: cur.hole, ball: [x, g.y, z], pin: p, phi, miss });
}
got.sort((a, b) => a.miss - b.miss);
for (const a of got) if (out.length < 6 && out.every(b => Math.hypot(a.ball[0] - b.ball[0], a.ball[2] - b.ball[2]) > Y / 2)) out.push(a);
return out;
}
function start(g, q, page) {
const m = g[0], ids = g.map(x => x[0]), old = cur && cur.ids.includes(m[0]) ? cur : null;
cur = { ids, name: old ? old.name : label(map.holes, g), page: page || old && old.page || "", tee: m[3], pin: m[4], north: old ? old.north : null, hole: old ? old.hole : null, at: m[3], prev: null, turn: q.dist + "," + q.hgt };
if (usable(q)) { const a = bearing(m[3], m[4]) + q.wind; if (Math.abs(a - Math.round(a)) < WHOLE + (q.tol || 0)) cur.north = Math.round(a); }
const c = cur, n = ++seq, done = () => { if (n === seq) { me.state = { name: c.name, hole: c.hole, ball: c.tee, pin: c.pin, phi: bearing(c.tee, c.pin), tee: true, wind: sure(bearing(c.tee, c.pin)) }; changed(); } };
if (c.hole) { done(); return; }
me.state = { name: c.name, loading: true };
loaded(m[0], c, n, done);
}
const sure = phi => cur.north === null ? null : turned(cur.north - phi, 0);
function place(q) {
seq++;
me.state = { name: cur.name, lost: true, gusty: gusty() };
if (!cur.hole) return;
const from = cur.prev, trips = from && q.trips || [], w = byWind(q), agree = w && trips.some(t => Math.abs(Math.hypot(w.ball[0] - from[0], w.ball[2] - from[2]) / Y - t) < 0.05);
const tol = q.tol || 0, near = tol && cur.north !== null && usable(q) ? { phi: cur.north - q.wind, tol: tol + 0.1 } : undefined;
let a = null, exact = false;
if (tol || !agree) for (const trip of trips) { const at = { hole: cur.hole, pin: cur.pin, from, trip, dist: q.dist, hgt: q.hgt }; a = a || fix(at, null, near) || q.tilt && fix(at, q.tilt, near); }
exact = !!a;
if (a && cur.north === null && usable(q) && Math.abs(a.phi + q.wind - Math.round(a.phi + q.wind)) < WHOLE + tol) cur.north = Math.round(a.phi + q.wind);
a = a || w;
if (!a) return;
cur.at = a.ball;
me.state = { name: cur.name, hole: cur.hole, ball: a.ball, pin: cur.pin, phi: a.phi, wind: exact ? sure(a.phi) : null };
}
function byWind(q) {
if (cur.north === null || !usable(q)) return null;
const phi = cur.north - q.wind, d = q.dist * Y, x = cur.pin[0] - d * Math.cos(phi * RAD), z = cur.pin[2] + d * Math.sin(phi * RAD), y = cur.pin[1] - q.hgt * M;
const s = floor(cur.hole, x, y, z, 0.15 + d * 0.0005);
if (q.tol && !(s && Math.abs(s.y - y) < 0.045)) {
for (let i = 1; i <= 40; i++) for (const v of [-1, 1]) {
const f = phi + v * i / 40 * (q.tol + 0.05), a = cur.pin[0] - d * Math.cos(f * RAD), b = cur.pin[2] + d * Math.sin(f * RAD), g = floor(cur.hole, a, y, b, 0.045);
if (g && !cur.hole.out(a, b)) return { ball: [a, g.y, b], phi: f };
}
}
return s && !cur.hole.out(x, z) ? { ball: [x, s.y, z], phi } : null;
}
return me;
}
function land(S, path, shot, plan, low = path.low || 0, rise = path.rise) {
const c = Math.cos(S.phi * RAD), s = Math.sin(S.phi * RAD), b = S.ball;
const put = ([x, y, z]) => [b[0] + (z * c - x * s) * Y, b[1] + y * M, b[2] - (z * s + x * c) * Y], raw = [b, ...path.map(put)];
low = shot === 3 ? Math.min(low, raw.length - 1) : 0;
const { P, hit } = PGRoll.skim(S.hole, raw, low, low && rise ? rise.map(p => [...put(p), p[3]]) : null);
if (hit) return { ...out(S, hit.point, true), crash: true };
const flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), end = P[P.length - 1], near = plan ? Math.max(8, 0.03 * flat(b, end)) : 0;
for (let i = low + (low && rise ? 2 : 1); i < P.length; i++) {
const h = S.hole.sweep(P[i - 1], P[i], 0);
if (!h || flat(h.point, b) < 3 * Y) continue;
if (plan && flat(h.point, end) <= near) break;
return out(S, h.point, true);
}
if (plan) return out(S, end, false);
return { kind: "outOfBounds", carry: flat(end, b) / Y, left: flat(end, S.pin) / Y, short: false };
}
function out(S, p, short) {
const flat = q => Math.hypot(p[0] - q[0], p[2] - q[2]) / Y;
return { kind: S.hole.ground(p[0], p[2], p[1] + 0.5), carry: flat(S.ball), left: flat(S.pin), short };
}
return { index, track, land, lie, fix };
})();
const PGAim = (() => {
const RAD = Math.PI / 180, OK = "#3DDC84", TURN = "#F2C14E", DARK = "#0F1D17";
const FOC = 1 / (1.5 * Math.tan(27.5 * RAD)), U = 3.2;
const LIFT = 0.3 / U, TILT = 0.12, N2 = 1 + TILT * TILT, N = Math.sqrt(N2);
function solve(rows) {
const I = [0, 1, 2], M = I.map(i => [...I.map(j => rows.reduce((t, r) => t + r[4] * r[i] * r[j], 0)), rows.reduce((t, r) => t + r[4] * r[i] * r[3], 0), ...I.map(j => +(i === j))]);
for (const i of I) {
let k = i; for (let j = i + 1; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
[M[i], M[k]] = [M[k], M[i]];
if (Math.abs(M[i][i]) < 1e-9) return null;
for (const j of I) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c < 7; c++) M[j][c] -= f * M[i][c]; }
}
return { p: I.map(i => M[i][3] / M[i][i]), V: I.map(i => I.map(j => M[i][4 + j] / M[i][i])) };
}
const spread = (V, g) => Math.sqrt(Math.max(0, g.reduce((t, x, i) => t + g.reduce((q, y, j) => q + x * y * V[i][j], 0), 0)));
function high(v, off, dz, zm, eye) {
const f = FOC * v.h, cx = v.x + v.w / 2, cy = v.y + v.h / 2, o = off * RAD, l = v.line, pts = v.pinX === v.pinX ? [[v.pinX, v.pinY, v.dist * Math.cos(o), v.dist * Math.sin(o), 0, 0, v.dist * (v.loose || 1e-4)]] : [], zd = 0.01 + 0.001 * Math.abs(dz);
if (v.mark) pts.push([v.mark.x, v.mark.y, v.mark.r, 0, zm ? zm.z : 0, zm ? zm.sd : 300, 0]);
if (l && l.x1 > v.x - 63 && l.x1 < v.x + v.w + 63 && l.y1 > v.y - 63 && l.y1 < v.y + v.h + 63) pts.push([l.x1, l.y1, 0, 0, -dz, zd, 0]);
const len = l ? Math.hypot(l.x2 - l.x1, l.y2 - l.y1) : 0, n = len > 20 ? [(l.y2 - l.y1) / len, (l.x2 - l.x1) / len] : null, c = n && -(n[0] * (l.x1 - cx) + n[1] * (cy - l.y1)) / f;
const straight = !!n && Math.abs(l.x1 - cx) < 0.05 && Math.abs(l.x2 - cx) < 0.05;
let a = v.dist, h = 100, m = null;
for (let i = 0; i < 12; i++) {
const rows = [], deep = (u, z) => Math.max(0.05 * h, Math.abs(TILT * (u - a) + N2 * h - z)), e = 0.1 / f;
for (const [x, y, u, w, z, dv, dw] of pts) {
const q = (cy - y) / f, r = (x - cx) / f, d = e * deep(u, z);
rows.push([1 - q * TILT, N2 * q, 0, u * (1 - q * TILT) + z * (TILT + q), 1 / (d * d + ((TILT + q) * dv) ** 2)],
[-r * TILT, N2 * r, N, N * w - r * (TILT * u - z), 1 / (d * d + (r * dv) ** 2 + dw * dw)]);
}
if (n && h > 1 - dz) {
const d = TILT * -a + N2 * h + dz, k = Math.max(1, Math.abs(d) < 0.1 * h ? 10 : Math.hypot(-N * m0(m) / d * f + cx - l.x2, cy - f * (-a - TILT * dz) / d - l.y2) / len);
rows.push([-n[1] - c * TILT, c * N2, -n[0] * N, n[1] * TILT * dz - c * dz, 1 / ((e * k * deep(0, -dz)) ** 2 + ((c - n[1] * TILT) * zd) ** 2)]);
}
if (!l || straight) rows.push([0, 0, N, 0, !straight && v.mark ? 0.01 : 1 / (e * h) ** 2]);
if (eye) rows.push([1, 0, 0, eye.a, 1 / eye.sa ** 2], [0, 1, 0, eye.h, 1 / eye.sh ** 2]);
rows.push([1e-3, 0, 0, 1e-3 * v.dist, 1], [0, 1e-3, 0, 0.1, 1]);
m = solve(rows); if (!m) return null;
a = m.p[0]; h = Math.min(1100, Math.max(2, m.p[1]));
}
return m.p[1] > 1 && m.p[1] < 1100 ? { a: m.p[0], h: m.p[1], s: m.p[2], V: m.V } : null;
}
const m0 = m => m ? m.p[2] : 0;
function level(v, off, dz, mem, ground, aim) {
const M = v.mark; if (!M) return null;
const g = ground && (ground(M.r) ?? 0), rough = ground ? Math.abs((ground(M.r, 0.03) ?? 0) - (ground(M.r, -0.03) ?? 0)) : 0,
old = mem.z && mem.z.key === v.dist ? mem.z : null, gone = old ? Math.hypot((off - old.off) * RAD * M.r, M.r - old.r) : 0;
const now = [v.pinX, v.pinY, M.x, M.y], t = performance.now(); if (!mem.now || mem.off !== aim) { mem.off = aim; mem.since = t; }
const still = !!mem.now && now.every((x, i) => Math.abs(x - mem.now[i]) < 0.05) || t - mem.since > 600; mem.now = now;
let bad = false, best = old ? { z: old.z, sd: old.sd + 0.1 * gone } : { z: 0, sd: 5 };
if (g !== null && g !== undefined) best = { z: g + LIFT - dz, sd: 0.05 + 0.0005 * M.r + rough };
if (still) {
const c = high(v.fine || !v.half ? v : { ...v, loose: 1 }, off, dz, null);
if (c) {
const q = (v.y + v.h / 2 - M.y) / (FOC * v.h), k = TILT + q, z = (c.a * (1 - q * TILT) + N2 * q * c.h - M.r * (1 - q * TILT)) / k, sd = 0.05 + spread(c.V, [(1 - q * TILT) / k, N2 * q / k, 0]);
bad = !!old && Math.abs(z - old.z) > 4 * (sd + old.sd + 0.1 * gone);
if (sd < best.sd || bad && (g === null || g === undefined)) best = { z, sd };
}
if (!old || bad || best.sd < old.sd + 0.1 * gone) mem.z = { ...best, off, r: M.r, key: v.dist };
}
return best;
}
const turn = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
function spring(v, s, to, t, dt) { const n = 2 / t, r = n * dt, i = 1 / (1 + r + 0.48 * r * r + 0.235 * r * r * r), a = v - to, o = (s + n * a) * dt; return [to + (a + o) * i, (s - n * o) * i]; }
const vague = (v, mem) => (v.half || 0.005) + 0.005 * Math.abs(mem.yaw ? mem.yaw.s : 0);
function heading(mem, off, dt) {
let c = mem.yaw, a = c ? turn(c.v, off) : 0;
if (!c || !(dt >= 0) || Math.abs(a) < 1e-3 && Math.abs(c.s) < 0.01) { mem.yaw = { v: off, s: 0 }; return off; }
mem.busy = true;
[c.v, c.s] = spring(off + a, c.s, off, 0.15, dt); return c.v;
}
function yawOf(v, c, see) {
const d = TILT * (v.dist * Math.cos(see * RAD) - c.a) + N2 * c.h, sin = d > 0 ? ((v.pinX - v.x - v.w / 2) * d / (FOC * v.h * N) + c.s) / v.dist : 2;
return Math.abs(sin) < 1 ? Math.asin(sin) / RAD : null;
}
function eyed(v, see, off, dz, zm, mem, ground) {
const e = mem.eye; if (e && e.calm && !mem.busy && e.x === v.pinX && e.y === v.pinY && e.off === off) return e.m;
const tol = vague(v, mem), fit = was => { const m = high({ ...v, loose: 1 }, see, dz, zm, was), raw = m && yawOf(v, m, see), far = raw === null ? 0 : turn(raw, see); return m && Math.abs(far) > tol && high(v, see + Math.sign(far) * tol, dz, zm, was) || m; };
const c = fit(); mem.eye = null; if (!c) return null;
const sd = i => Math.sqrt(Math.max(0, c.V[i][i])), g = ground ? ground(c.a, see) ?? 0 : 0;
const out = { g, gs: 0, d: 0 }; let m = c;
if (e && v.dt >= 0) [out.g, out.gs] = spring(e.g, e.gs, g, 0.35, v.dt);
if (e && mem.busy) {
const dh = out.g - e.g, was = { a: e.a, h: e.h + dh, sa: Math.hypot(e.sa, 0.001 * e.h), sh: Math.hypot(e.sh, 0.001 * e.h + 0.2 * Math.abs(dh)) };
out.d = e.d + 0.4 * (c.h - was.h - e.d); was.sh = Math.hypot(was.sh, 2 * out.d);
if (Math.abs(c.h - was.h) < 4 * Math.hypot(sd(1), was.sh) && Math.abs(c.a - was.a) < 4 * Math.hypot(sd(0), was.sa)) m = fit(was) || c;
}
mem.eye = { ...out, a: m.a, h: m.h, sa: Math.sqrt(Math.max(1e-8, m.V[0][0])), sh: Math.sqrt(Math.max(1e-8, m.V[1][1])), x: v.pinX, y: v.pinY, off, m, calm: !mem.busy };
return m;
}
function sighted(v, see, off, dz, zm, mem, ground) {
const c = v.pinX === v.pinX && v.half && Math.abs(off) < 80 ? eyed(v, see, off, dz, zm, mem, ground) : null, raw = c ? yawOf(v, c, see) : null;
if (raw === null) { mem.pin = null; return see; }
const p = mem.pin, n = p && p.off === off && Math.abs(p.x - v.pinX) < 0.02 ? p.n + 1 : 0; mem.pin = { x: v.pinX, off, n };
const real = n > 3 ? Math.min(off + v.half, Math.max(off - v.half, raw)) : raw;
return Math.abs(turn(real, see)) < 0.3 + 0.5 * Math.abs(turn(see, off)) ? real : see;
}
function camera(v, dz, off, world, lift, ahead, mem) {
const back = v.putt ? 15 : 20, up = v.putt ? 7 : 5, P = v.putt ? -0.22689 : lift > 0 ? -Math.atan2(lift * U, back + 60) : 0;
const a = ((world ? world.phi : 0) - off) * RAD, t = [Math.cos(a), -Math.sin(a)], b = world ? world.ball : [0, 0, 0];
const from = [b[0] + t[0] * ahead * U, b[1], b[2] + t[1] * ahead * U], want = [from[0] - t[0] * back, 0, from[2] - t[1] * back], tilt = e => Math.atan2(e[1] - from[1], Math.hypot(e[0] - from[0], e[2] - from[2]));
const old = mem && v.dt >= 0 && mem.cam && mem.cam.world === !!world ? mem.cam : null, k = old ? 1 - 0.88 ** (v.dt * 60) : 1;
const done = (at, free = at, arm = 1 / 0) => { if (mem) { if (old && (at.some((x, i) => Math.abs(x - old.at[i]) > 0.005) || Math.abs(arm - old.arm) > 0.005)) mem.busy = true; mem.cam = { at, free, arm, world: !!world }; } const x = at[0] - b[0], z = at[2] - b[2]; return { u: (x * t[0] + z * t[1]) / U, s: (x * t[1] - z * t[0]) / U, v: (at[1] - b[1]) / U, P: P - tilt(at) + tilt(want) }; };
const mix = (p, q, n) => p.map((x, i) => x + (q[i] - x) * n);
if (!world) { if (ahead) from[1] += dz * U * Math.min(1, ahead / v.dist); want[1] = from[1] + up + lift * U; return done(old ? mix(old.at, want, k) : want); }
const H = world.hole, y = (x, z, top = 1 / 0) => { const g = H.under(x, z, top); return g && g.y; };
if (ahead) { const p = y(from[0], from[2]), q = y(b[0], b[2]); if (p !== null && q !== null) from[1] += p - q; }
const g = y(want[0], want[2]);
want[1] = Math.max(from[1] + up + lift * U, (g === null ? -1 / 0 : g) + 0.5);
const gap = p => Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]), clear = p => { const h = gap(p) > 0.001 && H.sweep(b, p, 0); return h ? h.t * gap(p) : 1 / 0; };
const free = old ? mix(old.arm < 1 / 0 ? old.free : old.at, want, k) : want, room = Math.min(clear(want), old && free.some((x, i) => Math.abs(x - want[i]) > 5e-4) ? clear(free) : 1 / 0), full = gap(free);
let at = free, arm = old ? old.arm : 1 / 0;
if (room < 1 / 0 || arm < 1 / 0) {
const c = Math.min(full, Math.max(4, room - 4)); arm = c <= arm ? c : arm + (c - arm) * k;
if (room === 1 / 0 && full - arm < 0.001) arm = 1 / 0;
if (arm < full) at = mix(b, free, arm / full);
}
const low = y(at[0], at[2], Math.max(at[1], b[1]) + 0.5);
if (low !== null && at[1] < low + 0.5) at = [at[0], low + 0.5, at[2]];
return done(at, free, arm);
}
function project(v, c, u, w, z) {
const f = FOC * v.h, C = Math.cos(c.P), S = Math.sin(c.P), a = u - c.u, b = z - c.v, d = a * C + b * S;
return { x: f * (w - c.s) / d, y: v.y + v.h / 2 - f * (b * C - a * S) / d, d };
}
const least = (hi, ok) => { let lo = 0; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; ok(m) ? hi = m : lo = m; } return hi; };
function steady(mem, off) { const t = performance.now(); if (mem.o !== off) { mem.t = mem.o === undefined ? -1 / 0 : t; mem.o = off; } return mem.still = t - mem.t > 600; }
function low(v, dz, off, mem, world, ground) {
const o = off * RAD, side = v.dist * Math.sin(o), dx = v.pinX - v.x - v.w / 2, still = steady(mem, off) && Math.abs(v.pinX - mem.x) < 0.3, moved = v.moved || 0;
mem.x = v.pinX;
if (v.putt) {
if (still && Math.abs(off) > (v.fine ? 0.015 : 0.07) && dx * side > 0 && Math.abs(dx) < v.w / 2 - 49) {
const far = l => project(v, camera(v, dz, off, world, 0, l), v.dist * Math.cos(o), side, dz), l = least(v.dist, m => { const p = far(m); return !(p.d > 0) || Math.abs(p.x) >= Math.abs(dx); });
mem.l = l < 0.12 * (v.dist + 4.7) ? 0 : l - moved;
}
return camera(v, dz, off, world, 0, Math.min(v.dist, Math.max(0, moved + (mem.l || 0))), mem);
}
let c = Math.min(moved, 50 / U);
if (c && v.land && v.land.r > 40) {
const r = v.land.r, z = ground ? ground(r) : null, m = least(50 / U, m => project(v, camera(v, dz, off, world, m, 0), r, 0, z === null ? dz * Math.min(1, r / v.dist) : z).y <= v.land.y);
if (Math.abs(m - c) < 0.5 + 0.1 * c) c = m;
}
return camera(v, dz, off, world, c, 0, mem);
}
function frame(world, way) {
const a = (world.phi - way) * RAD, c = Math.cos(a), s = -Math.sin(a), [X, Y, Z] = world.ball;
return p => { const x = p[0] - X, z = p[2] - Z; return [(x * c + z * s) / U, (x * s - z * c) / U, (p[1] - Y) / U]; };
}
function spot(v, deg, off, mem, world) {
const mid = v.x + v.w / 2, u = Math.max(9, v.h / 72), edge = v.w / 2 - 3 * u, left = deg + off, L = left * RAD, o = off * RAD, dir = Math.sign(left);
const ok = Math.abs(left) <= 0.0501, dz = (v.hgt || 0) * 1.094, top = v.y + 4 * u, end = v.y + 0.8 * v.h, fit = y => Math.min(end, Math.max(top, y));
const out = (x, y) => Math.abs(x - mid) > edge ? { kind: "arrow", x: mid + dir * edge, y: fit(y), u, ok, dir } : { kind: "ring", x, y: fit(y), u, ok, dir };
const l = v.line, my = v.y + v.h / 2, axis = v.aerial && l && Math.abs(l.y2 - l.y1) > 1 ? l.x1 + (l.x2 - l.x1) * (my - l.y1) / (l.y2 - l.y1) : mid;
const arrow = () => Math.abs(left) < 0.005 ? out(axis, my) : { kind: "arrow", x: Math.min(mid + edge, Math.max(mid - edge, axis + dir * 6 * u)), y: my, u, ok: false, dir };
if (v.beat && !mem.busy) v.dt = Math.min(v.dt, v.beat); mem.busy = false;
if (!v.aerial) mem.now = mem.yaw = mem.tap = mem.eye = null; else mem.cam = null;
mem.lens = null;
if (!v.dist) return arrow();
const ground = world ? (r, way = off) => { const a = (world.phi - way) * RAD, g = world.hole.under(world.ball[0] + Math.cos(a) * r * U, world.ball[2] - Math.sin(a) * r * U, 1 / 0); return g ? (g.y - world.ball[1]) / U : null; } : null;
if (v.aerial) {
mem.k = null; mem.l = 0;
const g = heading(mem, off, v.dt), zm = level(v, g, dz, mem, ground && ((r, more = 0) => ground(r, g + more)), off), see = v.fine ? g : sighted(v, g, off, dz, zm, mem, ground), T = L + turn(see, off) * RAD, c = high(see === g ? v : { ...v, fine: true }, see, dz, zm); if (!c) return arrow();
const f = FOC * v.h, cy = v.y + v.h / 2, y0 = y => (cy - y) / f;
const put = (A, w, z = 0) => { const d = TILT * A + N2 * c.h - z; return { x: mid + f * N * (w - c.s) / d, y: cy - f * (A + TILT * z) / d, d }; };
const p = put(v.dist * Math.cos(T) - c.a, v.dist * Math.sin(T)), X = (p.x - mid) / p.d, sd = spread(c.V, [X * TILT, -X * N2, -f * N / p.d]);
if (!(p.d > 0) || sd > 0.012 * v.h + 0.1 * Math.abs(p.x - axis)) return arrow();
if (world) { const at = frame(world, see); mem.lens = q => { const [A, w, z] = at(q), k = put(A - c.a, w, z - dz); return k.d > 2 ? k : null; }; }
if (Math.abs(left) >= 85) return arrow();
if (v.trick && ground) {
const far = tip(world, deg, v.trick, mem), at = r => { const g = ground(r, -deg); return g === null ? null : put(r * Math.cos(T) - c.a, r * Math.sin(T), g + LIFT - dz); }, seen = k => k && k.d > 0 && k.y >= top && k.y <= end && Math.abs(k.x - mid) <= edge;
const fit = m => { const g = ground(m, -deg), a = g !== null && put(m - c.a, 0, g + LIFT - dz); return seen(a) && a.y >= top + 2 * u && seen(at(m)); }, near = k => k && k.d > 0 && k.y >= v.y - 2 * u && k.y <= end && Math.abs(k.x - mid) <= edge;
const id = [deg, v.trick, ...world.ball].join(), stay = mem.stay && mem.stay.id === id ? mem.stay.r : 0;
let k = null; mem.stay = null;
if (far > 0) {
let r = stay && (Math.abs(left) < 0.3 || !fit(far)) && near(at(stay)) ? stay : fit(far) ? far : 0;
if (!r) {
r = far; do r -= 2; while (r > 5 && !fit(r));
if (r > 5) for (let i = 0, hi = Math.min(far, r + 2); i < 8; i++) { const m = (r + hi) / 2; if (fit(m)) r = m; else hi = m; }
else { r = far; while (r > 5 && !seen(at(r))) r -= 2; }
}
k = r > 5 ? at(r) : null;
if (near(k) && r < far) mem.stay = { id, r };
}
return near(k) ? out(k.x, k.y) : Math.abs(left) > 1 ? { kind: "arrow", x: mid + dir * edge, y: my, u, ok: false, dir } : arrow();
}
const flat = ground ? ground(v.dist, -deg) : 0;
if (flat === null || Math.abs(deg) > 10 && ground) {
const spots = reach(world, deg, Math.max(v.dist, v.tap ? v.tap[0] + 12 : 0), mem), seen = spots.map(([r, z]) => [r, put(r * Math.cos(T) - c.a, r * Math.sin(T), z - dz)]).filter(([, k]) => k.d > 0 && k.y >= top && k.y <= end && Math.abs(k.x - mid) <= edge);
const k = v.tap && seen.find(([r]) => r > v.tap[0] + 2 && r < v.tap[1] - 2) || seen.find(([r]) => r <= v.dist) || seen[0];
if (k) return out(k[1].x, k[1].y);
if (Math.abs(left) > 1) return { kind: "arrow", x: mid + dir * edge, y: my, u, ok: false, dir };
}
const r = v.tap ? Math.max(v.tap[0] + 3, Math.min(v.tap[1] - 3, v.dist)) : v.dist;
const was = mem.tap; mem.tap = false;
if (Math.abs(r - v.dist) > 0.5) {
const g = ground ? ground(r, -deg) : undefined, k = put(r * Math.cos(T) - c.a, r * Math.sin(T), (g ?? dz * Math.min(1, r / v.dist)) - dz), m = (was ? -2 : 2) * u;
if ((g === undefined || g !== null && Math.abs(g - dz) < 60) && k.d > 0 && k.y >= top + m && k.y <= end - m && Math.abs(k.x - mid) <= edge) { mem.tap = true; return out(k.x, k.y); }
}
if (p.y >= top && p.y <= end) return out(p.x, p.y);
const q = y0(fit(p.y)), A = q * N2 * c.h / (1 - q * TILT), far = A + c.a;
return far > 0 ? out(put(A, far * Math.tan(T)).x, p.y) : arrow();
}
const key = [v.putt, v.dist, v.w, v.h].join(); if (mem.key !== key) { mem.key = key; mem.k = null; mem.l = 0; mem.x = NaN; mem.cam = null; }
const cam = low(v, dz, off, mem, world, ground), at = a => project(v, cam, v.dist * Math.cos(a), v.dist * Math.sin(a), dz), p = at(o), t = at(L), dx = v.pinX - mid;
if (p.d > 0 && Math.abs(dx) >= (mem.still || !mem.k ? 20 : 100) && Math.abs(dx) < v.w / 2 - 49) { const k = dx / p.x; if (k > 0.5 && k < 2) mem.k = k; }
if (world) { const to = frame(world, off), k = mem.k || 1; mem.lens = q => { const [A, w, z] = to(q), s = project(v, cam, A, w, z); return s.d > 1 ? { x: mid + s.x * k, y: s.y, d: s.d } : null; }; }
if (Math.abs(left) >= 85) return arrow();
return t.d > 0.5 ? out(mid + t.x * (mem.k || 1), t.y) : { kind: "arrow", x: mid + dir * edge, y: v.y + v.h / 2, u, ok, dir };
}
function tip(world, deg, dist, mem) {
const key = [deg, dist, world.phi, ...world.ball].join();
if (mem.tip && mem.tip.key === key) return mem.tip.r;
const a = (world.phi + deg) * RAD, on = r => world.hole.under(world.ball[0] + Math.cos(a) * r * U, world.ball[2] - Math.sin(a) * r * U, 1 / 0) !== null;
const back = m => { let r = dist; while (r > 0 && !(on(r) && on(r + m) && on(r - m))) r -= 1; return Math.max(0, r); };
mem.tip = { key, r: on(dist) && on(dist + 1) && on(dist - 1) ? dist : back(5) || back(1) }; return mem.tip.r;
}
function reach(world, deg, dist, mem) {
const key = [deg, dist, world.phi, ...world.ball].join();
if (mem.far && mem.far.key === key) return mem.far.list;
const a = (world.phi + deg) * RAD, G = [], step = 4;
for (let r = dist + step; r > 0.1 * dist; r -= step) {
const x = world.ball[0] + Math.cos(a) * r * U, z = world.ball[2] - Math.sin(a) * r * U, g = world.hole.under(x, z, 1 / 0);
G.push([r, g && (g.y - world.ball[1]) / U, !!g && world.hole.safe(x, z) !== null]);
}
const inner = k => G.filter((g, i) => i && G.slice(i - 1, i + 2).every(n => k ? n[k] : n[1] !== null)), pick = [inner(2), inner(0), G.filter((g, i) => i && g[1] !== null)], list = pick.find(l => l.length) || [];
mem.far = { key, list }; return list;
}
function route(way, lens, v) {
const at = p => { const q = lens(p); return q && Math.abs(q.x - v.x - v.w / 2) < 1.5 * v.w && Math.abs(q.y - v.y - v.h / 2) < 1.5 * v.h ? [q.x.toFixed(1), q.y.toFixed(1)] : null; };
const line = pts => { let s = "", on = false; for (const p of pts) { const q = at(p); if (q) s += (on ? "L" : "M") + q; on = !!q; } return s; };
return { air: line(way.air), roll: line(way.roll), hit: at(way.hit), end: at(way.roll[way.roll.length - 1]), u: Math.max(9, v.h / 72), h: v.y + 0.84 * v.h };
}
function mount(id) {
const e = document.createElement("div"), R = e.attachShadow({ mode: "open" });
e.id = id; e.setAttribute("aria-hidden", "true");
const ring = '<circle r="1.1"/><path d="M1.2 0h.6M-1.2 0h-.6M0 1.2v.6M0-1.2v-.6"/>';
R.innerHTML = `<style>:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:99989;pointer-events:none}svg{position:absolute;left:0;top:0;pointer-events:none;fill:none;stroke:currentColor;will-change:transform}
.w{opacity:.75;stroke-linejoin:round;stroke-linecap:round;overflow:hidden;color:${OK}}.w .r{color:#b9c8bd}
.p{position:absolute;left:0;top:0;pointer-events:none;color:#3ddc84}.p i{position:absolute;background:currentColor;outline:2px solid ${DARK}}.p .t{width:1em;height:1em;left:-.5em;top:-1em;stroke:${DARK};stroke-width:1.5px;fill:currentColor;will-change:auto}</style>
<svg class="w" style="display:none"><path class="r d"/><path class="r l"/><path class="d a"/><path class="l a"/><g class="hit"><ellipse class="d"/><ellipse class="l"/></g><path class="end r" fill="currentColor" stroke="${DARK}"/></svg><svg class="m" viewBox="-2.5 -2.5 5 5" style="display:none"><g class="ring"><g stroke="${DARK}" stroke-width=".6">${ring}</g><g stroke-width=".25">${ring}</g><circle r=".25" fill="currentColor" stroke="${DARK}" stroke-width=".08"/></g><path class="arrow" d="M2 0L-1-2V2Z" fill="currentColor" stroke="${DARK}" stroke-width=".25"/></svg><div class="p" style="display:none"><i></i><svg class="t" viewBox="0 0 10 10"><path vector-effect="non-scaling-stroke" d="M.5.5H9.5L5 9.5Z"/></svg></div>`;
document.body.appendChild(e);
const m = R.querySelector(".m"), part = { ring: R.querySelector(".ring"), arrow: R.querySelector(".arrow") };
const p0 = R.querySelector(".p"), line = p0.querySelector("i"); let lastBar = "";
const w0 = R.querySelector(".w"), W = s => w0.querySelector(s), wd = [W(".r.d"), W(".d.a")], wl = [W(".r.l"), W(".l.a")], hit = W(".hit"), end = W(".end"); let lastWay = "", waySize = "";
let last = "", size = 0;
return {
remove: () => e.remove(),
power(s) {
const k = s ? [s.x.toFixed(2), s.y0.toFixed(1), s.y1.toFixed(1), innerHeight].join() : "";
if (k === lastBar) return;
lastBar = k; p0.style.display = s ? "" : "none";
if (!s) return;
const u = Math.max(11, Math.round(innerHeight / 72)), w = Math.max(3, Math.round(u / 6));
p0.style.fontSize = u + "px"; p0.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y0.toFixed(1)}px)`;
line.style.cssText = `left:${-w / 2}px;width:${w}px;top:0;height:${(s.y1 - s.y0).toFixed(1)}px`;
},
way(s) {
const k = s ? [s.air, s.roll, s.hit, s.end, s.u, s.h].join("|") : "";
if (k === lastWay) return;
lastWay = k; w0.style.display = s ? "" : "none";
if (!s) return;
const size = [innerWidth, s.h, s.u].join(), t = Math.max(3, Math.floor(s.u / 4));
if (size !== waySize) {
waySize = size; w0.setAttribute("width", innerWidth); w0.setAttribute("height", s.h);
wd.concat(W(".hit .d")).forEach((e, i) => { e.style.stroke = DARK; e.style.strokeWidth = (i ? t : t - 1) + 2 + "px"; e.style.strokeOpacity = 0.6; }); wl.concat(W(".hit .l")).forEach((e, i) => { e.style.strokeWidth = (i ? t : t - 1) + "px"; });
for (const e of [wd[0], wl[0]]) e.style.strokeDasharray = `${0.6 * s.u} ${0.7 * s.u}`;
for (const e of hit.children) { e.setAttribute("rx", 1.1 * s.u); e.setAttribute("ry", 0.6 * s.u); }
const d = 0.55 * s.u; end.setAttribute("d", `M0${-d}L${d} 0L0 ${d}L${-d} 0Z`);
}
wd[0].setAttribute("d", s.roll); wl[0].setAttribute("d", s.roll); wd[1].setAttribute("d", s.air); wl[1].setAttribute("d", s.air);
for (const [e, p] of [[hit, s.hit], [end, s.end]]) { e.style.display = p ? "" : "none"; if (p) e.setAttribute("transform", `translate(${p})`); }
},
show(p) {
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
return { spot, route, mount };
})();
(() => {
const ID = "pangya-lite", old = document.getElementById(ID), KEY = "pangya-lite";
if (old) { old.remove(); return; }
const E = PGEngine, SHOT = ["ปกติ", "Tomahawk", "Spike", "Cobra"], STYLE = ["Dunk", "ปล่อยไหล", "สปินช็อต", "ลายพิเศษ"], TRICK = 3, NARROW = 0.02, SETTLE = 600, LIE_WAIT = 7000, LIE_STOP = 45000;
let cfg = {};
try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {  }
const man = { ground: 100, brk: 0, spin: 0, curve: 0, shot: 0, ps: 0, ring: +cfg.ring || 0, pwr: +cfg.pwr || 15 };
let style = cfg.style < TRICK && STYLE[cfg.style] ? cfg.style : cfg.auto ? 1 : 0, usual = style;
let onTurn = false, G = null, wind = null, since = 0, lastDist = null, first = true, drawn = "", lie = null, own = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ring: man.ring, pwr: man.pwr, x: cfg.x, y: cfg.y, open: cfg.open, noMap: cfg.noMap, noAim: cfg.noAim, noBar: cfg.noBar, noWay: cfg.noWay, size: cfg.size, see: cfg.see, style: style === TRICK ? usual : style, psx: cfg.psx, wood: cfg.wood, mine: cfg.mine, smax: cfg.smax, cmax: cfg.cmax, mast: cfg.mast })); } catch (e) {  } };
const host = document.createElement("div");
host.id = ID;
const root = host.attachShadow({ mode: "open" });
root.innerHTML = `<style>
:host{all:initial;transform-origin:0 0;position:fixed;z-index:99990;left:0;top:0;touch-action:none;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}
.p{container-type:inline-size;width:min(440px,calc((100vw - 16px) / var(--s,1)));background:rgb(14 63 102/var(--a,.95));color:#fff;border-radius:12px;font:14px/1.4 "Noto Sans Thai",system-ui,sans-serif;box-shadow:0 3px 12px #0006}
.s{display:flex;align-items:center;gap:9px;min-height:52px;padding:4px 2px 4px 8px;cursor:grab}
.s>*{flex:none}.s div{white-space:nowrap}.s b{display:block;font-size:19px;line-height:1.1;font-variant-numeric:tabular-nums}.s .pw,.s .d{font-size:calc(30px*var(--k,1));letter-spacing:-.01em}.s .pw,.s .c1{color:#ffcc29}.s .c1{display:block;font-size:12px;font-weight:600;line-height:14px}.s .c1:empty,.x:empty,.s .st:empty{display:none}
.s .d{display:flex;align-items:center;gap:4px}.d svg{width:22px;height:20px;flex:none}.d .lf{transform:scaleX(-1)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.gr,.n .rn{margin-left:auto}.n .s div{display:none}.x{font-size:14px;white-space:nowrap}.s i{margin-left:-3px;width:17px;text-align:center;font-style:normal;flex:none}
.s .rn{min-width:36px;min-height:38px;padding:0;background:#ffffff14;flex:none}.rn svg{display:block;margin:auto}.cl{fill:#93a9b9}.ra{fill:none;stroke:#93a9b9;stroke-width:2.2;stroke-linecap:round}.s .rn.on{background:#1450d2}.on .cl{fill:#fff}.on .ra{stroke:#6fd6ff}
.s .st{margin-left:-3px;min-height:38px;padding:0 5px;font-size:13px;white-space:nowrap}
.w{color:#ffd9a8;font-weight:600;padding:0 14px 8px}.g{color:#bfe6ff;padding:0 14px 8px;font-size:13px}.w:empty,.g:empty,.ck:empty{display:none}.g.bad{color:#ffd9a8;font-weight:600}
.ck{display:flex;flex-wrap:wrap;gap:6px;padding:2px 14px 8px}.ck span{padding:3px 10px;border-radius:8px;font-size:14px;font-weight:600;white-space:nowrap}.ck .ok{background:#1d6b4a;color:#d9ffe9}.ck .no{background:#ffcc29;color:#0b2a4a}.ck .ok::before{content:"✓ "}.ck .no::before{content:"○ "}
.t{display:flex}.t .g{flex:1;min-width:0}.q span{white-space:nowrap}.nx{display:none;flex:none;min-width:46px;min-height:34px;margin-left:14px;padding:0 6px;font-size:13px;font-variant-numeric:tabular-nums;border-radius:8px}.t.on{align-items:center;padding-bottom:8px}.on>.nx{display:block}.on>.g{padding:0 14px 0 8px}
.c{display:none;flex-wrap:wrap;gap:6px;padding:0 14px 8px}.c button{font-size:13px;padding:0 10px}
.m{display:none;padding:0 12px 6px;overflow:auto;touch-action:pan-y}.o .m{display:block}
.tb{display:flex;align-items:center;border-bottom:1px solid #2f6791}.tb button{flex:1;min-width:0;min-height:40px;padding:0 4px;background:none;border-radius:0;font-size:14px;color:#bfe6ff;white-space:nowrap}.tb [aria-selected=true]{color:#fff;box-shadow:inset 0 -3px #ffcc29}.ver{padding-left:8px;font-size:12px;color:#9fc4dc}
.f{display:flex;align-items:center;gap:6px;margin-top:3px;min-height:44px}.f label{flex:1;line-height:1.25}.f small{display:block;color:#8fe3b4;font-size:12px}.f .ask{color:#ffd9a8}.f output{width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}.f .tg{width:172px;font-size:14px;background:#ffffff1f;color:#c9dbe8}.f .tg output{width:auto}.f .tg.on{background:#1450d2;color:#fff}
.r{display:flex;flex-wrap:wrap;gap:1px 12px;padding-top:7px;font-size:13px;color:#bfe6ff;font-variant-numeric:tabular-nums}.r span{white-space:nowrap}.r b{color:#fff;font-weight:600}
.h{margin:6px 0 0;font-size:13px;line-height:1.35;color:#bfe6ff}
button{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#1f6aa3;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.b{display:flex;gap:8px;margin-top:5px}.b button{flex:1;font-size:14px}
[data-v],.few .g,.few .t{display:none}.few .t{padding:0}
@container(max-width:439px){.s{gap:6px;padding-left:7px}.s b{font-size:16px}.s .pw,.s .d{font-size:calc(23px*var(--k,1))}.s .d{gap:3px}.d svg{width:16px;height:15px}.s .l{font-size:15px}.ck{gap:5px;padding:2px 8px 8px}.ck span{padding:3px 8px}.w,.g{padding-left:10px}.nx{margin-left:8px}.on>.g{padding:0 4px 0 6px}.ver{padding-left:4px;font-size:11px}}
@container(max-width:359px){.s{gap:4px;padding-left:5px}.s .l{font-size:14px}.s .st{padding:0 3px;font-size:12px}}
.see{text-shadow:0 0 3px #062238,0 1px 2px #062238}.see button,.see .ck{text-shadow:none}
</style><div class="p"><div class="s"><div><b class="k"></b><small class="c1"></small></div><div><b class="pw"></b></div><div><b class="d"><svg viewBox="0 0 22 20" aria-hidden="true"><path d="M2 10H19M12 3L19 10L12 17" fill="none" stroke="#fff" stroke-width="3.4"/></svg><span class="sr"></span><span class="v"></span></b></div><div class="gr"><b class="l"></b></div><span class="x"></span><button class="rn" data-a="rain" aria-label="ฝนตก"><svg width="26" height="25" viewBox="0 0 26 25"><path class="cl" d="M7.2 15a5 5 0 0 1-.6-9.96A6.6 6.6 0 0 1 19.2 6.3 4.4 4.4 0 0 1 19.4 15Z"/><path class="ra" d="M8.6 18L7 22.4M13.8 18L12.2 22.4M19 18L17.4 22.4"/></svg></button><button class="st" data-a="style" aria-label="เปลี่ยนสไตล์การตี"></button><i>▾</i></div><div class="w"></div><div class="ck"></div><div class="g"></div><div class="t"><button class="nx" data-a="next" aria-label="ลายถัดไป"></button><div class="g q"></div></div><div class="c"></div>
<div class="m"><div class="tb" role="tablist"></div><div data-v="shot"><div class="r"></div><div class="b"><button data-a="wind">อ่านค่าใหม่</button><button data-a="close">ปิดแผง</button></div></div><div data-v="body"></div><div data-v="view"><div class="f"><label>ขนาดแผง</label><button data-a="size" data-d="-1" aria-label="ลดขนาดแผง">−</button><output class="z"></output><button data-a="size" data-d="1" aria-label="เพิ่มขนาดแผง">+</button></div><div class="f"><label>ความใสของแผง</label><button data-a="see" data-d="-1" aria-label="ลดความใส">−</button><output class="se"></output><button data-a="see" data-d="1" aria-label="เพิ่มความใส">+</button></div></div><div data-v="map"><p class="h"></p><div class="b"><button data-a="web" style="display:none">โหลดแผนที่</button></div><div class="b"><button data-a="map">เลือกไฟล์แผนที่</button><button data-a="unmap" style="display:none">ลบแผนที่</button></div></div><div data-v="own"></div><input type="file" style="display:none"></div></div>`;
const $ = s => root.querySelector(s), P = $(".p");
const TAB = { shot: "ช็อตนี้", body: "ตัวละคร", view: "หน้าจอ", map: "แผนที่", own: "กรอกเอง" };
let tab = "shot";
$(".tb").innerHTML = Object.entries(TAB).map(([k, t]) => `<button role="tab" data-a="tab" data-t="${k}">${t}</button>`).join("") + `<span class="ver">v${PGVersion}</span>`;
function turnTo(k) {
tab = k;
for (const b of root.querySelectorAll("[data-t]")) b.setAttribute("aria-selected", b.dataset.t === k);
for (const e of root.querySelectorAll("[data-v]")) e.style.display = e.dataset.v === k ? "block" : "";
}
const BODY = ["smax", "cmax", "mast"];
const F = [
["smax", "Spin สูงสุดของตัวละคร", 1, 0, 30, () => true], ["cmax", "Curve สูงสุดของตัวละคร", 1, 0, 30, () => true], ["mast", "พก Spin Mastery (ลายพิเศษ)", 1, 0, 1, () => true],
["ground", "พื้นที่ลูกอยู่ (%)", 1, 1, 100, () => !putt()], ["brk", "Break (+ ขวา)", 0.5, -60, 60, () => true],
["rng", "ระยะไม้ที่เกมแสดง (y)", 1, 30, 450, g => !putt() && g.rng === null], ["pwr", "Power รวม", 1, 0, 60, g => !putt() && (g.rng === null || !knowPwr())],
["shot", "ท่าตี", 1, 0, 3, g => !putt() && g.shot === null], ["ps", "Power Shot", 1, 0, 3, g => !putt() && g.ps === null],
["spin", "Spin ช็อตนี้ (+ แบ็ก)", 1, -30, 30, g => !putt() && g.spin === null], ["curve", "Curve ช็อตนี้ (+ จุดตีไปซ้าย)", 1, -30, 30, g => !putt() && g.curve === null]
];
const putt = () => !!G && G.club === "PT";
const group = k => BODY.includes(k) ? "body" : ["ground", "brk", "pwr"].includes(k) ? "shot" : "own", box = k => $(`[data-v="${k}"]`);
const toggle = (a, t) => `<div class="f"${a === "mast" ? ' data-f="mast"' : ""}><label>${t} <small></small></label><button class="tg" data-a="${a}" aria-label="${t}"><output></output></button></div>`;
for (const g of ["shot", "body", "own"]) box(g).insertAdjacentHTML("afterbegin", F.filter(f => group(f[0]) === g).map(([k, t]) => k === "mast" ? toggle(k, t) : `<div class="f" data-f="${k}"><label>${t} <small></small></label><button tabindex="-1" data-k="${k}" data-d="-1" aria-label="ลด ${t}">−</button><output></output><button tabindex="-1" data-k="${k}" data-d="1" aria-label="เพิ่ม ${t}">+</button></div>`).join(""));
box("view").insertAdjacentHTML("beforeend", toggle("aim", "เป้าเล็งบนจอ") + toggle("bar", "ขีดบอกแรง") + toggle("way", "เส้นวิถีลูก (ลายพิเศษ)"));
turnTo(tab);
const val = k => G && G[k] !== null && G[k] !== undefined ? G[k] : man[k];
const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const BRK = 0.00875, dial = () => lie && lie.side.length ? { side: mid(lie.side), fwd: mid(lie.fwd) } : null;
const FLAT = { side: 0, fwd: 0, pct: 100, may: [100] };
let lieOf = null, lieMap = null, trips = [];
function under() {
const C = course && course.state;
if (!C || !C.ball) return null;
if (C !== lieOf) { lieOf = C; lieMap = PGCourse.lie(C); }
if (lie && lie.core) return lie.core.safe && !putt() ? FLAT : lieMap;
const d = lieMap && lieMap.side !== null && lie && lie.side.length > 4 ? dial() : null;
if (d && lie.pct === 100 && !putt() && Math.hypot(d.side, d.fwd) < 0.5 * BRK && (lieMap.pct < 97 || lie.side.length > 8 && Math.hypot(lieMap.side, lieMap.fwd) > 1.2 * BRK)) return FLAT;
return d && Math.hypot(d.side - lieMap.side, d.fwd - lieMap.fwd) > 2 * BRK ? null : lieMap;
}
const level = () => { const d = dial(); return !!d && lieMap !== null && Math.hypot(d.side, d.fwd) < 0.5 * BRK && Math.hypot(lieMap.side, lieMap.fwd) > 1.2 * BRK; };
let wet = false, wetAt = null, mine = null, wetNew = 0;
const playing = () => [G.course, G.hole, G.course && G.hole ? "" : holeName()].join();
const holeName = () => course && course.state && course.state.name || "";
const rainy = v => v % 5 > 1 && v % 5 < 4;
function setWet(v, auto) {
wetAt = holeName();
if (auto && mine !== playing()) mine = null;
if (auto && mine !== null || v === wet) return;
wetNew = auto ? performance.now() : 0;
wet = v; lieOf = greenOf = null; rollKey = landKey = nearKey = calcKey = "";
if (course) course.rain(v);
}
const slope = () => { if (lie && lie.core) return { side: lie.core.side, fwd: lie.core.fwd, map: true }; const m = under(), d = dial(); return m && m.side !== null ? { ...m, map: true } : d; };
const pct = () => { const m = under(); return lie && lie.pct !== null ? { v: lie.pct } : m && !m.sink ? { v: m.pct, map: true } : null; };
const hint = () => { const v = lie && !own.ground && !pct() ? Object.keys(lie.votes) : []; return v.length === 1 ? +v[0] : null; };
const ground = () => { const p = own.ground ? null : pct(); return p ? p.v : hint() ?? (!own.ground && under() || { pct: man.ground }).pct; };
const fwd = () => { const s = slope(); return !s ? 0 : s.map ? s.fwd : Math.round(s.fwd / BRK * 10) / 10 * BRK; };
const brk = () => { const s = own.brk ? null : slope(), k = s && s.map ? 100 : 10; return s ? Math.round(s.side / BRK * k) / k + 0 : man.brk; };
const offOf = g => { const a = g.arrow ?? (V && V.arrow); return g.aim !== null ? g.aim : wind !== null && a !== null ? ((a - wind + 540) % 360 + 360) % 360 - 180 : null; }, aimOff = () => offOf(G) ?? 0;
const scan = PGLie.scanner(PGSource), LIE_SLOW = 14000, lieStop = () => scan.slow() ? LIE_SLOW : LIE_STOP;
function watchLie(now) {
if (lie) lie.core = G.core && G.core.lie || null;
if (G.core && typeof G.core.rain === "boolean" && (G.core.rain !== wet || wetAt !== holeName())) setWet(G.core.rain, true);
if (lie && lie.core) { lie.side = Array(9).fill(lie.core.side); lie.fwd = Array(9).fill(lie.core.fwd); lie.pct = lie.core.pct; return; }
if (!lie || scan.busy() || lie.side.length > 8 && (lie.pct !== null || putt() || under() && !lieMap.sink && !course.state.tee && wetAt === holeName() && !level()) || now - lie.at < 400 || now - lie.at > lieStop() || lie.miss > 40 || now < lie.next) return;
const off = aimOff(), still = off === lie.off, L = lie;
lie.off = off;
if (!still) return;
if (!G.dial) { lie.miss++; lie.next = now + 500; return; }
scan.read(G.dial, (r, ms, cost) => { if (lie === L) heard(r, off, ms, cost); });
}
function heard(r, off, ms, cost) {
const now = performance.now(), slow = scan.slow();
lie.next = now + (slow ? Math.min(1000, 12 * ms) : Math.max(lie.side.length > 8 ? 150 : 0, Math.min(200, 12 * ms), 40 * cost));
if (r === undefined) return;
if (!r) { lie.miss++; return; }
const a = -off * Math.PI / 180;
lie.side.push(r.side * Math.cos(a) + r.fwd * Math.sin(a)); lie.fwd.push(r.fwd * Math.cos(a) - r.side * Math.sin(a));
if (lie.side.length > 15) { lie.side.shift(); lie.fwd.shift(); }
const m = under(); let bar = PGLie.painted(r.bar, m && m.may, m && m.white);
if (m && bar !== null && rainy(bar) !== wet) bar = null;
if (r.pct === null && bar === null) return;
if (r.pct !== null) lie.next = now + (slow ? 3 * ms : Math.max(ms, 10 * cost));
for (const v of [r.pct, bar]) if (v !== null) lie.votes[v] = (lie.votes[v] || 0) + 1;
const all = Object.entries(lie.votes).sort((p, q) => q[1] - p[1]), can = m ? all.filter(p => m.may.includes(+p[0])) : [];
const [x, y] = can.length ? can : all, need = can.length ? 2 : 3;
if (x[1] < need || y && x[1] <= 2 * y[1]) return;
lie.pct = +x[0];
if (lie.pct % 5 || !putt()) setWet(rainy(lie.pct), true);
}
const trying = () => !!G.dial && !!lie && lie.side.length > 0 && lie.miss <= 40 && performance.now() - lie.at < lieStop();
const gaveUp = () => !G.dial || lie.miss > 8 && !lie.side.length || performance.now() - lie.at > LIE_WAIT;
function inputs() {
const club = E.CLUBS.findIndex(c => c.name === G.club);
const I = { club, shot: val("shot"), ps: val("ps"), pwr: man.pwr, ex: { ring: man.ring, mascot: 0, card: 0, psCard: 0 }, distance: G.dist, height: G.hgt,
ground: ground(), wind: G.ws, windDeg: -(wind || 0), spin: val("spin"), curve: -val("curve"), slope: -brk(), slopeFwd: own.brk ? 0 : fwd() };
const C = under() && course.state, f = C && C.hole.flow(C.ball, C.phi, G.ws);
if (f) Object.assign(I, { zone: f, at: [C.name, C.ball, C.phi] });
if (G.rng !== null && club >= 0 && !own.rng) { I.ex.ring = 0; I.ex.ring = G.rng - E.rangeOf(I); }
return I;
}
let pwrKey = "";
const knowPwr = () => cfg.wood !== undefined || !!cfg.mine || !!body;
let body = null, bodyKey = "";
function learnBody() {
const B = G.core && G.core.body, k = B ? [B.pwr, B.spin, B.curve, B.mast].join() : "";
if (!B || k === bodyKey) return;
body = B; bodyKey = k; pwrKey = "";
man.pwr = B.pwr; cfg.smax = B.spin; cfg.cmax = B.curve; if (B.mast !== null) cfg.mast = B.mast ? 1 : 0;
trickAt = performance.now(); save();
}
function learnPwr() {
const club = E.CLUBS.findIndex(c => c.name === G.club), k = [club, G.rng, G.dist].join();
if (G.core && G.core.body || !G.turn || club < 0 || G.rng === null || G.ps !== 0 || G.dist === null) return;
if (k !== pwrKey) { pwrKey = k; return; }
const up = G.rng - E.rangeOf({ club, distance: G.dist, ps: 0, pwr: 15, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } });
if (!E.CLUBS[club].type) { if (cfg.wood !== up) { cfg.wood = up; save(); } return; }
const v = 15 + (cfg.wood - up) / 2;
if (Number.isInteger(v) && v >= 0 && v <= 99) { if (man.pwr !== v) { man.pwr = v; save(); } }
else if (cfg.wood !== undefined) { cfg.wood = undefined; save(); }
}
const pwrWarn = I => !E.CLUBS[I.club].type || knowPwr() ? "" : "ยังไม่รู้ Power รวม เหล็กจะเพี้ยน: สลับไปไม้ 1W สักครู่แล้วกลับมา";
let known = null;
const turned = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
function narrow() {
const last = G.arrow + "," + G.aim, w = known ? known.at + turned(G.arrow - G.aim, known.at) : G.arrow - G.aim, h = G.half + 0.0002;
if (known && known.last !== last) { known.last = last; if (w + h >= known.lo && w - h <= known.hi) return; }
let lo = w - h, hi = w + h, zero = G.aim === 0 ? w : null;
if (known && Math.max(lo, known.lo) <= Math.min(hi, known.hi)) { lo = Math.max(lo, known.lo); hi = Math.min(hi, known.hi); if (known.zero !== null) zero = known.zero; }
if (zero !== null && (zero < lo || zero > hi)) zero = null;
known = { lo, hi, zero, at: zero ?? (lo + hi) / 2, last };
if (wind === null || !(Math.abs(turned(wind, known.at)) <= Math.max(known.at - lo, hi - known.at))) wind = known.at;
}
let V = null, tol = 0;
const calmDown = now => { V = { aim: G ? G.aim : null, still: now, list: [], ws: V && V.ws !== null && G && G.dist === V.dist ? V.ws : null, dist: G ? G.dist : null, say: null, next: 0, at: now, was: null, odd: 0, arrow: null, firm: false }; tol = 0; };
const middle = a => { const b = a.map(v => turned(v, a[0])).sort((x, y) => x - y), n = b.length; return a[0] + (b[(n - 1) >> 1] + b[n >> 1]) / 2; };
function gust(r, aim, now) {
const S = V;
if (!r || r.ws === null && r.deg === null) return;
if (r.ws !== null) { if (r.ws === S.say) S.ws = r.ws; S.say = r.ws; }
if (r.deg === null) return;
const rel = r.deg - aim, calm = now - S.still, same = S.was !== null && Math.abs(turned(rel, S.was)) < 0.6;
S.was = rel;
if (!same) return;
if (tol === 0 && wind !== null && Math.abs(turned(rel, wind)) < 0.6) { S.odd = 0; S.list.push([rel, calm]); return; }
if (wind !== null && S.list.length > 2 && Math.abs(turned(rel, wind)) > 1) { if (++S.odd < 3) return; S.list = []; S.odd = 0; S.firm = false; }
S.list.push([rel, calm]);
const late = S.list.filter(v => v[1] > 900), full = late.length > 4, at = middle((full ? late : S.list).slice(-9).map(v => v[0])), set = t => { wind = Math.round(turned(at, 0) * 100) / 100; tol = t; };
if (wind === null || S.list.length < 2) set(0.25);
else if (full && !S.firm) { S.firm = true; if (Math.abs(turned(wind, at)) > 0.02) set(0.08); else tol = 0.08; }
else if (full && Math.abs(turned(wind, at)) > 0.3) set(0.08);
}
const aimed = now => G.aim !== null ? G.aim : G.facing || since && now - since < 1500 ? 0 : null;
function watchWind(now) {
if (!V) calmDown(now);
const S = V, aim = aimed(now);
if (G.aim !== S.aim) { S.aim = G.aim; S.still = now; S.was = null; }
if (aim === null && wind === null) { S.was = null; return; }
if (now < S.next || now - S.still < 300) return;
const done = G.core || S.ws === 0 || S.firm || tol === 0 && wind !== null && S.list.length > 2;
if (G.live) { S.next = now + 150; if (G.live.deg !== null) S.arrow = G.live.deg; if (aim !== null && !G.core) gust(G.live, aim, now); return; }
if (scan.busy()) return;
const box = G.dial && PGWind.place(G.dial, PGReader.vane(), G.top);
if (!box) { S.next = now + 500; return; }
const at = G.aim, dist = G.dist;
scan.read(G.dial, (r, ms, cost) => {
const t = performance.now();
S.next = t + Math.max(done && S.ws !== null ? at === null ? 600 : 1500 : S.ws !== null && S.list.length > 2 && lie && lie.pct === null ? 500 : 150, Math.min(400, ms), 40 * cost);
if (S !== V || !G || G.dist !== dist || G.aim !== at) return;
if (r && r.deg !== null && (S.arrow === null || Math.abs(turned(r.deg, S.arrow)) > 0.15)) S.arrow = r.deg;
if (aim !== null && !G.core) gust(r, aim, t);
if (G.turn) watchLie(t);
}, box);
}
function windNow(now) {
if (G.core) {
if (!V) calmDown(now);
wind = G.core.deg; tol = 0; since = 0; known = null; V.ws = G.core.ws;
if (G.arrow === null && G.aim === null) watchWind(now);
return;
}
if (G.arrow === null) { watchWind(now); return; }
if (G.aim !== null) narrow();
else if (since && now - since >= SETTLE) { wind = G.arrow; since = 0; }
else if (!since && wind === null && G.facing) wind = G.arrow;
}
function exactWind() {
const C = course && course.state;
if (!tol || !G.turn || !C || !C.ball || C.wind === null || C.wind === undefined || wind === null || Math.abs(turned(C.wind, wind)) > tol + 0.3) return;
wind = C.wind; tol = 0;
}
let reachKey = "", reachClub = null, reachSpin = 0;
function reach(I) {
const k = JSON.stringify(I);
if (k !== reachKey) {
reachKey = k; reachClub = null; reachSpin = 0;
for (let c = I.club - 1; c >= 0 && !reachClub; c--) {
if (I.shot > 1 && E.CLUBS[c].type) continue;
const R = E.calculate({ ...I, club: c });
if (R.ok && R.pct <= 1) reachClub = E.CLUBS[c].name;
}
const far = s => { const R = E.calculate({ ...I, spin: s }); return R.ok && R.pct <= 1; };
if (!reachClub && I.spin < 30 && far(30)) {
let lo = Math.floor(I.spin); reachSpin = 30;
while (reachSpin - lo > 1) { const s = (lo + reachSpin) >> 1; if (far(s)) reachSpin = s; else lo = s; }
}
}
return `${E.CLUBS[I.club].name} ตีไม่ถึงธง ` + (reachClub ? "เปลี่ยนเป็น " + reachClub : reachSpin ? `ต้องตั้งแบ็กสปิน ${reachSpin} ขึ้นไป` : I.club ? "ไม้อื่นก็ไม่ถึง" : "ไม่มีไม้ที่ไกลกว่านี้");
}
let calcKey = "", calcR = null;
const calc = (f, ...a) => { const k = f + JSON.stringify(a); if (k !== calcKey) { calcR = E[f](...a); calcKey = k; } return calcR; };
let greenOf = null, green = null, rollKey = "", rollZ = null;
function rolling(I, R) {
const C = under() ? course.state : null;
if (!C) return null;
const k = JSON.stringify([I, C.name, C.ball, C.phi, R.pct]);
if (k !== rollKey) { rollKey = k; rollZ = PGRoll.rest(C, R, I.shot); }
return rollZ;
}
let cobraKey = "", cobraR = null;
function cobra(I) {
const bar = PGReader.bar(), C = under() ? course.state : null;
if (!C) return calc("dunk", I, bar);
const k = JSON.stringify([I, bar, C.name, C.ball, C.phi]);
if (k !== cobraKey) { cobraKey = k; cobraR = PGRoll.lifted(C.hole, C.ball, C.phi, height => E.dunk({ ...I, height }, bar), I.height); }
return cobraR;
}
let spinSeen = 0;
const spinRoom = curve => { const S = cfg.smax ?? spinSeen, c = Math.abs(curve); return !c ? S : !cfg.cmax ? null : Math.floor(Math.sqrt(Math.max(0, 1 - (c / cfg.cmax) ** 2)) * S + 1e-9); };
const finder = PGStyle.runner(PGSource, () => draw()), spinText = v => v ? (v > 0 ? "Backspin " : "Topspin ") + Math.abs(v) : "0";
function styled(I, kind = style) {
const ss = kind === 2, name = STYLE[kind], C = course && course.state;
if (!course) return { note: `${name}ต้องมีแผนที่ ตัวเลขนี้เป็นแบบ Dunk` };
if (C && C.loading) return { wait: "กำลังโหลดแผนที่" };
if (!under()) return { note: `${name}ต้องรู้ตำแหน่งลูก ตัวเลขนี้เป็นแบบ Dunk` };
if (!ss && (I.shot === 1 || I.shot === 2)) return { note: SHOT[I.shot] + " ฝังพื้น ลูกไม่ไหล ตัวเลขนี้เป็นแบบ Dunk (ใช้สปินช็อตได้)" };
const { zone, at, spin, ...J } = I, s = Math.round(spin) || 0, A = finder.ask(C.hole, { I: J, ball: C.ball, pin: C.pin, phi: C.phi, ss, wet, cal: PGReader.bar(), spin: s, max: spinRoom(I.curve) ?? (cfg.smax ?? spinSeen), rough: !!lie && performance.now() - lie.next < 1500 }), Z = A.now;
if (!Z) return { wait: A.busy ? "กำลังคำนวณ" + name : "ตั้ง Spin ในเกมก่อน" };
if (Z.why) return { wait: name + "ไม่ได้: " + Z.why };
if (Z.full) return { over: true };
return { R: Z.R, Z: { ...Z, style: kind, set: ss && !s, tip: A.best } };
}
const tricks = PGTrick.runner(PGSource, () => draw());
let trickOf = null, trickAt = 0, away = 0, pick = 0, other = 0, instead = false, solid = null;
let plainEx = null;
function bonus(I) {
const now = I.ex.ring, levels = (base, up) => [0, 1, 2, 3].map(k => k === I.ps ? now : k ? base + up : base);
if (G.rng === null) return levels(now, 0);
if (!steady) return levels(I.ps ? plainEx ?? now - (cfg.psx || 0) : now, cfg.psx || 0);
if (!I.ps) plainEx = I.ex.ring;
else if (plainEx !== null && I.ps === 1) { const d = Math.round((I.ex.ring - plainEx) * 10) / 10; if (d >= 0 && d < 40 && d !== (cfg.psx || 0)) { cfg.psx = d; save(); } }
return levels(I.ps ? plainEx ?? now - (cfg.psx || 0) : now, cfg.psx || 0);
}
let trickWas = null, odd = 0, oddAt = -1, reads = 0, steady = false, pair = "", fallen = null;
const windSet = () => G.arrow !== null || !G.ws || tol === 0 && wind !== null || !!V && V.firm;
const changes = (a, b, ps) => [a.I.wind !== b.I.wind && "ความเร็วลม", Math.abs(turned(a.I.windDeg, b.I.windDeg)) > 0.02 && "ทิศลม", a.I.ground !== b.I.ground && "พื้น", a.wet !== b.wet && "ฝน", (Math.abs(a.I.slope - b.I.slope) > 0.1 || Math.hypot(...a.ball.map((v, i) => v - b.ball[i])) > 1.6) && "ตำแหน่งลูก", (a.I.pwr !== b.I.pwr || Math.abs(a.ring[ps] - b.ring[ps]) > 0.05) && "ระยะไม้", (a.max !== b.max || a.bmax !== b.bmax || a.mast !== b.mast) && "ค่าสปินของตัวละคร"].filter(Boolean).join(" ") || "ค่าในเกม";
const saved = check => ({ list: tricks.state.list, full: !tricks.state.busy && tricks.state.done === 1, check });
function leaveTrick() { if (trickOf && tricks.state.list.length) trickWas = { q: trickOf, old: saved(false) }; tricks.stop(); trickOf = solid = fallen = null; away = 0; if (style === TRICK) style = usual; }
function tricky(I) {
const C = course && course.state;
if (!course) return { wait: "ลายพิเศษต้องมีแผนที่" };
if (C && C.loading) return { wait: "กำลังโหลดแผนที่" };
if (!under()) return { wait: "ยังไม่รู้ตำแหน่งลูก" };
if (!knowPwr()) return { wait: "สลับไปไม้ 1W สักครู่ก่อน", note: "ยังไม่รู้ Power รวม ลายพิเศษลองทุกไม้จึงต้องรู้ก่อน" };
if (!solid || solid.hole !== C.hole) {
const s = solid = { hole: C.hole };
C.hole.objects().then(b => { s.buf = b; if (!b) s.why = canLoad ? "แผนที่รุ่นเก่า กดโหลดแผนที่ในแผง" : "แผนที่รุ่นเก่า เลือกไฟล์ใหม่"; }, () => { s.why = "โหลดกำแพงของหลุมนี้ไม่ได้"; }).then(() => { if (s === solid) draw(); });
}
if (solid.why) return { wait: solid.why };
if (cfg.smax === undefined) return { wait: "ตั้ง Spin ของตัวละครก่อน", note: "กางแผง ไปที่แท็บตัวละคร แล้วใส่ Spin กับ Curve สูงสุดของตัวละคร ตั้งครั้งเดียว แผงจำไว้ให้" };
if (!solid.buf || performance.now() - trickAt < 400) return { wait: "กำลังเตรียมลายพิเศษ" };
if (!trickOf && !(trickWas && trickWas.q.at === G.dist + "," + G.hgt) && !windSet() && performance.now() - trickAt < 6000) return { wait: "กำลังอ่านลมให้แน่ใจก่อน" };
const { zone, at, spin, ...J } = I, ring = bonus(I), q = { I: J, ball: C.ball, pin: C.pin, phi: C.phi, wet, cal: PGReader.bar(), spin: Math.round(spin) || 0, max: cfg.smax, bmax: cfg.cmax || 0, mast: !!cfg.mast, ring, at: G.dist + "," + G.hgt };
const same = p => ({ ...p, cal: null, I: { ...p.I, club: 0, shot: 0, ps: 0, ex: 0, distance: 0, curve: 0 } }), near = (a, b, d) => Math.abs(a - b) <= d, ps = I.ps || 0;
const sat = p => p.at === q.at && Math.hypot(...p.ball.map((v, i) => v - q.ball[i]), ...p.pin.map((v, i) => v - q.pin[i])) < 6.4, bars = (a, b) => a === b || !!a && !!b && near(a.x0, b.x0, 0.05) && near(a.px, b.px, 0.1);
const tiny = p => Math.abs(turned(p.I.windDeg, q.I.windDeg)) <= 0.15 && Math.abs(turned(p.phi, q.phi)) <= 0.15 && Math.hypot(...p.ball.map((v, i) => v - q.ball[i])) <= 1.6 && near(p.I.slope, q.I.slope, 0.3) && near(p.I.slopeFwd, q.I.slopeFwd, 0.0026) ? { ...p, ball: q.ball, phi: q.phi, I: { ...p.I, windDeg: q.I.windDeg, slope: q.I.slope, slopeFwd: q.I.slopeFwd } } : p;
const equal = p => p.max === q.max && p.bmax === q.bmax && p.mast === q.mast && bars(p.cal, q.cal) && near(p.ring[ps], q.ring[ps], 0.05) && PGStyle.like(same(tiny(p)), same(q), 0.3), go = old => { q.first = old ? (trickOf || trickWas.q).first : I.ps; trickOf = q; odd = 0; const zones = C.hole.tees.some(t => Math.hypot(t[0] - q.ball[0], t[2] - q.ball[2]) < 6.4) ? C.hole.known() : []; tricks.start(C.hole.buf, solid.buf, zones.length ? { ...q, zones } : q, old, q.first); };
if (!trickOf && !steady) return { wait: "กำลังเตรียมลายพิเศษ" };
if (!trickOf) { if (trickWas && sat(trickWas.q)) go({ ...trickWas.old, check: !equal(trickWas.q) }); else { pick = 0; go(); } }
else if (!sat(trickOf)) { pick = 0; go(); }
else if (equal(trickOf)) odd = 0;
else if (!steady || oddAt === reads || (oddAt = reads, ++odd < 4)) {  }
else {
const now = tricks.state.check || !tricks.state.list.length ? null : { q: trickOf, old: saved(false) }, back = trickWas && sat(trickWas.q) && equal(trickWas.q) ? trickWas.old : saved(true), was = tricks.state.list.find(e => e.id === pick) || tricks.state.list[0];
fallen = was ? { id: was.id, why: changes(trickOf, q, ps), at: 0 } : null;
go(back); if (now) trickWas = now;
}
const { list, busy, check, done, why, near: miss, thin, wide, cut, holes } = tricks.state, at0 = list.findIndex(e => e.id === pick), e = list[Math.max(0, at0)], more = check ? " · กำลังตรวจซ้ำ" : wide ? " · กำลังหาช่องที่กว้างกว่า" : busy ? ` · หาต่อ ${Math.round(done * 100)}%` : "";
if (fallen && !check && !fallen.at) { if (list.some(e => e.id === fallen.id)) fallen = null; else fallen.at = performance.now(); }
const sorry = fallen && fallen.at && performance.now() - fallen.at < 15000 ? `ลายที่ดูอยู่ไม่ลงหลุมแล้ว เพราะ${fallen.why}เปลี่ยน` : "";
if (!e && sorry && busy) return { wait: `กำลังหาลายพิเศษ ${Math.round(done * 100)}%`, note: sorry };
if (!e) return busy ? { wait: `กำลังหาลายพิเศษ ${Math.round(done * 100)}%`, note: thin ? "พบทางลงหลุมแล้ว แต่ช่องแคบเกินไป กำลังหาช่องที่กว้างกว่า" : "" } : { none: true, wait: why || "ไม่พบลายพิเศษจากจุดนี้", note: why ? "" : (thin ? `พบทางลงหลุม แต่ช่องแคบเกินไป (${thin.toFixed(3)}°)` : holes ? "ลงหลุมได้ แต่ขยับแรงหรือทิศนิดเดียวก็ไม่ลง" : miss < 0.16 ? "ลูกผ่านปากหลุมแต่ไม่ลง" : miss < 16 ? `ลูกที่ใกล้สุดผ่านห่างหลุม ${(miss / 3.2).toFixed(1)}y` : "ไม่มีลูกเข้าใกล้หลุม") + ` · ลองทุกไม้ ทุกสกิล สปินช็อต${cfg.cmax ? " Curve" : ""}${cfg.mast ? " Spin Mastery" : ""} และ Power Shot 1-2 ช่อง${cut ? " แต่หมดเวลาก่อนลองครบ" : "แล้ว"}` + (cfg.cmax === undefined ? " · ใส่ Curve สูงสุดของตัวละครในแผง เพื่อลอง Curve ด้วย" : "") };
tricks.state.hold = e.id;
const side = Math.sin(e.deg * Math.PI / 180) * I.distance;
return { R: { ok: true, pct: e.pct, range: e.full, yards: e.full * e.pct, deg: e.deg, side, pb: side / 1.5 / 0.2167 }, Z: { trick: e, i: Math.max(0, at0), n: list.length, more, sorry } };
}
const SOLID = { hardWood: "ไม้", softWood: "ไม้", iron: "เหล็ก", rock: "หิน", cliff: "หิน", gravel: "หิน", ice: "น้ำแข็ง", heavyIce: "น้ำแข็ง", crystal: "คริสตัล", cloth: "ผ้า", leafBlock: "พุ่มไม้", booster: "แท่นดีด", tile: "กระเบื้อง" };
const curveText = c => `Curve ${c > 0 ? "ขวา " : c < 0 ? "ซ้าย " : ""}${n1(Math.abs(c))}`;
const trickNeeds = (e, I) => {
const same = (a, b) => Math.abs(a - b) <= 0.5, s = Math.round(e.spin), spin = same(I.spin, e.spin);
return [["ไม้ " + E.CLUBS[e.club].name, I.club === e.club], [e.ps ? e.ps + " PS" + (e.item ? " จากเกจ" : "") : "ปิด PS", I.ps === e.ps], [e.shot ? SHOT[e.shot] : "ท่า ปกติ", I.shot === e.shot],
...(e.item ? [["Spin Mastery", spin]] : []), [s ? spinText(s) : "Spin 0", spin], [curveText(Math.round(e.curve)), same(I.curve, e.curve)]];
};
let asked = { id: null, set: new Set() };
function checks(e, I) {
const all = trickNeeds(e, I);
if (asked.id !== e.id) asked = { id: e.id, set: new Set() };
all.forEach(([, ok], i) => { if (!ok) asked.set.add(i); });
if (all.every(x => x[1])) asked.set.clear();
return all.filter((x, i) => asked.set.has(i));
}
function trickLine(Z) {
const e = Z.trick, w = e.width, at = `ที่ ${e.at.toFixed(0)}y `;
const what = e.kind === "wall" ? `อัด${SOLID[e.hard] || "สิ่งปลูกสร้าง"}${at}แล้วเด้ง` : e.kind === "hill" ? `อัดเนิน${at}แล้วเด้ง` : e.kind === "ice" ? `ตก${at}ไหลน้ำแข็ง ${e.slide.toFixed(0)}y ` : `ตก${at}แล้วไหล`;
const key = (e.kick ? "โดนแท่นดีด · " : "") + (e.ss ? `กด ${e.spin > 0 ? "↓" : "↑"} ${e.shot ? "ต่อจากคำสั่งท่า" : "ค้างตอนตี"} · ` : ""), alt = e.ss ? ` · ถ้าสปินไม่ออก ${e.alt.danger ? "ตกน้ำ/OB" : e.alt.hole ? "ลงหลุม" : `ห่างหลุม ${e.alt.left.toFixed(0)}y`}` : "";
return `${e.plain ? (e.ss ? "สปิน" : "") + "ช็อตธรรมดา (ไม่พบลายพิเศษที่ง่ายกว่า) · " : ""}${key}${what}ลงหลุม · เล็งคลาดได้ ±${(w / 2).toFixed(w < 0.04 ? 3 : 2)}° (${e.last ? "ยากที่สุด" + (e.plain ? "" : " · ไม่พบลายที่ง่ายกว่านี้") : w < 0.04 ? "ยากมาก" : w < 0.1 ? "ยาก" : w < 0.2 ? "ปานกลาง" : "ง่าย"})${alt}${Z.more}`;
}
const where = p => [Math.abs(p.far) >= 0.5 ? (p.far > 0 ? "เลยธง " : "ก่อนธง ") + Math.abs(p.far).toFixed(0) + "y" : "", Math.abs(p.right) >= 0.5 ? (p.right > 0 ? "ขวา " : "ซ้าย ") + Math.abs(p.right).toFixed(0) + "y" : ""].filter(Boolean).join(" ") || "ที่ธง";
const slack = Z => !Z.width ? "" : Z.width < NARROW ? ` · ช่องแคบมาก เล็งคลาดเกิน ${(Z.width / 2).toFixed(3)}° ก็ไม่ลง` : ` · เล็งคลาดได้ ±${(Z.width / 2).toFixed(2)}°`, tight = Z => Z.width > 0 && Z.width < NARROW;
const cobraGap = (R, shot) => shot !== 3 || R.into !== false ? "" : `ระยะนี้ไม่มีแรงที่ Cobra ตกตรงธง ใกล้สุดตก${R.miss > 0 ? "เลย" : "ก่อน"}ธง ${Math.abs(R.miss).toFixed(1)}y`;
const lost = k => k === "water" ? "ตกน้ำ" : "ออก OB", gap = Z => Z.danger ? lost(Z.kind) : Z.hole ? "ลงหลุม" : "หยุดห่างหลุม " + Z.left.toFixed(1) + "y";
function rollLine(S) {
if (S.lead) { const [t, bad] = rollLine({ ...S, lead: "" }); return [S.lead + (t && " · " + t), bad]; }
if (G.turn && !putt() && !S.R && S.note) return [S.note, false];
if (!G.turn || putt() || !S.R) return ["", false];
const Z = S.Z;
if (S.note) return [S.note, true];
if (!Z) return ["", false];
if (Z.trick) return [trickLine(Z), Z.trick.width < 0.04];
if (Z.style) {
const land = (Z.before >= 0 ? "ตกก่อนธง " : "ตกเลยธง ") + Math.abs(Z.before).toFixed(1) + "y", tip = Z.tip && !Z.set ? " · Spin แนะนำ " + spinText(Z.tip.spin) : "";
if (Z.style === 1) return [`${land} ${Z.hole ? "แล้วไหลลงหลุม" : `ไหล ${Z.run.toFixed(1)}y ${gap(Z)}`}${slack(Z)}${tip}`, Z.danger || tight(Z)];
return [`${Z.set ? `ตั้ง ${spinText(Z.spin)} ก่อนตี · ` : ""}กด ${Z.spin > 0 ? "↓" : "↑"} ค้างตอนตี · ${land} ${Z.rush ? "สปินแรงเกินไป ลูกอาจกระโดดข้ามหลุม" : Z.early ? "ผ่านหลุมก่อนสปินออก อาจไม่ลง" : Z.hole ? "สปินพาลงหลุม" : gap(Z)}${slack(Z)} · ถ้าสปินไม่ออก ${gap(Z.alt)}${tip}`, Z.set || Z.danger || Z.early || tight(Z)];
}
if (PGRoll.gone(Z.kind)) return ["กลิ้งแล้วอาจ" + lost(Z.kind), true];
return ["กลิ้งต่อราว " + Z.roll.toFixed(0) + "y หยุด" + where(Z.end) + (Z.hole ? " (ตกตรงหลุม มีโอกาสลง)" : ""), false];
}
let nearKey = "", nearR = null;
function nearPutt(list) {
const k = JSON.stringify([G.dist, G.hgt, G.scale, list.map(S => S.ball)]);
if (k !== nearKey) {
nearKey = k;
const A = list.map(S => ({ miss: S.miss, ...E.putt(G.dist, G.hgt, 0, G.scale, PGRoll.green(S)) })).filter(R => R.ok), a = A[0];
nearR = a ? { ...a, unsure: A.some(b => b.miss < a.miss + 1 && (Math.abs(b.side - a.side) > 0.12 || Math.abs(b.pct / a.pct - 1) > 0.15)) } : null;
}
return nearR;
}
function ordinary(I, A, check) {
const list = [], D = I.shot === 3 ? cobra(I) : calc("dunk", I, null), B = styled(I, 1);
if (D.ok && D.pct <= 1) list.push({ R: D, Z: rolling(I, D), name: STYLE[0] });
if (B.R && B.R.pct <= 1 && B.Z.hole) list.push({ ...B, name: STYLE[1] });
if (!list.length) return { ...A, warn: pwrWarn(I) || (D.ok ? D.pct > 1 : D.overMax) && reach(I) || "" };
const i = other % list.length, S = list[i];
return { ...S, i, n: list.length, lead: `ไม่พบลายพิเศษ ใช้ช็อตธรรมดาแทน (${S.name})`, warn: I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : pwrWarn(I) || S.name === STYLE[0] && cobraGap(S.R, I.shot) || check };
}
function result() {
if (!G.game) return { wait: "รอเข้าหลุม" };
if (!G.turn) return { wait: "รอตาของคุณ" };
if (G.dist === null || G.hgt === null) return { wait: "อ่านระยะจากเกมไม่ได้" };
const noBrk = !own.brk && !slope(), noPct = !putt() && !own.ground && !pct();
if ((noBrk || noPct) && lie && !gaveUp()) return { wait: "กำลังอ่านพื้น" };
const check = noBrk && noPct ? "อ่านพื้นกับ Break ไม่ได้ ตรวจก่อนตี" : noPct ? trying() ? `กำลังอ่านพื้น (%) ใช้ ${n1(ground())}% ไปก่อน` : "อ่านพื้น (%) ไม่ได้ ตรวจก่อนตี" : noBrk ? "อ่าน Break ไม่ได้ ตรวจก่อนตี" : "";
if (putt()) {
const C = !own.brk && under() ? course.state : null;
if (C && C !== greenOf) { greenOf = C; green = PGRoll.green(C); }
let R = C ? calc("putt", G.dist, G.hgt, brk(), G.scale, green, wet, C.ball) : !own.brk && course && course.state && course.state.spots ? nearPutt(course.state.spots) : null;
if (!R || !R.ok) R = calc("putt", G.dist, G.hgt, brk(), G.scale, undefined, wet);
if (!R.ok) return { wait: "คำนวณพัตต์นี้ไม่ได้" };
if (C && lieMap.pct < 100) R = { ...R, pct: R.pct * 100 / lieMap.pct, yards: R.yards * 100 / lieMap.pct };
const up = R.pct > 1 && [20, 30, 40].find(s => s > R.range && R.pct * E.PUTT_V[R.range] ** 2 <= E.PUTT_V[s] ** 2);
if (up) return { over: true, warn: `PT ${R.range}y แรงไม่พอ เปลี่ยนเป็น PT ${up}y` };
return { R, warn: R.pct > 1 ? "แรงไม่พอ ตีเต็มก็ไม่ถึงหลุม" : check || (R.map ? R.unsure ? "ยังไม่แน่ใจตำแหน่งลูก ทิศอาจคลาด" : "" : G.dist > 8 && !own.brk ? "ไม่รู้ความลาดตลอดทาง ทิศอาจคลาดมาก" : "") };
}
if (G.ws === null) return { wait: G.arrow === null && V && performance.now() - V.at < 9000 ? "กำลังอ่านลม" : "อ่านลมจากเกมไม่ได้" };
const I = inputs();
if (I.club < 0) return { wait: "อ่านไม้จากเกมไม่ได้" };
if (G.ws > 0 && wind === null) return { wait: G.arrow === null ? V && performance.now() - V.at < 9000 ? "กำลังอ่านลม" : aimed(performance.now()) === null ? "เล็งตรงธงสักครู่ เพื่ออ่านลม" : "อ่านทิศลมจากเกมไม่ได้" : since ? "กำลังอ่านลม" : "เล็งตรงธง แล้วกดอ่านค่าใหม่" };
let R, Z, note = "", over = false;
instead = false;
if (style === TRICK) {
const A = tricky(I);
instead = !!A.none;
if (instead) return ordinary(I, A, check);
other = 0; finder.stop();
if (!A.R) return A;
const need = checks(A.Z.trick, I);
return { ...A, need, warn: [A.Z.sorry, need.length ? "" : pwrWarn(I) || check].filter(Boolean).join(" · ") };
}
if (style) {
const A = styled(I);
if (A.wait) return { wait: A.wait };
({ R, Z, over, note } = A);
} else finder.stop();
if (!R && !over) {
R = I.shot === 3 ? cobra(I) : calc("dunk", I, null); over = R.ok ? R.pct > 1 : R.overMax;
if (!over && !R.ok) return { wait: "ใกล้เกินไปสำหรับไม้นี้" };
}
if (over) return { over: true, note, warn: pwrWarn(I) || reach(I) };
if (!Z) Z = rolling(I, R);
const C = course && course.state, gusty = C && !I.zone && (C.gusty || C.hole && C.hole.zones) ? "หลุมนี้มีลมพิเศษ ตัวเลขยังไม่ได้คิดรวม" : "";
return { R, Z, note, warn: I.shot > 1 && E.CLUBS[I.club].type ? SHOT[I.shot] + " ใช้กับไม้ wood เท่านั้น" : I.shot && !I.ps ? SHOT[I.shot] + " ต้องใช้ Power Shot" : pwrWarn(I) || gusty || cobraGap(R, I.shot) || check };
}
let course = null, mapNote = "", mapJob = 0;
const store = (mode, f) => new Promise((ok, no) => {
const o = indexedDB.open(KEY, 1);
o.onupgradeneeded = () => o.result.createObjectStore("map");
o.onerror = () => no(o.error);
o.onsuccess = () => { const t = o.result.transaction("map", mode), q = f(t.objectStore("map")); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
});
const useMap = (from, idx) => { const map = { ...from, load: async e => Object.assign(await from.load(e), { objects: async () => from.objects ? from.objects(e) : null, known: () => PGZones.of(PGZoneData(), e.model, e.hole) }) }; course = PGCourse.track(map, idx, () => draw()); course.old = !(map.rev > 1); course.full = map.rev > 2; course.rain(wet); mapNote = ""; };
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
useMap({ rev: 3, holes: m.holes, load: async e => PGMap.load(unpack(await download(`holes/${m.holes.indexOf(e)}.txt?${m.tag}`, "text"))), objects: async e => PGMap.unzip(unpack(await download(`holes/${m.holes.indexOf(e)}.obj.txt?${m.tag}`, "text"))) }, m.pairs);
draw();
try { await store("readwrite", t => t.delete("file")); } catch (e) {  }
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
if (map.rev > 2 || !canLoad || job !== mapJob || !host.isConnected) return;
return webMap();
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
if (C.loading || putt()) return [C.name + (S.R && S.R.map ? " · คิดความลาดทั้งแนวพัตต์" : ""), false];
if (C.find) return [C.name + " · รอช็อตถัดไปเพื่อหาตำแหน่งลูก", false];
if (C.lost || !under()) return [C.name + (wind === null && G.ws > 0 ? "" : " · ไม่ทราบตำแหน่งลูก"), false];
const far = !!S.over;
let name = C.name + (course.old ? " · แผนที่เก่า เลือกไฟล์ใหม่" : "");
if (C.hole.zones) name += " · คิดลมพิเศษแล้ว";
if (!far && !S.R || S.Z && S.Z.trick) return [name, course.old];
const I = inputs(), off = far ? aimOff() : 0, k = JSON.stringify([C.name, C.ball, C.phi, I, off, far, style, S.Z && S.Z.phi, S.R && S.R.pct]);
if (k !== landKey) { landKey = k; landed = PGCourse.land(S.Z && S.Z.style ? { ...C, phi: S.Z.phi } : C, far ? E.fullPath(I, off) : S.R.path, I.shot, !far, far ? undefined : S.R.low, far ? undefined : S.R.land && S.R.land.rise); }
const L = landed, on = GROUND[L.kind] || "พื้นอื่น", risky = /^(water|outOfBounds|bunker|sand|cliff)$/.test(L.kind);
if (far) return [`${name} · ตีเต็มตามที่เล็ง ตก${on} ${L.carry.toFixed(0)}y เหลือ ${L.left.toFixed(0)}y`, risky];
return L.short ? [`${name} · ${L.crash ? "Cobra ชนเนิน" : "ชนพื้น"}ก่อนถึงธง ${L.left.toFixed(0)}y (${on})`, true] : [`${name} · ตก${on}`, risky];
}
let aimAt = null, barAt = null, wayAt = null, trickOn = 0;
const n1 = v => String(Math.round(v * 10) / 10);
function draw() {
const S = result(), R = S.R;
aimAt = R && R.pct <= 1 ? R.deg : null;
const side = R && Math.abs(R.deg) >= 0.005, pw = R && PGReader.step(R.pct);
barAt = R && R.pct <= 1 ? pw : null;
trickOn = R && S.Z && S.Z.trick ? S.Z.trick.full : 0;
wayAt = trickOn && !cfg.noWay ? S.Z.trick.way : null;
const full = R && G.rng !== null && Math.abs(G.rng * R.pct / R.yards - 1) < 0.01 ? G.rng : R && R.yards / R.pct;
const view = {
ps: G.ps && !putt() ? G.ps + " PS" : "", k: G.club || "", pw: R ? (full * pw).toFixed(1) + "y" : S.over ? "ไม่ถึง" : "", d: !R ? "–" : side ? (R.deg < 0 ? "ซ้าย " : "ขวา ") + Math.abs(R.deg).toFixed(2) + "°" : "ตรงธง",
l: putt() ? "กรีน" : n1(ground()) + "%", x: S.wait || "", w: [G.held ? `เกมเปลี่ยนไม้เป็น ${G.held} ก่อนตี: เปลี่ยนกลับเป็น ${G.club}` : "", S.warn].filter(Boolean).join(" · "), ck: S.need || [], r: [], f: {}
};
if (G.turn) {
if (G.dist !== null) view.r.push("ระยะ " + G.dist.toFixed(2) + "y");
if (G.hgt !== null) view.r.push("สูง " + G.hgt.toFixed(2) + "m");
if (G.ws !== null && !putt()) view.r.push("ลม " + n1(G.ws) + "m" + (wind === null ? "" : " " + (Math.round(wind) % 360 + 360) % 360 + "°") + (G.core ? " จากเกม" : ""));
if (G.club && G.scale) view.r.push("ไม้ " + G.club + " " + G.scale + "y");
if (wet) view.r.push("ฝนตก");
if (!putt()) {
if (G.spin !== null) view.r.push("Spin " + n1(G.spin));
if (G.curve !== null) view.r.push(curveText(-G.curve));
if (G.shot !== null) view.r.push("ท่า " + SHOT[G.shot]);
if (knowPwr() && E.CLUBS.some(c => c.type && c.name === G.club)) view.r.push("Power " + man.pwr);
if (G.rng !== null) view.r.push("ระยะไม้ " + n1(G.rng) + "y");
}
if (R) view.r.push("แรง " + (pw * 100).toFixed(1) + "%");
if (R) view.r.push("จุดเล็ง " + Math.abs(R.pb).toFixed(2) + " PB");
}
const known = G.dist !== null && E.CLUBS.some(c => c.name === G.club);
for (const [k, , , , , when] of F) view.f[k] = !when(G) || !G.game && !BODY.includes(k) || k === "rng" && !known ? null : k === "rng" ? n1(E.rangeOf(inputs())) : k === "shot" ? SHOT[man.shot] : k === "ps" ? ["ไม่ใช้", "1 PS", "2 PS", "ไอเทม"][man.ps] : k === "ground" ? n1(ground()) : k === "brk" ? n1(brk()) : k === "mast" ? cfg.mast ? "พก" : "ไม่พก" : BODY.includes(k) ? cfg[k] === undefined ? "ยังไม่ตั้ง" : cfg[k] + "" : n1(man[k]);
const from = (mine, v) => mine || !v ? "" : v.map ? "จากแผนที่" : "อ่านจากเกม";
view.auto = { ground: from(own.ground, pct()), brk: from(own.brk, slope()), pwr: knowPwr() ? "" : "ยังไม่รู้ ถือ 1W สักครู่" };
[view.q, view.qb] = rollLine(S); view.nx = S.Z && S.Z.trick ? `${S.Z.i + 1}/${S.Z.n} ▸` : S.n > 1 ? `${S.i + 1}/${S.n} ▸` : ""; view.st = putt() ? "" : STYLE[style];
[view.g, view.bad, view.c] = mapLine(S); view.map = !!course; view.web = canLoad && !(course && course.full); view.aim = !cfg.noAim; view.bar = !cfg.noBar; view.way = !cfg.noWay; view.old = !!course && !course.full; view.wet = wet;
const s = JSON.stringify(view);
if (s === drawn) return;
drawn = s;
P.classList.toggle("n", !!view.x);
$(".c1").textContent = view.ps;
$(".k").textContent = view.k; $(".l").textContent = view.l; $(".pw").textContent = view.pw; $(".x").textContent = view.x; $(".w").textContent = view.w;
const make = (tag, t, c) => Object.assign(document.createElement(tag), { textContent: t, className: c || "" });
{ const [, way, deg] = /^(ซ้าย |ขวา )?(.*)$/.exec(view.d); $(".sr").textContent = way || ""; $(".v").textContent = deg; $(".d svg").style.display = way ? "" : "none"; $(".d svg").classList.toggle("lf", way === "ซ้าย "); }
$(".ck").replaceChildren(...view.ck.map(([t, ok]) => { const e = make("span", t, ok ? "ok" : "no"); e.setAttribute("aria-label", t + (ok ? " ตั้งแล้ว" : " ยังไม่ได้ตั้ง")); return e; }));
$(".r").replaceChildren(...view.r.map(t => { const i = t.indexOf(" ") + 1, e = make("span", t.slice(0, i)); e.append(i ? make("b", t.slice(i)) : t); return e; }));
$(".g").textContent = view.g; $(".g").classList.toggle("bad", view.bad);
$(".c").style.display = view.c ? "flex" : ""; $(".c").replaceChildren(...(view.c || []).map((t, i) => { const b = Object.assign(document.createElement("button"), { textContent: t }); b.dataset.a = "hole"; b.dataset.i = i; return b; }));
$(".q").replaceChildren(...view.q.split(/(\([^()]{1,12}\))/).map((t, i) => i % 2 ? make("span", t) : t)); $(".q").classList.toggle("bad", view.qb);
$(".nx").textContent = view.nx; $(".t").classList.toggle("on", !!view.nx);
$(".st").textContent = view.st;
$(".rn").classList.toggle("on", view.wet); $(".rn").setAttribute("aria-pressed", view.wet);
for (const k of ["aim", "bar", "way", "mast"]) { const on = k === "mast" ? !!cfg.mast : view[k], e = $(`[data-a="${k}"]`); e.classList.toggle("on", on); e.setAttribute("aria-pressed", on); if (k !== "mast") e.firstChild.textContent = on ? "เปิด" : "ปิด"; }
$(".h").textContent = !view.map ? "ยังไม่มีแผนที่ ใส่แล้วแผงจะบอกจุดตกและหาลายพิเศษได้" : view.old ? "แผนที่รุ่นเก่า ใส่รุ่นใหม่เพื่อหาลายพิเศษ" : "ใส่แผนที่แล้ว";
$('[data-a="web"]').style.display = view.web ? "" : "none";
$('[data-a="map"]').textContent = view.map ? "เปลี่ยนไฟล์แผนที่" : "เลือกไฟล์แผนที่"; $('[data-a="unmap"]').style.display = view.map ? "" : "none";
for (const k in view.auto) $(`[data-f="${k}"] small`).textContent = view.auto[k];
$('[data-f="pwr"] small').className = "ask";
for (const k in view.f) { const e = $(`[data-f="${k}"]`); e.style.display = view.f[k] === null ? "none" : ""; e.querySelector("output").textContent = view.f[k] ?? ""; }
const lack = F.some(([k]) => group(k) === "own" && view.f[k] !== null);
$('[data-t="own"]').style.display = lack ? "" : "none";
if (!lack && tab === "own") turnTo("shot");
fit();
}
const STOCK = E.CLUBS.map((c, i) => ({ name: c.name, r: E.rangeOf({ club: i, distance: 999, ps: 0, pwr: 15, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } }) })).sort((a, b) => a.r - b.r);
const tapZone = name => { const i = STOCK.findIndex(c => c.name === name); return i < 0 ? null : [i ? STOCK[i - 1].r : 0, i < STOCK.length - 1 ? STOCK[i].r : 1 / 0]; };
let held = null, swap = null, flip = null;
function watchTap() {
const off = offOf(G), was = held, at = n => E.CLUBS.findIndex(c => c.name === n);
if (!G.turn || putt() || style === TRICK && !instead || was && was.dist !== G.dist) { held = swap = flip = null; return; }
if (at(G.club) < 0 || off === null) return;
const spun = !!was && Math.abs(turned(was.off, off)) > 2 * G.half + 0.001;
held = { club: G.club, dist: G.dist, off, ps: G.ps, spun, rng: steady ? G.rng : was && was.club === G.club ? was.rng : null };
const tap = old => { const v = PGReader.sight(); if (!v || !v.aerial) return false; const k = swap || old; swap = k.club === G.club ? null : { club: k.club, rng: k.rng, ps: k.ps }; return true; };
if (was && was.club !== G.club) {
flip = null;
if (!((spun || was.spun) && tap(was))) {
flip = was;
if (swap) { const far = n => Math.abs(at(n) - at(swap.club)); if (!far(G.club) || far(G.club) >= far(was.club)) swap = null; }
}
} else if (flip) { if (spun) tap(flip); flip = null; }
if (!swap) return;
if (steady && G.rng !== null && (swap.ps !== G.ps || swap.rng === null)) {
const base = club => E.rangeOf({ club, distance: G.dist, ps: G.ps || 0, pwr: man.pwr, ex: { ring: 0, mascot: 0, card: 0, psCard: 0 } });
swap.rng = G.rng - base(at(G.club)) + base(at(swap.club)); swap.ps = G.ps;
}
G.held = G.club; G.club = swap.club; G.rng = swap.rng;
}
function tick() {
const now = performance.now();
G = PGReader.read(); reads++;
{ const k = [G.club, G.rng, G.ps].join(); steady = k === pair; pair = k; }
if (!G.turn && G.mine && onTurn && G.dist === lastDist) G.turn = true;
onTurn = G.turn;
if (G.turn && G.dist !== null && G.dist !== lastDist) {
man.ground = 100; man.brk = 0; own = {}; wind = known = null; calmDown(now); lie = { at: now, side: [], fwd: [], votes: {}, pct: null, miss: 0, next: 0, off: null }; since = first ? 0 : now; lastDist = G.dist;
if (style === TRICK) leaveTrick();
}
if (style !== TRICK) { if (!G.turn) usual = style; }
else if (G.turn) away = 0; else if (!away) away = now; else if (now - away > 2000) leaveTrick();
if (G.game) first = false;
const T = trips[trips.length - 1];
if (G.trip !== null && G.left !== null && !(T && T[0] === G.trip && T[1] === G.left)) trips = [...trips, [G.trip, G.left]].slice(-20);
if (G.spin !== null) spinSeen = Math.max(spinSeen, Math.round(Math.abs(G.spin)));
G.core = G.turn && G.dist !== null ? PGHole.read(G.dist) : null;
if (G.core) G.ws = G.core.ws; else if (G.calm) G.ws = 1; else if (G.ws === null && V && V.dist === G.dist) G.ws = V.ws;
if (G.core && G.aim === null && Number.isFinite(G.core.aim)) G.aim = G.core.aim;
if (G.turn) { learnBody(); learnPwr(); windNow(now); watchLie(now); watchTap(); if (course && G.dist !== null && G.hgt !== null) course.update({ at: G.core && G.core.at || null, dist: G.dist, hgt: G.hgt, wind, tol, ws: G.ws || 0, putt: putt(), course: G.course, no: G.hole, lie: lie && lie.side.length > 4 && (putt() || lie.pct !== null) ? { ...dial(), pct: putt() ? null : lie.pct } : null, tilt: lie && lie.side.length > 4 ? dial() : null, trips: trips.filter(t => Math.abs(t[1] - G.dist) < 0.011).map(t => t[0]) }); }
exactWind();
draw();
}
function step(k, d) {
const [, , size, lo, hi] = F.find(f => f[0] === k);
if (k === "ground" || k === "brk") { man[k] = k === "ground" ? ground() : brk(); own[k] = true; }
if (BODY.includes(k)) {
cfg[k] = cfg[k] === undefined ? k === "smax" && spinSeen || Math.max(0, d) : Math.min(hi, Math.max(lo, cfg[k] + d));
trickAt = performance.now(); save(); draw(); return;
}
if (k === "pwr") cfg.mine = true;
if (k === "rng") man.ring = Math.round((man.ring + d) * 10) / 10;
else man[k] = Math.min(hi, Math.max(lo, Math.round((man[k] + d * size) * 10) / 10));
save(); draw();
}
function clear(d) {
cfg.see = Math.min(80, Math.max(0, (+cfg.see || 0) + d));
P.style.setProperty("--a", 0.95 * (1 - cfg.see / 100)); P.classList.toggle("see", cfg.see > 0); $(".se").textContent = cfg.see + "%";
}
clear(0);
const zoomOf = () => Math.min(Math.max(1, Math.floor((innerWidth - 16) / 34) / 10), Math.min(1.5, Math.max(0.5, +cfg.size || 1)));
function place(x, y) {
const z = zoomOf();
host.style.setProperty("--s", z); $(".z").textContent = Math.round(z * 100) + "%";
const w = P.offsetWidth * z, cs = getComputedStyle(probe), l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, t = parseFloat(cs.paddingTop) || 0;
cfg.x = Math.min(innerWidth - w - r - 8, Math.max(l + 8, x ?? (innerWidth - w) / 2));
cfg.y = Math.min(innerHeight / 2 - 54 * z, Math.max(t + 8, y ?? 0));
lip = t + 8; size = z; fit();
}
let lip = 8, size = 1;
function fit() {
let y = cfg.y, k = 1;
const bar = $(".s");
for (let f = 100; bar.style.setProperty("--k", f / 100), bar.scrollWidth > bar.clientWidth && f > 60; f -= 4);
P.classList.remove("few"); $(".m").style.maxHeight = "";
if (cfg.open) {
const s = PGReader.spot(0.5), room = (s && s.y0 > innerHeight / 2 ? s.y0 : innerHeight) - 8 - lip, need = () => room / (P.offsetHeight * size);
if (need() < 0.85) P.classList.add("few");
k = Math.min(1, need());
if (k * size < 0.7) { k = Math.min(1, 0.7 / size); $(".m").style.maxHeight = Math.max(96, room / (k * size) - (P.offsetHeight - $(".m").offsetHeight)) + "px"; }
y = Math.max(lip, Math.min(y, lip + room - P.offsetHeight * size * k));
}
host.style.transform = `translate(${cfg.x + P.offsetWidth * size * (1 - k) / 2}px,${y}px) scale(${size * k})`;
}
const probe = document.createElement("div");
probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)";
root.appendChild(probe);
const open = v => { cfg.open = v; P.classList.toggle("o", v); $(".s i").textContent = v ? "▴" : "▾"; fit(); save(); };
let drag = null, hold = 0;
const stop = () => { clearTimeout(hold); hold = 0; };
$(".s").addEventListener("pointerdown", e => { if (e.target.closest("button")) return; drag = { id: e.pointerId, dx: e.clientX - cfg.x, dy: e.clientY - cfg.y, x: e.clientX, y: e.clientY, moved: false }; try { $(".s").setPointerCapture(e.pointerId); } catch (_) {  } });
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
else if (b.dataset.a === "style") { if (style === TRICK) { leaveTrick(); style = 0; } else if (++style === TRICK) { trickAt = performance.now(); if (cfg.smax === undefined) { turnTo("body"); open(true); } } save(); draw(); }
else if (b.dataset.a === "next") { const l = tricks.state.list, i = Math.max(0, l.findIndex(e => e.id === pick)); if (l.length) pick = l[(i + 1) % l.length].id; else other++; draw(); }
else if (b.dataset.a === "rain") { const on = wet && performance.now() - wetNew < 1500 || !wet; mine = playing(); wetNew = 0; setWet(on); if (under() && lie && lie.pct !== null && lie.pct < 100 && rainy(lie.pct) !== on) { lie.pct = null; lie.votes = {}; } draw(); }
else if (b.dataset.a === "tab") { turnTo(b.dataset.t); fit(); }
else if (b.dataset.a === "bar") { cfg.noBar = !cfg.noBar; save(); draw(); }
else if (b.dataset.a === "mast") { cfg.mast = cfg.mast ? 0 : 1; trickAt = performance.now(); save(); draw(); }
else if (b.dataset.a === "way") { cfg.noWay = !cfg.noWay; save(); draw(); }
else if (b.dataset.a === "aim") { cfg.noAim = !cfg.noAim; save(); draw(); }
else if (b.dataset.a === "see") { clear(10 * b.dataset.d); save(); }
else if (b.dataset.a === "size") { cfg.size = Math.min(1.5, Math.max(0.5, Math.round(zoomOf() * 10 + +b.dataset.d) / 10)); place(cfg.x, cfg.y); save(); }
else if (b.dataset.a === "map") $("input").click();
else if (b.dataset.a === "web") webMap();
else if (b.dataset.a === "unmap") dropMap();
else if (b.dataset.a === "hole") { if (course) course.choose(+b.dataset.i); draw(); }
else if (G) { known = held = swap = flip = null; wind = G.arrow === null ? null : G.arrow - (G.aim || 0); since = 0; calmDown(performance.now()); V.ws = null; if (lie) Object.assign(lie, { at: performance.now(), side: [], fwd: [], votes: {}, pct: null, miss: 0, next: 0 }); own = {}; draw(); }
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
let seen = 0, beat = 17, frameAt = 0;
const point = () => {
const line = document.timeline && document.timeline.currentTime, now = typeof line === "number" ? line : performance.now(), dt = Math.max(0, now - frameAt) / 1000; frameAt = now; seen = performance.now();
const v = aimAt === null || cfg.noAim && !wayAt || !G.turn ? null : PGReader.sight(); if (v && v.aim === null && G.core && Number.isFinite(G.core.aim)) { const c = PGHole.read(v.dist); if (c && Number.isFinite(c.aim)) v.aim = c.aim; } let off = v && offOf(v);
if (v) { v.fine = false; v.trick = trickOn; v.tap = v.putt ? null : tapZone(G.club); v.dt = Math.min(dt, 0.1); v.beat = Math.max(34, 2 * beat) / 1000; }
if (off !== null && v.arrow !== null && known) {
const fine = turned(v.arrow, known.at); if (Math.abs(fine - off) <= v.half + 0.003) { off = fine; v.fine = known.zero !== null || known.hi - known.lo < 0.004; }
}
const C = v && under() ? course.state : null;
const at = v && off !== null ? PGAim.spot(v, aimAt, off, scale, C ? { hole: C.hole, ball: C.ball, phi: C.phi } : undefined) : null;
mark.way(at && wayAt && scale.lens ? PGAim.route(wayAt, scale.lens, v) : null);
mark.show(cfg.noAim ? null : at);
};
let watched = [];
const eye = new MutationObserver(point), look = () => {
const now = [".pin-mark", ".wind .arrow", ".aim-line", ".x-mark", ".aim-readout"].map(s => document.querySelector(s)).filter(Boolean);
if (now.length === watched.length && now.every((e, i) => e === watched[i])) return;
eye.disconnect(); watched = now; for (const e of now) eye.observe(e, { attributes: true, attributeFilter: ["transform", "style", "x1", "y1", "x2", "y2"], childList: e.matches(".aim-readout") });
};
look();
let last = 0, late = 0;
const idle = () => { late = 0; if (host.isConnected && performance.now() - seen >= 95) point(); };
(function follow(t = performance.now()) {
if (!host.isConnected) { eye.disconnect(); mark.remove(); return; }
if (t > last) beat = Math.min(100, t - last); last = t;
if (!late && performance.now() - seen >= 95) late = setTimeout(idle, 0);
requestAnimationFrame(follow);
})();
const stroke = () => mark.power(barAt === null || cfg.noBar || !G.turn ? null : PGReader.spot(barAt));
const unwatch = PGReader.watch();
const timer = setInterval(() => { if (host.isConnected) { look(); tick(); stroke(); } else { eye.disconnect(); mark.remove(); unwatch(); finder.close(); tricks.stop(); scan.close(); clearInterval(timer); stop(); removeEventListener("resize", onSize); } }, 200);
})();
})();
