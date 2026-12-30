"""สร้างบุ๊กมาร์ก (ใส่ลง index.html) และ pangya-lite.user.js จาก src/ กับสูตรใน index.html:  python build.py"""
import base64
import gzip
import html
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from urllib.parse import quote

VERSION = "2.19.1"
UPDATED = "30&nbsp;ธ.ค.&nbsp;2026"  # แก้พร้อม VERSION
HERE = Path(__file__).parent
SITE = "https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/"
CREDIT = """/* Pangya Shot Calculator Lite · shot physics adapted from smart_calculator.js by Acrisio Fragoso Vieira Filho
   (SuperSS-Dev, https://github.com/Acrisio-Filho/SuperSS-Dev), MIT License, Copyright (c) 2021. Full text: %s */
""" % SITE


def slim(js):
    """ตัดคอมเมนต์กับช่องว่างหัวบรรทัด (โค้ดใน src เขียน // เฉพาะต้นบรรทัดหรือหลังช่องว่าง)"""
    js = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
    return "\n".join(s for s in (re.sub(r"(^|\s)// .*$", "", x).strip() for x in js.splitlines()) if s)


def b85(raw):
    """ไบต์เป็นข้อความฐาน 85 (สั้นกว่า base64) ใช้อักษรรหัส 40-126 เว้น ? กับ \\ ซึ่งลิงก์ไม่ต้องแปลง · คลายด้วย un85"""
    pad, out = -len(raw) % 4, []
    raw += bytes(pad)
    for i in range(0, len(raw), 4):
        n = int.from_bytes(raw[i:i + 4], "big")
        for k in (4, 3, 2, 1, 0):
            v = n // 85 ** k % 85 + 40
            v += v >= 63
            out.append(chr(v + (v >= 92)))
    return 'PGMap.inflate(un85("%s", %d))' % ("".join(out), pad)


UN85 = """const un85 = (s, pad) => {
const o = new Uint8Array(s.length / 5 * 4), d = new DataView(o.buffer);
for (let i = 0, n = 0; i < s.length;) { const c = s.charCodeAt(i++); n = n * 85 + c - 40 - (c > 63) - (c > 92); if (i % 5 === 0) { d.setUint32(i / 5 * 4 - 4, n); n = 0; } }
return o.subarray(0, o.length - pad);
};
"""


# เปิดโค้ดก้อนเดียวกันซ้ำในเธรดแยก (Worker): ในนั้นไม่มี document จึงทำแค่คำนวณสไตล์การตีแล้วจบตรงนี้
WORKER = """const PGSource = "(" + PGLite + ")()";
if (typeof document === "undefined") {
const say = m => postMessage(m), run = PGStyle.serve(say, 40, 0);
self.onmessage = e => e.data.trick ? PGTrick.work(e.data, say) : e.data.box ? PGLie.work(e.data, say) : run(e.data);
postMessage({});
return;
}
"""


def pack(digits):
    """แม่แบบตัวเลขรวมเป็น gzip ก้อนเดียว คลายด้วย PGMap.inflate (map.js ต้องมาก่อน)"""
    raw = [base64.b64decode(x[2]) for x in digits]
    assert {len(b) for b in raw} == {96}
    return UN85 + """const PGDigits = (() => {
const b = %s, r = %s;
return [..."%s"].map((c, i) => [c, r[i], btoa(String.fromCharCode(...new Uint8Array(b, i * 96, 96)))]);
})();
""" % (b85(gzip.compress(b"".join(raw), 9, mtime=0)), json.dumps([x[1] for x in digits], separators=(",", ":")), "".join(x[0] for x in digits))


def zones():
    """โซนลายพิเศษ (src/zones.json จาก tools/make_zones.py) เป็น gzip ก้อนเดียว คลายเมื่อเรียกเท่านั้น"""
    raw = json.dumps(json.loads((HERE / "src" / "zones.json").read_text("utf-8")), separators=(",", ":")).encode()
    return "const PGZoneData = () => JSON.parse(new TextDecoder().decode(%s));\n" % b85(gzip.compress(raw, 9, mtime=0))


