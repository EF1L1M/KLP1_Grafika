/**
 * ============================================================================
 * js/main.js — Entry Point & Orkestrasi Multi-Pass Render Loop (Pass 1 & 2)
 * ============================================================================
 * PIC         : Zaky (Peran B — Integrasi) + Kolaborasi Lafuan & Ayi
 * Alur Frame  :
 *   1. Update kamera, input, kolisi, auto-pan, animasi patung, & multiplayer/NPC
 *   2. Pass 1 (Off-Screen FBO): Render galeri + Avatar Lokal + Pengunjung Lain/NPC
 *   3. Pass 2 (Canvas Utama)  : Render galeri + Pengunjung Lain/NPC + Layar CCTV
 *   4. Perbarui HUD status, FPS, Minimap 2D, Tag Nama 3D, & kartu info karya
 * ============================================================================
 */

import { createSceneProgram, createCctvProgram } from "./shaders.js";
import { loadAllTextures } from "./textures.js";
import { createCubeGeometry, createQuadGeometry } from "./geometry.js";
import {
  createCctvFBO,
  bindCctvFBO,
  bindDefaultFramebuffer,
  disposeCctvFBO,
} from "./fbo.js";
import {
  createInitialState,
  initInput,
  updateCamera,
  getPlayerVP,
  getCctvVP,
  getCctvAim,
  CCTV_PRESETS,
  CCTV_MODE_LABELS,
  SCULPTURE_MODE_LABELS,
  OBSTACLE_BOXES,
} from "./camera.js";
import {
  renderSceneObjects,
  renderMonitorScreen,
  getNearbyExhibit,
  PAINTINGS,
} from "./scene.js";
import {
  createMultiplayerManager,
  VISITOR_PALETTES,
} from "./multiplayer.js";
import { degToRad } from "./mat4.js";

function showError(message) {
  const banner = document.getElementById("errorBanner");
  if (banner) {
    banner.textContent = message;
    banner.classList.remove("hidden");
  }
  console.error(message);
}

/** Menyesuaikan resolusi piksel kanvas terhadap ukuran viewport & DPR. */
function resizeCanvasIfNeeded(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const displayWidth = Math.floor(canvas.clientWidth * dpr);
  const displayHeight = Math.floor(canvas.clientHeight * dpr);

  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = Math.max(1, displayWidth);
    canvas.height = Math.max(1, displayHeight);
  }
}

/**
 * Menggambar Minimap Denah 2D Real-Time (ruangan 12x14, 5 lukisan, monitor CCTV,
 * pedestal, bangku, pengunjung lokal, pengunjung multiplayer/NPC, & sorot CCTV).
 */
