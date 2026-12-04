/**
 * ============================================================================
 * js/scene.js — Inventaris Objek Galeri 3D & Fungsi Render Tunggal (Pass 1 & 2)
 * ============================================================================
 * PIC         : Zaky (Peran B — Syarat Wajib S4 & Orkestrasi Adegan)
 * Kontrak API : (PRD Bagian 5.3)
 *   - renderSceneObjects(gl, sceneProg, cubeGeom, vpMatrix, textures, state, options)
 *   - renderMonitorScreen(gl, cctvProg, quadGeom, vpMatrix, cctvTexture, state)
 *   - getNearbyExhibit(state) -> { title, artist, subtitle } | null
 * Geometri    : 100% primitif kubus & quad prosedural sesuai PRD Bagian 2.
 * ============================================================================
 */

import { mat4 } from "./mat4.js";

const HALF_PI = Math.PI / 2;

/** Helper membuat 1 bangku museum minimalis (bantalan + rangka kayu + 4 kaki + palang). */
function buildMuseumBench(cx, cz) {
  return [
    // Bantalan duduk gelap elegan
    {
      name: "Bantalan Bangku Museum",
      position: [cx, 0.45, cz],
      scale: [1.85, 0.1, 0.64],
      textureKey: null,
      tint: [0.22, 0.25, 0.31],
    },
    // Rangka kayu bawah dudukan
    {
      name: "Rangka Bangku Museum",
      position: [cx, 0.365, cz],
      scale: [1.74, 0.065, 0.56],
      textureKey: null,
      tint: [0.34, 0.25, 0.18],
    },
    // Palang penghubung bawah
    {
      name: "Palang Bangku Museum",
      position: [cx, 0.16, cz],
      scale: [1.56, 0.045, 0.05],
      textureKey: null,
      tint: [0.16, 0.18, 0.22],
    },
    // 4 kaki logam gelap (offset y=0.172 agar tidak coplanar dengan lantai y=0)
    ...[-0.78, 0.78].flatMap((ox) =>
      [-0.22, 0.22].map((oz) => ({
        name: "Kaki Bangku Museum",
        position: [cx + ox, 0.172, cz + oz],
        scale: [0.065, 0.335, 0.065],
        textureKey: null,
        tint: [0.16, 0.18, 0.22],
      }))
    ),
  ];
}

/**
 * Daftar objek statis ruang galeri sesuai tabel inventaris PRD Bagian 3.2
 * ditambah detail arsitektur (plint, lampu plafon, tiang pembatas museum,
 * lampu sorot, 2 bangku museum, dan pintu masuk dekoratif di dinding selatan).
 */
