/**
 * ============================================================================
 * js/multiplayer.js — Hybrid Multiplayer (Internet/LAN + Multi-Tab) & NPC
 * ============================================================================
 * Mendukung 3 lapis secara mulus tanpa pustaka eksternal:
 *   1. Internet / LAN Server (`node server.js` / Render.com / tunnel publik):
 *      sinkronisasi real-time antar perangkat (Laptop/HP) per Room Code via SSE+POST.
 *   2. Multi-Tab Lokal (`python -m http.server`): sinkronisasi instan antar-tab
 *      browser via `BroadcastChannel` per Room Code dengan 0 request 404.
 *   3. Pengunjung NPC Otomatis (Toggle tombol `N`): 2 karakter pengunjung yang
 *      berjalan keliling mengagumi 5 lukisan, patung, & monitor CCTV.
 * ============================================================================
 */

const STORAGE_NAME_KEY = "galeri_unhas_player_name";
const STORAGE_COLOR_KEY = "galeri_unhas_player_color";

/** Palet warna jaket berbeda agar tiap pengunjung & NPC mudah dibedakan. */
export const VISITOR_PALETTES = [
  {
    label: "Oranye",
    jacket: [0.98, 0.42, 0.12],
    sleeve: [0.92, 0.36, 0.1],
    pants: [0.16, 0.25, 0.42],
    minimap: "#f97316",
  },
  {
    label: "Emerald",
    jacket: [0.1, 0.72, 0.52],
    sleeve: [0.08, 0.62, 0.45],
    pants: [0.14, 0.22, 0.32],
    minimap: "#10b981",
  },
  {
    label: "Biru",
    jacket: [0.22, 0.52, 0.96],
    sleeve: [0.18, 0.44, 0.86],
    pants: [0.15, 0.19, 0.3],
    minimap: "#3b82f6",
  },
  {
    label: "Ungu",
    jacket: [0.58, 0.32, 0.92],
    sleeve: [0.48, 0.26, 0.8],
    pants: [0.18, 0.17, 0.3],
    minimap: "#a855f7",
  },
  {
    label: "Merah",
    jacket: [0.9, 0.22, 0.36],
    sleeve: [0.78, 0.18, 0.3],
    pants: [0.18, 0.2, 0.28],
    minimap: "#f43f5e",
  },
  {
    label: "Emas",
    jacket: [0.92, 0.68, 0.14],
    sleeve: [0.8, 0.58, 0.1],
    pants: [0.2, 0.22, 0.3],
    minimap: "#eab308",
  },
];

const NPC_DEFINITIONS = [
  {
    id: "npc-lafuan",
    name: "Lafuan (NPC)",
    colorIndex: 1,
    moveSpeed: 1.55,
    waypoints: [
      { x: -3.2, z: -4.2, lookX: -1.5, lookZ: -6.8, pause: 4.0 },
      { x: -3.5, z: -2.0, lookX: -5.8, lookZ: -2.0, pause: 3.8 },
      { x: -3.5, z: 2.3, lookX: -5.8, lookZ: 2.5, pause: 3.8 },
      { x: -1.8, z: 3.2, lookX: 0.0, lookZ: 0.0, pause: 3.4 },
      { x: -2.2, z: -2.8, lookX: 0.0, lookZ: 0.0, pause: 2.5 },
    ],
  },
  {
    id: "npc-zaky",
    name: "Zaky (NPC)",
    colorIndex: 2,
    moveSpeed: 1.45,
    waypoints: [
      { x: 2.8, z: -4.1, lookX: 3.0, lookZ: -6.8, pause: 4.5 },
      { x: 3.5, z: -2.0, lookX: 5.8, lookZ: -2.0, pause: 3.8 },
      { x: 3.5, z: 2.4, lookX: 5.8, lookZ: 2.5, pause: 3.8 },
      { x: 1.9, z: 2.1, lookX: 0.0, lookZ: 0.0, pause: 3.2 },
      { x: 2.2, z: -2.2, lookX: 0.0, lookZ: 0.0, pause: 2.5 },
    ],
  },
];

