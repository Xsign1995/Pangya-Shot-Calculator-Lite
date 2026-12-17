"""สร้างบุ๊กมาร์ก (ใส่ลง index.html) และ pangya-lite.user.js จาก src/ กับสูตรใน index.html:  python build.py"""
import base64
import gzip
import html
import json
import re
import shutil
import subprocess
from pathlib import Path
from urllib.parse import quote

VERSION = "2.8.1"
UPDATED = "17&nbsp;ธ.ค.&nbsp;2026"  # แก้พร้อม VERSION
HERE = Path(__file__).parent
SITE = "https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/"
CREDIT = """/* Pangya Shot Calculator Lite · shot physics adapted from smart_calculator.js by Acrisio Fragoso Vieira Filho
   (SuperSS-Dev, https://github.com/Acrisio-Filho/SuperSS-Dev), MIT License, Copyright (c) 2021. Full text: %s */
""" % SITE


def slim(js):
    """ตัดคอมเมนต์กับช่องว่างหัวบรรทัด (โค้ดใน src เขียน // เฉพาะต้นบรรทัดหรือหลังช่องว่าง)"""
    js = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
    return "\n".join(s for s in (re.sub(r"(^|\s)// .*$", "", x).strip() for x in js.splitlines()) if s)


def pack(digits):
    """แม่แบบตัวเลขรวมเป็น gzip ก้อนเดียว คลายด้วย PGMap.inflate (map.js ต้องมาก่อน)"""
    raw = [base64.b64decode(x[2]) for x in digits]
    assert {len(b) for b in raw} == {96}
    z = base64.b64encode(gzip.compress(b"".join(raw), 9, mtime=0)).decode()
    return """const PGDigits = (() => {
const b = PGMap.inflate(Uint8Array.from(atob("%s"), c => c.charCodeAt(0))), r = %s;
return [..."%s"].map((c, i) => [c, r[i], btoa(String.fromCharCode(...new Uint8Array(b, i * 96, 96)))]);
})();
""" % (z, json.dumps([x[1] for x in digits], separators=(",", ":")), "".join(x[0] for x in digits))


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
    z = base64.b64encode(gzip.compress("\x01".join(words).encode(), 9, mtime=0)).decode()
    return "".join(out), 'const TH = new TextDecoder().decode(PGMap.inflate(Uint8Array.from(atob("%s"), c => c.charCodeAt(0)))).split("\\x01");\n' % z


def mini(js):
    """ย่อโค้ดสำหรับบุ๊กมาร์กด้วย terser (ต้องมี Node) · อักษรไทยเป็น \\uXXXX เพราะในลิงก์สั้นกว่า %XX"""
    npx = shutil.which("npx")
    assert npx, "ต้องติดตั้ง Node.js ก่อน (ใช้ย่อบุ๊กมาร์ก)"
    cmd = [npx, "--yes", "terser@5", "-c", "passes=3", "-m", "--ecma", "2020", "-f", "quote_style=1,ascii_only=true"]
    return subprocess.run(cmd, input=js, capture_output=True, text=True, encoding="utf-8", check=True).stdout.strip()


def build():
    index = HERE / "index.html"
    page = index.read_text("utf-8")
    engine = re.search(r"window\.PGEngine = (\(\(\) => \{.*?\n\}\)\(\);)", page, re.S).group(1)
    digits = [x for x in json.loads(re.search(r'"game":(\[\[.*?\]\])', page).group(1)) if x[0].isdigit()]
    # แผนที่รายหลุมบนเว็บ (สร้างนอก repo · .txt = base64 ของ .gz ซึ่งสคริปต์ก่อน 2.5.1 ยังใช้) · ไม่มี = ให้เลือกไฟล์เอง
    web = SITE + "maps/" if (HERE / "maps" / "index.json").exists() else None
    code = "const PGMapWeb = " + json.dumps(web) + ";\nconst PGEngine = " + engine + "\n" + (HERE / "src" / "map.js").read_text("utf-8") + "\n" + pack(digits) + "\n".join((HERE / "src" / n).read_text("utf-8") for n in ("reader.js", "lie.js", "course.js", "roll.js", "aim.js", "panel.js"))
    body = "(() => {\n" + slim(code) + "\n})();"
    # ขึ้นต้นด้วย ; เพราะถ้าขึ้นต้นด้วย / หรือมี ? เบราว์เซอร์จะแปลงอักษรในลิงก์จนยาวขึ้น
    # ตาราง TH ต้องอยู่หลัง PGMap และก่อนโค้ดอื่นที่ใช้ข้อความ
    head, mark, rest = slim(code).partition("const PGDigits")
    rest, table = thai(mark + rest)
    short = "(() => {\n" + head + table + rest + "\n})();"
    link = "javascript:;" + quote(CREDIT.replace("\n  ", "").replace("·", "-") + mini(short), safe="!*'();:@&=+$,/[]{}|<>.-_~\\^`")
    print("link", len(link), "thai table", len(table))
    assert len(link) < 65536, "บุ๊กมาร์กยาวเกิน 65,535 ตัวอักษร Firefox จะตัดท้าย"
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
    page, n = re.subn(r'(<a id="bm"[^>]*? href=")[^"]*(")', lambda m: m[1] + html.escape(link, quote=True) + m[2], page)
    assert n == 1, "ไม่พบลิงก์บุ๊กมาร์กใน index.html"
    for find, new in ((r'(<p id="bmVer">).*?(</p>)', f"โค้ดบุ๊กมาร์กและสคริปต์ รุ่น <b>{VERSION}</b> · อัปเดต <b>{UPDATED}</b>"),
                      (r'(id="jsGet"[^>]* download=")[^"]*(")', f"pangya-lite-{VERSION}.user.js")):
        page, n = re.subn(find, lambda m: m[1] + new + m[2], page)
        assert n == 1, find
    index.write_text(page, "utf-8", newline="\n")
    print(len(link), "chars")


if __name__ == "__main__":
    build()