const STATIC_OBJECTS = [
  // --- Struktur Ruangan (12 x 5 x 14, pusat lantai di 0,0,0) ---
  {
    name: "Lantai",
    position: [0, -0.05, 0],
    scale: [12, 0.1, 14],
    textureKey: "lantai",
    uvScale: [6, 7],
    tint: [1.0, 1.0, 1.0],
  },
  {
    name: "Langit-langit",
    position: [0, 5.05, 0],
    scale: [12, 0.1, 14],
    textureKey: null,
    tint: [0.9, 0.91, 0.92], // #E5E7EB
  },
  {
    name: "Dinding Utara",
    position: [0, 2.5, -7.0],
    scale: [12.2, 5.0, 0.2],
    textureKey: "dinding",
    uvScale: [4, 2],
    tint: [0.99, 0.99, 0.99],
  },
  {
    name: "Dinding Selatan",
    position: [0, 2.5, 7.0],
    scale: [12.2, 5.0, 0.2],
    textureKey: "dinding",
    uvScale: [4, 2],
    tint: [0.96, 0.96, 0.96],
  },
  {
    name: "Dinding Barat",
    position: [-6.0, 2.5, 0],
    scale: [0.2, 5.0, 14.0],
    textureKey: "dinding",
    uvScale: [4, 2],
    tint: [0.94, 0.94, 0.95],
  },
  {
    name: "Dinding Timur",
    position: [6.0, 2.5, 0],
    scale: [0.2, 5.0, 14.0],
    textureKey: "dinding",
    uvScale: [4, 2],
    tint: [0.94, 0.94, 0.95],
  },

  // --- Plint Dinding (Baseboard) bebas z-fighting terhadap lantai & dinding ---
  {
    name: "Plint Utara",
    position: [0, 0.082, -6.87],
    scale: [11.74, 0.16, 0.05],
    textureKey: null,
    tint: [0.22, 0.24, 0.28],
  },
  {
    name: "Plint Selatan Kiri",
    position: [-3.75, 0.082, 6.87],
    scale: [4.25, 0.16, 0.05],
    textureKey: null,
    tint: [0.22, 0.24, 0.28],
  },
  {
    name: "Plint Selatan Kanan",
    position: [3.75, 0.082, 6.87],
    scale: [4.25, 0.16, 0.05],
    textureKey: null,
    tint: [0.22, 0.24, 0.28],
  },
  {
    name: "Plint Barat",
    position: [-5.87, 0.082, 0],
    scale: [0.05, 0.16, 13.74],
    textureKey: null,
    tint: [0.22, 0.24, 0.28],
  },
  {
    name: "Plint Timur",
    position: [5.87, 0.082, 0],
    scale: [0.05, 0.16, 13.74],
    textureKey: null,
    tint: [0.22, 0.24, 0.28],
  },

  // --- Pintu Masuk Galeri Dekoratif di Dinding Selatan (z = +6.88) ---
  {
    name: "Kusen Atas Pintu",
    position: [0, 3.08, 6.85],
    scale: [3.3, 0.2, 0.1],
    textureKey: null,
    tint: [0.18, 0.14, 0.11],
  },
  {
    name: "Kusen Kiri Pintu",
    position: [-1.55, 1.5, 6.85],
    scale: [0.2, 2.98, 0.1],
    textureKey: null,
    tint: [0.18, 0.14, 0.11],
  },
  {
    name: "Kusen Kanan Pintu",
    position: [1.55, 1.5, 6.85],
    scale: [0.2, 2.98, 0.1],
    textureKey: null,
    tint: [0.18, 0.14, 0.11],
  },
  {
    name: "Daun Pintu Kiri",
    position: [-0.73, 1.5, 6.875],
    scale: [1.4, 2.96, 0.04],
    textureKey: null,
    tint: [0.28, 0.22, 0.17],
  },
  {
    name: "Daun Pintu Kanan",
    position: [0.73, 1.5, 6.875],
    scale: [1.4, 2.96, 0.04],
    textureKey: null,
    tint: [0.28, 0.22, 0.17],
  },
  {
    name: "Panel Kaca Pintu Kiri",
    position: [-0.73, 1.85, 6.845],
    scale: [0.92, 1.65, 0.02],
    textureKey: null,
    tint: [0.16, 0.22, 0.28],
  },
  {
    name: "Panel Kaca Pintu Kanan",
    position: [0.73, 1.85, 6.845],
    scale: [0.92, 1.65, 0.02],
    textureKey: null,
    tint: [0.16, 0.22, 0.28],
  },
  {
    name: "Gagang Pintu Kiri",
    position: [-0.14, 1.38, 6.81],
    scale: [0.05, 0.48, 0.05],
    textureKey: null,
    tint: [0.82, 0.72, 0.42],
  },
  {
    name: "Gagang Pintu Kanan",
    position: [0.14, 1.38, 6.81],
    scale: [0.05, 0.48, 0.05],
    textureKey: null,
    tint: [0.82, 0.72, 0.42],
  },
  {
    name: "Plang Header Pintu Galeri",
    position: [0, 3.42, 6.86],
    scale: [2.4, 0.28, 0.05],
    textureKey: null,
    tint: [0.12, 0.15, 0.2],
  },

  // --- 3 Panel Lampu Galeri di Langit-Langit (panel emisif bercahaya terang) ---
  ...[-3.6, 0.0, 3.6].flatMap((lz) => [
    {
      name: "Bingkai Lampu Plafon",
      position: [0, 4.962, lz],
      scale: [5.2, 0.06, 0.72],
      textureKey: null,
      tint: [0.25, 0.28, 0.33],
    },
    {
      name: "Panel Lampu Plafon",
      position: [0, 4.922, lz],
      scale: [4.95, 0.016, 0.52],
      textureKey: null,
      tint: [1.0, 0.99, 0.95],
      emissive: 1.0,
    },
  ]),

  // --- Lampu Sorot Dinding (Track Spotlights) di Plafon ---
  {
    name: "Rel Sorot Barat",
    position: [-4.45, 4.96, 0.25],
    scale: [0.08, 0.06, 7.6],
    textureKey: null,
    tint: [0.16, 0.18, 0.22],
  },
  {
    name: "Rel Sorot Timur",
    position: [4.45, 4.96, 0.25],
    scale: [0.08, 0.06, 7.6],
    textureKey: null,
    tint: [0.16, 0.18, 0.22],
  },
  {
    name: "Sorot Lukisan 1",
    position: [-1.5, 4.82, -5.45],
    rotation: [0.55, 0, 0],
    scale: [0.14, 0.14, 0.28],
    textureKey: null,
    tint: [0.18, 0.2, 0.24],
  },
  {
    name: "Sorot Lukisan 2",
    position: [-4.45, 4.82, -2.0],
    rotation: [0.55, HALF_PI, 0],
    scale: [0.14, 0.14, 0.28],
    textureKey: null,
    tint: [0.18, 0.2, 0.24],
  },
  {
    name: "Sorot Lukisan 3",
    position: [4.45, 4.82, -2.0],
    rotation: [0.55, -HALF_PI, 0],
    scale: [0.14, 0.14, 0.28],
    textureKey: null,
    tint: [0.18, 0.2, 0.24],
  },
  {
    name: "Sorot Lukisan 4",
    position: [-4.45, 4.82, 2.5],
    rotation: [0.55, HALF_PI, 0],
    scale: [0.14, 0.14, 0.28],
    textureKey: null,
    tint: [0.18, 0.2, 0.24],
  },
  {
    name: "Sorot Lukisan 5",
    position: [4.45, 4.82, 2.5],
    rotation: [0.55, -HALF_PI, 0],
    scale: [0.14, 0.14, 0.28],
    textureKey: null,
    tint: [0.18, 0.2, 0.24],
  },

  // --- Pedestal Patung Bertingkat (tanpa permukaan coplanar) ---
  {
    name: "Alas Bawah Pedestal",
    position: [0, 0.072, 0],
    scale: [1.76, 0.14, 1.76],
    textureKey: null,
    tint: [0.16, 0.18, 0.22],
  },
  {
    name: "Pedestal Patung",
    position: [0, 0.674, 0],
    scale: [1.4, 1.06, 1.4],
    textureKey: "dinding",
    uvScale: [1, 1],
    tint: [0.3, 0.33, 0.38],
  },
  {
    name: "Penutup Atas Pedestal",
    position: [0, 1.246, 0],
    scale: [1.54, 0.08, 1.54],
    textureKey: null,
    tint: [0.18, 0.2, 0.25],
  },

  // --- 4 Tiang Pembatas Museum (Stanchions) & Tali Pembatas Marun ---
  ...[-1.04, 1.04].flatMap((sx) =>
    [-1.04, 1.04].flatMap((sz) => [
      {
        name: "Alas Tiang Stanchion",
        position: [sx, 0.022, sz],
        scale: [0.18, 0.04, 0.18],
        textureKey: null,
        tint: [0.22, 0.24, 0.28],
      },
      {
        name: "Tiang Stanchion",
        position: [sx, 0.42, sz],
        scale: [0.055, 0.76, 0.055],
        textureKey: null,
        tint: [0.76, 0.66, 0.38],
      },
      {
        name: "Puncak Tiang Stanchion",
        position: [sx, 0.83, sz],
        scale: [0.09, 0.07, 0.09],
        textureKey: null,
        tint: [0.88, 0.76, 0.42],
      },
    ])
  ),
  {
    name: "Palang Pembatas Utara",
    position: [0, 0.71, -1.04],
    scale: [2.02, 0.04, 0.04],
    textureKey: null,
    tint: [0.64, 0.14, 0.18],
  },
  {
    name: "Palang Pembatas Selatan",
    position: [0, 0.71, 1.04],
    scale: [2.02, 0.04, 0.04],
    textureKey: null,
    tint: [0.64, 0.14, 0.18],
  },
  {
    name: "Palang Pembatas Barat",
    position: [-1.04, 0.71, 0],
    scale: [0.04, 0.04, 2.02],
    textureKey: null,
    tint: [0.64, 0.14, 0.18],
  },
  {
    name: "Palang Pembatas Timur",
    position: [1.04, 0.71, 0],
    scale: [0.04, 0.04, 2.02],
    textureKey: null,
    tint: [0.64, 0.14, 0.18],
  },

  // --- 2 Bangku Museum Minimalis di Sisi Selatan-Barat & Selatan-Timur ---
  ...buildMuseumBench(-3.3, 4.6),
  ...buildMuseumBench(3.3, 4.6),

  // --- Bingkai Monitor CCTV (Dinding Utara, x = +3.0) ---
  {
    name: "Bingkai Monitor CCTV",
    position: [3.0, 2.2, -6.85],
    scale: [2.84, 1.84, 0.1],
    textureKey: null,
    tint: [0.09, 0.11, 0.15],
  },
  {
    name: "Strip Bawah Monitor CCTV",
    position: [3.0, 1.245, -6.82],
    scale: [2.84, 0.08, 0.12],
    textureKey: null,
    tint: [0.16, 0.19, 0.24],
  },
];

