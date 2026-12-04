/**
 * ============================================================================
 * js/camera.js — State Kamera, Matriks View/Projection (S2), & Interaksi (S5)
 * ============================================================================
 * PIC         : Ayi (Peran C — Syarat Wajib S2 & S5)
 * Kontrak API : (PRD Bagian 5.3)
 *   - createInitialState()
 *   - initInput(canvas, state)
 *   - updateCamera(state, dt)
 *   - getPlayerVP(state, aspect)
 *   - getCctvVP(cctvIndex, aspect, panAngleRad)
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

/**
 * Daftar kotak rintangan (AABB) di dalam ruangan agar kamera pengunjung
 * tidak menembus pedestal tengah maupun kedua bangku museum.
 */
export const OBSTACLE_BOXES = [
  { name: "Pedestal & Stanchion", cx: 0.0, cz: 0.0, halfX: 1.24, halfZ: 1.24 },
  { name: "Bangku Museum Barat", cx: -3.3, cz: 4.6, halfX: 1.28, halfZ: 0.68 },
  { name: "Bangku Museum Timur", cx: 3.3, cz: 4.6, halfX: 1.28, halfZ: 0.68 },
];

/**
 * Dua sudut kamera CCTV di plafon yang bisa diganti lewat tombol C (PRD §3.3).
 * Posisi eye dimajukan tepat di depan ujung lensa body CCTV agar pandangan
 * Pass 1 100% bebas halangan dari rangka kamera itu sendiri.
 */
export const CCTV_PRESETS = [
  {
    name: "Sudut 1 (Barat Laut)",
    eye: [-5.12, 4.08, -6.12],
    target: [0.0, 1.45, 0.0],
    up: [0.0, 1.0, 0.0],
  },
  {
    name: "Sudut 2 (Tenggara)",
    eye: [5.12, 4.08, 6.12],
    target: [0.0, 1.45, 0.0],
    up: [0.0, 1.0, 0.0],
  },
];

export const CCTV_MODE_LABELS = [
  "1 - Normal",
  "2 - Night Vision",
  "3 - Retro Grayscale",
  "4 - Thermal Vision",
];

export const SCULPTURE_MODE_LABELS = ["Berhenti", "Normal", "Cepat"];
const SCULPTURE_SPEEDS = [0.0, 0.85, 2.4]; // radian/detik
const CCTV_SWITCH_STATIC_DURATION = 0.28; // detik efek static noise saat ganti kamera
const CCTV_PAN_MAX_ANGLE = degToRad(15); // sapuan kiri-kanan ±15° saat Auto-Pan aktif
const CCTV_PAN_SPEED = 0.55; // radian/detik

/**
 * Membuat objek state terpusat untuk kamera, input, avatar, CCTV, dan patung.
 */
export function createInitialState() {
  return {
    camera: {
      x: 0.0,
      y: 1.7,
      eyeHeight: 1.7,
      z: 5.0,
      yaw: 0.0, // radian; 0 = menghadap Utara (-Z)
      pitch: 0.0, // radian; dibatasi [-60°, +60°]
      fovDeg: 55.0, // derajat aktual (berinterpolasi halus)
      targetFovDeg: 55.0, // target FOV saat scroll/pinch [35°, 65°]
      moveSpeed: 4.2, // unit/detik
      sprintMultiplier: 1.55, // tombol Shift
      turnSpeed: 1.85, // radian/detik (untuk tombol Q/E)
      mouseSensitivity: 0.0032, // sensitivitas gerak kursor bebas
      pointerLockSensitivity: 0.0024, // sensitivitas saat Pointer Lock aktif
      touchSensitivity: 0.0055, // sensitivitas geser layar sentuh HP/tablet
    },
    input: {
      keys: new Set(),
      isPointerLocked: false,
      isUiFocused: false, // true saat modal Profil/Undang sedang terbuka
      hasMousePos: false,
      lastMouseX: 0,
      lastMouseY: 0,
      touchMoveX: 0.0, // -1..+1 (strafe kiri/kanan dari joystick sentuh)
      touchMoveZ: 0.0, // -1..+1 (maju/mundur dari joystick sentuh)
    },
    avatar: {
      walkPhase: 0.0, // fase ayunan langkah kaki & tangan
      walkBlend: 0.0, // transisi halus 0 (diam) <-> 1 (berjalan)
      speedRatio: 0.0, // 0..1.55 untuk kecepatan gerak & condong badan
    },
    cctvMode: 0, // 0: Normal, 1: Night Vision, 2: Grayscale, 3: Thermal
    cctvCameraIndex: 0, // 0: Barat Laut, 1: Tenggara
    cctvAutoPan: true, // toggle tombol P (menyapu ruangan otomatis)
    cctvPanPhase: 0.0,
    cctvPanAngle: 0.0,
    cctvSwitchTimer: 0.0,
    sculptureMode: 1, // 0: Berhenti, 1: Normal, 2: Cepat
    sculptureAngle: 0.0,
    elapsedTime: 0.0,
    showHud: true,
    showMinimap: true,
    showNpcs: true,
    localPalette: null,
    otherVisitors: [],
  };
}

