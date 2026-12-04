/**
 * ============================================================================
 * js/main.js — Entry Point & Orkestrasi Multi-Pass Render Loop (Pass 1 & 2)
 * ============================================================================
 * PIC         : Zaky (Peran B — Integrasi) + Kolaborasi Lafuan & Ayi
 * Alur Frame  :
 *   1. Update kamera, input, & animasi patung (Ayi — S2/S5)
 *   2. Pass 1 (Off-Screen FBO): Render galeri + Avatar dari kamera CCTV (Zaky — S4)
 *   3. Pass 2 (Canvas Utama)  : Render galeri (tanpa Avatar) + Quad Layar CCTV (S1-S4)
 *   4. Perbarui HUD status & FPS
 * ============================================================================
 */

import { createSceneProgram, createCctvProgram } from "./shaders.js";
import { loadAllTextures } from "./textures.js";
import { createCubeGeometry, createQuadGeometry } from "./geometry.js";
import {
  createCctvFBO,
  bindCctvFBO,
  bindDefaultFramebuffer,
} from "./fbo.js";
import {
  createInitialState,
  initInput,
  updateCamera,
  getPlayerVP,
  getCctvVP,
  CCTV_PRESETS,
  CCTV_MODE_LABELS,
  SCULPTURE_MODE_LABELS,
} from "./camera.js";
import { renderSceneObjects, renderMonitorScreen } from "./scene.js";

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

/** Memperbarui elemen HUD HTML di sudut kiri atas (PIC: Ayi). */
function createHudUpdater() {
  const hud = document.getElementById("hud");
  const elFps = document.getElementById("hudFps");
  const elPos = document.getElementById("hudPos");
  const elFov = document.getElementById("hudFov");
  const elMode = document.getElementById("hudCctvMode");
  const elCam = document.getElementById("hudCctvCam");
  const elSculp = document.getElementById("hudSculpture");

  let frames = 0;
  let fpsTimer = 0;

  return function updateHud(state, dt) {
    if (hud) {
      hud.classList.toggle("collapsed", !state.showHud);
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
    }
    if (elCam) {
      const preset = CCTV_PRESETS[state.cctvCameraIndex];
      elCam.textContent = preset ? preset.name : "-";
    }
    if (elSculp) {
      elSculp.textContent = SCULPTURE_MODE_LABELS[state.sculptureMode] || "-";
    }
  };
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

  // 4. Muat seluruh tekstur tim secara paralel dengan fallback 1x1 (Lafuan — S3)
  const textures = await loadAllTextures(gl);

  // 5. Inisialisasi state kamera & event listener keyboard/mouse (Ayi — S2/S5)
  const state = createInitialState();
  initInput(canvas, state);

  const updateHud = createHudUpdater();
  let lastTimestamp = performance.now();

  // 6. Loop animasi utama (60 FPS)
  function renderFrame(now) {
    // Batasi dt maks 0.05 detik agar kamera tidak melompat saat tab tidak aktif
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    resizeCanvasIfNeeded(canvas);
    updateCamera(state, dt);

    // =========================================================================
    // PASS 1 (Off-Screen FBO): Render galeri dari Kamera CCTV + Avatar Pengunjung
    // Penting: Layar monitor CCTV TIDAK dirender di Pass 1 (anti feedback loop!)
    // =========================================================================
    bindCctvFBO(gl, cctvFbo);
    gl.clearColor(0.08, 0.1, 0.14, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const cctvAspect = cctvFbo.width / cctvFbo.height;
    const cctvVP = getCctvVP(state.cctvCameraIndex, cctvAspect);
    renderSceneObjects(gl, sceneProg, cubeGeom, cctvVP, textures, state, {
      includeAvatar: true,
      includeMonitorScreen: false,
    });

    // =========================================================================
    // PASS 2 (On-Screen Canvas): Render galeri dari Mata Pengunjung + Layar CCTV
    // =========================================================================
    bindDefaultFramebuffer(gl, canvas);
    gl.clearColor(0.11, 0.14, 0.2, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const canvasAspect = canvas.width / canvas.height;
    const playerVP = getPlayerVP(state, canvasAspect);
    renderSceneObjects(gl, sceneProg, cubeGeom, playerVP, textures, state, {
      includeAvatar: false,
      includeMonitorScreen: true,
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

    updateHud(state, dt);
    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}

init();
