/**
 * ============================================================================
 * js/renderer.js — Fungsi Render Pass 1 (Akuarium 3D) & Pass 2 (Post-Process)
 * ============================================================================
 * PIC         : Zaky / @zaky37 (Peran B — Syarat Wajib S4)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama & parameter fungsi ekspor)
 *   - drawAquarium(gl, sceneProg, cubeGeom, vpMatrix, textures, state)
 *   - drawPostProcess(gl, underwaterProg, quadGeom, colorTexture, state)
 * ============================================================================
 */

import { mat4 } from "./mat4.js";
import { CORAL_ROCKS, SEAWEED_CLUMPS, TREASURE_CHEST, CORAL_ARCH } from "./aquarium.js";

/** 12 balok rusuk rangka tangki 10 x 6 x 6 (tebal 0.15, warna #1F2937). */
const TANK_FRAME_BARS = [
  // 4 rusuk horizontal X (bawah & atas, depan & belakang)
  { position: [0, -3.05,  3.05], scale: [10.2, 0.15, 0.15] },
  { position: [0, -3.05, -3.05], scale: [10.2, 0.15, 0.15] },
  { position: [0,  3.05,  3.05], scale: [10.2, 0.15, 0.15] },
  { position: [0,  3.05, -3.05], scale: [10.2, 0.15, 0.15] },
  // 4 rusuk horizontal Z (kiri & kanan, bawah & atas)
  { position: [-5.05, -3.05, 0], scale: [0.15, 0.15, 6.2] },
  { position: [ 5.05, -3.05, 0], scale: [0.15, 0.15, 6.2] },
  { position: [-5.05,  3.05, 0], scale: [0.15, 0.15, 6.2] },
  { position: [ 5.05,  3.05, 0], scale: [0.15, 0.15, 6.2] },
  // 4 tiang sudut vertikal Y
  { position: [-5.05, 0,  3.05], scale: [0.15, 6.2, 0.15] },
  { position: [ 5.05, 0,  3.05], scale: [0.15, 6.2, 0.15] },
  { position: [-5.05, 0, -3.05], scale: [0.15, 6.2, 0.15] },
  { position: [ 5.05, 0, -3.05], scale: [0.15, 6.2, 0.15] },
];