def thai(js):
    """ย้ายข้อความไทยกับหน้าตาแผงทั้งหมดไปรวมเป็น gzip ก้อนเดียว (คลายด้วย PGMap.inflate) · โค้ดต้องผ่าน slim แล้ว"""
    words, out, stack, i = [], [], [], 0
    ref = lambda t: "TH[%d]" % (words.index(t) if t in words else words.append(t) or len(words) - 1)
    is_thai = re.compile("[\u0e00-\u0e7f]")
    while i < len(js):
        c = js[i]
        if stack and stack[-1] == "`":
            m = re.compile("[\u0e00-\u0e7f](?:[\u0e00-\u0e7f ]*[\u0e00-\u0e7f])?").match(js, i)
            if c == "`": stack.pop()
            elif js.startswith("${", i): stack.append("{"); out.append("${"); i += 2; continue
            elif m: out.append("${" + ref(m[0]) + "}"); i = m.end(); continue
        elif c == '"' or c == "'":
            m = re.compile(r"%s(?:[^%s\\\n]|\\.)*%s" % (c, c, c)).match(js, i)
            if m:
                t = m[0]
                out.append(ref(t[1:-1]) if is_thai.search(t) and "\\" not in t else t); i = m.end(); continue
        elif c == "`":
            m = re.compile(r"`[^`$\\]{300,}`").match(js, i) # หน้าตาแผง (CSS + HTML) ทั้งก้อน
            if m: out.append(ref(m[0][1:-1])); i = m.end(); continue
            stack.append("`")
        elif c == "{" and stack: stack.append("{")
        elif c == "}" and stack: stack.pop()
        out.append(c); i += 1
    assert not stack
    return "".join(out), 'const TH = new TextDecoder().decode(%s).split("\\x01");\n' % b85(gzip.compress("\x01".join(words).encode(), 9, mtime=0))


# ชื่อค่าภายในที่ย่อในบุ๊กมาร์ก · ห้ามใส่ชื่อที่เป็นของเบราว์เซอร์ ชื่อในไฟล์แผนที่/ไฟล์ตั้งค่า หรือชื่อที่เรียกผ่านข้อความ
SHORT = """ball card curveMiss desvio facing fullPath gone landed lift lost markY mascot moved north offer overMax phi pinX pinY
psCard rangeOf raw rotS settle sight slopeFwd slopeX slopeZ steep sweep targetY under votes warn windDeg windX windZ yards
kind side normal point hgt dist far fwd turn miss distScale CLUBS TOMAHAWK COBRA SPIKE pct state loading unsure spots PUTT_V seen ids power
wait range trace dial land gusty carry""".split()


QUOTED = re.compile(r""""(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`""")


def words(js):
    """ย่อชื่อที่ซ้ำบ่อยก่อนส่งให้ตัวย่อโค้ด: Math.x, const, null, document, ชื่อใน SHORT และคำสั่งชื่อยาวของเบราว์เซอร์"""
    texts = re.sub(r"\$\{[^{}]*\}", "", " ".join(QUOTED.findall(js)))
    plain = lambda w: not re.search(r"\b%s\b" % w, texts)
    count = lambda w: len(re.findall(r"\b%s\b" % w, js))
    code = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_"
    code = list(code) + ["0" + c for c in code]
    for i, w in enumerate(sorted(SHORT, key=count, reverse=True)):
        assert plain(w), w + " อยู่ในข้อความ ย่อไม่ได้"
        js = re.sub(r"\b%s\b" % w, "$" + code[i], js)
    first = []
    for w in ("null", "document"):
        assert plain(w), w
        js = re.sub(r"(?<!\.)\b%s\b" % w, "W_" + w, js)
        first.append("W_%s=%s" % (w, "self.document" if w == "document" else w))  # ในเธรดแยกไม่มี document
    used = sorted(set(re.findall(r"\bMath\.(\w+)", js)))
    js = re.sub(r"\bMath\.(\w+)", r"M_\1", re.sub(r"\bconst ", "let ", js))
    first.append("{" + ",".join("%s:M_%s" % (n, n) for n in used) + "}=Math")
    # el.textContent → el[T] เมื่อใช้บ่อยพอที่จะสั้นลง
    for w in sorted(set(re.findall(r"\.([a-zA-Z]{6,})\b", js))):
        n = len(re.findall(r"\.%s\b" % w, js))
        if n * (len(w) - 3) > len(w) + 8 and plain(w):
            js = re.sub(r"(\?)?\.%s\b" % w, lambda m: ("?." if m[1] else "") + "[P_%s]" % w, js)
            first.append('P_%s="%s"' % (w, w))
    return "let " + ",".join(first) + ";\n" + js


