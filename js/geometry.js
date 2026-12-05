/**
 * ============================================================================
 * js/geometry.js — Geometri Prosedural Kubus (36 Vertex) & Full-Screen Quad
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S2)
 * Kontrak API : (PRD Bagian 5.3)
 *   - createCubeGeometry(gl, attribs)   -> { vao, buffer, vertexCount: 36 }
 *   - createFullscreenQuad(gl, attribs) -> { vao, buffer, vertexCount: 6 }
 * ============================================================================
 */

function buildFace(p0, p1, p2, p3, color) {
  const [r, g, b] = color;
  return [
    ...p0, 0, 0, r, g, b,
    ...p1, 1, 0, r, g, b,
    ...p2, 1, 1, r, g, b,

    ...p0, 0, 0, r, g, b,
    ...p2, 1, 1, r, g, b,
    ...p3, 0, 1, r, g, b,
  ];
}

/**
 * Membuat VAO kubus satuan 1x1x1 berpusat di (0, 0, 0) untuk Pass 1 (sceneProgram).
 * Format interleaved: [x, y, z, u, v, r, g, b] (8 float per vertex).
 */
export function createCubeGeometry(gl, attribs) {
  const h = 0.5;
  const vertices = new Float32Array([
    // Depan (+Z)
    ...buildFace([-h, -h,  h], [ h, -h,  h], [ h,  h,  h], [-h,  h,  h], [1.00, 1.00, 1.00]),
    // Belakang (-Z)
    ...buildFace([ h, -h, -h], [-h, -h, -h], [-h,  h, -h], [ h,  h, -h], [0.90, 0.92, 0.95]),
    // Kanan (+X)
    ...buildFace([ h, -h,  h], [ h, -h, -h], [ h,  h, -h], [ h,  h,  h], [0.86, 0.89, 0.92]),
    // Kiri (-X)
    ...buildFace([-h, -h, -h], [-h, -h,  h], [-h,  h,  h], [-h,  h, -h], [0.86, 0.89, 0.92]),
    // Atas (+Y)
    ...buildFace([-h,  h,  h], [ h,  h,  h], [ h,  h, -h], [-h,  h, -h], [1.00, 1.00, 1.00]),
    // Bawah (-Y)
    ...buildFace([-h, -h, -h], [ h, -h, -h], [ h, -h,  h], [-h, -h,  h], [0.76, 0.80, 0.84]),
  ]);

  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const stride = 8 * Float32Array.BYTES_PER_ELEMENT;

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  if (attribs.a_position >= 0) {
    gl.enableVertexAttribArray(attribs.a_position);
    gl.vertexAttribPointer(attribs.a_position, 3, gl.FLOAT, false, stride, 0);
  }
  if (attribs.a_texcoord >= 0) {
    gl.enableVertexAttribArray(attribs.a_texcoord);
    gl.vertexAttribPointer(
      attribs.a_texcoord,
      2,
      gl.FLOAT,
      false,
      stride,
      3 * Float32Array.BYTES_PER_ELEMENT
    );
  }
  if (attribs.a_color !== undefined && attribs.a_color >= 0) {
    gl.enableVertexAttribArray(attribs.a_color);
    gl.vertexAttribPointer(
      attribs.a_color,
      3,
      gl.FLOAT,
      false,
      stride,
      5 * Float32Array.BYTES_PER_ELEMENT
    );
  }

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  return { vao, buffer, vertexCount: 36 };
}

/**
 * Membuat VAO full-screen quad NDC [-1, 1] x [-1, 1] untuk Pass 2 (underwaterProgram).
 * Format interleaved: [x, y, u, v] (4 float per vertex).
 */
export function createFullscreenQuad(gl, attribs) {
  const vertices = new Float32Array([
    -1, -1, 0, 0,
     1, -1, 1, 0,
     1,  1, 1, 1,

    -1, -1, 0, 0,
     1,  1, 1, 1,
    -1,  1, 0, 1,
  ]);

  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const stride = 4 * Float32Array.BYTES_PER_ELEMENT;

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  if (attribs.a_position >= 0) {
    gl.enableVertexAttribArray(attribs.a_position);
    gl.vertexAttribPointer(attribs.a_position, 2, gl.FLOAT, false, stride, 0);
  }
  if (attribs.a_texcoord >= 0) {
    gl.enableVertexAttribArray(attribs.a_texcoord);
    gl.vertexAttribPointer(
      attribs.a_texcoord,
      2,
      gl.FLOAT,
      false,
      stride,
      2 * Float32Array.BYTES_PER_ELEMENT
    );
  }

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  return { vao, buffer, vertexCount: 6 };
}

// TODO [AYI - S2]:
// - Setelah 4 tekstur Lafuan terpasang, pastikan orientasi UV backdrop_laut.jpg & sisik_ikan.jpg tidak terbalik.
