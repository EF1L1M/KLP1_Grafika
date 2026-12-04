/**
 * ============================================================================
 * js/scene.js — Inventaris Objek Galeri 3D & Fungsi Render Tunggal (Pass 1 & 2)
 * ============================================================================
 * PIC         : Zaky (Peran B — Syarat Wajib S4 & Orkestrasi Adegan)
 * Kontrak API : (PRD Bagian 5.3)
 *   - renderSceneObjects(gl, sceneProg, cubeGeom, vpMatrix, textures, state, options)
 *   - renderMonitorScreen(gl, cctvProg, quadGeom, vpMatrix, cctvTexture, state)
 * ============================================================================
 */

import { mat4 } from "./mat4.js";

const HALF_PI = Math.PI / 2;

/**
 * Daftar objek statis ruang galeri sesuai tabel inventaris PRD Bagian 3.2.
 * Setiap objek memakai geometri kubus satuan yang di-skala dan ditranslasi via Matriks Model.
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
    tint: [0.98, 0.98, 0.98],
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

  // --- Pedestal Tengah ---
  {
    name: "Pedestal Patung",
    position: [0, 0.6, 0],
    scale: [1.4, 1.2, 1.4],
    textureKey: "dinding",
    uvScale: [1, 1],
    tint: [0.32, 0.35, 0.4],
  },

  // --- Bingkai Monitor CCTV (Dinding Utara, x = +3.0) ---
  {
    name: "Bingkai Monitor CCTV",
    position: [3.0, 2.2, -6.85],
    scale: [2.8, 1.8, 0.1],
    textureKey: null,
    tint: [0.1, 0.12, 0.16],
  },

  // --- Body Kamera CCTV Sudut 1 (Plafon Barat Laut) + LED Merah ---
  {
    name: "Body CCTV Sudut 1",
    position: [-5.5, 4.3, -6.5],
    rotation: [-0.35, 0.78, 0],
    scale: [0.3, 0.25, 0.5],
    textureKey: null,
    tint: [0.2, 0.22, 0.26],
  },
  {
    name: "LED CCTV Sudut 1",
    position: [-5.32, 4.22, -6.32],
    scale: [0.06, 0.06, 0.06],
    textureKey: null,
    tint: [0.95, 0.15, 0.15],
  },

  // --- Body Kamera CCTV Sudut 2 (Plafon Tenggara) + LED Merah ---
  {
    name: "Body CCTV Sudut 2",
    position: [5.5, 4.3, 6.5],
    rotation: [0.35, -2.35, 0],
    scale: [0.3, 0.25, 0.5],
    textureKey: null,
    tint: [0.2, 0.22, 0.26],
  },
  {
    name: "LED CCTV Sudut 2",
    position: [5.32, 4.22, 6.32],
    scale: [0.06, 0.06, 0.06],
    textureKey: null,
    tint: [0.95, 0.15, 0.15],
  },
];

/**
 * Definisi 5 Lukisan Karya Tim (PRD Bagian 3.1 & 3.2).
 * Tiap entri otomatis menghasilkan 2 kubus tipis: Bingkai gelap + Kanvas bertekstur.
 */
const PAINTINGS = [
  // Dinding Utara (menghadap +Z)
  { id: "Lukisan 1 (Lafuan)", pos: [-1.5, 2.1, -6.86], normal: [0, 0, 1], rotY: 0, textureKey: "karya1" },
  // Dinding Barat (menghadap +X)
  { id: "Lukisan 2 (Zaky)", pos: [-5.86, 2.1, -2.0], normal: [1, 0, 0], rotY: HALF_PI, textureKey: "karya2" },
  // Dinding Timur (menghadap -X)
  { id: "Lukisan 3 (Ayi)", pos: [5.86, 2.1, -2.0], normal: [-1, 0, 0], rotY: -HALF_PI, textureKey: "karya3" },
  // Dinding Barat (menghadap +X)
  { id: "Lukisan 4 (Tim)", pos: [-5.86, 2.1, 2.5], normal: [1, 0, 0], rotY: HALF_PI, textureKey: "karya4" },
  // Dinding Timur (menghadap -X)
  { id: "Lukisan 5 (Pola)", pos: [5.86, 2.1, 2.5], normal: [-1, 0, 0], rotY: -HALF_PI, textureKey: "karya5" },
];