/**
 * Definisi 2 Unit Fisik Kamera CCTV di Plafon.
 * Berputar sinkron dengan state.cctvPanAngle dan dilewati saat aktif di Pass 1.
 */
const CCTV_CAMERA_UNITS = [
  {
    index: 0,
    bracketPos: [-5.65, 4.65, -6.65],
    bodyPos: [-5.5, 4.3, -6.5],
    basePitch: 0.32,
    baseYaw: 0.702,
  },
  {
    index: 1,
    bracketPos: [5.65, 4.65, 6.65],
    bodyPos: [5.5, 4.3, 6.5],
    basePitch: 0.32,
    baseYaw: -2.439,
  },
];

/**
 * Definisi 5 Lukisan Karya Tim (PRD Bagian 3.1 & 3.2).
 */
export const PAINTINGS = [
  {
    id: "karya1",
    title: "Senja Phinisi Makassar",
    artist: "Karya Lafuan (Peran A — S1 & S3)",
    subtitle: "Lukisan 1 • Dinding Utara • Tekstur lokal CLAMP_TO_EDGE + Mipmap",
    pos: [-1.5, 2.1, -6.86],
    normal: [0, 0, 1],
    rotY: 0,
    textureKey: "karya1",
    frameSize: [2.42, 1.72, 0.06],
    canvasSize: [2.2, 1.5, 0.03],
  },
  {
    id: "karya2",
    title: "Harmoni Geometri Bauhaus",
    artist: "Karya Zaky (Peran B — S4 FBO)",
    subtitle: "Lukisan 2 • Dinding Barat • Komposisi abstrak modern 3:2",
    pos: [-5.86, 2.1, -2.0],
    normal: [1, 0, 0],
    rotY: HALF_PI,
    textureKey: "karya2",
    frameSize: [2.42, 1.72, 0.06],
    canvasSize: [2.2, 1.5, 0.03],
  },
  {
    id: "karya3",
    title: "Studi Cahaya & Lengkungan",
    artist: "Karya Ayi (Peran C — S2 & S5)",
    subtitle: "Lukisan 3 • Dinding Timur • Arsitektur minimalis kontemporer",
    pos: [5.86, 2.1, -2.0],
    normal: [-1, 0, 0],
    rotY: -HALF_PI,
    textureKey: "karya3",
    frameSize: [2.42, 1.72, 0.06],
    canvasSize: [2.2, 1.5, 0.03],
  },
  {
    id: "karya4",
    title: "Paviliun Kampus Tropis Unhas",
    artist: "Kolaborasi Tim KLP 1",
    subtitle: "Lukisan 4 • Dinding Barat • Ilustrasi arsitektur kampus tropis",
    pos: [-5.86, 2.1, 2.5],
    normal: [1, 0, 0],
    rotY: HALF_PI,
    textureKey: "karya4",
    frameSize: [2.42, 1.72, 0.06],
    canvasSize: [2.2, 1.5, 0.03],
  },
  {
    id: "karya5",
    title: "Faset Kinetik Op-Art",
    artist: "Motif Geometri Tim KLP 1",
    subtitle: "Lukisan 5 • Dinding Timur • Format persegi 1:1 selaras Patung Kinetik",
    pos: [5.86, 2.1, 2.5],
    normal: [-1, 0, 0],
    rotY: -HALF_PI,
    textureKey: "karya5",
    frameSize: [1.84, 1.84, 0.06],
    canvasSize: [1.62, 1.62, 0.03],
  },
];