function createMinimapRenderer() {
  const wrap = document.getElementById("minimapWrap");
  const canvas = document.getElementById("minimap");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const pad = 12;
  const roomW = 12;
  const roomH = 14;

  return function renderMinimap(state) {
    if (!wrap || !canvas || !ctx) return;
    const visible = state.showHud && state.showMinimap;
    wrap.classList.toggle("collapsed", !visible);
    if (!visible) return;

    const w = canvas.width;
    const h = canvas.height;
    const scaleX = (w - pad * 2) / roomW;
    const scaleZ = (h - pad * 2) / roomH;

    const toX = (wx) => pad + (wx + 6) * scaleX;
    const toY = (wz) => pad + (wz + 7) * scaleZ;

    ctx.clearRect(0, 0, w, h);

    // Lantai & batas dinding galeri
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.fillRect(toX(-6), toY(-7), roomW * scaleX, roomH * scaleZ);
    ctx.strokeRect(toX(-6), toY(-7), roomW * scaleX, roomH * scaleZ);

    // Pintu masuk Selatan
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(toX(-1.5), toY(7));
    ctx.lineTo(toX(1.5), toY(7));
    ctx.stroke();

    // Rintangan (pedestal tengah & 2 bangku museum)
    for (const box of OBSTACLE_BOXES) {
      const isCenter = box.cx === 0 && box.cz === 0;
      ctx.fillStyle = isCenter ? "#475569" : "#334155";
      ctx.strokeStyle = isCenter ? "#94a3b8" : "#64748b";
      ctx.lineWidth = 1;
      const bw = (isCenter ? 1.5 : 1.85) * scaleX;
      const bh = (isCenter ? 1.5 : 0.64) * scaleZ;
      ctx.fillRect(toX(box.cx) - bw / 2, toY(box.cz) - bh / 2, bw, bh);
      ctx.strokeRect(toX(box.cx) - bw / 2, toY(box.cz) - bh / 2, bw, bh);
    }

    // 5 Lukisan (garis biru terang di tepi dinding)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3.5;
    for (const p of PAINTINGS) {
      ctx.beginPath();
      if (Math.abs(p.normal[2]) > 0.5) {
        ctx.moveTo(toX(p.pos[0] - 1.1), toY(-6.9));
        ctx.lineTo(toX(p.pos[0] + 1.1), toY(-6.9));
      } else {
        const wallX = p.pos[0] < 0 ? -5.9 : 5.9;
        ctx.moveTo(toX(wallX), toY(p.pos[2] - 0.9));
        ctx.lineTo(toX(wallX), toY(p.pos[2] + 0.9));
      }
      ctx.stroke();
    }

    // Monitor CCTV di Dinding Utara (garis hijau-emerald)
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(1.7), toY(-6.9));
    ctx.lineTo(toX(4.3), toY(-6.9));
    ctx.stroke();

    // Sorotan kerucut kamera CCTV aktif (berubah sinkron dengan Auto-Pan!)
    const activeAim = getCctvAim(state.cctvCameraIndex, state.cctvPanAngle);
    const camPx = toX(activeAim.eye[0]);
    const camPy = toY(activeAim.eye[2]);
    const camDirAngle = Math.atan2(
      activeAim.target[2] - activeAim.eye[2],
      activeAim.target[0] - activeAim.eye[0]
    );
    ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
    ctx.beginPath();
    ctx.moveTo(camPx, camPy);
    ctx.arc(camPx, camPy, 74, camDirAngle - 0.45, camDirAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // Titik kedua kamera CCTV
    CCTV_PRESETS.forEach((preset, idx) => {
      ctx.fillStyle = idx === state.cctvCameraIndex ? "#ef4444" : "#64748b";
      ctx.beginPath();
      ctx.arc(toX(preset.eye[0]), toY(preset.eye[2]), 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Pengunjung lain (multiplayer & NPC) dengan warna jaket masing-masing
    if (Array.isArray(state.otherVisitors)) {
      for (const v of state.otherVisitors) {
        const vx = toX(v.x);
        const vy = toY(v.z);
        const vFwdX = -Math.sin(v.yaw);
        const vFwdZ = -Math.cos(v.yaw);
        const vAngle = Math.atan2(vFwdZ, vFwdX);
        const color = (v.palette && v.palette.minimap) || "#38bdf8";

        ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.arc(vx, vy, 16, vAngle - 0.45, vAngle + 0.45);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = color;
        ctx.strokeStyle = v.isNpc ? "#cbd5e1" : "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(vx, vy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Kerucut pandang (FOV) & titik Pengunjung Lokal
    const px = toX(state.camera.x);
    const py = toY(state.camera.z);
    const fwdX = -Math.sin(state.camera.yaw);
    const fwdZ = -Math.cos(state.camera.yaw);
    const playerAngle = Math.atan2(fwdZ, fwdX);
    const halfFov = degToRad(state.camera.fovDeg) * 0.55;
    const localColor = (state.localPalette && state.localPalette.minimap) || "#f97316";

    ctx.fillStyle = "rgba(251, 146, 60, 0.25)";
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 32, playerAngle - halfFov, playerAngle + halfFov);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = localColor;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Label kompas kecil U (Utara)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("U", w / 2, 9);
  };
}

/**
 * Memproyeksikan posisi kepala pengunjung lain/NPC ke koordinat layar 2D
 * untuk menampilkan label nama mengambang yang bersih dan ringan.
 */
function createNameTagsUpdater() {
  const layer = document.getElementById("nameTagsLayer");
  /** @type {Map<string, HTMLElement>} */
  const elements = new Map();

  return function updateNameTags(state, playerVP, canvas) {
    if (!layer) return;

    if (!state.showHud || !Array.isArray(state.otherVisitors) || state.otherVisitors.length === 0) {
      for (const el of elements.values()) el.style.display = "none";
      return;
    }

    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    const activeIds = new Set();

    for (const v of state.otherVisitors) {
      activeIds.add(v.id);
      let el = elements.get(v.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "name-tag";
        const dot = document.createElement("span");
        dot.className = "name-tag-dot";
        const label = document.createElement("span");
        el.appendChild(dot);
        el.appendChild(label);
        layer.appendChild(el);
        elements.set(v.id, el);
      }

      const color = (v.palette && v.palette.minimap) || "#38bdf8";
      el.firstChild.style.backgroundColor = color;
      if (el.lastChild.textContent !== v.name) {
        el.lastChild.textContent = v.name;
      }

      // Proyeksi titik di atas kepala karakter (x, 2.24, z, 1.0) lewat playerVP
      const wx = v.x;
      const wy = 2.24;
      const wz = v.z;
      const cx = playerVP[0] * wx + playerVP[4] * wy + playerVP[8] * wz + playerVP[12];
      const cy = playerVP[1] * wx + playerVP[5] * wy + playerVP[9] * wz + playerVP[13];
      const cz = playerVP[2] * wx + playerVP[6] * wy + playerVP[10] * wz + playerVP[14];
      const cw = playerVP[3] * wx + playerVP[7] * wy + playerVP[11] * wz + playerVP[15];

      const dist = Math.hypot(wx - state.camera.x, wz - state.camera.z);
      if (cw <= 0.35 || dist > 13.5) {
        el.style.display = "none";
        continue;
      }

      const nx = cx / cw;
      const ny = cy / cw;
      const nz = cz / cw;

      if (nx < -0.96 || nx > 0.96 || ny < -0.92 || ny > 0.94 || nz < -1 || nz > 1) {
        el.style.display = "none";
        continue;
      }

      const screenX = (nx * 0.5 + 0.5) * viewW;
      const screenY = (-ny * 0.5 + 0.5) * viewH;
      el.style.display = "inline-flex";
      el.style.left = `${screenX.toFixed(1)}px`;
      el.style.top = `${screenY.toFixed(1)}px`;
      el.style.opacity = String(Math.max(0.45, Math.min(1.0, 1.18 - dist / 14)));
    }

    // Hapus elemen DOM bagi pemain yang sudah keluar ruangan
    for (const [id, el] of elements.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        elements.delete(id);
      }
    }
  };
}

/** Memperbarui elemen HUD HTML, Pointer Lock badge, & kartu info karya terdekat. */
function createHudUpdater() {
  const hud = document.getElementById("hud");
  const lockHint = document.getElementById("lockHint");
  const elFps = document.getElementById("hudFps");
  const elPos = document.getElementById("hudPos");
  const elFov = document.getElementById("hudFov");
  const elMode = document.getElementById("hudCctvMode");
  const elCam = document.getElementById("hudCctvCam");
  const elPan = document.getElementById("hudCctvPan");
  const elSculp = document.getElementById("hudSculpture");
  const elRoom = document.getElementById("hudRoom");

  const exhibitCard = document.getElementById("exhibitCard");
  const exhibitTitle = document.getElementById("exhibitTitle");
  const exhibitArtist = document.getElementById("exhibitArtist");
  const exhibitSub = document.getElementById("exhibitSubtitle");

  let frames = 0;
  let fpsTimer = 0;
  let lastExhibitTitle = "";
  let lastLocked = null;

  return function updateHud(state, dt, mpSummary) {
    if (hud) {
      hud.classList.toggle("collapsed", !state.showHud);
    }

    if (lockHint) {
      lockHint.classList.toggle("collapsed", !state.showHud);
      if (state.input.isPointerLocked !== lastLocked) {
        lastLocked = state.input.isPointerLocked;
        lockHint.classList.toggle("locked", lastLocked);
        lockHint.innerHTML = lastLocked
          ? "<strong>Mode 360° FPS Aktif</strong> &nbsp;•&nbsp; Tekan <kbd>Esc</kbd> melepas kursor"
          : "Gerak Mouse: Menoleh &nbsp;•&nbsp; Klik Kanvas: <strong>Mode 360° FPS</strong>";
      }
    }

    frames += 1;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      const fps = Math.round(frames / fpsTimer);
      if (elFps) elFps.textContent = `FPS: ${fps}`;
      frames = 0;
      fpsTimer = 0;
    }

    if (elPos) {
      elPos.textContent = `(${state.camera.x.toFixed(1)}, ${state.camera.y.toFixed(1)}, ${state.camera.z.toFixed(1)})`;
    }
    if (elFov) {
      elFov.textContent = `${Math.round(state.camera.fovDeg)}°`;
    }
    if (elMode) {
      elMode.textContent = CCTV_MODE_LABELS[state.cctvMode] || "-";
      elMode.dataset.mode = String(state.cctvMode);
    }
    if (elCam) {
      const preset = CCTV_PRESETS[state.cctvCameraIndex];
      elCam.textContent = preset ? preset.name : "-";
    }
    if (elPan) {
      elPan.textContent = state.cctvAutoPan ? "Auto-Pan Aktif" : "Statis";
    }
    if (elSculp) {
      elSculp.textContent = SCULPTURE_MODE_LABELS[state.sculptureMode] || "-";
    }
    if (elRoom && mpSummary) {
      const npcPart = mpSummary.npcCount > 0 ? ` + ${mpSummary.npcCount} NPC` : "";
      const roomTag = mpSummary.room && mpSummary.room !== "galeri-utama" ? ` [${mpSummary.room}]` : "";
      elRoom.textContent = `${mpSummary.modeLabel}${roomTag} (${mpSummary.totalHumans} Online${npcPart})`;
    }

    if (exhibitCard) {
      const nearby = state.showHud ? getNearbyExhibit(state) : null;
      if (nearby) {
        if (nearby.title !== lastExhibitTitle) {
          lastExhibitTitle = nearby.title;
          if (exhibitTitle) exhibitTitle.textContent = nearby.title;
          if (exhibitArtist) exhibitArtist.textContent = nearby.artist;
          if (exhibitSub) exhibitSub.textContent = nearby.subtitle;
        }
        exhibitCard.classList.add("visible");
      } else {
        exhibitCard.classList.remove("visible");
      }
    }
  };
}

/** Mengelola tombol & modal Profil (ganti nama, warna jaket, kode room, & salin link). */
function initProfileModal(state, mp) {
  const btnOpen = document.getElementById("btnProfile");
  const btnName = document.getElementById("profileBtnName");
  const btnDot = document.getElementById("profileColorDot");
  const modal = document.getElementById("profileModal");
  const btnClose = document.getElementById("btnCloseProfile");
  const btnSave = document.getElementById("btnSaveProfile");
  const inputName = document.getElementById("inputPlayerName");
  const inputRoom = document.getElementById("inputRoomCode");
  const inputInvite = document.getElementById("inputInviteUrl");
  const btnCopy = document.getElementById("btnCopyInvite");
  const inviteHint = document.getElementById("inviteHint");
  const swatchContainer = document.getElementById("colorSwatches");

  if (!btnOpen || !modal) return;

  let selectedColor = mp.local.colorIndex;

  function syncButtonBadge() {
    if (btnName) btnName.textContent = mp.local.name;
    const pal = VISITOR_PALETTES[mp.local.colorIndex % VISITOR_PALETTES.length];
    if (btnDot && pal) btnDot.style.backgroundColor = pal.minimap;
  }

  function renderSwatches() {
    if (!swatchContainer) return;
    swatchContainer.innerHTML = "";
    VISITOR_PALETTES.forEach((pal, idx) => {
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = `swatch${idx === selectedColor ? " active" : ""}`;
      sw.style.backgroundColor = pal.minimap;
      sw.title = pal.label;
      sw.setAttribute("aria-label", `Warna ${pal.label}`);
      sw.addEventListener("click", () => {
        selectedColor = idx;
        renderSwatches();
      });
      swatchContainer.appendChild(sw);
    });
  }

  function openModal() {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
    state.input.isUiFocused = true;
    state.input.keys.clear();
    selectedColor = mp.local.colorIndex;
    if (inputName) inputName.value = mp.local.name;
    if (inputRoom) inputRoom.value = mp.local.room;
    if (inputInvite) inputInvite.value = mp.getInviteUrl();
    if (inviteHint) {
      const isLocalhost =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      inviteHint.textContent = isLocalhost
        ? "Agar teman dari perangkat/Wi-Fi lain bisa gabung, jalankan .\\start-public.ps1 atau deploy di Render.com lalu bagikan link HTTPS-nya."
        : "Bagikan link ini lewat WhatsApp/chat agar teman dari Laptop atau HP langsung masuk ke ruangan yang sama!";
    }
    renderSwatches();
    modal.classList.remove("hidden");
    inputName?.focus();
  }

  function closeModal() {
    modal.classList.add("hidden");
    state.input.isUiFocused = false;
  }

  function saveAndClose() {
    mp.setProfile({
      name: inputName ? inputName.value : mp.local.name,
      colorIndex: selectedColor,
      room: inputRoom ? inputRoom.value : mp.local.room,
    });
    syncButtonBadge();
    if (inputInvite) inputInvite.value = mp.getInviteUrl();
    closeModal();
  }

  btnOpen.addEventListener("click", (e) => {
    e.stopPropagation();
    openModal();
  });

  btnClose?.addEventListener("click", closeModal);
  btnSave?.addEventListener("click", saveAndClose);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  inputName?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveAndClose();
    if (e.key === "Escape") closeModal();
  });

  inputRoom?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveAndClose();
    if (e.key === "Escape") closeModal();
  });

  btnCopy?.addEventListener("click", async () => {
    // Terapkan kode room terbaru sebelum menyalin link
    if (inputRoom) {
      mp.setProfile({ room: inputRoom.value });
      if (inputInvite) inputInvite.value = mp.getInviteUrl();
    }
    const url = mp.getInviteUrl();
    try {
      await navigator.clipboard.writeText(url);
      btnCopy.textContent = "Tersalin!";
    } catch {
      inputInvite?.select();
      document.execCommand?.("copy");
      btnCopy.textContent = "Tersalin!";
    }
    setTimeout(() => {
      btnCopy.textContent = "Salin Link";
    }, 1800);
  });

  syncButtonBadge();
}