export function sanitizeRoomCode(raw) {
  const clean = String(raw || "galeri-utama")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);
  return clean || "galeri-utama";
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function createNpcAgent(def, startIdx = 0) {
  const start = def.waypoints[startIdx % def.waypoints.length];
  const initYaw = Math.atan2(-(start.lookX - start.x), -(start.lookZ - start.z));
  return {
    id: def.id,
    name: def.name,
    isNpc: true,
    colorIndex: def.colorIndex,
    moveSpeed: def.moveSpeed,
    waypoints: def.waypoints,
    wpIndex: (startIdx + 1) % def.waypoints.length,
    pauseTimer: 1.8,
    x: start.x,
    z: start.z,
    yaw: initYaw,
    pitch: 0.04,
    walkPhase: startIdx * 1.7,
    walkBlend: 0.0,
    speedRatio: 0.0,
  };
}

function updateNpcAgent(npc, dt, elapsedTime) {
  const targetWp = npc.waypoints[npc.wpIndex];
  const dx = targetWp.x - npc.x;
  const dz = targetWp.z - npc.z;
  const dist = Math.hypot(dx, dz);

  if (dist > 0.14) {
    const step = Math.min(dist, npc.moveSpeed * dt);
    npc.x += (dx / dist) * step;
    npc.z += (dz / dist) * step;

    const moveYaw = Math.atan2(-dx, -dz);
    npc.yaw = lerpAngle(npc.yaw, moveYaw, Math.min(1, dt * 6.0));
    npc.pitch = lerp(npc.pitch, 0.0, Math.min(1, dt * 4.0));
    npc.walkBlend = lerp(npc.walkBlend, 1.0, Math.min(1, dt * 8.0));
    npc.speedRatio = lerp(npc.speedRatio, 0.72, Math.min(1, dt * 8.0));
    npc.walkPhase += dt * 7.4;
  } else {
    npc.walkBlend = lerp(npc.walkBlend, 0.0, Math.min(1, dt * 8.0));
    npc.speedRatio = lerp(npc.speedRatio, 0.0, Math.min(1, dt * 8.0));

    const lookDx = targetWp.lookX - npc.x;
    const lookDz = targetWp.lookZ - npc.z;
    const lookYaw = Math.atan2(-lookDx, -lookDz);
    npc.yaw = lerpAngle(npc.yaw, lookYaw, Math.min(1, dt * 4.5));
    npc.pitch = lerp(
      npc.pitch,
      0.08 + Math.sin(elapsedTime * 1.4 + npc.colorIndex) * 0.05,
      Math.min(1, dt * 3.0)
    );

    npc.pauseTimer -= dt;
    if (npc.pauseTimer <= 0) {
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
      npc.pauseTimer = npc.waypoints[npc.wpIndex].pause;
    }
  }
}

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, val) {
  try {
    window.localStorage.setItem(key, String(val));
  } catch {
    // Abaikan jika browser memblokir storage (mode private ketat)
  }
}

function resolveLocalIdentity() {
  const params = new URLSearchParams(window.location.search);
  const urlName = (params.get("name") || "").trim().slice(0, 20);
  const savedName = (safeStorageGet(STORAGE_NAME_KEY) || "").trim().slice(0, 20);
  const shortId = Math.random().toString(36).slice(2, 6).toUpperCase();
  const id = `p-${shortId}-${Date.now().toString(36).slice(-4)}`;

  const savedColor = Number(safeStorageGet(STORAGE_COLOR_KEY));
  const colorIndex =
    Number.isInteger(savedColor) && savedColor >= 0 && savedColor < VISITOR_PALETTES.length
      ? savedColor
      : Math.floor(Math.random() * VISITOR_PALETTES.length);

  const room = sanitizeRoomCode(params.get("room"));

  return {
    id,
    name: urlName || savedName || `Pengunjung ${shortId}`,
    colorIndex,
    room,
  };
}

/**
 * Menginisialisasi sistem Hybrid Multiplayer (Internet/LAN Server atau BroadcastChannel)
 * dengan dukungan Room Code, ganti profil real-time, & 2 pengunjung NPC otonom.
 */