/** Daftar seluruh titik pamer (5 Lukisan + Patung Kinetik + Monitor CCTV) untuk proximity caption. */
export const GALLERY_EXHIBITS = [
  ...PAINTINGS.map((p) => ({
    title: p.title,
    artist: p.artist,
    subtitle: p.subtitle,
    position: p.pos,
    maxDist: 3.6,
  })),
  {
    title: "Patung Kinetik Orbital",
    artist: "Instalasi Tengah Galeri (Tekan Spasi untuk ubah kecepatan)",
    subtitle: "2 kubus bersarang + 2 kubus satelit mengorbit memakai matriks Model hierarkis",
    position: [0.0, 2.1, 0.0],
    maxDist: 3.1,
  },
  {
    title: "Monitor Live CCTV (Framebuffer S4)",
    artist: "Tekan 1–4 Filter • C Ganti Sudut • P Toggle Auto-Pan",
    subtitle: "Render-to-Texture 2-Pass: Pass 1 FBO off-screen → Pass 2 layar monitor + avatar Anda",
    position: [3.0, 2.2, -6.79],
    maxDist: 4.1,
  },
];

/**
 * Mengembalikan info karya/instalasi terdekat yang sedang dilihat pengunjung,
 * atau null jika pengunjung tidak sedang menghadap objek pamer mana pun.
 */
export function getNearbyExhibit(state) {
  const { x, z, yaw } = state.camera;
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);

  let best = null;
  let bestScore = -Infinity;

  for (const ex of GALLERY_EXHIBITS) {
    const dx = ex.position[0] - x;
    const dz = ex.position[2] - z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25 || dist > ex.maxDist) continue;

    const alignment = (dx * fwdX + dz * fwdZ) / dist;
    if (alignment < 0.65) continue;

    const score = alignment * 2.0 - dist / ex.maxDist;
    if (score > bestScore) {
      bestScore = score;
      best = ex;
    }
  }

  return best;
}

