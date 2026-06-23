# QR Screen Share — แชร์จอมือถือมาคอมแบบเรียลไทม์ 🖥️📱

สแกน QR บนคอม → มือถือกดแชร์หน้าจอ → จอมือถือมาแสดงบนคอมทันที
ทำงานจริงผ่าน **WebRTC** (ภาพวิ่ง P2P เข้ารหัส end-to-end ไม่ผ่านเซิร์ฟเวอร์)

---

## ทำงานยังไง (ภาพรวม)

```
   มือถือ (แชร์จอ)                 คอม (ดูจอ)
        │                              │
        │   1. join room ผ่าน QR       │
        └──────────┐      ┌────────────┘
                   ▼      ▼
            Signaling Server (server.js)
              จับคู่ + แลก SDP/ICE
                   │
        2. ต่อ P2P ตรงกัน (วิดีโอไม่ผ่าน server)
        └─────────  ⇄  ─────────┘
              ผ่าน TURN ถ้าคนละเน็ต
```

- **Signaling server** ทำหน้าที่จับคู่ 2 เครื่องเท่านั้น ไม่เห็นภาพ
- **ภาพวิดีโอ** วิ่ง peer-to-peer เข้ารหัส
- **TURN server** ช่วยรีเลย์เมื่อ 2 เครื่องอยู่คนละเน็ต (NAT เข้มงวด)

---

## ข้อจำกัดที่ต้องรู้ก่อน

| เรื่อง | สถานะ |
|--------|--------|
| Android + Chrome แชร์จอ | ✅ ได้เต็มรูปแบบ |
| คอม (Win/Mac) แชร์จอ | ✅ ได้ |
| **iPhone/iPad แชร์จอผ่านเว็บ** | ❌ iOS บล็อก ทำไม่ได้ |
| ต้องเป็น HTTPS | ✅ จำเป็น (การแชร์จอบังคับ) |
| ควบคุมมือถือกลับจากคอม | ❌ เว็บทำไม่ได้ ต้องเป็นแอปเนทีฟ |

> iPhone แชร์จอผ่านเบราว์เซอร์ไม่ได้เพราะ iOS ปิด `getDisplayMedia` ไว้
> ถ้าต้องการให้ iPhone เป็นฝั่งส่งจอ ต้องทำเป็นแอปเนทีฟ (คนละโปรเจกต์)

---

## วิธี Deploy (แนะนำ Render.com — ฟรี)

### ขั้นที่ 1 — เตรียม TURN (สำหรับคนละเน็ต)
1. สมัครฟรีที่ https://dashboard.metered.ca/
2. ไปหน้า TURN → คัดลอก **App Name** กับ **API Key**
3. เปิดไฟล์ `public/config.js` แล้วใส่ค่า 2 ตัวนั้น
   ```js
   window.METERED_APP_NAME = "ชื่อแอปของคุณ";
   window.METERED_API_KEY  = "คีย์ของคุณ";
   ```
   > ถ้าทดสอบในวง WiFi เดียวกัน ข้ามขั้นนี้ได้ (จะใช้ STUN ฟรีอัตโนมัติ)

### ขั้นที่ 2 — อัปขึ้น GitHub
```bash
cd qr-screen-share
git init
git add .
git commit -m "qr screen share"
# สร้าง repo บน github แล้ว:
git remote add origin https://github.com/USERNAME/qr-screen-share.git
git push -u origin main
```

### ขั้นที่ 3 — Deploy บน Render
1. ไป https://render.com → New → **Web Service**
2. เชื่อม GitHub repo ที่เพิ่ง push
3. ตั้งค่า:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. กด Create → รอสักครู่ จะได้ลิงก์ HTTPS เช่น
   `https://qr-screen-share-xxxx.onrender.com`

### ขั้นที่ 4 — ใช้งาน
1. เปิดลิงก์นั้นบน **คอม** → เห็น QR + Room ID
2. **สแกน QR ด้วยมือถือ** (Android + Chrome)
3. มือถือกด **"เริ่มแชร์หน้าจอ"** → เลือก "ทั้งหน้าจอ" → อนุญาต
4. จอมือถือมาแสดงบนคอมทันที ✨

---

## รันทดสอบในเครื่องตัวเอง (local)

```bash
cd qr-screen-share
npm install
npm start
# เปิด http://localhost:3000
```

> หมายเหตุ: localhost ใช้แชร์จอได้ แต่ถ้าจะเปิดจากมือถือในวงเดียวกัน
> มือถือต้องเข้าผ่าน HTTPS หรือใช้ ngrok/Cloudflare Tunnel ครอบ
> (เพราะ `getDisplayMedia` ต้องการ secure context)

วิธีง่ายสุดสำหรับทดสอบข้ามเครื่อง: ใช้ `ngrok http 3000` แล้วเอาลิงก์ HTTPS ที่ได้ไปเปิดทั้ง 2 เครื่อง

---

## โครงสร้างไฟล์

```
qr-screen-share/
├── server.js              ← signaling server (Node + ws)
├── package.json
├── README.md
└── public/
    ├── host.html          ← หน้าคอม: สร้าง QR + ดูจอ
    ├── phone.html         ← หน้ามือถือ: สแกนแล้วแชร์จอ
    ├── rtc.js             ← ตัวจัดการ WebRTC (ใช้ร่วมกัน)
    └── config.js          ← ใส่ TURN key ตรงนี้
```

---

## ปัญหาที่เจอบ่อย

**ต่อไม่ติดเมื่อคนละเน็ต** → ยังไม่ได้ใส่ TURN key ใน `config.js`
ดู log ในหน้าเว็บ ถ้าขึ้น "ใช้ STUN อย่างเดียว" แปลว่ายังไม่มี TURN

**กดแชร์จอแล้วไม่มีอะไรเกิด** → ต้องเปิดผ่าน HTTPS เท่านั้น (ยกเว้น localhost)

**Render หลับหลัง 15 นาที** → free tier จะ sleep ครั้งแรกที่เข้าจะช้า ~30 วิ
รอให้ตื่นแล้วใช้ได้ปกติ
