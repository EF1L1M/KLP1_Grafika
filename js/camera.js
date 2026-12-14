/**
 * ============================================================================
 * js/camera.js — Kamera Orbit Perspektif (S2), Ray-Plane Klik, & Input (S5)
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S2 & S5)
 * Kontrak API : (PRD Bagian 5.3)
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

/** Jarak gerak minimum (piksel) pada klik kiri sebelum dianggap drag orbit. */
const DRAG_DEADZONE_PX = 6;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/** Mengembalikan sudut kamera orbit, zoom, mode FBO, dan status pause ke posisi awal (tombol R). */
export function resetCamera(state) {
  state.camera.radius = 11.0;
  state.camera.targetRadius = 11.0;
  state.camera.yaw = 0.0;
  state.camera.pitch = degToRad(12);
  state.postMode = 0;
  state.paused = false;
}

/**
 * Memproyeksikan titik klik layar (clientX, clientY) menjadi koordinat dunia (x, z)
 * di dalam tangki via ray-plane intersection memakai mat4.invert(VP):
 * - Saat melihat agak dari atas (pitch > 22°), memotong bidang horizontal tengah y = 0.0
 *   agar titik jatuh pelet selaras dengan kolom yang diklik di layar.
 * - Saat melihat dari depan (pitch <= 22°), memotong bidang vertikal melewati pusat (0,0,0)
 *   tegak lurus sinar pandang sehingga akurat di seluruh sudut yaw (-70°..+70°).
 */
export function screenToWaterPoint(canvas, clientX, clientY, vpMatrix, pitchRad = 0.2) {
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

  let hitX = 0;
  let hitZ = 0;
  let resolved = false;

  // 1. Jika kamera menunduk dari atas (pitch > 22°), potong bidang horizontal tengah y = 0.0
  if (pitchRad > degToRad(22) && dir[1] < -0.15) {
    const tPlane = (0.0 - nearPt[1]) / dir[1];
    if (tPlane > 0) {
      hitX = nearPt[0] + dir[0] * tPlane;
      hitZ = nearPt[2] + dir[2] * tPlane;
      resolved = true;
    }
  }

  // 2. Jika kamera menghadap dari depan/samping, ambil titik terdekat sinar ke pusat (0,0,0)
  if (!resolved) {
    const len2 = dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2] || 1;
    const tClosest = -(nearPt[0] * dir[0] + nearPt[1] * dir[1] + nearPt[2] * dir[2]) / len2;
    const t = Math.max(0.5, tClosest);
    hitX = nearPt[0] + dir[0] * t;
    hitZ = nearPt[2] + dir[2] * t;
  }

  return {
    x: clamp(hitX, TANK_BOUNDS.minX, TANK_BOUNDS.maxX),
    z: clamp(hitZ, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ),
  };
}

/**
 * Mendaftarkan seluruh event listener Mouse & Keyboard (Syarat Wajib S5):
 * - Klik Kiri (< 6 px gerak): jatuhkan pelet dengan kamera 100% diam (anti-goyang!)
 * - Drag Kiri (>= 6 px gerak) atau Drag Kanan langsung: orbit kamera (contextmenu dicegah)
 * - Scroll: smooth zoom radius 6..16
 * - Keyboard: W/S (pitch), A/D (yaw), 1/2/3 (mode FBO), Spasi (5 pelet), R, H
 */
export function initInput(canvas, state, callbacks = {}) {
  const { onFeedClick, onFeedingFrenzy } = callbacks;

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    state.input.isPointerDown = true;
    state.input.dragButton = e.button;
    state.input.downX = e.clientX;
    state.input.downY = e.clientY;
    state.input.lastMouseX = e.clientX;
    state.input.lastMouseY = e.clientY;

    // Klik kanan langsung mulai orbit; klik kiri menunggu melewati deadzone 6 px
    if (e.button === 2) {
      state.input.isOrbitDragging = true;
      canvas.classList.add("dragging");
    } else {
      state.input.isOrbitDragging = false;
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (!state.input.isPointerDown) return;

    // Jika tombol kiri belum melewati deadzone, JANGAN gerakkan kamera sama sekali!
    if (!state.input.isOrbitDragging) {
      const movedFromDown = Math.hypot(
        e.clientX - state.input.downX,
        e.clientY - state.input.downY
      );
      if (movedFromDown < DRAG_DEADZONE_PX) {
        return;
      }
      // Mulai orbit secara mulus dari titik saat melewati deadzone (tanpa loncatan)
      state.input.isOrbitDragging = true;
      state.input.lastMouseX = e.clientX;
      state.input.lastMouseY = e.clientY;
      canvas.classList.add("dragging");
      return;
    }

    const dx = e.clientX - state.input.lastMouseX;
    const dy = e.clientY - state.input.lastMouseY;
    state.input.lastMouseX = e.clientX;
    state.input.lastMouseY = e.clientY;

    const sens = 0.0062;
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
    if (!state.input.isPointerDown) return;
    const isCleanLeftClick =
      state.input.dragButton === 0 && !state.input.isOrbitDragging;

    state.input.isPointerDown = false;
    state.input.isOrbitDragging = false;
    canvas.classList.remove("dragging");

    if (isCleanLeftClick && typeof onFeedClick === "function") {
      const pt = screenToWaterPoint(
        canvas,
        e.clientX,
        e.clientY,
        state.lastVP,
        state.camera.pitch
      );
      onFeedClick(pt.x, pt.z);
    }
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.camera.targetRadius = clamp(
        state.camera.targetRadius + Math.sign(e.deltaY) * 0.85,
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

    if (code === "Digit1" || code === "Numpad1") {
      state.postMode = 0;
    } else if (code === "Digit2" || code === "Numpad2") {
      state.postMode = 1;
    } else if (code === "Digit3" || code === "Numpad3") {
      state.postMode = 2;
    } else if (code === "Space") {
      if (typeof onFeedingFrenzy === "function") onFeedingFrenzy();
    } else if (code === "KeyP") {
      state.paused = !state.paused;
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
    state.input.isPointerDown = false;
    state.input.isOrbitDragging = false;
    canvas.classList.remove("dragging");
  });
}

/** Memperbarui rotasi kamera orbit via keyboard W/S & A/D serta smooth zoom lerp. */
export function updateCameraOrbit(state, dt) {
  const keys = state.input.keys;
  const speed = 1.3;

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

  // Smooth zoom radius interpolation
  const zoomLerp = Math.min(1.0, dt * 10.0);
  state.camera.radius += (state.camera.targetRadius - state.camera.radius) * zoomLerp;
}

/**
 * Menghitung matriks VP = P * V kamera orbit perspektif (PRD Bagian 4 S2).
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