/** Helper menggambar satu kubus memakai matriks Model yang sudah disusun. */
function drawCubeWithMatrix(gl, sceneProg, vpMatrix, modelMatrix, textures, {
  textureKey = null,
  uvScale = [1, 1],
  tint = [1, 1, 1],
  emissive = 0.0,
}) {
  const mvp = mat4.multiply(vpMatrix, modelMatrix);
  gl.uniformMatrix4fv(sceneProg.uniforms.u_mvp, false, mvp);
  if (sceneProg.uniforms.u_model) {
    gl.uniformMatrix4fv(sceneProg.uniforms.u_model, false, modelMatrix);
  }
  gl.uniform2f(sceneProg.uniforms.u_uvScale, uvScale[0], uvScale[1]);
  gl.uniform3f(sceneProg.uniforms.u_tintColor, tint[0], tint[1], tint[2]);
  if (sceneProg.uniforms.u_emissive) {
    gl.uniform1f(sceneProg.uniforms.u_emissive, emissive);
  }

  const tex = textureKey && textures ? textures[textureKey] : null;
  if (tex) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(sceneProg.uniforms.u_texture, 0);
    gl.uniform1i(sceneProg.uniforms.u_useTexture, 1);
  } else {
    gl.uniform1i(sceneProg.uniforms.u_useTexture, 0);
  }

  gl.drawArrays(gl.TRIANGLES, 0, 36);
}

/** Helper menggambar satu kubus memakai sceneProgram. */
function drawCubeObject(gl, sceneProg, vpMatrix, textures, desc) {
  const M = mat4.composeModel({
    position: desc.position,
    rotation: desc.rotation || [0, 0, 0],
    scale: desc.scale,
  });
  drawCubeWithMatrix(gl, sceneProg, vpMatrix, M, textures, desc);
}

/**
 * Merender Patung Kinetik Orbital (2 kubus bersarang + 2 kubus satelit mengorbit miring).
 */
function renderKineticSculpture(gl, sceneProg, vpMatrix, textures, state) {
  const angle = state.sculptureAngle;

  // Kubus Utama
  drawCubeObject(gl, sceneProg, vpMatrix, textures, {
    position: [0, 2.02, 0],
    rotation: [angle * 0.35, angle, 0],
    scale: [0.9, 0.9, 0.9],
    textureKey: "karya5",
    uvScale: [1, 1],
    tint: [1.0, 0.98, 0.95],
  });

  // Kubus Mahkota berputar berlawanan
  drawCubeObject(gl, sceneProg, vpMatrix, textures, {
    position: [0, 2.92, 0],
    rotation: [-angle * 0.5, -angle * 1.6, 0],
    scale: [0.45, 0.45, 0.45],
    textureKey: "karya5",
    uvScale: [1, 1],
    tint: [0.45, 0.92, 1.0],
  });

  // 2 Kubus Satelit mengorbit miring mengelilingi pusat patung (hierarkis)
  const sculptureCenterM = mat4.translation(0, 2.15, 0);
  const satellites = [
    { tiltZ: 0.42, orbitYaw: angle * 1.35, radius: 0.96, tint: [0.95, 0.78, 0.34] },
    { tiltZ: -0.42, orbitYaw: -angle * 1.15 + Math.PI, radius: 0.96, tint: [0.28, 0.85, 0.95] },
  ];

  for (const sat of satellites) {
    const planeM = mat4.multiply(
      sculptureCenterM,
      mat4.multiply(mat4.rotationZ(sat.tiltZ), mat4.rotationY(sat.orbitYaw))
    );
    const satLocalM = mat4.composeModel({
      position: [sat.radius, 0, 0],
      rotation: [angle * 1.8, angle * 2.2, 0],
      scale: [0.21, 0.21, 0.21],
    });
    const satWorldM = mat4.multiply(planeM, satLocalM);
    drawCubeWithMatrix(gl, sceneProg, vpMatrix, satWorldM, textures, {
      textureKey: "karya5",
      tint: sat.tint,
    });
  }
}

const DEFAULT_AVATAR_PALETTE = {
  jacket: [0.98, 0.42, 0.12],
  sleeve: [0.92, 0.36, 0.1],
  pants: [0.16, 0.25, 0.42],
};

/**
 * Merender satu karakter Avatar Pengunjung secara hierarkis (M_world = M_parent * M_local).
 * Dipakai ulang untuk:
 *  - Pengunjung lokal (hanya di Pass 1 CCTV)
 *  - Pemain multiplayer lain & pengunjung NPC (di Pass 1 CCTV maupun Pass 2 Utama)
 */