export function createMultiplayerManager(state) {
  const local = resolveLocalIdentity();
  const isLanServer = Boolean(window.__GALERI_LAN_SERVER__);
  const isRemoteHost =
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1";
  const modeLabel = isLanServer
    ? isRemoteHost
      ? "Online Publik"
      : "Multiplayer Server"
    : "Multi-Tab Lokal";

  /** @type {Map<string, object>} */
  const remotePlayers = new Map();
  const npcs = NPC_DEFINITIONS.map((def, i) => createNpcAgent(def, i));

  let sendAccumulator = 0;
  let cleanupAccumulator = 0;
  let eventSource = null;
  let channel = null;

  function upsertRemote(data) {
    if (!data || !data.id || data.id === local.id) return;
    const now = performance.now();
    const existing = remotePlayers.get(data.id);

    if (!existing) {
      remotePlayers.set(data.id, {
        id: data.id,
        name: data.name || "Pengunjung",
        isNpc: false,
        colorIndex: Number.isInteger(data.colorIndex) ? data.colorIndex : 1,
        x: data.x ?? 0,
        z: data.z ?? 5,
        yaw: data.yaw ?? 0,
        pitch: data.pitch ?? 0,
        walkPhase: data.walkPhase ?? 0,
        walkBlend: data.walkBlend ?? 0,
        speedRatio: data.speedRatio ?? 0,
        targetX: data.x ?? 0,
        targetZ: data.z ?? 5,
        targetYaw: data.yaw ?? 0,
        targetPitch: data.pitch ?? 0,
        targetWalkBlend: data.walkBlend ?? 0,
        targetSpeedRatio: data.speedRatio ?? 0,
        lastSeen: now,
      });
    } else {
      existing.name = data.name || existing.name;
      existing.colorIndex = Number.isInteger(data.colorIndex)
        ? data.colorIndex
        : existing.colorIndex;
      existing.targetX = data.x ?? existing.targetX;
      existing.targetZ = data.z ?? existing.targetZ;
      existing.targetYaw = data.yaw ?? existing.targetYaw;
      existing.targetPitch = data.pitch ?? existing.targetPitch;
      existing.targetWalkBlend = data.walkBlend ?? existing.targetWalkBlend;
      existing.targetSpeedRatio = data.speedRatio ?? existing.targetSpeedRatio;
      existing.lastSeen = now;
    }
  }

  function buildLocalPayload() {
    return {
      id: local.id,
      room: local.room,
      name: local.name,
      colorIndex: local.colorIndex,
      x: Number(state.camera.x.toFixed(3)),
      z: Number(state.camera.z.toFixed(3)),
      yaw: Number(state.camera.yaw.toFixed(3)),
      pitch: Number(state.camera.pitch.toFixed(3)),
      walkPhase: Number(state.avatar.walkPhase.toFixed(2)),
      walkBlend: Number(state.avatar.walkBlend.toFixed(2)),
      speedRatio: Number(state.avatar.speedRatio.toFixed(2)),
    };
  }

  function disconnectTransport() {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (channel) {
      channel.postMessage({ type: "leave", id: local.id });
      channel.close();
      channel = null;
    }
  }

  function connectTransport() {
    disconnectTransport();
    remotePlayers.clear();

    if (isLanServer && typeof EventSource !== "undefined") {
      const qs = `id=${encodeURIComponent(local.id)}&room=${encodeURIComponent(local.room)}`;
      eventSource = new EventSource(`/api/events?${qs}`);
      eventSource.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "snapshot" && Array.isArray(msg.players)) {
            for (const p of msg.players) upsertRemote(p);
          } else if (msg.type === "update" && msg.player) {
            upsertRemote(msg.player);
          } else if (msg.type === "leave" && msg.id) {
            remotePlayers.delete(msg.id);
          }
        } catch {
          // Abaikan paket rusak
        }
      };
    } else if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(`galeri-unhas-3d-mp:${local.room}`);
      channel.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || msg.id === local.id) return;
        if (msg.type === "state") {
          upsertRemote(msg.player);
        } else if (msg.type === "hello") {
          upsertRemote(msg.player);
          channel.postMessage({
            type: "state",
            id: local.id,
            player: buildLocalPayload(),
          });
        } else if (msg.type === "leave") {
          remotePlayers.delete(msg.id);
        }
      };
      channel.postMessage({
        type: "hello",
        id: local.id,
        player: buildLocalPayload(),
      });
    }

    sendLocalState();
  }

  function sendLocalState() {
    const payload = buildLocalPayload();
    if (isLanServer) {
      fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } else if (channel) {
      channel.postMessage({ type: "state", id: local.id, player: payload });
    }
  }

  function getInviteUrl() {
    const url = new URL(window.location.href);
    url.searchParams.delete("name");
    if (local.room && local.room !== "galeri-utama") {
      url.searchParams.set("room", local.room);
    } else {
      url.searchParams.delete("room");
    }
    return url.toString();
  }

  /** Memperbarui nama, warna jaket, atau kode ruangan secara langsung tanpa reload. */
  function setProfile({ name, colorIndex, room }) {
    if (typeof name === "string") {
      const cleanName = name.trim().slice(0, 20);
      if (cleanName) {
        local.name = cleanName;
        safeStorageSet(STORAGE_NAME_KEY, cleanName);
      }
    }

    if (Number.isInteger(colorIndex)) {
      local.colorIndex =
        ((colorIndex % VISITOR_PALETTES.length) + VISITOR_PALETTES.length) %
        VISITOR_PALETTES.length;
      safeStorageSet(STORAGE_COLOR_KEY, local.colorIndex);
      state.localPalette = VISITOR_PALETTES[local.colorIndex];
    }

    const nextRoom = room !== undefined ? sanitizeRoomCode(room) : local.room;
    const roomChanged = nextRoom !== local.room;
    if (roomChanged) {
      local.room = nextRoom;
      const url = new URL(window.location.href);
      if (local.room !== "galeri-utama") {
        url.searchParams.set("room", local.room);
      } else {
        url.searchParams.delete("room");
      }
      window.history.replaceState({}, "", url.toString());
      connectTransport();
    } else {
      sendLocalState();
    }
  }

  function dispose() {
    if (isLanServer && navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify({ id: local.id })], {
        type: "application/json",
      });
      navigator.sendBeacon("/api/leave", blob);
    }
    disconnectTransport();
  }

  window.addEventListener("beforeunload", dispose);

  // Sinkronkan warna lokal & buka koneksi awal
  state.localPalette = VISITOR_PALETTES[local.colorIndex];
  connectTransport();

  return {
    local,
    setProfile,
    getInviteUrl,
    update(dt) {
      sendAccumulator += dt;
      if (sendAccumulator >= 0.05) {
        sendAccumulator = 0;
        sendLocalState();
      }

      const smooth = Math.min(1.0, dt * 14.0);
      for (const p of remotePlayers.values()) {
        p.x = lerp(p.x, p.targetX, smooth);
        p.z = lerp(p.z, p.targetZ, smooth);
        p.yaw = lerpAngle(p.yaw, p.targetYaw, smooth);
        p.pitch = lerp(p.pitch, p.targetPitch, smooth);
        p.walkBlend = lerp(p.walkBlend, p.targetWalkBlend, smooth);
        p.speedRatio = lerp(p.speedRatio, p.targetSpeedRatio, smooth);
        if (p.walkBlend > 0.01) {
          p.walkPhase += dt * (7.2 + p.speedRatio * 3.4);
        }
      }

      cleanupAccumulator += dt;
      if (cleanupAccumulator >= 2.0) {
        cleanupAccumulator = 0;
        const now = performance.now();
        for (const [id, p] of remotePlayers.entries()) {
          if (now - p.lastSeen > 6500) remotePlayers.delete(id);
        }
      }

      if (state.showNpcs) {
        for (const npc of npcs) {
          updateNpcAgent(npc, dt, state.elapsedTime);
        }
      }

      const visitors = [];
      for (const p of remotePlayers.values()) {
        visitors.push({
          ...p,
          palette: VISITOR_PALETTES[p.colorIndex % VISITOR_PALETTES.length],
        });
      }
      if (state.showNpcs) {
        for (const npc of npcs) {
          visitors.push({
            ...npc,
            palette: VISITOR_PALETTES[npc.colorIndex % VISITOR_PALETTES.length],
          });
        }
      }
      state.otherVisitors = visitors;
    },

    getSummary() {
      const remoteCount = remotePlayers.size;
      const npcCount = state.showNpcs ? npcs.length : 0;
      return {
        modeLabel,
        isLanServer,
        room: local.room,
        localName: local.name,
        localColorIndex: local.colorIndex,
        remoteCount,
        npcCount,
        totalHumans: 1 + remoteCount,
      };
    },

    dispose,
  };
}