/** Mengembalikan kamera, avatar, patung, dan CCTV ke kondisi awal (tombol R). */
export function resetState(state) {
  state.camera.x = 0.0;
  state.camera.y = state.camera.eyeHeight;
  state.camera.z = 5.0;
  state.camera.yaw = 0.0;
  state.camera.pitch = 0.0;
  state.camera.fovDeg = 55.0;
  state.camera.targetFovDeg = 55.0;
  state.avatar.walkBlend = 0.0;
  state.avatar.speedRatio = 0.0;
  state.sculptureMode = 1;
  state.cctvMode = 0;
  state.cctvCameraIndex = 0;
  state.cctvAutoPan = true;
  state.cctvPanPhase = 0.0;
  state.cctvPanAngle = 0.0;
  state.cctvSwitchTimer = 0.0;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Mencegah posisi kamera masuk ke kotak rintangan (pedestal & bangku museum)
 * dengan geseran halus (sliding) pada sumbu dengan penetrasi terkecil.
 */
function resolveObstacleCollisions(camera) {
  for (const box of OBSTACLE_BOXES) {
    const dx = camera.x - box.cx;
    const dz = camera.z - box.cz;
    const absX = Math.abs(dx);
    const absZ = Math.abs(dz);

    if (absX < box.halfX && absZ < box.halfZ) {
      const overlapX = box.halfX - absX;
      const overlapZ = box.halfZ - absZ;
      if (overlapX < overlapZ) {
        camera.x = box.cx + (dx >= 0 ? box.halfX : -box.halfX);
      } else {
        camera.z = box.cz + (dz >= 0 ? box.halfZ : -box.halfZ);
      }
    }
  }
}

/**
 * Mendaftarkan seluruh event listener Keyboard, Mouse, & Layar Sentuh (S5):
 * - Desktop: Gerak mouse langsung menoleh, klik kanvas = Pointer Lock 360° FPS.
 * - Mobile/Tablet: Joystick kiri untuk jalan, geser layar untuk menoleh, pinch zoom,
 *   serta tombol cepat untuk CCTV, Patung, NPC, & Reset.
 */
export function initInput(canvas, state) {
  const MAX_PITCH = degToRad(60);
  const isTouchDevice =
    "ontouchstart" in window || navigator.maxTouchPoints > 0;

  if (isTouchDevice) {
    document.body.classList.add("touch-device");
  }

  window.addEventListener("keydown", (e) => {
    // Jangan bajak tombol saat pengguna mengetik nama/kode ruang di modal Profil
    if (state.input.isUiFocused) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const code = e.code;

    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)
    ) {
      e.preventDefault();
    }

    state.input.keys.add(code);

    if (e.repeat) return;

    if (code === "Digit1") {
      state.cctvMode = 0;
    } else if (code === "Digit2") {
      state.cctvMode = 1;
    } else if (code === "Digit3") {
      state.cctvMode = 2;
    } else if (code === "Digit4") {
      state.cctvMode = 3;
    } else if (code === "Space") {
      state.sculptureMode = (state.sculptureMode + 1) % 3;
    } else if (code === "KeyC") {
      state.cctvCameraIndex = (state.cctvCameraIndex + 1) % CCTV_PRESETS.length;
      state.cctvSwitchTimer = CCTV_SWITCH_STATIC_DURATION;
    } else if (code === "KeyP") {
      state.cctvAutoPan = !state.cctvAutoPan;
    } else if (code === "KeyM") {
      state.showMinimap = !state.showMinimap;
    } else if (code === "KeyN") {
      state.showNpcs = !state.showNpcs;
    } else if (code === "KeyR") {
      resetState(state);
    } else if (code === "KeyH") {
      state.showHud = !state.showHud;
    }
  });

  window.addEventListener("keyup", (e) => {
    state.input.keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    state.input.keys.clear();
    state.input.hasMousePos = false;
    state.input.touchMoveX = 0;
    state.input.touchMoveZ = 0;
  });

  // Klik kanvas (desktop) untuk mengaktifkan Pointer Lock 360° tanpa batas tepi layar
  canvas.addEventListener("click", () => {
    if (state.input.isUiFocused || isTouchDevice) return;
    if (
      document.pointerLockElement !== canvas &&
      typeof canvas.requestPointerLock === "function"
    ) {
      try {
        const p = canvas.requestPointerLock();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch {
        // Fallback otomatis tetap memakai gerak kursor biasa
      }
    }
  });

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    state.input.isPointerLocked = locked;
    state.input.hasMousePos = false;
    canvas.classList.toggle("pointer-locked", locked);
  });

  canvas.addEventListener("mouseenter", (e) => {
    state.input.lastMouseX = e.clientX;
    state.input.lastMouseY = e.clientY;
    state.input.hasMousePos = true;
  });

  canvas.addEventListener("mouseleave", () => {
    state.input.hasMousePos = false;
  });

  // Menoleh langsung dengan menggerakkan kursor mouse (Pointer Lock maupun bebas)
  window.addEventListener("mousemove", (e) => {
    if (state.input.isUiFocused) {
      state.input.hasMousePos = false;
      return;
    }

    let dx = 0;
    let dy = 0;
    let sens = state.camera.mouseSensitivity;

    if (state.input.isPointerLocked) {
      dx = clamp(e.movementX || 0, -120, 120);
      dy = clamp(e.movementY || 0, -120, 120);
      sens = state.camera.pointerLockSensitivity;
    } else {
      if (!state.input.hasMousePos) {
        state.input.lastMouseX = e.clientX;
        state.input.lastMouseY = e.clientY;
        state.input.hasMousePos = true;
        return;
      }
      dx = clamp(e.clientX - state.input.lastMouseX, -80, 80);
      dy = clamp(e.clientY - state.input.lastMouseY, -80, 80);
      state.input.lastMouseX = e.clientX;
      state.input.lastMouseY = e.clientY;
    }

    state.camera.yaw -= dx * sens;
    state.camera.pitch = clamp(
      state.camera.pitch - dy * sens,
      -MAX_PITCH,
      MAX_PITCH
    );
  });

  // Scroll mouse memperbarui targetFovDeg untuk zoom halus (35° - 65°)
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.input.isUiFocused) return;
      e.preventDefault();
      state.camera.targetFovDeg = clamp(
        state.camera.targetFovDeg + Math.sign(e.deltaY) * 3.0,
        35.0,
        65.0
      );
    },
    { passive: false }
  );

  // =========================================================================
  // KONTROL LAYAR SENTUH HP / TABLET (Multi-Touch Joystick + Look + Pinch)
  // =========================================================================
  let lookTouchId = null;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let lastPinchDist = null;

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (state.input.isUiFocused) return;
      e.preventDefault();
      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        lastPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        lookTouchId = null;
        return;
      }
      if (lookTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        lookTouchId = t.identifier;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (state.input.isUiFocused) return;
      e.preventDefault();

      // Pinch-to-zoom 2 jari
      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        if (lastPinchDist !== null) {
          const delta = lastPinchDist - dist;
          state.camera.targetFovDeg = clamp(
            state.camera.targetFovDeg + delta * 0.08,
            35.0,
            65.0
          );
        }
        lastPinchDist = dist;
        return;
      }

      // 1 jari geser layar untuk menoleh (yaw & pitch)
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          const dx = clamp(t.clientX - lastTouchX, -80, 80);
          const dy = clamp(t.clientY - lastTouchY, -80, 80);
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;

          state.camera.yaw -= dx * state.camera.touchSensitivity;
          state.camera.pitch = clamp(
            state.camera.pitch - dy * state.camera.touchSensitivity,
            -MAX_PITCH,
            MAX_PITCH
          );
        }
      }
    },
    { passive: false }
  );

  const endCanvasTouch = (e) => {
    if (e.touches.length < 2) lastPinchDist = null;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  };
  canvas.addEventListener("touchend", endCanvasTouch);
  canvas.addEventListener("touchcancel", endCanvasTouch);

  // Virtual Joystick Kiri (berjalan 360° analog pada perangkat sentuh)
  const joyBase = document.getElementById("touchJoystick");
  const joyKnob = document.getElementById("touchKnob");
  if (joyBase && joyKnob) {
    let joyTouchId = null;
    const maxRadius = 40;

    const updateJoystick = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      state.input.touchMoveX = dx / maxRadius; // +1 = kanan, -1 = kiri
      state.input.touchMoveZ = -dy / maxRadius; // +1 = maju (atas), -1 = mundur (bawah)
    };

    const resetJoystick = () => {
      joyTouchId = null;
      joyKnob.style.transform = "translate(0px, 0px)";
      state.input.touchMoveX = 0;
      state.input.touchMoveZ = 0;
    };

    joyBase.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (joyTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          joyTouchId = t.identifier;
          updateJoystick(t.clientX, t.clientY);
        }
      },
      { passive: false }
    );

    joyBase.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            updateJoystick(t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );

    joyBase.addEventListener("touchend", (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoystick();
      }
    });
    joyBase.addEventListener("touchcancel", resetJoystick);
  }

  // Tombol aksi cepat khusus layar sentuh HP/tablet
  document.getElementById("btnMobMode")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.cctvMode = (state.cctvMode + 1) % CCTV_MODE_LABELS.length;
  });
  document.getElementById("btnMobCam")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.cctvCameraIndex = (state.cctvCameraIndex + 1) % CCTV_PRESETS.length;
    state.cctvSwitchTimer = CCTV_SWITCH_STATIC_DURATION;
  });
  document.getElementById("btnMobSculp")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.sculptureMode = (state.sculptureMode + 1) % 3;
  });
  document.getElementById("btnMobNpc")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.showNpcs = !state.showNpcs;
  });
  document.getElementById("btnMobReset")?.addEventListener("click", (e) => {
    e.stopPropagation();
    resetState(state);
  });
}

