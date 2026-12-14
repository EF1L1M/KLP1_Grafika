/**
 * ============================================================================
 * js/aquarium.js — State Akuarium & Simulasi Ikan, Pelet, Gelembung, Rumput Laut
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S5)
 * Kontrak API : (PRD Bagian 5.3)
 *   - createInitialState()
 *   - spawnPellet(state, x, z)
 *   - spawnFeedingFrenzy(state)
 *   - updateAquarium(state, dt)
 * ============================================================================
 */

import { degToRad } from "./mat4.js";

/** Volume aman gerak ikan & jatuh pelet di dalam tangki 10x6x6 (PRD §3.2). */
export const TANK_BOUNDS = {
  minX: -4.25,
  maxX: 4.25,
  minY: -2.32, // Cukup rendah agar ikan bisa menyambar pelet di dasar pasir (y = -2.65)
  maxY: 2.15,
  minZ: -2.25,
  maxZ: 2.25,
  sandSurfaceY: -2.65,
  pelletSpawnY: 2.5,
  waterSurfaceY: 2.72,
  maxPellets: 15,
};

/**
 * Tata letak dasar akuarium (single source of truth untuk renderer.js & avoidance):
 * Seluruh posisi dipisahkan bersih tanpa tumpang tindih satu sama lain.
 */
export const CORAL_ROCKS = [
  // Kiri-belakang: Batu aerator sumber gelembung
  { pos: [-3.55, -2.53, -1.55], scale: [0.88, 0.34, 0.78], tint: [0.62, 0.66, 0.72] },
  // Tengah-belakang: Gugusan batu karang 2 tingkat
  { pos: [-0.75, -2.35, -1.45], scale: [1.35, 0.70, 1.05], tint: [0.80, 0.76, 0.72] },
  { pos: [-0.45, -1.86, -1.55], scale: [0.72, 0.44, 0.66], tint: [0.88, 0.72, 0.66] },
  // Kanan-depan: Gugusan batu karang 2 tingkat
  { pos: [3.35, -2.38, 1.15], scale: [1.22, 0.64, 0.96], tint: [0.82, 0.75, 0.68] },
  { pos: [3.60, -1.94, 1.25], scale: [0.64, 0.42, 0.58], tint: [0.74, 0.84, 0.78] },
];

/** Dekorasi Peti Harta Karun Mini — berdiri bebas di pasir kiri-depan. */
export const TREASURE_CHEST = {
  pos: [-2.15, -2.47, 1.05],
  rotY: 0.45,
  boundsHalf: [0.55, 0.38, 0.38],
};

/** Dekorasi Lengkungan Karang Mini — berdiri bebas di pasir kanan-belakang. */
export const CORAL_ARCH = {
  center: [2.05, -2.7, -1.15],
  leftPillar: { pos: [1.22, -2.18, -1.15], scale: [0.46, 1.04, 0.62] },
  rightPillar: { pos: [2.88, -2.18, -1.15], scale: [0.46, 1.04, 0.62] },
  topBeam: { pos: [2.05, -1.55, -1.15], scale: [2.02, 0.34, 0.64] },
};

/** Semua rintangan dasar (dipakai untuk obstacle avoidance ikan & pendaratan pelet). */
const FLOOR_OBSTACLES = [
  ...CORAL_ROCKS.map((r) => ({ pos: r.pos, scale: r.scale })),
  { pos: TREASURE_CHEST.pos, scale: [1.0, 0.62, 0.65] },
  CORAL_ARCH.leftPillar,
  CORAL_ARCH.rightPillar,
  CORAL_ARCH.topBeam,
];

/** Daftar 6 rumpun rumput laut di tepian kosong (bebas overlap karang/peti). */
export const SEAWEED_CLUMPS = [
  { x: -4.25, z: -1.95, phase: 0.0, heightScale: 1.05 },
  { x: -4.15, z: 1.45, phase: 1.2, heightScale: 0.92 },
  { x: -2.35, z: -2.15, phase: 2.1, heightScale: 1.12 },
  { x: 0.45, z: -2.25, phase: 3.0, heightScale: 0.95 },
  { x: 4.15, z: -1.85, phase: 4.1, heightScale: 1.1 },
  { x: 4.25, z: 0.15, phase: 5.0, heightScale: 0.88 },
];