def mini(js):
    """ย่อโค้ดสำหรับบุ๊กมาร์กด้วย esbuild (ใช้ไฟล์จากตัวแปร ESBUILD หรือใน PATH ไม่มีก็โหลดผ่าน npx ของ Node.js)"""
    exe = os.environ.get("ESBUILD") or shutil.which("esbuild")
    npx = shutil.which("npx")
    assert exe or npx, "ต้องมี esbuild หรือ Node.js ก่อน (ใช้ย่อบุ๊กมาร์ก)"
    cmd = ([exe] if exe else [npx, "--yes", "esbuild@0.24.0"]) + ["--minify", "--charset=ascii", "--target=es2020", "--loader=js"]
    run = lambda t: subprocess.run(cmd, input=t, capture_output=True, text=True, encoding="utf-8", check=True).stdout.strip()
    out = run(js)
    # ในลิงก์ " กลายเป็น %22 จึงใช้ ' แทน · ย่อซ้ำแล้วต้องได้โค้ดเดิม
    one = QUOTED.sub(lambda m: "'" + m[0][1:-1] + "'" if m[0][0] == '"' and "'" not in m[0] and "\\" not in m[0] else m[0], out)
    assert run(one) == run(out), "เปลี่ยนเครื่องหมายคำพูดแล้วโค้ดเพี้ยน"
    return one


