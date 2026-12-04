/**
 * ============================================================================
 * js/camera.js — State Kamera, Matriks View/Projection (S2), & Interaksi (S5)
 * ============================================================================
 * PIC         : Ayi (Peran C — Syarat Wajib S2 & S5)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama & parameter fungsi ekspor)
 *   - createInitialState()
 *   - initInput(canvas, state)
 *   - updateCamera(state, dt)
 *   - getPlayerVP(state, aspect)
 *   - getCctvVP(cctvIndex, aspect)
 * ============================================================================
 */

import { mat4, degToRad } from "./mat4.js";

/** Batas koordinat ruang gerak pengunjung agar tidak menembus dinding (PRD §3.3). */
export const ROOM_BOUNDS = {
  minX: -5.2,
  maxX: 5.2,
  minZ: -6.2,
  maxZ: 6.2,
};

/** Dua sudut kamera CCTV di plafon yang bisa diganti lewat tombol C (PRD §3.3). */
export const CCTV_PRESETS = [
  {
    name: "Sudut 1 (Barat Laut)",
    eye: [-5.5, 4.3, -6.5],
    target: [0.0, 1.5, 0.0],
    up: [0.0, 1.0, 0.0],
  },
  {
    name: "Sudut 2 (Tenggara)",
    eye: [5.5, 4.3, 6.5],
    target: [0.0, 1.5, 0.0],
    up: [0.0, 1.0, 0.0],
  },
];

export const CCTV_MODE_LABELS = [
  "1 - Normal",
  "2 - Night Vision",
  "3 - Retro Grayscale",
];

export const SCULPTURE_MODE_LABELS = ["Berhenti", "Normal", "Cepat"];
const SCULPTURE_SPEEDS = [0.0, 0.85, 2.4]; // radian/detik

/**
 * Membuat objek state terpusat untuk kamera, input, CCTV, dan animasi patung.
 */
export function createInitialState() {
  return {
    camera: {
      x: 0.0,
      y: 1.7,
      z: 5.0,
      yaw: 0.0, // radian; 0 = menghadap Utara (-Z)
      pitch: 0.0, // radian; dibatasi [-60°, +60°]
      fovDeg: 55.0, // derajat; dibatasi [35°, 65°]
      moveSpeed: 4.0, // unit/detik
      turnSpeed: 1.8, // radian/detik (untuk tombol Q/E)
      mouseSensitivity: 0.0045,
    },
    input: {
      keys: new Set(),
      isDragging: false,
      lastMouseX: 0,
      lastMouseY: 0,
    },
    cctvMode: 0, // 0: Normal, 1: Night Vision, 2: Retro Grayscale
    cctvCameraIndex: 0, // 0: Barat Laut, 1: Tenggara
    sculptureMode: 1, // 0: Berhenti, 1: Normal, 2: Cepat
    sculptureAngle: 0.0,
    elapsedTime: 0.0,
    showHud: true,
  };
}

/** Mengembalikan posisi kamera & status patung ke nilai awal (tombol R). */
export function resetState(state) {
  state.camera.x = 0.0;
  state.camera.y = 1.7;
  state.camera.z = 5.0;
  state.camera.yaw = 0.0;
  state.camera.pitch = 0.0;
  state.camera.fovDeg = 55.0;
  state.sculptureMode = 1;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Mendaftarkan seluruh event listener Keyboard & Mouse (Syarat Wajib S5).
 * Menggunakan Set `state.input.keys` agar gerak diagonal (mis. W+D) halus
 * tanpa jeda key-repeat bawaan sistem operasi.
 */
export function initInput(canvas, state) {
  const MAX_PITCH = degToRad(60);

  window.addEventListener("keydown", (e) => {
    const code = e.code;

    // Cegah halaman scroll saat menekan panah atau spasi
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)
    ) {
      e.preventDefault();
    }

    state.input.keys.add(code);

    // Shortcut sekali tekan (abaikan event repeat saat tombol ditahan)
    if (e.repeat) return;

    if (code === "Digit1") {
      state.cctvMode = 0;
    } else if (code === "Digit2") {
      state.cctvMode = 1;
    } else if (code === "Digit3") {
      state.cctvMode = 2;
    } else if (code === "Space") {
      // Siklus: Normal (1) -> Cepat (2) -> Berhenti (0) -> Normal (1)
      state.sculptureMode = (state.sculptureMode + 1) % 3;
    } else if (code === "KeyC") {
      state.cctvCameraIndex = (state.cctvCameraIndex + 1) % CCTV_PRESETS.length;
    } else if (code === "KeyR") {
      resetState(state);
    } else if (code === "KeyH") {
      state.showHud = !state.showHud;
    }
  });

  window.addEventListener("keyup", (e) => {
    state.input.keys.delete(e.code);
  });

  // Bersihkan tombol aktif jika jendela browser kehilangan fokus
  window.addEventListener("blur", () => {
    state.input.keys.clear();
    state.input.isDragging = false;
    canvas.classList.remove("dragging");
  });

  // Mouse drag untuk menoleh (yaw & pitch)
  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    state.input.isDragging = true;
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

    state.camera.yaw -= dx * state.camera.mouseSensitivity;
    state.camera.pitch = clamp(
      state.camera.pitch - dy * state.camera.mouseSensitivity,
      -MAX_PITCH,
      MAX_PITCH
    );
  });

  window.addEventListener("mouseup", () => {
    state.input.isDragging = false;
    canvas.classList.remove("dragging");
  });

  // Scroll mouse untuk zoom FOV (35° - 65° sesuai PRD §3.3)
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.camera.fovDeg = clamp(
        state.camera.fovDeg + Math.sign(e.deltaY) * 2.5,
        35.0,
        65.0
      );
    },
    { passive: false }
  );
}

