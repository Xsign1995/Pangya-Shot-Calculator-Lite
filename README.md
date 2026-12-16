# Pangya Shot Calculator Lite

เครื่องคำนวณช็อต Pangya ภาษาไทย ใช้บนมือถือ แท็บเล็ต และคอมพิวเตอร์

เปิดใช้งาน: https://xsign1995.github.io/Pangya-Shot-Calculator-Lite/

- เลือกหรือวางภาพแคปหน้าจอ เพื่อกรอกระยะ ความสูง ไม้ ระยะไม้ ลม และ Break ให้อัตโนมัติ
- คำนวณท็อปสปิน (−) และแบ็กสปิน (+) เทียบกันในช็อตเดียว และเผื่อระยะกลิ้งได้
- คำนวณพัตต์ และดูวิถีลูก 3 มิติด้วย WebGPU (เครื่องที่ไม่รองรับใช้ภาพ 2 มิติ ตัวเลขเท่ากัน)
- แผงในหน้าเกม (รุ่นทดลอง): บุ๊กมาร์กหรือสคริปต์ที่อ่านค่าที่เกมแสดงอยู่แล้วบอกแรงกับทิศ ใช้ได้กับ Android, iPhone และคอมพิวเตอร์ อ่านอย่างเดียว ไม่กดปุ่มในเกม
- ภาพและค่าจากเกมใช้ในเครื่องของผู้ใช้ ไม่ส่งออกไปไหน

## สำหรับแก้โค้ด

- `index.html` หน้าเว็บและสูตร (`PGEngine`) · `src/reader.js` อ่านค่าจากหน้าเกม · `src/panel.js` แผง
- แก้สูตรหรือไฟล์ใน `src/` แล้วรัน `python build.py` เพื่อสร้างบุ๊กมาร์กและ `pangya-lite.user.js` ใหม่ (เพิ่ม `VERSION` ด้วย)
- ทดสอบแผง: `python -m http.server` เปิด `tests/game.html` แล้วเรียก `runTests()` ใน console

สูตรดัดแปลงจาก `smart_calculator.js` ใน [SuperSS-Dev](https://github.com/Acrisio-Filho/SuperSS-Dev) ของ Acrisio Fragoso Vieira Filho (MIT License ข้อความเต็มอยู่ในหน้าเว็บ)