const FISH_PRESETS = [
  { name: "Clownfish", tint: [1.0, 0.48, 0.14], speed: 2.05, scale: 1.02 },
  { name: "Yellow Tang", tint: [0.98, 0.84, 0.18], speed: 1.88, scale: 0.96 },
  { name: "Blue Regal", tint: [0.22, 0.58, 0.98], speed: 2.22, scale: 1.08 },
  { name: "Coral Red", tint: [0.95, 0.28, 0.36], speed: 1.78, scale: 0.9 },
  { name: "Violet Dotty", tint: [0.72, 0.42, 0.95], speed: 2.12, scale: 0.94 },
  { name: "Teal Chromis", tint: [0.2, 0.86, 0.78], speed: 1.96, scale: 0.88 },
];

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Menghitung permukaan tertinggi (pasir atau puncak karang/peti) di bawah ketinggian refY.
 * Parameter refY memastikan balok atas lengkungan karang (CORAL_ARCH.topBeam) hanya menjadi
 * pijakan bagi objek di atasnya (mis. pelet jatuh), bukan menutup kolong bagi ikan di bawahnya.
 */
function getFloorHeightAt(x, z, refY = Infinity) {
  let floorY = TANK_BOUNDS.sandSurfaceY;
  for (const obs of FLOOR_OBSTACLES) {
    const hx = obs.scale[0] * 0.5 + 0.06;
    const hz = obs.scale[2] * 0.5 + 0.06;
    const bottomY = obs.pos[1] - obs.scale[1] * 0.5;
    if (
      refY >= bottomY - 0.02 &&
      Math.abs(x - obs.pos[0]) <= hx &&
      Math.abs(z - obs.pos[2]) <= hz
    ) {
      const topY = obs.pos[1] + obs.scale[1] * 0.5 + 0.06;
      if (topY > floorY) floorY = topY;
    }
  }
  return floorY;
}

function randomFishWaypoint() {
  const x = randRange(TANK_BOUNDS.minX + 0.45, TANK_BOUNDS.maxX - 0.45);
  const z = randRange(TANK_BOUNDS.minZ + 0.35, TANK_BOUNDS.maxZ - 0.35);
  const minSafeY = Math.max(-1.2, getFloorHeightAt(x, z) + 0.55);
  return {
    x,
    y: randRange(minSafeY, TANK_BOUNDS.maxY - 0.35),
    z,
  };
}

function createBubble(initialRandomY = false) {
  return {
    baseX: -3.55 + randRange(-0.22, 0.22),
    baseZ: -1.55 + randRange(-0.22, 0.22),
    x: -3.55,
    y: initialRandomY ? randRange(-2.25, TANK_BOUNDS.waterSurfaceY) : -2.28,
    z: -1.55,
    speed: randRange(0.75, 1.38),
    size: randRange(0.08, 0.14),
    wobblePhase: randRange(0, Math.PI * 2),
  };
}

/** Memunculkan 3 partikel gelembung mikro saat pelet masuk air atau dimakan ikan. */
function spawnSplash(state, x, y, z, count = 3) {
  for (let i = 0; i < count; i++) {
    if (state.splashes.length >= 28) state.splashes.shift();
    state.splashes.push({
      x: x + randRange(-0.12, 0.12),
      y: y + randRange(-0.05, 0.08),
      z: z + randRange(-0.12, 0.12),
      vx: randRange(-0.45, 0.45),
      vy: randRange(0.45, 1.05),
      vz: randRange(-0.45, 0.45),
      size: randRange(0.055, 0.095),
      life: randRange(0.45, 0.8),
      maxLife: 0.8,
    });
  }
}

/** Membuat state terpusat aplikasi (kamera orbit, mode FBO, ikan, pelet, gelembung). */
export function createInitialState() {
  const fishes = FISH_PRESETS.map((preset, idx) => {
    const angle = (idx / FISH_PRESETS.length) * Math.PI * 2;
    return {
      id: idx,
      name: preset.name,
      tint: preset.tint,
      baseSpeed: preset.speed,
      scale: preset.scale,
      x: Math.cos(angle) * 2.1,
      y: randRange(-0.4, 1.3),
      z: Math.sin(angle) * 1.1,
      yaw: angle + Math.PI * 0.5, // 0 = moncong menghadap +Z
      pitch: 0,
      tailPhase: idx * 1.1,
      tailFreq: 7.2,
      target: randomFishWaypoint(),
    };
  });

  const bubbles = Array.from({ length: 14 }, () => createBubble(true));

  return {
    camera: {
      radius: 11.0,
      targetRadius: 11.0,
      yaw: 0.0,
      pitch: degToRad(12),
      fovDeg: 45.0,
      target: [0, 0, 0],
    },
    input: {
      keys: new Set(),
      isPointerDown: false,
      isOrbitDragging: false,
      dragButton: 0,
      downX: 0,
      downY: 0,
      lastMouseX: 0,
      lastMouseY: 0,
    },
    postMode: 0, // 0: Normal, 1: Laut Dalam, 2: Off / Pass-Through
    fishes,
    pellets: [],
    bubbles,
    splashes: [],
    pelletsEaten: 0,
    elapsedTime: 0,
    chestBubbleTimer: 0,
    paused: false,
    showHud: true,
    lastVP: null,
  };
}

