/**
 * ============================================================================
 * js/camera.js — Kamera Orbit Perspektif (S2), Ray-Plane Klik, & Input (S5)
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S2 & S5)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama & parameter fungsi ekspor)
 *   - initInput(canvas, state, callbacks)
 *   - updateCameraOrbit(state, dt)
 *   - getCameraVP(state, aspect)
 *   - screenToWaterPoint(canvas, clientX, clientY, vpMatrix)
 * ============================================================================
 */

import { mat4, degToRad } from "./mat4.js";
import { TANK_BOUNDS } from "./aquarium.js";

/** Batas aman kamera orbit agar tidak tertutup dinding belakang & bebas gimbal lock. */
export const ORBIT_LIMITS = {
  minYaw: degToRad(-70),
  maxYaw: degToRad(70),
  minPitch: degToRad(-15),
  maxPitch: degToRad(55),
  minRadius: 6.0,
  maxRadius: 16.0,
};

export const POST_MODE_LABELS = [
  "1 - Bawah Air Normal",
  "2 - Laut Dalam",
  "3 - Off (Pass-Through)",
];

const DRAG_CLICK_THRESHOLD_PX = 5;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/** Mengembalikan sudut kamera orbit, zoom, dan mode FBO ke posisi awal (tombol R). */
export function resetCamera(state) {
  state.camera.radius = 11.0;
  state.camera.yaw = 0.0;
  state.camera.pitch = degToRad(12);
  state.postMode = 0;
}

/**
 * Memproyeksikan titik klik layar (clientX, clientY) menjadi koordinat dunia (x, z)
 * pada bidang permukaan air y = 2.5 via ray-plane intersection menggunakan mat4.invert(VP).
 * Akurat di seluruh sudut orbit kamera (PRD §4 S2 & S5).
 */
export function screenToWaterPoint(canvas, clientX, clientY, vpMatrix) {
  const rect = canvas.getBoundingClientRect();
  const ndcX = ((clientX - rect.left) / rect.width) * 2.0 - 1.0;
  const ndcY = 1.0 - ((clientY - rect.top) / rect.height) * 2.0;

  const invVP = vpMatrix ? mat4.invert(vpMatrix) : null;
  if (!invVP) {
    return {
      x: clamp(ndcX * TANK_BOUNDS.maxX, TANK_BOUNDS.minX, TANK_BOUNDS.maxX),
      z: 0,
    };
  }

  const nearH = mat4.transformVec4(invVP, [ndcX, ndcY, -1.0, 1.0]);
  const farH = mat4.transformVec4(invVP, [ndcX, ndcY, 1.0, 1.0]);

  const nearPt = [nearH[0] / nearH[3], nearH[1] / nearH[3], nearH[2] / nearH[3]];
  const farPt = [farH[0] / farH[3], farH[1] / farH[3], farH[2] / farH[3]];

  const dir = [
    farPt[0] - nearPt[0],
    farPt[1] - nearPt[1],
    farPt[2] - nearPt[2],
  ];

  // Utamakan perpotongan dengan bidang tengah z = 0 agar klik dari depan intuitif,
  // lalu padukan / fallback ke bidang permukaan air y = 2.5 bila kamera melihat dari atas.
  let hitX = 0;
  let hitZ = 0;

  if (Math.abs(dir[1]) > 0.25) {
    const tY = (TANK_BOUNDS.pelletSpawnY - nearPt[1]) / dir[1];
    if (tY > 0) {
      hitX = nearPt[0] + dir[0] * tY;
      hitZ = nearPt[2] + dir[2] * tY;
    }
  } else if (Math.abs(dir[2]) > 1e-4) {
    const tZ = (0.0 - nearPt[2]) / dir[2];
    hitX = nearPt[0] + dir[0] * tZ;
    hitZ = 0.0;
  }

  return {
    x: clamp(hitX, TANK_BOUNDS.minX, TANK_BOUNDS.maxX),
    z: clamp(hitZ, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ),
  };
}

/**
 * Mendaftarkan seluruh event listener Mouse & Keyboard (Syarat Wajib S5):
 * - Drag kiri/kanan: orbit kamera (contextmenu dicegah)
 * - Klik kiri (< 5px gerak): jatuhkan pelet via ray-plane intersection
 * - Scroll: zoom radius 6..16
 * - Keyboard: W/S (pitch), A/D (yaw), 1/2/3 (mode FBO), Spasi (5 pelet), R, H
 */
