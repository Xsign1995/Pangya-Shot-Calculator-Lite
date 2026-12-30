/* บุ๊กมาร์กอ่านลม (iPhone): สคริปต์ในแอป Userscripts อยู่โลกแยก มองไม่เห็นตัวแปรของเกม
   บุ๊กมาร์กนี้รันในหน้าเกม อ่านลมด้วย PGHole แล้วตอบแผงผ่านป้ายของแผงเอง (ดู far ใน hole.js) · อ่านอย่างเดียว ไม่ส่งออกนอกหน้า · รีเฟรชหน้า = กดใหม่ */
(() => {
  const say = m => { const e = document.createElement("div"); e.textContent = m; e.style.cssText = "position:fixed;z-index:99999;left:50%;top:12%;transform:translateX(-50%);max-width:90vw;padding:10px 16px;border-radius:12px;background:#0e3f66f2;color:#fff;font:600 15px system-ui,sans-serif;pointer-events:none"; document.body.append(e); setTimeout(() => e.remove(), 4000); };
  if (!window.__pgLiteLink) {
    window.__pgLiteLink = true;
    document.addEventListener("pglite-ask", () => {
      const h = document.getElementById("pangya-lite"), r = h && PGHole.near(+h.getAttribute("data-ask"));
      if (r) h.setAttribute("data-air", r.ws + "," + r.deg + "," + JSON.stringify(r));
    });
  }
  say(document.getElementById("pangya-lite") ? "Lite: ต่อกับเกมแล้ว ถึงตาเราแผงจะขึ้นว่า จากเกม" : "Lite: ต่อกับเกมแล้ว แต่ยังไม่เห็นแผง ตรวจว่าเปิดสคริปต์ไว้");
})();