function renderAnimatedAvatar(gl, sceneProg, vpMatrix, textures, actor, elapsedTime) {
  const { x, z, yaw, pitch = 0, walkPhase = 0, walkBlend = 0, speedRatio = 0 } = actor;
  const palette = actor.palette || DEFAULT_AVATAR_PALETTE;
  const t = elapsedTime;

  const strideSin = Math.sin(walkPhase);
  const walkBob = Math.abs(strideSin) * 0.055 * walkBlend;
  const idleBreath = Math.sin(t * 2.4 + (x + z) * 0.5) * 0.014 * (1.0 - walkBlend);
  const torsoTwistY = strideSin * 0.09 * walkBlend;
  const torsoLeanX = 0.075 * speedRatio * walkBlend;

  const legSwing = strideSin * (0.52 + 0.14 * speedRatio) * walkBlend;
  const armSwing = -strideSin * (0.48 + 0.14 * speedRatio) * walkBlend;
  const idleArmSway = Math.sin(t * 1.9 + x) * 0.045 * (1.0 - walkBlend);

  const drawPart = (
    parentM,
    { pos = [0, 0, 0], rot = [0, 0, 0], scale, tint, emissive = 0.0 }
  ) => {
    const localM = mat4.composeModel({ position: pos, rotation: rot, scale });
    const worldM = mat4.multiply(parentM, localM);
    drawCubeWithMatrix(gl, sceneProg, vpMatrix, worldM, textures, {
      tint,
      emissive,
    });
  };

  const groundRootM = mat4.multiply(
    mat4.translation(x, 0.0, z),
    mat4.rotationY(yaw)
  );

  // 1. Bayangan kontak lembut di lantai
  const shadowScale = 0.72 + 0.08 * walkBlend;
  drawPart(groundRootM, {
    pos: [0, 0.008, 0],
    scale: [shadowScale, 0.012, shadowScale * 0.85],
    tint: [0.18, 0.2, 0.24],
  });

  // 2. Kaki Kiri & Kanan (berengsel di pinggul + sneaker)
  const hipM = mat4.multiply(
    groundRootM,
    mat4.translation(0, 0.78 + walkBob + idleBreath, 0)
  );

  const drawLeg = (sideX, swingRad) => {
    const hipJointM = mat4.multiply(
      hipM,
      mat4.multiply(mat4.translation(sideX, 0, 0), mat4.rotationX(swingRad))
    );
    drawPart(hipJointM, {
      pos: [0, -0.34, 0],
      scale: [0.19, 0.66, 0.21],
      tint: palette.pants,
    });
    drawPart(hipJointM, {
      pos: [0, -0.71, -0.045],
      scale: [0.2, 0.11, 0.3],
      tint: [0.92, 0.93, 0.95],
    });
    drawPart(hipJointM, {
      pos: [0, -0.765, -0.045],
      scale: [0.21, 0.03, 0.31],
      tint: [0.15, 0.16, 0.2],
    });
  };
  drawLeg(-0.14, legSwing);
  drawLeg(0.14, -legSwing);

  // 3. Torso (jaket berwarna unik per pemain + kerah depan + ransel punggung)
  const torsoM = mat4.multiply(
    hipM,
    mat4.composeModel({
      position: [0, 0.36, 0],
      rotation: [torsoLeanX, torsoTwistY, 0],
      scale: [1, 1, 1],
    })
  );

  drawPart(torsoM, {
    pos: [0, 0, 0],
    scale: [0.52, 0.68, 0.3],
    tint: palette.jacket,
  });
  drawPart(torsoM, {
    pos: [0, 0.04, -0.155],
    scale: [0.16, 0.56, 0.02],
    tint: [0.96, 0.97, 0.98],
  });
  drawPart(torsoM, {
    pos: [0, 0.02, 0.2],
    scale: [0.38, 0.48, 0.15],
    tint: [0.18, 0.22, 0.29],
  });
  drawPart(torsoM, {
    pos: [0, -0.08, 0.28],
    scale: [0.28, 0.18, 0.03],
    tint: [0.28, 0.35, 0.45],
  });

  // 4. Lengan Kiri & Kanan (berengsel di bahu + tangan)
  const drawArm = (sideX, swingRad) => {
    const shoulderM = mat4.multiply(
      torsoM,
      mat4.multiply(
        mat4.translation(sideX, 0.26, 0),
        mat4.composeModel({
          rotation: [swingRad, 0, sideX > 0 ? 0.07 : -0.07],
        })
      )
    );
    drawPart(shoulderM, {
      pos: [0, -0.24, 0],
      scale: [0.15, 0.5, 0.16],
      tint: palette.sleeve,
    });
    drawPart(shoulderM, {
      pos: [0, -0.53, 0],
      scale: [0.13, 0.13, 0.13],
      tint: [0.97, 0.78, 0.6],
    });
  };
  drawArm(-0.34, armSwing + idleArmSway);
  drawArm(0.34, -armSwing - idleArmSway);

  // 5. Leher & Kepala Berartikulasi (mengangguk sesuai pitch!)
  drawPart(torsoM, {
    pos: [0, 0.39, 0],
    scale: [0.14, 0.1, 0.14],
    tint: [0.94, 0.74, 0.56],
  });

  const headNod = pitch * 0.75 + Math.sin(t * 1.6 + z) * 0.025 * (1.0 - walkBlend);
  const headM = mat4.multiply(
    torsoM,
    mat4.multiply(mat4.translation(0, 0.45, 0), mat4.rotationX(headNod))
  );

  drawPart(headM, {
    pos: [0, 0.16, 0],
    scale: [0.34, 0.34, 0.34],
    tint: [0.98, 0.8, 0.62],
  });
  drawPart(headM, {
    pos: [0, 0.32, 0.02],
    scale: [0.36, 0.1, 0.37],
    tint: [0.12, 0.11, 0.12],
  });
  drawPart(headM, {
    pos: [0, 0.19, 0.15],
    scale: [0.35, 0.24, 0.08],
    tint: [0.12, 0.11, 0.12],
  });
  drawPart(headM, {
    pos: [0, 0.18, -0.17],
    scale: [0.29, 0.095, 0.05],
    tint: [0.09, 0.14, 0.24],
  });
  drawPart(headM, {
    pos: [-0.075, 0.18, -0.196],
    scale: [0.09, 0.055, 0.015],
    tint: [0.35, 0.86, 1.0],
    emissive: 1.0,
  });
  drawPart(headM, {
    pos: [0.075, 0.18, -0.196],
    scale: [0.09, 0.055, 0.015],
    tint: [0.35, 0.86, 1.0],
    emissive: 1.0,
  });
}