/** Helper menggambar satu kubus menggunakan matriks Model siap pakai. */
function drawCubeMatrix(gl, sceneProg, vpMatrix, modelMatrix, textures, {
  textureKey = null,
  uvScale = [1, 1],
  tint = [1, 1, 1],
  alpha = 1.0,
}) {
  const mvp = mat4.multiply(vpMatrix, modelMatrix);
  gl.uniformMatrix4fv(sceneProg.uniforms.u_mvp, false, mvp);
  gl.uniform2f(sceneProg.uniforms.u_uvScale, uvScale[0], uvScale[1]);
  gl.uniform3f(sceneProg.uniforms.u_tintColor, tint[0], tint[1], tint[2]);
  gl.uniform1f(sceneProg.uniforms.u_alpha, alpha);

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

function drawCube(gl, sceneProg, vpMatrix, textures, desc) {
  const M = mat4.composeModel({
    position: desc.position,
    rotation: desc.rotation || [0, 0, 0],
    scale: desc.scale,
  });
  drawCubeMatrix(gl, sceneProg, vpMatrix, M, textures, desc);
}

/**
 * Merender 1 rumpun rumput laut 3 segmen secara hierarkis (parent-child)
 * sehingga tiap segmen bergoyang menyambung dari pangkal bawahnya (PRD §4 S2).
 */
function drawSeaweedClump(gl, sceneProg, vpMatrix, textures, clump, t) {
  const segH = 0.7 * clump.heightScale;
  const greens = [
    [0.09, 0.42, 0.24],
    [0.13, 0.56, 0.30],
    [0.20, 0.70, 0.38],
  ];

  let parentM = mat4.translation(clump.x, -2.7, clump.z);

  for (let s = 0; s < 3; s++) {
    const swayZ = Math.sin(t * 2.1 + clump.phase + s * 0.7) * (0.11 + s * 0.04);
    const swayX = Math.cos(t * 1.6 + clump.phase + s * 0.6) * 0.06;

    const jointM = mat4.multiply(
      parentM,
      mat4.multiply(mat4.rotationZ(swayZ), mat4.rotationX(swayX))
    );
    const width = 0.16 - s * 0.025;
    const meshM = mat4.multiply(
      jointM,
      mat4.composeModel({
        position: [0, segH * 0.5, 0],
        scale: [width, segH, width],
      })
    );

    drawCubeMatrix(gl, sceneProg, vpMatrix, meshM, textures, {
      tint: greens[s],
    });

    // Puncak segmen ini menjadi pangkal (parent) segmen berikutnya
    parentM = mat4.multiply(jointM, mat4.translation(0, segH * 0.94, 0));
  }
}

/**
 * Merender 1 ekor ikan 3D secara hierarkis (moncong menghadap +Z):
 * - Badan (0.25 x 0.35 x 0.70) memakai tekstur sisik_ikan.jpg * u_tintColor
 * - Ekor berpivot di z = -0.35 mengepak via sin(tailPhase)
 * - 2 sirip samping & 2 mata kecil
 */
function drawFish(gl, sceneProg, vpMatrix, textures, fish) {
  const s = fish.scale;
  const bodyRootM = mat4.composeModel({
    position: [fish.x, fish.y, fish.z],
    rotation: [fish.pitch, fish.yaw, 0],
    scale: [s, s, s],
  });

  // 1. Badan utama
  drawCubeMatrix(
    gl,
    sceneProg,
    vpMatrix,
    mat4.multiply(bodyRootM, mat4.scaling(0.25, 0.35, 0.7)),
    textures,
    { textureKey: "sisik", tint: fish.tint }
  );

  // 2. Ekor mengepak dari pivot pangkal belakang (z = -0.35)
  const tailFlap = Math.sin(fish.tailPhase) * 0.42;
  const tailJointM = mat4.multiply(
    bodyRootM,
    mat4.multiply(mat4.translation(0, 0, -0.34), mat4.rotationY(tailFlap))
  );
  drawCubeMatrix(
    gl,
    sceneProg,
    vpMatrix,
    mat4.multiply(
      tailJointM,
      mat4.composeModel({ position: [0, 0, -0.14], scale: [0.07, 0.3, 0.28] })
    ),
    textures,
    { tint: [fish.tint[0] * 0.9, fish.tint[1] * 0.9, fish.tint[2] * 0.9] }
  );

  // 3. Sirip kiri & kanan
  for (const side of [-1, 1]) {
    const finM = mat4.multiply(
      bodyRootM,
      mat4.composeModel({
        position: [side * 0.16, -0.04, 0.05],
        rotation: [0, side * 0.35, side * -0.25],
        scale: [0.16, 0.06, 0.18],
      })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, finM, textures, {
      tint: [fish.tint[0] * 0.85, fish.tint[1] * 0.85, fish.tint[2] * 0.85],
    });
  }

  // 4. Sepasang mata kecil di sisi moncong (+Z)
  for (const side of [-1, 1]) {
    const eyeM = mat4.multiply(
      bodyRootM,
      mat4.composeModel({
        position: [side * 0.125, 0.06, 0.22],
        scale: [0.03, 0.06, 0.06],
      })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, eyeM, textures, {
      tint: [0.06, 0.08, 0.12],
    });
  }
}

/**
 * Dekorasi akuarium berbasis kubus (Fase 3, P2): peti harta karun & lengkungan karang.
 * Posisi/ukuran mengikuti TREASURE_CHEST & CORAL_ARCH di aquarium.js (single source of
 * truth yang sama dengan FLOOR_OBSTACLES) sehingga ikan menghindari benda yang tampak.
 */
function drawDecorations(gl, sceneProg, vpMatrix, textures) {
  // --- Peti harta karun: hierarki root (posisi + putaran Y) -> badan, tutup, pita emas, kunci ---
  const SAND_TOP = -2.7;
  const chestRoot = mat4.composeModel({
    position: [TREASURE_CHEST.pos[0], SAND_TOP, TREASURE_CHEST.pos[2]],
    rotation: [0, TREASURE_CHEST.rotY, 0],
    scale: [1, 1, 1],
  });
  const wood = [0.45, 0.26, 0.12];
  const gold = [0.88, 0.66, 0.14];
  const chestParts = [
    // Badan peti (sedikit masuk ke pasir agar tidak sebidang dengan permukaan pasir)
    { position: [0, 0.2, 0], scale: [0.92, 0.42, 0.6], tint: wood },
    // Tutup peti
    { position: [0, 0.47, 0], scale: [0.96, 0.2, 0.64], tint: [0.52, 0.3, 0.14] },
    // Dua pita emas melingkari badan + tutup
    { position: [-0.28, 0.3, 0], scale: [0.08, 0.6, 0.66], tint: gold },
    { position: [0.28, 0.3, 0], scale: [0.08, 0.6, 0.66], tint: gold },
    // Gembok di sisi depan (+Z)
    { position: [0, 0.38, 0.33], scale: [0.1, 0.12, 0.04], tint: gold },
  ];
  for (const part of chestParts) {
    const M = mat4.multiply(
      chestRoot,
      mat4.composeModel({ position: part.position, scale: part.scale })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, M, textures, { tint: part.tint });
  }

  // --- Lengkungan karang: 2 pilar + balok atas, bertekstur karang ---
  const archParts = [
    { ...CORAL_ARCH.leftPillar, tint: [0.92, 0.55, 0.5] },
    { ...CORAL_ARCH.rightPillar, tint: [0.85, 0.5, 0.46] },
    { ...CORAL_ARCH.topBeam, tint: [0.95, 0.6, 0.52] },
  ];
  for (const part of archParts) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: part.pos,
      scale: part.scale,
      textureKey: "karang",
      uvScale: [2, 2],
      tint: part.tint,
    });
  }
}