def build():
    index = HERE / "index.html"
    page = index.read_text("utf-8")
    engine = re.search(r"window\.PGEngine = (\(\(\) => \{.*?\n\}\)\(\);)", page, re.S).group(1)
    digits = [x for x in json.loads(re.search(r'"game":(\[\[.*?\]\])', page).group(1)) if x[0].isdigit()]
    # แผนที่รายหลุมบนเว็บ (สร้างนอก repo · .txt = base64 ของ .gz ซึ่งสคริปต์ก่อน 2.5.1 ยังใช้) · ไม่มี = ให้เลือกไฟล์เอง
    web = SITE + "maps/" if (HERE / "maps" / "index.json").exists() else None
    src = lambda *names: "\n".join((HERE / "src" / n).read_text("utf-8") for n in names) + "\n"
    code = f'const PGVersion = "{VERSION}";\n' + "const PGMapWeb = " + json.dumps(web) + ";\nconst PGEngine = " + engine + "\n" + (HERE / "src" / "map.js").read_text("utf-8") + "\nPACKED;\n" + src("roll.js", "style.js", "objects.js", "trick.js", "wind.js", "lie.js") + WORKER + src("zones.js", "reader.js", "hole.js", "course.js", "aim.js", "panel.js")
    # ข้อมูลฐาน 85 อาจมี /* จึงใส่หลัง slim
    data = pack(digits) + zones()
    body = "(function PGLite() {\n" + slim(code).replace("PACKED;", data) + "\n})();"
    # ขึ้นต้นด้วย ; เพราะถ้าขึ้นต้นด้วย / หรือมี ? เบราว์เซอร์จะแปลงอักษรในลิงก์จนยาวขึ้น
    # ตาราง TH ต้องอยู่หลัง PGMap และก่อนโค้ดอื่นที่ใช้ข้อความ (ใน PGMap มีแค่ข้อความตอนไฟล์เสีย ซึ่งใช้ทีหลัง)
    def bookmark():
        # ยาวเกิน 65,535 ตัวอักษร จึงใช้ได้แค่ Chrome/Edge (Firefox และ Safari ตัดท้าย)
        light = code
        # บุ๊กมาร์กโหลดแผนที่จากเว็บไม่ได้ (CSP ของเกม) จึงไม่ใส่ส่วนนั้น
        light, n = re.subn(r"^[ \t]*// <web>\n.*?// </web>\n", "  const canLoad = false, webMap = 0;\n", light, count=1, flags=re.S | re.M)
        light, m = re.subn(r"^[ \t]*// <web>\n.*?// </web>\n", "", light, flags=re.S | re.M)
        assert n == 1 and m == 1 and "</web>" not in light
        # สูตรที่มีแต่หน้าเว็บใช้ ไม่ต้องใส่
        light, n = re.subn(r"^  function fullCarry\(.*?^  }\n", "", light, flags=re.S | re.M)
        assert n == 1 and light.count("fullCarry, ") == 1
        for old, new in (("fullCarry, ", ""), ("puttScale, ", ""), (", SHOT };", " };"), (", base = 2 * GRAV * (mu + PSLOPE * up) * d, off", ", off"),
                         ("lo: Math.max(0, base / full), hi: Math.max(0, (base + HOP * HOP) / full), path: b.path.map(([x, z]) => [-x / 3.2, height * z / d, z / 3.2])", "")):
            assert light.count(old) == 1, old
            light = light.replace(old, new)
        js, table = thai(slim(light).replace("PACKED;", data))
        head, mark, rest = js.partition("const un85")
        assert mark and "TH[" not in re.sub(r"Error\(TH\[\d+\]\)", "", head), "ใช้ข้อความก่อนมีตาราง TH"
        short = "(function PGLite() {\n" + words(head + mark + rest.replace("const PGDigits", table + "const PGDigits", 1)) + "\n})();"
        link = "javascript:;" + quote(CREDIT.replace("\n  ", "").replace("·", "-") + mini(short), safe="!*'();:@&=+$,/[]{}|<>.-_~\\^`")
        print("link", len(link), "thai table", len(table))
        return link
    link = bookmark()
    # บุ๊กมาร์กอ่านลมสำหรับ iPhone: ตัวเล็ก แผงกับแผนที่ยังมาจากสคริปต์
    wind = "javascript:" + quote(mini("(() => {\n" + slim(src("hole.js", "bridge.js")) + "\n})();"), safe="!*'();:@&=+$,/[]{}|<>.-_~\\^`")
    assert len(wind) < 20000, "บุ๊กมาร์กอ่านลมยาวผิดปกติ"
    print("wind link", len(wind))
    (HERE / "pangya-lite.user.js").write_text(f"""// ==UserScript==
// @name         Pangya Shot Calculator Lite
// @namespace    {SITE}
// @version      {VERSION}
// @description  แสดงแรงและทิศในหน้าเกม PangyaXlab อ่านอย่างเดียว
// @match        https://play.pangyaxlab.com/*
// @run-at       document-idle
// @noframes
// @inject-into  content
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      xsign1995.github.io
// @updateURL    {SITE}pangya-lite.user.js
// @downloadURL  {SITE}pangya-lite.user.js
// ==/UserScript==
{CREDIT}{body}
""", "utf-8", newline="\n")
    for i, u in (("bm", link),):
        page, n = re.subn(r'(<a id="%s"[^>]*? href=")[^"]*(")' % i, lambda m: m[1] + html.escape(u, quote=True) + m[2], page)
        assert n == 1, "ไม่พบลิงก์บุ๊กมาร์ก " + i
    page, n = re.subn(r'(<input id="airJs"[^>]*? value=")[^"]*(")', lambda m: m[1] + html.escape(wind, quote=True) + m[2], page)
    assert n == 1, "ไม่พบช่องบุ๊กมาร์กอ่านลม"
    # ขนาดไฟล์แผนที่ตามที่เบราว์เซอร์แสดงตอนดาวน์โหลด
    size = f"{(HERE / 'maps' / 'pangya.pgmap').stat().st_size / 2 ** 20:.1f} MB"
    for find, new in ((r'(<span id="mapSize">).*?(</span>)', size), (r'(<p id="bmVer">).*?(</p>)', f"Bookmarklet และ Userscript เวอร์ชัน <b>{VERSION}</b> · อัปเดต <b>{UPDATED}</b>"),
                      (r'(id="jsGet"[^>]* download=")[^"]*(")', f"pangya-lite-{VERSION}.user.js")):
        page, n = re.subn(find, lambda m: m[1] + new + m[2], page)
        assert n == 1, find
    index.write_text(page, "utf-8", newline="\n")
    print(len(link), "chars")


if __name__ == "__main__":
    build()
