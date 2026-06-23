// ============================================================
//  QR Screen Share — Signaling Server (WebRTC)
//  Node.js + ws. ทำหน้าที่ "จับคู่" 2 เครื่องเข้าหากันด้วย room id
//  แล้วส่งต่อ SDP/ICE ระหว่างกัน ไม่ยุ่งกับวิดีโอ (วิดีโอวิ่ง P2P)
// ============================================================

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;
const HOST = "0.0.0.0";
const PUBLIC_DIR = path.join(__dirname, "public");

// ---------- เสิร์ฟไฟล์หน้าเว็บ (static) ----------
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  // จุดเช็คว่า server ยังมีชีวิต (ใช้ตอน deploy)
  if (req.url === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("ok");
  }

  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/host.html";

  const filePath = path.join(PUBLIC_DIR, urlPath);

  // กันไม่ให้หลุดออกนอกโฟลเดอร์ public
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

// ---------- WebSocket signaling ----------
const wss = new WebSocket.Server({ server });

// rooms: roomId -> { host: ws|null, guest: ws|null }
const rooms = new Map();

function send(ws, obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function otherPeer(room, ws) {
  if (!room) return null;
  return room.host === ws ? room.guest : room.host;
}

wss.on("connection", (ws) => {
  ws.id = crypto.randomBytes(4).toString("hex");
  ws.roomId = null;
  ws.role = null;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      // --- เข้าห้อง ---
      case "join": {
        const roomId = String(msg.room || "").trim();
        const role = msg.role === "host" ? "host" : "guest";
        if (!roomId) return send(ws, { type: "error", reason: "no-room" });

        let room = rooms.get(roomId);
        if (!room) {
          room = { host: null, guest: null };
          rooms.set(roomId, room);
        }

        // กันห้องเต็ม (มี role นั้นอยู่แล้ว)
        if (room[role] && room[role].readyState === WebSocket.OPEN) {
          return send(ws, { type: "error", reason: "role-taken" });
        }

        room[role] = ws;
        ws.roomId = roomId;
        ws.role = role;

        send(ws, { type: "joined", room: roomId, role });

        // ถ้าครบทั้งคู่ → บอกทั้งสองฝั่งว่าพร้อมเริ่มต่อ
        if (room.host && room.guest) {
          send(room.host, { type: "peer-ready", initiator: true });
          send(room.guest, { type: "peer-ready", initiator: false });
        }
        break;
      }

      // --- ส่งต่อ SDP / ICE ให้อีกฝั่ง ---
      case "offer":
      case "answer":
      case "ice": {
        const room = rooms.get(ws.roomId);
        const peer = otherPeer(room, ws);
        if (peer) send(peer, msg);
        break;
      }

      // --- วางสาย ---
      case "bye": {
        const room = rooms.get(ws.roomId);
        const peer = otherPeer(room, ws);
        if (peer) send(peer, { type: "bye" });
        break;
      }
    }
  });

  ws.on("close", () => {
    const room = rooms.get(ws.roomId);
    if (!room) return;

    const peer = otherPeer(room, ws);
    if (peer) send(peer, { type: "peer-left" });

    if (room.host === ws) room.host = null;
    if (room.guest === ws) room.guest = null;

    // เก็บกวาดห้องว่าง
    if (!room.host && !room.guest) rooms.delete(ws.roomId);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`QR Screen Share running on port ${PORT}`);
});