/**
 * PASS 1: Merender seluruh adegan akuarium 3D ke target aktif (sceneFBO).
 * Urutan: Objek padat (DEPTH_TEST ON, BLEND OFF) -> Objek transparan (BLEND ON, depthMask OFF).
 */
export function drawAquarium(gl, sceneProg, cubeGeom, vpMatrix, textures, state) {
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.disable(gl.BLEND);

  gl.useProgram(sceneProg.program);
  gl.bindVertexArray(cubeGeom.vao);

  // --- A. OBJEK PADAT (OPAQUE) ---

  // 1. Dasar Pasir (REPEAT 4x3)
  drawCube(gl, sceneProg, vpMatrix, textures, {
    position: [0, -2.9, 0],
    scale: [10.0, 0.4, 6.0],
    textureKey: "pasir",
    uvScale: [4, 3],
    tint: [1.0, 1.0, 1.0],
  });

  // 2. Dinding Belakang Akuarium (CLAMP_TO_EDGE)
  drawCube(gl, sceneProg, vpMatrix, textures, {
    position: [0, 0, -3.05],
    scale: [10.0, 6.0, 0.1],
    textureKey: "backdrop",
    uvScale: [1, 1],
    tint: [0.95, 0.98, 1.0],
  });

  // 3. 12 Rusuk Rangka Tangki (#1F2937)
  for (const bar of TANK_FRAME_BARS) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: bar.position,
      scale: bar.scale,
      tint: [0.12, 0.16, 0.22],
    });
  }

  // 4. Batu Karang & Batu Aerator (REPEAT 2x2)
  for (const rock of CORAL_ROCKS) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: rock.pos,
      scale: rock.scale,
      textureKey: "karang",
      uvScale: [2, 2],
      tint: rock.tint,
    });
  }

  // 4b. Dekorasi: Peti Harta Karun & Lengkungan Karang
  drawDecorations(gl, sceneProg, vpMatrix, textures);

  // 5. Rumput Laut Bersegmen Hierarkis
  for (const clump of SEAWEED_CLUMPS) {
    drawSeaweedClump(gl, sceneProg, vpMatrix, textures, clump, state.elapsedTime);
  }

  // 6. Kawanan Ikan 3D
  for (const fish of state.fishes) {
    drawFish(gl, sceneProg, vpMatrix, textures, fish);
  }

  // 7. Pelet Makanan (#D97706)
  for (const pellet of state.pellets) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [pellet.x, pellet.y, pellet.z],
      scale: [0.11, 0.11, 0.11],
      tint: [0.85, 0.47, 0.04],
    });
  }

  // --- B. OBJEK SEMI-TRANSPARAN (ALPHA BLENDING, depthMask OFF) ---
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);

  // 8. Gelembung Udara
  for (const b of state.bubbles) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [b.x, b.y, b.z],
      scale: [b.size, b.size, b.size],
      tint: [0.82, 0.96, 1.0],
      alpha: 0.72,
    });
  }

  // 9. Permukaan Air Semi-Transparan (y = +2.8)
  drawCube(gl, sceneProg, vpMatrix, textures, {
    position: [0, 2.8, 0],
    scale: [9.85, 0.04, 5.85],
    tint: [0.35, 0.82, 0.96],
    alpha: 0.25,
  });

  // Kembalikan state GL bersih sebelum selesai Pass 1
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
}

/**
 * PASS 2: Merender full-screen quad ke kanvas utama dengan efek pasca-proses bawah air.
 * DEPTH_TEST dimatikan sementara agar quad NDC 2D selalu tergambar penuh (PRD §5.1).
 */
export function drawPostProcess(gl, underwaterProg, quadGeom, colorTexture, state) {
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);

  gl.useProgram(underwaterProg.program);
  gl.bindVertexArray(quadGeom.vao);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, colorTexture);
  gl.uniform1i(underwaterProg.uniforms.u_sceneTexture, 0);
  gl.uniform1f(underwaterProg.uniforms.u_time, state.elapsedTime);
  gl.uniform1i(underwaterProg.uniforms.u_mode, state.postMode);

  gl.drawArrays(gl.TRIANGLES, 0, quadGeom.vertexCount);

  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindVertexArray(null);
}

// TODO [ZAKY - S4]:
// - Cek visual dekorasi peti & lengkungan dari semua sudut orbit (tidak melayang/menembus pasir).