/**
 * Merender seluruh objek galeri 3D menggunakan sceneProgram.
 * Dipakai ulang di Pass 1 (FBO CCTV) dan Pass 2 (Canvas Utama).
 */
export function renderSceneObjects(
  gl,
  sceneProg,
  cubeGeom,
  vpMatrix,
  textures,
  state,
  options = {}
) {
  const { includeAvatar = false, skipCctvCameraIndex = -1 } = options;

  gl.useProgram(sceneProg.program);
  gl.bindVertexArray(cubeGeom.vao);

  // 1. Objek statis ruangan, pintu selatan, plint, lampu plafon, pedestal, stanchion, & bangku
  for (const obj of STATIC_OBJECTS) {
    drawCubeObject(gl, sceneProg, vpMatrix, textures, obj);
  }

  // 2. Unit fisik Kamera CCTV di plafon (berputar sinkron dengan Auto-Pan!)
  const ledPulse = Math.floor(state.elapsedTime * 2.0) % 2 === 0;
  for (const unit of CCTV_CAMERA_UNITS) {
    if (unit.index === skipCctvCameraIndex) continue;

    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: unit.bracketPos,
      scale: [0.1, 0.6, 0.1],
      textureKey: null,
      tint: [0.15, 0.17, 0.2],
    });

    const isActiveCam = state.cctvCameraIndex === unit.index;
    const panOffset = isActiveCam ? state.cctvPanAngle || 0 : 0;
    const camRootM = mat4.composeModel({
      position: unit.bodyPos,
      rotation: [unit.basePitch, unit.baseYaw + panOffset, 0],
      scale: [1, 1, 1],
    });

    // Body kamera
    drawCubeWithMatrix(
      gl,
      sceneProg,
      vpMatrix,
      mat4.multiply(camRootM, mat4.scaling(0.3, 0.25, 0.5)),
      textures,
      { tint: [0.22, 0.24, 0.29] }
    );
    // Moncong lensa depan (+Z)
    drawCubeWithMatrix(
      gl,
      sceneProg,
      vpMatrix,
      mat4.multiply(
        camRootM,
        mat4.composeModel({ position: [0, -0.01, 0.27], scale: [0.16, 0.16, 0.08] })
      ),
      textures,
      { tint: [0.08, 0.1, 0.14] }
    );
    // LED merah berkedip di ujung kamera (emisif)
    const ledColor =
      isActiveCam && ledPulse ? [1.0, 0.14, 0.14] : [0.42, 0.08, 0.08];
    drawCubeWithMatrix(
      gl,
      sceneProg,
      vpMatrix,
      mat4.multiply(
        camRootM,
        mat4.composeModel({ position: [0.09, 0.07, 0.26], scale: [0.055, 0.055, 0.04] })
      ),
      textures,
      { tint: ledColor, emissive: isActiveCam && ledPulse ? 1.0 : 0.2 }
    );
  }

  // LED status daya kecil di pojok kanan bawah bingkai monitor CCTV (emisif)
  const monitorLedTint =
    state.cctvMode === 1
      ? [0.2, 0.98, 0.38]
      : state.cctvMode === 3
        ? [1.0, 0.55, 0.15]
        : [0.25, 0.82, 1.0];
  drawCubeObject(gl, sceneProg, vpMatrix, textures, {
    position: [4.25, 1.245, -6.75],
    scale: [0.08, 0.035, 0.02],
    textureKey: null,
    tint: monitorLedTint,
    emissive: 1.0,
  });

  // 3. 5 Lukisan (Bingkai gelap + Kanvas bertekstur karya tim + Plakat judul)
  for (const p of PAINTINGS) {
    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: p.pos,
      rotation: [0, p.rotY, 0],
      scale: p.frameSize,
      textureKey: null,
      tint: [0.14, 0.12, 0.1],
    });

    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: [
        p.pos[0] + p.normal[0] * 0.045,
        p.pos[1] + p.normal[1] * 0.045,
        p.pos[2] + p.normal[2] * 0.045,
      ],
      rotation: [0, p.rotY, 0],
      scale: p.canvasSize,
      textureKey: p.textureKey,
      uvScale: [1, 1],
      tint: [1.0, 1.0, 1.0],
    });

    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: [
        p.pos[0] + p.normal[0] * 0.015,
        1.02,
        p.pos[2] + p.normal[2] * 0.015,
      ],
      rotation: [0, p.rotY, 0],
      scale: [0.58, 0.15, 0.02],
      textureKey: null,
      tint: [0.2, 0.22, 0.26],
    });
  }

  // 4. Patung Kinetik Orbital 3D (2 kubus bersarang + 2 satelit orbit)
  renderKineticSculpture(gl, sceneProg, vpMatrix, textures, state);

  // 5. Avatar Pengunjung Lokal — HANYA dirender di Pass 1 (CCTV)
  if (includeAvatar) {
    renderAnimatedAvatar(
      gl,
      sceneProg,
      vpMatrix,
      textures,
      {
        x: state.camera.x,
        z: state.camera.z,
        yaw: state.camera.yaw,
        pitch: state.camera.pitch,
        walkPhase: state.avatar.walkPhase,
        walkBlend: state.avatar.walkBlend,
        speedRatio: state.avatar.speedRatio,
        palette: state.localPalette || DEFAULT_AVATAR_PALETTE,
      },
      state.elapsedTime
    );
  }

  // 6. Pengunjung Lain (Multiplayer LAN / Multi-Tab & NPC) — dirender di Pass 1 & Pass 2!
  if (Array.isArray(state.otherVisitors)) {
    for (const visitor of state.otherVisitors) {
      renderAnimatedAvatar(
        gl,
        sceneProg,
        vpMatrix,
        textures,
        visitor,
        state.elapsedTime
      );
    }
  }

  gl.bindVertexArray(null);
}

