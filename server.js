/**
 * ============================================================================
 * server.js — Server Statis + Multiplayer Internet/LAN Real-Time (0 Dependencies)
 * ============================================================================
 * Mendukung multiplayer lintas perangkat (Laptop, HP, Tablet) baik:
 *   - Dalam 1 Wi-Fi / Hotspot (LAN)
 *   - Lintas Jaringan / Internet (via Render.com atau tunnel publik)
 *
 * Fitur:
 *   - Multi-room (?room=galeri-utama atau kode ruang custom mis. ?room=klp1)
 *   - SSE (Server-Sent Events) + HTTP POST (proxy-friendly untuk HTTPS tunnel)
 *   - Endpoint /api/health untuk health check deployment cloud
 *   - 0 dependensi eksternal (hanya modul bawaan Node.js)
 * ============================================================================
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 8000;
const HOST = "0.0.0.0";
const PLAYER_TIMEOUT_MS = 12_000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".ico": "image/x-icon",
};

/** @type {Map<string, object>} Menyimpan state pemain aktif per clientId */
const players = new Map();

/** @type {Map<string, { res: http.ServerResponse, room: string }>} Koneksi SSE aktif */
const sseClients = new Map();

function sanitizeRoom(raw) {
  const clean = String(raw || "galeri-utama")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);
  return clean || "galeri-utama";
}

function finiteNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/** Mengirim pesan SSE hanya ke klien yang berada di ruangan (room) yang sama. */
function broadcastRoomSSE(room, payload, excludeId = null) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const [id, client] of sseClients.entries()) {
    if (id === excludeId || client.room !== room) continue;
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(id);
    }
  }
}

/** Menghapus pemain & memberi tahu klien lain di ruangan yang sama. */
function removePlayer(id) {
  const client = sseClients.get(id);
  const existing = players.get(id);
  const room = existing?.room || client?.room;

  sseClients.delete(id);
  if (players.delete(id) && room) {
    broadcastRoomSSE(room, { type: "leave", id });
  }
}

/** Bersihkan pemain yang tidak mengirim heartbeat > 12 detik & kirim SSE ping. */
setInterval(() => {
  const now = Date.now();
  for (const [id, p] of players.entries()) {
    if (now - p.lastSeen > PLAYER_TIMEOUT_MS) {
      removePlayer(id);
    }
  }
  for (const [id, client] of sseClients.entries()) {
    try {
      client.res.write(": ping\n\n");
    } catch {
      sseClients.delete(id);
    }
  }
}, 4000);