export function initInput(canvas, state, callbacks = {}) {
  const { onFeedClick, onFeedingFrenzy } = callbacks;

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    state.input.isDragging = true;
    state.input.dragButton = e.button;
    state.input.dragDistance = 0;
    state.input.lastMouseX = e.clientX;
    state.input.lastMouseY = e.clientY;
    canvas.classList.add("dragging");
  });

  window.addEventListener("mousemove", (e) => {
    if (!state.input.isDragging) return;
    const dx = e.clientX - state.input.lastMouseX;
    const dy = e.clientY - state.input.lastMouseY;
    state.input.lastMouseX = e.clientX;
    state.input.lastMouseY = e.clientY;
    state.input.dragDistance += Math.hypot(dx, dy);

    const sens = 0.0065;
    state.camera.yaw = clamp(
      state.camera.yaw - dx * sens,
      ORBIT_LIMITS.minYaw,
      ORBIT_LIMITS.maxYaw
    );
    state.camera.pitch = clamp(
      state.camera.pitch + dy * sens,
      ORBIT_LIMITS.minPitch,
      ORBIT_LIMITS.maxPitch
    );
  });

  window.addEventListener("mouseup", (e) => {
    if (!state.input.isDragging) return;
    const wasLeftClick =
      state.input.dragButton === 0 &&
      state.input.dragDistance < DRAG_CLICK_THRESHOLD_PX;

    state.input.isDragging = false;
    canvas.classList.remove("dragging");

    if (wasLeftClick && typeof onFeedClick === "function") {
      const pt = screenToWaterPoint(canvas, e.clientX, e.clientY, state.lastVP);
      onFeedClick(pt.x, pt.z);
    }
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.camera.radius = clamp(
        state.camera.radius + Math.sign(e.deltaY) * 0.75,
        ORBIT_LIMITS.minRadius,
        ORBIT_LIMITS.maxRadius
      );
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      e.preventDefault();
    }
    state.input.keys.add(code);

    if (e.repeat) return;

    if (code === "Digit1") {
      state.postMode = 0;
    } else if (code === "Digit2") {
      state.postMode = 1;
    } else if (code === "Digit3") {
      state.postMode = 2;
    } else if (code === "Space") {
      if (typeof onFeedingFrenzy === "function") onFeedingFrenzy();
    } else if (code === "KeyR") {
      resetCamera(state);
    } else if (code === "KeyH") {
      state.showHud = !state.showHud;
    }
  });

  window.addEventListener("keyup", (e) => {
    state.input.keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    state.input.keys.clear();
    state.input.isDragging = false;
    canvas.classList.remove("dragging");
  });
}

/** Memperbarui rotasi kamera orbit via keyboard W/S (pitch) & A/D (yaw). */
export function updateCameraOrbit(state, dt) {
  const keys = state.input.keys;
  const speed = 1.25;

  if (keys.has("KeyA") || keys.has("ArrowLeft")) {
    state.camera.yaw = clamp(
      state.camera.yaw - speed * dt,
      ORBIT_LIMITS.minYaw,
      ORBIT_LIMITS.maxYaw
    );
  }
  if (keys.has("KeyD") || keys.has("ArrowRight")) {
    state.camera.yaw = clamp(
      state.camera.yaw + speed * dt,
      ORBIT_LIMITS.minYaw,
      ORBIT_LIMITS.maxYaw
    );
  }
  if (keys.has("KeyW") || keys.has("ArrowUp")) {
    state.camera.pitch = clamp(
      state.camera.pitch + speed * dt,
      ORBIT_LIMITS.minPitch,
      ORBIT_LIMITS.maxPitch
    );
  }
  if (keys.has("KeyS") || keys.has("ArrowDown")) {
    state.camera.pitch = clamp(
      state.camera.pitch - speed * dt,
      ORBIT_LIMITS.minPitch,
      ORBIT_LIMITS.maxPitch
    );
  }
}

/**
 * Menghitung matriks VP = P * V kamera orbit perspektif (PRD Bagian 4 S2).
 * eye dihitung dari koordinat bola (radius, yaw, pitch) mengelilingi (0, 0, 0).
 */
export function getCameraVP(state, aspect) {
  const { radius, yaw, pitch, fovDeg, target } = state.camera;
  const cosPitch = Math.cos(pitch);
  const eye = [
    radius * cosPitch * Math.sin(yaw),
    radius * Math.sin(pitch),
    radius * cosPitch * Math.cos(yaw),
  ];

  const P = mat4.perspective(degToRad(fovDeg), aspect, 0.1, 60.0);
  const V = mat4.lookAt(eye, target, [0, 1, 0]);
  return mat4.multiply(P, V);
}

// TODO [AYI - S2/S5]:
// - Uji ray-plane intersection saat kamera berada di sudut pitch rendah (hampir sejajar air) vs tinggi.
// - (Opsional) Tambahkan interpolasi halus pada zoom radius scroll mouse.