/**
 * Merender permukaan Quad Layar Monitor CCTV pada Pass 2 memakai cctvProgram
 * dan tekstur hasil Pass 1 (FBO). JANGAN dipanggil pada Pass 1!
 */
export function renderMonitorScreen(
  gl,
  cctvProg,
  quadGeom,
  vpMatrix,
  cctvTexture,
  state
) {
  gl.useProgram(cctvProg.program);
  gl.bindVertexArray(quadGeom.vao);

  const M = mat4.composeModel({
    position: [3.0, 2.2, -6.79],
    rotation: [0, 0, 0],
    scale: [2.6, 1.6, 1.0],
  });
  const mvp = mat4.multiply(vpMatrix, M);

  gl.uniformMatrix4fv(cctvProg.uniforms.u_mvp, false, mvp);
  gl.uniform1i(cctvProg.uniforms.u_mode, state.cctvMode);
  gl.uniform1f(cctvProg.uniforms.u_time, state.elapsedTime);

  const staticAmount = Math.min(1.0, (state.cctvSwitchTimer || 0) / 0.28);
  if (cctvProg.uniforms.u_staticAmount) {
    gl.uniform1f(cctvProg.uniforms.u_staticAmount, staticAmount);
  }
  if (cctvProg.uniforms.u_camIndex) {
    gl.uniform1i(cctvProg.uniforms.u_camIndex, state.cctvCameraIndex);
  }

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, cctvTexture);
  gl.uniform1i(cctvProg.uniforms.u_cctvTexture, 0);

  gl.drawArrays(gl.TRIANGLES, 0, quadGeom.vertexCount);

  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindVertexArray(null);
}
