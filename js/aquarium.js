/**
 * ============================================================================
 * js/aquarium.js — State Akuarium & Simulasi Ikan, Pelet, Gelembung, Rumput Laut
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S5)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama fungsi & properti state)
 *   - createInitialState()
 *   - spawnPellet(state, x, z)
 *   - spawnFeedingFrenzy(state)
 *   - updateAquarium(state, dt)
 * ============================================================================
 */

import { degToRad } from "./mat4.js";

/** Volume aman gerak ikan & jatuh pelet di dalam tangki 10x6x6 (PRD §3.2). */
export const TANK_BOUNDS = {
  minX: -4.2,
  maxX: 4.2,
  minY: -1.8,
  maxY: 2.1,
  minZ: -2.2,
  maxZ: 2.2,
  sandSurfaceY: -2.65,
  pelletSpawnY: 2.5,
  waterSurfaceY: 2.7,
  maxPellets: 15,
};

/** Daftar tumpukan batu karang & batu aerator (dipakai renderer.js & avoidance). */
export const CORAL_ROCKS = [
  { pos: [-3.5, -2.55, -1.5], scale: [0.9, 0.35, 0.8], tint: [0.62, 0.65, 0.7] }, // Batu aerator
  { pos: [1.8, -2.32, -0.9], scale: [1.6, 0.8, 1.3], tint: [0.85, 0.78, 0.72] },
  { pos: [2.4, -1.78, -1.1], scale: [0.95, 0.65, 0.85], tint: [0.92, 0.7, 0.65] },
  { pos: [-1.4, -2.4, 0.7], scale: [1.3, 0.65, 1.0], tint: [0.78, 0.75, 0.72] },
  { pos: [-1.8, -1.96, 0.8], scale: [0.75, 0.48, 0.65], tint: [0.72, 0.84, 0.78] },
  { pos: [3.4, -2.45, 1.1], scale: [1.1, 0.55, 0.9], tint: [0.82, 0.76, 0.7] },
];

/** Daftar 6 rumpun rumput laut (masing-masing 3 segmen hierarkis di renderer.js). */
export const SEAWEED_CLUMPS = [
  { x: -4.1, z: -1.8, phase: 0.0, heightScale: 1.05 },
  { x: -3.7, z: 1.4, phase: 1.2, heightScale: 0.9 },
  { x: -2.5, z: -2.0, phase: 2.1, heightScale: 1.15 },
  { x: 0.3, z: -2.1, phase: 3.0, heightScale: 0.95 },
  { x: 3.9, z: -1.6, phase: 4.1, heightScale: 1.1 },
  { x: 4.0, z: 1.5, phase: 5.0, heightScale: 0.85 },
];

const FISH_PRESETS = [
  { name: "Clownfish", tint: [1.0, 0.48, 0.14], speed: 2.0, scale: 1.0 },
  { name: "Yellow Tang", tint: [0.98, 0.84, 0.18], speed: 1.85, scale: 0.95 },
  { name: "Blue Regal", tint: [0.22, 0.58, 0.98], speed: 2.2, scale: 1.08 },
  { name: "Coral Red", tint: [0.95, 0.28, 0.36], speed: 1.75, scale: 0.88 },
  { name: "Violet Dotty", tint: [0.72, 0.42, 0.95], speed: 2.1, scale: 0.92 },
  { name: "Teal Chromis", tint: [0.2, 0.86, 0.78], speed: 1.95, scale: 0.85 },
];

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/** Interpolasi sudut terpendek agar ikan tidak berputar 350° melewati ±π. */
function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function randomFishWaypoint() {
  return {
    x: randRange(TANK_BOUNDS.minX + 0.4, TANK_BOUNDS.maxX - 0.4),
    y: randRange(TANK_BOUNDS.minY + 0.3, TANK_BOUNDS.maxY - 0.3),
    z: randRange(TANK_BOUNDS.minZ + 0.3, TANK_BOUNDS.maxZ - 0.3),
  };
}

function createBubble(initialRandomY = false) {
  return {
    baseX: -3.5 + randRange(-0.22, 0.22),
    baseZ: -1.5 + randRange(-0.22, 0.22),
    x: -3.5,
    y: initialRandomY ? randRange(-2.3, TANK_BOUNDS.waterSurfaceY) : -2.35,
    z: -1.5,
    speed: randRange(0.75, 1.35),
    size: randRange(0.08, 0.14),
    wobblePhase: randRange(0, Math.PI * 2),
  };
}

/**
 * Membuat state terpusat aplikasi (kamera orbit, mode FBO, ikan, pelet, gelembung).
 */
export function createInitialState() {
  const fishes = FISH_PRESETS.map((preset, idx) => {
    const x = randRange(-3.0, 3.0);
    const y = randRange(-0.8, 1.4);
    const z = randRange(-1.4, 1.4);
    return {
      id: idx,
      name: preset.name,
      tint: preset.tint,
      baseSpeed: preset.speed,
      scale: preset.scale,
      x,
      y,
      z,
      yaw: randRange(-Math.PI, Math.PI), // 0 = moncong menghadap +Z (PRD §4 S2)
      pitch: 0,
      tailPhase: idx * 1.1,
      tailFreq: 7.5,
      target: randomFishWaypoint(),
    };
  });

  const bubbles = Array.from({ length: 14 }, () => createBubble(true));

  return {
    camera: {
      radius: 11.0,
      yaw: 0.0,
      pitch: degToRad(12),
      fovDeg: 45.0,
      target: [0, 0, 0],
    },
    input: {
      keys: new Set(),
      isDragging: false,
      dragDistance: 0,
      lastMouseX: 0,
      lastMouseY: 0,
    },
    postMode: 0, // 0: Normal, 1: Laut Dalam, 2: Off / Pass-Through (PRD §4 S1)
    fishes,
    pellets: [],
    bubbles,
    pelletsEaten: 0,
    elapsedTime: 0,
    showHud: true,
    lastVP: null, // disimpan oleh main.js untuk ray-plane intersection klik mouse
  };
}

