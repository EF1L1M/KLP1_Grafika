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

  // 3. Sirip punggung (dorsal fin) + sirip samping (pectoral fins) mengepak lembut
  const dorsalM = mat4.multiply(
    bodyRootM,
    mat4.composeModel({
      position: [0, 0.21, -0.04],
      rotation: [-0.22, 0, 0],
      scale: [0.05, 0.12, 0.3],
    })
  );
  drawCubeMatrix(gl, sceneProg, vpMatrix, dorsalM, textures, {
    tint: [fish.tint[0] * 0.88, fish.tint[1] * 0.88, fish.tint[2] * 0.88],
  });

  for (const side of [-1, 1]) {
    const finFlutter = Math.sin(fish.tailPhase * 0.8 + side * 0.6) * 0.18;
    const finM = mat4.multiply(
      bodyRootM,
      mat4.composeModel({
        position: [side * 0.16, -0.04, 0.05],
        rotation: [0, side * 0.35, side * -0.25 + finFlutter],
        scale: [0.16, 0.06, 0.18],
      })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, finM, textures, {
      tint: [fish.tint[0] * 0.85, fish.tint[1] * 0.85, fish.tint[2] * 0.85],
    });
  }

  // 4. Sepasang mata 2 lapis (putih + pupil gelap) di sisi moncong (+Z)
  for (const side of [-1, 1]) {
    const scleraM = mat4.multiply(
      bodyRootM,
      mat4.composeModel({
        position: [side * 0.122, 0.06, 0.225],
        scale: [0.024, 0.078, 0.078],
      })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, scleraM, textures, {
      tint: [0.95, 0.97, 1.0],
    });

    const pupilM = mat4.multiply(
      bodyRootM,
      mat4.composeModel({
        position: [side * 0.129, 0.06, 0.236],
        scale: [0.026, 0.046, 0.046],
      })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, pupilM, textures, {
      tint: [0.05, 0.07, 0.11],
    });
  }
}

/**
 * Dekorasi akuarium berbasis kubus (Fase 3, P2): peti harta karun berengsel & lengkungan karang.
 * Posisi/ukuran mengikuti TREASURE_CHEST & CORAL_ARCH di aquarium.js (single source of
 * truth yang sama dengan FLOOR_OBSTACLES) sehingga ikan menghindari benda yang tampak.
 */
