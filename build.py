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

VERSION = "2.7.0"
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
    code = "const PGMapWeb = " + json.dumps(web) + ";\nconst PGEngine = " + engine + "\n" + (HERE / "src" / "map.js").read_text("utf-8") + "\n" + pack(digits) + "\n".join((HERE / "src" / n).read_text("utf-8") for n in ("reader.js", "lie.js", "course.js", "aim.js", "panel.js"))
    body = "(() => {\n" + slim(code) + "\n})();"
    # ขึ้นต้นด้วย ; เพราะถ้าขึ้นต้นด้วย / หรือมี ? เบราว์เซอร์จะแปลงอักษรในลิงก์จนยาวขึ้น
    link = "javascript:;" + quote(CREDIT.replace("\n  ", "").replace("·", "-") + mini(body), safe="!*'();:@&=+$,/[]{}|<>.-_~\\^`")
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
    index.write_text(page, "utf-8", newline="\n")
    print(len(link), "chars")


if __name__ == "__main__":
    build()
