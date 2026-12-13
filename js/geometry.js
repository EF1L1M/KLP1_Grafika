/**
 * ============================================================================
 * js/geometry.js — Geometri Prosedural Kubus (36 Vertex) & Full-Screen Quad
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S2)
 * Kontrak API : (PRD Bagian 5.3)
 *   - createCubeGeometry(gl, attribs)   -> { vao, buffer, vertexCount: 36 }
 *   - createFullscreenQuad(gl, attribs) -> { vao, buffer, vertexCount: 6 }
 * Konvensi UV : (selaras gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true))
 *   - Setiap sisi dibangun berlawanan arah jarum jam (CCW) jika dilihat dari luar:
 *     p0 = kiri-bawah (0,0), p1 = kanan-bawah (1,0), p2 = kanan-atas (1,1), p3 = kiri-atas (0,1).
 *   - Dinding belakang (+Z menghadap kamera): u=0 di kiri (-X), u=1 di kanan (+X), v=1 di atas (+Y).
 *   - Badan ikan (moncong di +Z): sisi kanan (+X) & kiri (-X) memetakan u=0..1 searah panjang badan.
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
 * Setiap sisi diberi variasi kecerahan a_color halus agar volume 3D langsung terbaca.
 */
export function createCubeGeometry(gl, attribs) {
  const h = 0.5;
  const vertices = new Float32Array([
    // Depan (+Z): normal (0, 0, +1) — dipakai langsung oleh backdrop_laut.jpg
    ...buildFace([-h, -h,  h], [ h, -h,  h], [ h,  h,  h], [-h,  h,  h], [1.00, 1.00, 1.00]),
    // Belakang (-Z): normal (0, 0, -1)
    ...buildFace([ h, -h, -h], [-h, -h, -h], [-h,  h, -h], [ h,  h, -h], [0.90, 0.92, 0.95]),
    // Kanan (+X): normal (+1, 0, 0) — sisi kanan badan ikan & karang
    ...buildFace([ h, -h,  h], [ h, -h, -h], [ h,  h, -h], [ h,  h,  h], [0.86, 0.89, 0.92]),
    // Kiri (-X): normal (-1, 0, 0) — sisi kiri badan ikan & karang
    ...buildFace([-h, -h, -h], [-h, -h,  h], [-h,  h,  h], [-h,  h, -h], [0.86, 0.89, 0.92]),
    // Atas (+Y): normal (0, +1, 0) — dipakai oleh dasar pasir & permukaan air
    ...buildFace([-h,  h,  h], [ h,  h,  h], [ h,  h, -h], [-h,  h, -h], [1.00, 1.00, 1.00]),
    // Bawah (-Y): normal (0, -1, 0)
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
 * UV (0, 0) di pojok kiri-bawah cocok langsung dengan Color Attachment FBO.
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