/**
 * Memperbarui posisi kamera, head-bobbing, smooth zoom FOV, animasi jalan avatar,
 * auto-pan CCTV, kolisi rintangan, serta rotasi patung kinetik berbasis delta time.
 */
export function updateCamera(state, dt) {
  const { camera, input, avatar } = state;
  const keys = input.keys;

  state.elapsedTime += dt;

  if (state.cctvSwitchTimer > 0) {
    state.cctvSwitchTimer = Math.max(0, state.cctvSwitchTimer - dt);
  }

  // Smooth zoom FOV interpolation
  const fovLerp = Math.min(1.0, dt * 11.0);
  camera.fovDeg += (camera.targetFovDeg - camera.fovDeg) * fovLerp;

  // CCTV Auto-Pan sinusoidal ±15°
  if (state.cctvAutoPan) {
    state.cctvPanPhase += dt * CCTV_PAN_SPEED;
    state.cctvPanAngle = Math.sin(state.cctvPanPhase) * CCTV_PAN_MAX_ANGLE;
  }

  const prevX = camera.x;
  const prevZ = camera.z;

  if (!input.isUiFocused) {
    if (keys.has("KeyQ")) {
      camera.yaw += camera.turnSpeed * dt;
    }
    if (keys.has("KeyE")) {
      camera.yaw -= camera.turnSpeed * dt;
    }

    const forwardX = -Math.sin(camera.yaw);
    const forwardZ = -Math.cos(camera.yaw);
    const rightX = Math.cos(camera.yaw);
    const rightZ = -Math.sin(camera.yaw);

    let inputFwd = input.touchMoveZ || 0;
    let inputRight = input.touchMoveX || 0;

    if (keys.has("KeyW") || keys.has("ArrowUp")) inputFwd += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) inputFwd -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) inputRight += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) inputRight -= 1;

    const mag = Math.hypot(inputFwd, inputRight);
    if (mag > 0.05) {
      const clampedMag = Math.min(1.0, mag);
      const normFwd = (inputFwd / mag) * clampedMag;
      const normRight = (inputRight / mag) * clampedMag;

      const isSprinting = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const speed =
        camera.moveSpeed * (isSprinting ? camera.sprintMultiplier : 1.0);
      const step = speed * dt;

      camera.x += (forwardX * normFwd + rightX * normRight) * step;
      camera.z += (forwardZ * normFwd + rightZ * normRight) * step;
    }
  }

  // Clamping batas ruangan & pencegahan tembus pedestal serta bangku museum
  camera.x = clamp(camera.x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
  camera.z = clamp(camera.z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);
  resolveObstacleCollisions(camera);

  // Perbarui animasi langkah avatar & head-bobbing kamera halus
  const movedDist = Math.hypot(camera.x - prevX, camera.z - prevZ);
  const actualSpeed = dt > 0 ? movedDist / dt : 0;
  const targetRatio = clamp(
    actualSpeed / camera.moveSpeed,
    0,
    camera.sprintMultiplier
  );
  const targetBlend = actualSpeed > 0.15 ? 1.0 : 0.0;

  const blendRate = Math.min(1.0, dt * 10.0);
  avatar.walkBlend += (targetBlend - avatar.walkBlend) * blendRate;
  avatar.speedRatio += (targetRatio - avatar.speedRatio) * blendRate;

  if (avatar.walkBlend > 0.01) {
    avatar.walkPhase += dt * (7.2 + avatar.speedRatio * 3.4);
  }

  camera.y =
    camera.eyeHeight + Math.sin(avatar.walkPhase * 2.0) * 0.026 * avatar.walkBlend;

  state.sculptureAngle += SCULPTURE_SPEEDS[state.sculptureMode] * dt;
}