/** Menjatuhkan 1 pelet makanan di permukaan air (maks. 15 pelet aktif). */
export function spawnPellet(state, x, z) {
  if (state.pellets.length >= TANK_BOUNDS.maxPellets) {
    state.pellets.shift();
  }
  const px = clamp(x, TANK_BOUNDS.minX, TANK_BOUNDS.maxX);
  const pz = clamp(z, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ);
  state.pellets.push({
    x: px,
    y: TANK_BOUNDS.pelletSpawnY,
    z: pz,
    fallSpeed: randRange(0.75, 0.92),
    driftPhase: randRange(0, Math.PI * 2),
    groundedTime: 0,
  });
  spawnSplash(state, px, TANK_BOUNDS.pelletSpawnY + 0.12, pz, 3);
}

/** Menjatuhkan 5 pelet makanan tersebar sekaligus (tombol Spasi — feeding frenzy). */
export function spawnFeedingFrenzy(state) {
  for (let i = 0; i < 5; i++) {
    spawnPellet(state, randRange(-2.8, 2.8), randRange(-1.3, 1.3));
  }
}

/**
 * Memperbarui simulasi pelet, kawanan ikan (chase termasuk pelet di dasar pasir,
 * separation, coral avoidance, kepakan ekor dinamis), gelembung, & percikan mikro.
 */