/**
 * Memperbarui posisi kamera, rotasi Q/E, batas ruangan (clamping),
 * serta sudut rotasi patung kinetik berdasarkan delta time (dt dalam detik).
 */
export function updateCamera(state, dt) {
  const { camera, input } = state;
  const keys = input.keys;

  state.elapsedTime += dt;

  // Rotasi yaw dengan keyboard Q (kiri) / E (kanan)
  if (keys.has("KeyQ")) {
    camera.yaw += camera.turnSpeed * dt;
  }
  if (keys.has("KeyE")) {
    camera.yaw -= camera.turnSpeed * dt;
  }

  // Vektor arah horizontal berbasis yaw:
  // Saat yaw = 0, forward = (0, 0, -1) dan right = (1, 0, 0)
  const forwardX = -Math.sin(camera.yaw);
  const forwardZ = -Math.cos(camera.yaw);
  const rightX = Math.cos(camera.yaw);
  const rightZ = -Math.sin(camera.yaw);

  let moveX = 0;
  let moveZ = 0;

  if (keys.has("KeyW") || keys.has("ArrowUp")) {
    moveX += forwardX;
    moveZ += forwardZ;
  }
  if (keys.has("KeyS") || keys.has("ArrowDown")) {
    moveX -= forwardX;
    moveZ -= forwardZ;
  }
  if (keys.has("KeyD") || keys.has("ArrowRight")) {
    moveX += rightX;
    moveZ += rightZ;
  }
  if (keys.has("KeyA") || keys.has("ArrowLeft")) {
    moveX -= rightX;
    moveZ -= rightZ;
  }

  // Normalisasi agar gerak diagonal (W+D) tidak lebih cepat dari gerak lurus
  const len = Math.hypot(moveX, moveZ);
  if (len > 0) {
    const step = camera.moveSpeed * dt;
    camera.x += (moveX / len) * step;
    camera.z += (moveZ / len) * step;
  }

  // Clamping batas ruangan (PRD §3.3)
  camera.x = clamp(camera.x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
  camera.z = clamp(camera.z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);

  // TODO [AYI - S5]:
  // (Opsional) Tambahkan pencegahan tabrakan sederhana dengan pedestal patung di pusat (0, 0)
  // radius ~1.1 unit agar kamera tidak menembus pedestal tengah ruangan.

  // Perbarui animasi rotasi patung kinetik
  state.sculptureAngle += SCULPTURE_SPEEDS[state.sculptureMode] * dt;
}

/**
 * Menghitung matriks VP = P * V untuk Kamera Pengunjung (Pass 2).
 * V = Rx(-pitch) * Ry(-yaw) * T(-pos) sesuai PRD Bagian 4 S2.
 */
export function getPlayerVP(state, aspect) {
  const { camera } = state;
  const P = mat4.perspective(degToRad(camera.fovDeg), aspect, 0.1, 50.0);

  const Rx = mat4.rotationX(-camera.pitch);
  const Ry = mat4.rotationY(-camera.yaw);
  const T = mat4.translation(-camera.x, -camera.y, -camera.z);

  const V = mat4.multiply(Rx, mat4.multiply(Ry, T));
  return mat4.multiply(P, V);
}

/**
 * Menghitung matriks VP = P * V untuk Kamera CCTV (Pass 1) menggunakan mat4.lookAt.
 */
export function getCctvVP(cctvIndex, aspect) {
  const preset = CCTV_PRESETS[cctvIndex] || CCTV_PRESETS[0];
  const P = mat4.perspective(degToRad(62), aspect, 0.1, 50.0);
  const V = mat4.lookAt(preset.eye, preset.target, preset.up);
  return mat4.multiply(P, V);
}
