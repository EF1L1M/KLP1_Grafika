/**
 * ============================================================================
 * js/main.js — Entry Point & Orkestrasi Multi-Pass Render Loop (Pass 1 & 2)
 * ============================================================================
 * PIC         : Zaky / @zaky37 (Peran B — Integrasi) + Kolaborasi Lafuan & Ayi
 * Alur Frame  :
 *   1. Update kamera orbit & simulasi akuarium (Ayi — S2/S5)
 *   2. Pass 1 (Off-Screen FBO): Render adegan 3D ke sceneFBO (Zaky — S4)
 *   3. Pass 2 (On-Screen Quad): Render efek pasca-proses bawah air (Lafuan & Zaky)
 *   4. Perbarui HUD status & FPS
 * ============================================================================
 */

import { createSceneProgram, createUnderwaterProgram } from "./shaders.js";
import { loadAllTextures } from "./textures.js";
import { createCubeGeometry, createFullscreenQuad } from "./geometry.js";
import {
  createSceneFBO,
  resizeSceneFBO,
  bindSceneFBO,
  bindDefaultFramebuffer,
  disposeSceneFBO,
} from "./fbo.js";
import {
  createInitialState,
  spawnPellet,
  spawnFeedingFrenzy,
  updateAquarium,
  TANK_BOUNDS,
} from "./aquarium.js";
import {
  initInput,
  updateCameraOrbit,
  getCameraVP,
  POST_MODE_LABELS,
} from "./camera.js";
import { drawAquarium, drawPostProcess } from "./renderer.js";
import { radToDeg } from "./mat4.js";

function showError(message) {
  const banner = document.getElementById("errorBanner");
  if (banner) {
    banner.textContent = message;
    banner.classList.remove("hidden");
  }
  console.error(message);
}

/** Menyesuaikan ukuran piksel kanvas terhadap DPR & memperbarui ukuran sceneFBO. */
function syncCanvasAndFBO(gl, canvas, sceneFbo) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    if (sceneFbo) {
      resizeSceneFBO(gl, sceneFbo, w, h);
    }
  }
}

/** Memperbarui elemen HUD HTML di sudut kiri atas. */
function createHudUpdater() {
  const hud = document.getElementById("hud");
  const elFps = document.getElementById("hudFps");
  const elPaused = document.getElementById("hudPauseBadge");
  const elMode = document.getElementById("hudPostMode");
  const elPellets = document.getElementById("hudPellets");
  const elEaten = document.getElementById("hudEaten");
  const elCam = document.getElementById("hudCam");

  let frames = 0;
  let fpsTimer = 0;

  return function updateHud(state, dt) {
    if (hud) {
      hud.classList.toggle("collapsed", !state.showHud);
    }
    if (elPaused) {
      elPaused.classList.toggle("hidden", !state.paused);
    }

    frames += 1;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      const fps = Math.round(frames / fpsTimer);
      if (elFps) elFps.textContent = `FPS: ${fps}`;
      frames = 0;
      fpsTimer = 0;
    }

    if (elMode) {
      elMode.textContent = POST_MODE_LABELS[state.postMode] || "-";
      elMode.dataset.mode = String(state.postMode);
    }
    if (elPellets) {
      elPellets.textContent = `${state.pellets.length} / ${TANK_BOUNDS.maxPellets}`;
    }
    if (elEaten) {
      elEaten.textContent = String(state.pelletsEaten);
    }
    if (elCam) {
      const yawDeg = Math.round(radToDeg(state.camera.yaw));
      const pitchDeg = Math.round(radToDeg(state.camera.pitch));
      elCam.textContent = `r=${state.camera.radius.toFixed(1)} | yaw=${yawDeg}° | pitch=${pitchDeg}°`;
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

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  // 1. Kompilasi & link kedua program shader (Lafuan — S1)
  let sceneProg;
  let underwaterProg;
  try {
    sceneProg = createSceneProgram(gl);
    underwaterProg = createUnderwaterProgram(gl);
  } catch (err) {
    showError(err.message);
    return;
  }

  // 2. Bangun geometri kubus & full-screen quad (Ayi — S2)
  const cubeGeom = createCubeGeometry(gl, sceneProg.attribs);
  const quadGeom = createFullscreenQuad(gl, underwaterProg.attribs);

  // 3. Sesuaikan ukuran kanvas awal & buat sceneFBO (Zaky — S4)
  syncCanvasAndFBO(gl, canvas, null);
  let sceneFbo;
  try {
    sceneFbo = createSceneFBO(gl, canvas.width, canvas.height);
  } catch (err) {
    showError(err.message);
    return;
  }

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    showError("Konteks WebGL 2 terputus oleh sistem grafis. Muat ulang halaman untuk melanjutkan.");
  });

  window.addEventListener("beforeunload", () => {
    disposeSceneFBO(gl, sceneFbo);
  });

  // 4. Muat seluruh tekstur tim secara paralel dengan fallback 1x1 (Lafuan — S3)
  const textures = await loadAllTextures(gl);

  // 5. Inisialisasi state akuarium & input interaksi (Ayi — S2/S5)
  const state = createInitialState();
  initInput(canvas, state, {
    onFeedClick: (x, z) => spawnPellet(state, x, z),
    onFeedingFrenzy: () => spawnFeedingFrenzy(state),
  });

  const updateHud = createHudUpdater();
  let lastTimestamp = performance.now();

  // 6. Loop animasi utama (target 60 FPS)
  function renderFrame(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    syncCanvasAndFBO(gl, canvas, sceneFbo);
    updateCameraOrbit(state, dt);
    updateAquarium(state, dt);

    const aspect = canvas.width / canvas.height;
    const vpMatrix = getCameraVP(state, aspect);
    state.lastVP = vpMatrix;

    // =========================================================================
    // PASS 1 (Off-Screen FBO): Render adegan akuarium 3D ke sceneFBO
    // =========================================================================
    bindSceneFBO(gl, sceneFbo);
    gl.clearColor(0.03, 0.14, 0.24, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawAquarium(gl, sceneProg, cubeGeom, vpMatrix, textures, state);

    // =========================================================================
    // PASS 2 (On-Screen Canvas): Full-screen quad + efek pasca-proses bawah air
    // =========================================================================
    bindDefaultFramebuffer(gl, canvas);
    gl.clearColor(0.02, 0.08, 0.14, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    drawPostProcess(gl, underwaterProg, quadGeom, sceneFbo.colorTexture, state);

    updateHud(state, dt);
    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}

init();