export function updateAquarium(state, dt) {
  if (state.paused) return;

  state.elapsedTime += dt;

  // 1. Perbarui Pelet Makanan (berhenti di dasar pasir ATAU puncak karang/peti, despawn 8 detik)
  for (let i = state.pellets.length - 1; i >= 0; i--) {
    const p = state.pellets[i];
    const stopY = getFloorHeightAt(p.x, p.z, p.y);
    if (p.y > stopY + 0.005) {
      p.y = Math.max(stopY, p.y - p.fallSpeed * dt);
      p.driftPhase += dt * 2.4;
      p.x = clamp(
        p.x + Math.sin(p.driftPhase) * 0.1 * dt,
        TANK_BOUNDS.minX,
        TANK_BOUNDS.maxX
      );
    } else {
      p.y = stopY;
      p.groundedTime += dt;
      if (p.groundedTime >= 8.0) {
        state.pellets.splice(i, 1);
      }
    }
  }

  // 2. Perbarui Kawanan Ikan 3D
  const fishes = state.fishes;
  for (let fi = 0; fi < fishes.length; fi++) {
    const fish = fishes[fi];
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

    let steerX = goal.x - fish.x;
    let steerY = goal.y - fish.y;
    let steerZ = goal.z - fish.z;
    const goalDist = Math.hypot(steerX, steerY, steerZ) || 0.001;
    steerX /= goalDist;
    steerY /= goalDist;
    steerZ /= goalDist;

    // Gaya pisah antar-ikan (lebih ringan saat menyambar pelet agar tidak gagal makan)
    const sepStrength = isChasing && goalDist < 1.2 ? 0.55 : 1.55;
    for (let fj = 0; fj < fishes.length; fj++) {
      if (fi === fj) continue;
      const other = fishes[fj];
      const sx = fish.x - other.x;
      const sy = fish.y - other.y;
      const sz = fish.z - other.z;
      const sDist = Math.hypot(sx, sy, sz);
      if (sDist > 0.001 && sDist < 0.85) {
        const push = (0.85 - sDist) * sepStrength;
        steerX += (sx / sDist) * push;
        steerY += (sy / sDist) * push;
        steerZ += (sz / sDist) * push;
      }
    }

    // Obstacle avoidance berbasis kotak (AABB closest-point) terhadap karang, peti, & lengkungan
    // sehingga ikan tetap bisa berenang melintas melalui kolong kosong di bawah lengkungan karang.
    const avoidWeight = isChasing && goalDist < 1.1 ? 0.35 : 1.0;
    const avoidMargin = 0.30;
    for (const obs of FLOOR_OBSTACLES) {
      const hx = obs.scale[0] * 0.5;
      const hy = obs.scale[1] * 0.5;
      const hz = obs.scale[2] * 0.5;
      const cx = clamp(fish.x, obs.pos[0] - hx, obs.pos[0] + hx);
      const cy = clamp(fish.y, obs.pos[1] - hy, obs.pos[1] + hy);
      const cz = clamp(fish.z, obs.pos[2] - hz, obs.pos[2] + hz);
      const rx = fish.x - cx;
      const ry = fish.y - cy;
      const rz = fish.z - cz;
      const rDist = Math.hypot(rx, ry, rz);
      if (rDist < avoidMargin) {
        const avoid = ((avoidMargin - rDist) / avoidMargin) * 2.5 * avoidWeight;
        if (rDist > 0.001) {
          steerX += (rx / rDist) * avoid;
          steerY += (ry / rDist) * avoid;
          steerZ += (rz / rDist) * avoid;
        } else {
          steerY += 2.5 * avoidWeight;
        }
      }
    }

    // Arah moncong ikan di +Z -> yaw = atan2(vx, vz)
    const desiredYaw = Math.atan2(steerX, steerZ);
    const horizLen = Math.hypot(steerX, steerZ) || 0.001;
    const desiredPitch = clamp(
      -Math.atan2(steerY, horizLen),
      degToRad(-42),
      degToRad(42)
    );

    const turnRate = Math.min(1.0, dt * (isChasing ? 6.5 : 2.9));
    fish.yaw = lerpAngle(fish.yaw, desiredYaw, turnRate);
    fish.pitch += (desiredPitch - fish.pitch) * turnRate;

    const speed = isChasing ? fish.baseSpeed * 1.42 : fish.baseSpeed * 0.74;
    const cosPitch = Math.cos(fish.pitch);
    const vx = Math.sin(fish.yaw) * cosPitch;
    const vy = -Math.sin(fish.pitch);
    const vz = Math.cos(fish.yaw) * cosPitch;

    fish.x = clamp(fish.x + vx * speed * dt, TANK_BOUNDS.minX, TANK_BOUNDS.maxX);
    fish.z = clamp(fish.z + vz * speed * dt, TANK_BOUNDS.minZ, TANK_BOUNDS.maxZ);
    // Jaga perut ikan selalu di atas dasar pasir / puncak karang tepat di bawahnya
    const localMinY = Math.max(
      TANK_BOUNDS.minY,
      getFloorHeightAt(fish.x, fish.z, fish.y) + 0.24
    );
    fish.y = clamp(fish.y + vy * speed * dt, localMinY, TANK_BOUNDS.maxY);

    // Frekuensi kepakan ekor dinamis
    const targetFreq = isChasing ? 14.0 : 7.0;
    fish.tailFreq += (targetFreq - fish.tailFreq) * Math.min(1.0, dt * 6.0);
    fish.tailPhase += dt * fish.tailFreq;

    // Cek jarak makan dari posisi MONCONG ikan (+0.34 unit di depan pusat badan)
    if (isChasing) {
      const p = state.pellets[targetPelletIdx];
      const mouthX = fish.x + vx * 0.34 * fish.scale;
      const mouthY = fish.y + vy * 0.34 * fish.scale;
      const mouthZ = fish.z + vz * 0.34 * fish.scale;
      const mouthDist = Math.hypot(p.x - mouthX, p.y - mouthY, p.z - mouthZ);
      const bodyDist = Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z);

      if (mouthDist < 0.56 || bodyDist < 0.62) {
        spawnSplash(state, p.x, p.y + 0.08, p.z, 3);
        state.pellets.splice(targetPelletIdx, 1);
        state.pelletsEaten += 1;
      }
    } else if (goalDist < 0.65) {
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

  // 3b. Gelembung kecil sesekali keluar saat tutup peti harta karun terbuka perlahan
  const chestBreath = Math.pow(Math.max(0, Math.sin(state.elapsedTime * 0.65)), 3.0);
  state.chestBubbleTimer += dt;
  if (chestBreath > 0.35 && state.chestBubbleTimer >= 0.48) {
    state.chestBubbleTimer = 0;
    if (state.splashes.length >= 32) state.splashes.shift();
    state.splashes.push({
      x: TREASURE_CHEST.pos[0] + randRange(-0.18, 0.18),
      y: -2.22,
      z: TREASURE_CHEST.pos[2] + randRange(-0.12, 0.12),
      vx: randRange(-0.08, 0.08),
      vy: randRange(0.75, 1.1),
      vz: randRange(-0.08, 0.08),
      size: randRange(0.065, 0.1),
      life: 1.9,
      maxLife: 1.9,
    });
  }

  // 4. Perbarui Partikel Percikan Mikro & Gelembung Peti
  for (let i = state.splashes.length - 1; i >= 0; i--) {
    const sp = state.splashes[i];
    sp.life -= dt;
    if (sp.life <= 0) {
      state.splashes.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * dt;
    sp.y = Math.min(TANK_BOUNDS.waterSurfaceY, sp.y + sp.vy * dt);
    sp.z += sp.vz * dt;
    sp.vx *= 0.94;
    sp.vz *= 0.94;
  }
}