/** Membaca body JSON ringan (maks 16 KB). */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 16_384) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const net of list) {
      if (net.family === "IPv4" && !net.internal) {
        addrs.push(net.address);
      }
    }
  }
  return addrs;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  // --- Endpoint 0: Health check (untuk cloud deploy seperti Render.com) ---
  if (req.method === "GET" && pathname === "/api/health") {
    const roomCounts = {};
    for (const p of players.values()) {
      roomCounts[p.room] = (roomCounts[p.room] || 0) + 1;
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        ok: true,
        totalPlayers: players.size,
        rooms: roomCounts,
      })
    );
    return;
  }

  // --- Endpoint 1: SSE stream pembaruan posisi pemain dalam 1 room ---
  if (req.method === "GET" && pathname === "/api/events") {
    const clientId = (urlObj.searchParams.get("id") || "").slice(0, 32);
    const room = sanitizeRoom(urlObj.searchParams.get("room"));
    if (!clientId) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing id" }));
      return;
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    // Jika client berpindah room, hapus dari room lama
    const prev = players.get(clientId);
    if (prev && prev.room !== room) {
      broadcastRoomSSE(prev.room, { type: "leave", id: clientId }, clientId);
      players.delete(clientId);
    }

    sseClients.set(clientId, { res, room });

    // Kirim snapshot semua pemain lain di ruangan yang sama
    const others = [];
    for (const [id, p] of players.entries()) {
      if (id !== clientId && p.room === room) others.push(p);
    }
    res.write(
      `data: ${JSON.stringify({ type: "snapshot", room, players: others })}\n\n`
    );

    req.on("close", () => {
      const active = sseClients.get(clientId);
      // Hanya hapus jika koneksi yang tertutup adalah koneksi terbaru milik clientId
      if (active && active.res === res) {
        removePlayer(clientId);
      }
    });
    return;
  }

  // --- Endpoint 2: Pembaruan posisi/orientasi/nama/warna pemain aktif ---
  if (req.method === "POST" && pathname === "/api/state") {
    try {
      const body = await readJsonBody(req);
      const id = String(body.id || "").slice(0, 32);
      if (!id) {
        res.writeHead(400);
        res.end();
        return;
      }

      const room = sanitizeRoom(body.room);
      const prev = players.get(id);
      if (prev && prev.room !== room) {
        broadcastRoomSSE(prev.room, { type: "leave", id }, id);
      }

      const player = {
        id,
        room,
        name: String(body.name || "Pengunjung").trim().slice(0, 24) || "Pengunjung",
        colorIndex: Math.abs(Math.floor(finiteNum(body.colorIndex, 0))) % 6,
        x: Math.max(-5.5, Math.min(5.5, finiteNum(body.x, 0))),
        z: Math.max(-6.5, Math.min(6.5, finiteNum(body.z, 5))),
        yaw: finiteNum(body.yaw, 0),
        pitch: Math.max(-1.2, Math.min(1.2, finiteNum(body.pitch, 0))),
        walkPhase: finiteNum(body.walkPhase, 0),
        walkBlend: Math.max(0, Math.min(1, finiteNum(body.walkBlend, 0))),
        speedRatio: Math.max(0, Math.min(2, finiteNum(body.speedRatio, 0))),
        lastSeen: Date.now(),
      };

      players.set(id, player);
      broadcastRoomSSE(room, { type: "update", player }, id);

      res.writeHead(204);
      res.end();
    } catch {
      res.writeHead(400);
      res.end();
    }
    return;
  }

  // --- Endpoint 3: Pemberitahuan keluar ruangan (sendBeacon saat tutup tab) ---
  if (req.method === "POST" && pathname === "/api/leave") {
    try {
      const body = await readJsonBody(req);
      if (body.id) removePlayer(String(body.id).slice(0, 32));
    } catch {
      // Abaikan payload malformed saat tab ditutup
    }
    res.writeHead(204);
    res.end();
    return;
  }

  // --- Penyajian File Statis Proyek ---
  const relPath =
    pathname === "/"
      ? "index.html"
      : decodeURIComponent(pathname).replace(/^\/+/, "");
  const fullPath = path.resolve(__dirname, relPath);

  if (!fullPath.startsWith(__dirname + path.sep) && fullPath !== __dirname) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      res.end(err.code === "ENOENT" ? "Not Found" : "Internal Server Error");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";

    // Tandai index.html bahwa server multiplayer aktif (0 request 404 di python http.server)
    if (relPath === "index.html") {
      const html = content
        .toString("utf8")
        .replace(
          "</head>",
          "  <script>window.__GALERI_LAN_SERVER__ = true;</script>\n</head>"
        );
      res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-cache" });
      res.end(html);
      return;
    }

    res.writeHead(200, { "Content-Type": mime });
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  console.log("==================================================================");
  console.log("  GALERI UNHAS 3D — MULTIPLAYER SERVER AKTIF (0 Dependencies)");
  console.log("==================================================================");
  console.log(`  Lokal : http://localhost:${PORT}`);
  const lans = getLanAddresses();
  for (const ip of lans) {
    console.log(`  LAN   : http://${ip}:${PORT}   (1 Wi-Fi / Hotspot)`);
  }
  console.log("  Publik: Jalankan ./start-public.ps1 atau deploy gratis di Render");
  console.log("==================================================================");
});