function drawDecorations(gl, sceneProg, vpMatrix, textures, t) {
  // --- Peti harta karun: hierarki root -> badan, koin emas dalam peti, engsel tutup bernapas ---
  const SAND_TOP = -2.7;
  const chestRoot = mat4.composeModel({
    position: [TREASURE_CHEST.pos[0], SAND_TOP, TREASURE_CHEST.pos[2]],
    rotation: [0, TREASURE_CHEST.rotY, 0],
    scale: [1, 1, 1],
  });
  const wood = [0.45, 0.26, 0.12];
  const woodLid = [0.53, 0.31, 0.15];
  const gold = [0.9, 0.68, 0.16];
  const coinGold = [0.99, 0.82, 0.24];

  const baseParts = [
    // Badan peti (sedikit masuk ke pasir agar bebas celah/z-fighting)
    { position: [0, 0.2, 0], scale: [0.92, 0.42, 0.6], tint: wood },
    // Dua pita emas pada badan peti
    { position: [-0.28, 0.2, 0], scale: [0.08, 0.41, 0.64], tint: gold },
    { position: [0.28, 0.2, 0], scale: [0.08, 0.41, 0.64], tint: gold },
    // Tumpukan koin emas di dalam peti (tampak saat tutup sedikit terbuka)
    { position: [0, 0.37, 0], scale: [0.76, 0.12, 0.46], tint: coinGold },
    // Gembok emas di sisi depan (+Z)
    { position: [0, 0.34, 0.32], scale: [0.1, 0.12, 0.05], tint: gold },
  ];
  for (const part of baseParts) {
    const M = mat4.multiply(
      chestRoot,
      mat4.composeModel({ position: part.position, scale: part.scale })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, M, textures, { tint: part.tint });
  }

  // Tutup peti berengsel di tepi belakang (z = -0.30, y = 0.40) terbuka perlahan berkala
  const lidBreath = Math.pow(Math.max(0, Math.sin(t * 0.65)), 3.0);
  const lidAngle = -0.04 - lidBreath * 0.38;
  const lidHingeM = mat4.multiply(
    chestRoot,
    mat4.multiply(mat4.translation(0, 0.4, -0.3), mat4.rotationX(lidAngle))
  );
  const lidParts = [
    { position: [0, 0.09, 0.3], scale: [0.96, 0.18, 0.64], tint: woodLid },
    { position: [-0.28, 0.09, 0.3], scale: [0.08, 0.2, 0.66], tint: gold },
    { position: [0.28, 0.09, 0.3], scale: [0.08, 0.2, 0.66], tint: gold },
  ];
  for (const part of lidParts) {
    const M = mat4.multiply(
      lidHingeM,
      mat4.composeModel({ position: part.position, scale: part.scale })
    );
    drawCubeMatrix(gl, sceneProg, vpMatrix, M, textures, { tint: part.tint });
  }

  // --- Lengkungan karang: 2 pilar + balok atas dengan uvScale proporsional ---
  const archParts = [
    { ...CORAL_ARCH.leftPillar, uvScale: [1, 2], tint: [0.92, 0.55, 0.5] },
    { ...CORAL_ARCH.rightPillar, uvScale: [1, 2], tint: [0.85, 0.5, 0.46] },
    { ...CORAL_ARCH.topBeam, uvScale: [3, 1], tint: [0.95, 0.6, 0.52] },
  ];
  for (const part of archParts) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: part.pos,
      scale: part.scale,
      textureKey: "karang",
      uvScale: part.uvScale,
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

  // 2. Dinding Belakang Akuarium (CLAMP_TO_EDGE; digeser tipis ke z = -3.07 agar bebas z-fighting)
  drawCube(gl, sceneProg, vpMatrix, textures, {
    position: [0, 0, -3.07],
    scale: [9.96, 5.96, 0.08],
    textureKey: "backdrop",
    uvScale: [1, 1],
    tint: [0.96, 0.99, 1.0],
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

  // 4b. Dekorasi: Peti Harta Karun Berengsel & Lengkungan Karang
  drawDecorations(gl, sceneProg, vpMatrix, textures, state.elapsedTime);

  // 5. Rumput Laut Bersegmen Hierarkis
  for (const clump of SEAWEED_CLUMPS) {
    drawSeaweedClump(gl, sceneProg, vpMatrix, textures, clump, state.elapsedTime);
  }

  // 6. Kawanan Ikan 3D
  for (const fish of state.fishes) {
    drawFish(gl, sceneProg, vpMatrix, textures, fish);
  }

  // 7. Pelet Makanan berotasi halus & kontras jelas (#F59E0B)
  for (const pellet of state.pellets) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [pellet.x, pellet.y, pellet.z],
      rotation: [pellet.driftPhase * 0.6, pellet.driftPhase, 0],
      scale: [0.13, 0.13, 0.13],
      tint: [0.96, 0.58, 0.08],
    });
  }

  // --- B. OBJEK SEMI-TRANSPARAN (ALPHA BLENDING, depthMask OFF) ---
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);

  // 8. Gelembung Udara dari Aerator
  for (const b of state.bubbles) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [b.x, b.y, b.z],
      scale: [b.size, b.size, b.size],
      tint: [0.82, 0.96, 1.0],
      alpha: 0.72,
    });
  }

  // 8b. Percikan Mikro (saat pelet masuk air / dimakan ikan) & Gelembung Peti Harta
  for (const sp of state.splashes) {
    const fade = Math.max(0, Math.min(1, sp.life / (sp.maxLife || 0.8)));
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [sp.x, sp.y, sp.z],
      scale: [sp.size, sp.size, sp.size],
      tint: [0.9, 0.98, 1.0],
      alpha: 0.82 * fade,
    });
  }

  // 9. Dinding Kaca Samping Super Tipis (mempertegas volume tangki saat orbit kiri/kanan)
  for (const side of [-1, 1]) {
    drawCube(gl, sceneProg, vpMatrix, textures, {
      position: [side * 5.0, 0, 0],
      scale: [0.04, 5.9, 5.9],
      tint: [0.55, 0.88, 1.0],
      alpha: 0.065,
    });
  }

  // 10. Permukaan Air Semi-Transparan (y = +2.8)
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