async function init() {
  const canvas = document.getElementById("glCanvas");
  const gl = canvas.getContext("webgl2", { antialias: true });

  if (!gl) {
    showError(
      "WebGL 2 tidak didukung oleh browser ini. Gunakan Google Chrome versi terbaru."
    );
    return;
  }

  // Aktifkan Depth Test sesuai Syarat Wajib S2
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  // 1. Kompilasi & link kedua program shader (Lafuan — S1)
  let sceneProg;
  let cctvProg;
  try {
    sceneProg = createSceneProgram(gl);
    cctvProg = createCctvProgram(gl);
  } catch (err) {
    showError(err.message);
    return;
  }

  // 2. Bangun geometri kubus & quad (Ayi — S2)
  const cubeGeom = createCubeGeometry(gl, sceneProg.attribs);
  const quadGeom = createQuadGeometry(gl, cctvProg.attribs);

  // 3. Buat Framebuffer CCTV 640x400 (Zaky — S4)
  let cctvFbo;
  try {
    cctvFbo = createCctvFBO(gl, 640, 400);
  } catch (err) {
    showError(err.message);
    return;
  }

  window.addEventListener("beforeunload", () => {
    disposeCctvFBO(gl, cctvFbo);
  });

  // 4. Muat seluruh tekstur lokal tim secara paralel (Lafuan — S3)
  const textures = await loadAllTextures(gl);

  // 5. Inisialisasi state kamera, input, & Hybrid Multiplayer + NPC
  const state = createInitialState();
  initInput(canvas, state);

  const mp = createMultiplayerManager(state);
  state.localPalette =
    VISITOR_PALETTES[mp.local.colorIndex % VISITOR_PALETTES.length];

  initProfileModal(state, mp);

  const updateHud = createHudUpdater();
  const renderMinimap = createMinimapRenderer();
  const updateNameTags = createNameTagsUpdater();
  let lastTimestamp = performance.now();

  // 6. Loop animasi utama (target 60 FPS)
  function renderFrame(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    resizeCanvasIfNeeded(canvas);
    updateCamera(state, dt);
    mp.update(dt);

    // =========================================================================
    // PASS 1 (Off-Screen FBO): Render galeri dari Kamera CCTV + Semua Pengunjung
    // =========================================================================
    bindCctvFBO(gl, cctvFbo);
    gl.clearColor(0.08, 0.1, 0.14, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const cctvAspect = cctvFbo.width / cctvFbo.height;
    const cctvVP = getCctvVP(
      state.cctvCameraIndex,
      cctvAspect,
      state.cctvPanAngle
    );
    renderSceneObjects(gl, sceneProg, cubeGeom, cctvVP, textures, state, {
      includeAvatar: true,
      includeMonitorScreen: false,
      skipCctvCameraIndex: state.cctvCameraIndex,
    });

    // =========================================================================
    // PASS 2 (On-Screen Canvas): Render galeri + Pengunjung Lain/NPC + Layar CCTV
    // =========================================================================
    bindDefaultFramebuffer(gl, canvas);
    gl.clearColor(0.11, 0.14, 0.2, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const canvasAspect = canvas.width / canvas.height;
    const playerVP = getPlayerVP(state, canvasAspect);
    renderSceneObjects(gl, sceneProg, cubeGeom, playerVP, textures, state, {
      includeAvatar: false,
      includeMonitorScreen: true,
      skipCctvCameraIndex: -1,
    });

    // Render permukaan layar monitor CCTV menggunakan tekstur hasil Pass 1
    renderMonitorScreen(
      gl,
      cctvProg,
      quadGeom,
      playerVP,
      cctvFbo.colorTexture,
      state
    );

    updateHud(state, dt, mp.getSummary());
    renderMinimap(state);
    updateNameTags(state, playerVP, canvas);
    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}

init();