/** Menjatuhkan 1 pelet makanan di permukaan air (maks. 15 pelet aktif). */
export function spawnPellet(state, x, z) {
  if (state.pellets.length >= TANK_BOUNDS.maxPellets) {
    state.pellets.shift();
  }
  state.pellets.push({
    x: clamp(x, TANK_BOUNDS.minX, TANK_BOUNDS.maxX),
    y: TANK_BOUNDS.pelletSpawnY,
    z: clamp(z, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ),
    fallSpeed: 0.85,
    groundedTime: 0,
  });
}

/** Menjatuhkan 5 pelet makanan tersebar sekaligus (tombol Spasi — feeding frenzy). */
export function spawnFeedingFrenzy(state) {
  for (let i = 0; i < 5; i++) {
    spawnPellet(state, randRange(-2.6, 2.6), randRange(-1.2, 1.2));
  }
}

/**
 * Memperbarui simulasi pelet, kawanan ikan, dan gelembung berbasis delta time (dt).
 */
export function updateAquarium(state, dt) {
  state.elapsedTime += dt;

  // 1. Perbarui Pelet Makanan (turun hingga dasar pasir, auto-despawn setelah 8 detik)
  for (let i = state.pellets.length - 1; i >= 0; i--) {
    const p = state.pellets[i];
    if (p.y > TANK_BOUNDS.sandSurfaceY) {
      p.y = Math.max(TANK_BOUNDS.sandSurfaceY, p.y - p.fallSpeed * dt);
    } else {
      p.groundedTime += dt;
      if (p.groundedTime >= 8.0) {
        state.pellets.splice(i, 1);
      }
    }
  }

  // 2. Perbarui Ikan 3D (kejar pelet terdekat atau berenang menuju waypoint acak)
  for (const fish of state.fishes) {
    let targetPelletIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < state.pellets.length; i++) {
      const p = state.pellets[i];
      const d = Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z);
      if (d < bestDist) {
        bestDist = d;
        targetPelletIdx = i;
      }
    }

    const isChasing = targetPelletIdx !== -1;
    const goal = isChasing ? state.pellets[targetPelletIdx] : fish.target;
    const dx = goal.x - fish.x;
    const dy = goal.y - fish.y;
    const dz = goal.z - fish.z;
    const dist = Math.hypot(dx, dy, dz) || 0.001;

    // Arah yang diinginkan (moncong ikan menghadap +Z -> yaw = atan2(vx, vz))
    const desiredYaw = Math.atan2(dx, dz);
    const horizDist = Math.hypot(dx, dz) || 0.001;
    const desiredPitch = clamp(-Math.atan2(dy, horizDist), degToRad(-35), degToRad(35));

    const turnRate = Math.min(1.0, dt * (isChasing ? 5.5 : 2.8));
    fish.yaw = lerpAngle(fish.yaw, desiredYaw, turnRate);
    fish.pitch += (desiredPitch - fish.pitch) * turnRate;

    const speed = isChasing ? fish.baseSpeed * 1.35 : fish.baseSpeed * 0.72;
    const cosPitch = Math.cos(fish.pitch);
    const vx = Math.sin(fish.yaw) * cosPitch;
    const vy = -Math.sin(fish.pitch);
    const vz = Math.cos(fish.yaw) * cosPitch;

    fish.x = clamp(fish.x + vx * speed * dt, TANK_BOUNDS.minX, TANK_BOUNDS.maxX);
    fish.y = clamp(fish.y + vy * speed * dt, TANK_BOUNDS.minY, TANK_BOUNDS.maxY);
    fish.z = clamp(fish.z + vz * speed * dt, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ);

    // TODO [AYI - S5]:
    // 1. Tambahkan gaya pisah (separation) jika jarak antar dua ikan < 0.75 unit agar tidak bertumpuk.
    // 2. Tambahkan pencegahan tabrakan sederhana terhadap CORAL_ROCKS agar ikan tidak menembus karang.

    // Frekuensi kepakan ekor (lebih cepat saat mengejar pelet)
    fish.tailFreq = isChasing ? 12.0 : 7.0;
    fish.tailPhase += dt * fish.tailFreq;

    if (isChasing && dist < 0.5) {
      state.pellets.splice(targetPelletIdx, 1);
      state.pelletsEaten += 1;
    } else if (!isChasing && dist < 0.6) {
      fish.target = randomFishWaypoint();
    }
  }

  // 3. Perbarui Gelembung Udara (naik bergoyang dari aerator lalu respawn)
  for (const b of state.bubbles) {
    b.y += b.speed * dt;
    b.wobblePhase += dt * 3.0;
    b.x = b.baseX + Math.sin(b.wobblePhase) * 0.14;
    b.z = b.baseZ + Math.cos(b.wobblePhase * 0.8) * 0.12;
    if (b.y > TANK_BOUNDS.waterSurfaceY) {
      Object.assign(b, createBubble(false));
    }
  }
}