/**
 * Menghitung posisi target pandang kamera CCTV dengan sudut sapuan panAngleRad.
 */
export function getCctvAim(cctvIndex, panAngleRad = 0.0) {
  const preset = CCTV_PRESETS[cctvIndex] || CCTV_PRESETS[0];
  const dx = preset.target[0] - preset.eye[0];
  const dz = preset.target[2] - preset.eye[2];
  const c = Math.cos(panAngleRad);
  const s = Math.sin(panAngleRad);

  const rx = dx * c + dz * s;
  const rz = -dx * s + dz * c;

  return {
    eye: preset.eye,
    target: [preset.eye[0] + rx, preset.target[1], preset.eye[2] + rz],
    up: preset.up,
  };
}

/**
 * Menghitung matriks VP = P * V untuk Kamera Pengunjung (Pass 2).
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
 * Menghitung matriks VP = P * V untuk Kamera CCTV (Pass 1) memakai mat4.lookAt.
 */
export function getCctvVP(cctvIndex, aspect, panAngleRad = 0.0) {
  const aim = getCctvAim(cctvIndex, panAngleRad);
  const P = mat4.perspective(degToRad(62), aspect, 0.1, 50.0);
  const V = mat4.lookAt(aim.eye, aim.target, aim.up);
  return mat4.multiply(P, V);
}