/** Helper menggambar satu kubus memakai sceneProgram. */
function drawCubeObject(gl, sceneProg, vpMatrix, textures, desc) {
  const M = mat4.composeModel({
    position: desc.position,
    rotation: desc.rotation || [0, 0, 0],
    scale: desc.scale,
  });
  const mvp = mat4.multiply(vpMatrix, M);

  gl.uniformMatrix4fv(sceneProg.uniforms.u_mvp, false, mvp);
  const uv = desc.uvScale || [1, 1];
  gl.uniform2f(sceneProg.uniforms.u_uvScale, uv[0], uv[1]);

  const tint = desc.tint || [1, 1, 1];
  gl.uniform3f(sceneProg.uniforms.u_tintColor, tint[0], tint[1], tint[2]);

  const tex = desc.textureKey && textures ? textures[desc.textureKey] : null;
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

/**
 * Merender seluruh objek galeri 3D menggunakan sceneProgram.
 * Dipakai ulang di Pass 1 (FBO CCTV) dan Pass 2 (Canvas Utama) agar tidak ada
 * duplikasi kode (PRD Bagian 5.3).
 *
 * @param {WebGL2RenderingContext} gl
 * @param {object} sceneProg - hasil createSceneProgram(gl)
 * @param {object} cubeGeom  - hasil createCubeGeometry(gl, sceneProg.attribs)
 * @param {Float32Array} vpMatrix - matriks P * V kamera aktif
 * @param {object} textures  - map tekstur dari loadAllTextures(gl)
 * @param {object} state     - state aplikasi dari camera.js
 * @param {{ includeAvatar?: boolean, includeMonitorScreen?: boolean }} [options]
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
  const { includeAvatar = false } = options;

  gl.useProgram(sceneProg.program);
  gl.bindVertexArray(cubeGeom.vao);

  // 1. Objek statis ruangan, pedestal, bingkai monitor, & body kamera CCTV
  for (const obj of STATIC_OBJECTS) {
    drawCubeObject(gl, sceneProg, vpMatrix, textures, obj);
  }

  // 2. 5 Lukisan (Bingkai gelap + Kanvas bertekstur karya tim)
  for (const p of PAINTINGS) {
    // Bingkai gelap
    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: p.pos,
      rotation: [0, p.rotY, 0],
      scale: [2.4, 1.7, 0.06],
      textureKey: null,
      tint: [0.16, 0.13, 0.11],
    });

    // Kanvas tipis sedikit maju searah normal dinding agar tidak z-fighting
    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      position: [
        p.pos[0] + p.normal[0] * 0.04,
        p.pos[1] + p.normal[1] * 0.04,
        p.pos[2] + p.normal[2] * 0.04,
      ],
      rotation: [0, p.rotY, 0],
      scale: [2.2, 1.5, 0.03],
      textureKey: p.textureKey,
      uvScale: [1, 1],
      tint: [1.0, 1.0, 1.0],
    });
  }

  // 3. Patung Kinetik 3D (2 kubus bersarang berputar berlawanan — PRD §3.2)
  const angle = state.sculptureAngle;
  drawCubeObject(gl, sceneProg, vpMatrix, textures, {
    name: "Patung Kubus Utama",
    position: [0, 2.0, 0],
    rotation: [angle * 0.35, angle, 0],
    scale: [0.9, 0.9, 0.9],
    textureKey: "karya5",
    uvScale: [1, 1],
    tint: [1.0, 0.95, 0.88],
  });

  drawCubeObject(gl, sceneProg, vpMatrix, textures, {
    name: "Patung Kubus Mahkota",
    position: [0, 2.9, 0],
    rotation: [-angle * 0.5, -angle * 1.6, 0],
    scale: [0.45, 0.45, 0.45],
    textureKey: "karya5",
    uvScale: [1, 1],
    tint: [0.35, 0.85, 0.95],
  });

  // 4. Avatar Pengunjung — HANYA dirender di Pass 1 (CCTV) agar pengunjung bisa
  //    melihat dirinya sendiri bergerak secara live di monitor CCTV (PRD §3.2)
  if (includeAvatar) {
    // Badan avatar
    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      name: "Avatar Pengunjung (Badan)",
      position: [state.camera.x, 0.85, state.camera.z],
      rotation: [0, state.camera.yaw, 0],
      scale: [0.5, 1.3, 0.4],
      textureKey: null,
      tint: [0.98, 0.45, 0.12], // Oranye cerah agar mencolok di layar CCTV
    });

    // Kepala avatar
    drawCubeObject(gl, sceneProg, vpMatrix, textures, {
      name: "Avatar Pengunjung (Kepala)",
      position: [state.camera.x, 1.7, state.camera.z],
      rotation: [0, state.camera.yaw, 0],
      scale: [0.32, 0.32, 0.32],
      textureKey: null,
      tint: [0.98, 0.78, 0.55],
    });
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

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, cctvTexture);
  gl.uniform1i(cctvProg.uniforms.u_cctvTexture, 0);

  gl.drawArrays(gl.TRIANGLES, 0, quadGeom.vertexCount);

  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindVertexArray(null);
}

// TODO [ZAKY - S4]:
// - Cek apakah proporsi bingkai lukisan & monitor CCTV sudah pas dari pandangan kamera utama
//   dan dari kedua sudut kamera CCTV (tombol C).
// - (Opsional) Tambahkan detail properti ruangan seperti bangku galeri atau lampu sorot plafon.
