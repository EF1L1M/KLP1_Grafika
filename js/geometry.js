/**
 * ============================================================================
 * js/geometry.js — Geometri Prosedural Kubus (36 Vertex) & Quad + Helper VAO
 * ============================================================================
 * PIC         : Ayi (Peran C — Syarat Wajib S2)
 * Tanggung    : Membangun data vertex kubus satuan [-0.5, 0.5]^3 (posisi, UV,
 *               warna sisi) dan quad layar CCTV serta membungkusnya ke VAO.
 * ============================================================================
 */

/**
 * Helper menyusun 1 sisi (2 segitiga = 6 vertex) dengan format interleaved:
 * [x, y, z, u, v, r, g, b] (8 float per vertex).
 */
function buildFace(p0, p1, p2, p3, color) {
  const [r, g, b] = color;
  // p0 = kiri-bawah, p1 = kanan-bawah, p2 = kanan-atas, p3 = kiri-atas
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
 * Membuat VAO kubus satuan berukuran 1x1x1 berpusat di (0, 0, 0).
 * Setiap sisi diberi variasi kecerahan halus (a_color) agar bentuk 3D tetap
 * terlihat jelas meskipun belum memakai pencahayaan kompleks.
 *
 * @param {WebGL2RenderingContext} gl
 * @param {{ a_position: number, a_texcoord: number, a_color?: number }} attribs
 * @returns {{ vao: WebGLVertexArrayObject, buffer: WebGLBuffer, vertexCount: number }}
 */
export function createCubeGeometry(gl, attribs) {
  const h = 0.5;
  const vertices = new Float32Array([
    // Depan (+Z)
    ...buildFace([-h, -h,  h], [ h, -h,  h], [ h,  h,  h], [-h,  h,  h], [1.00, 1.00, 1.00]),
    // Belakang (-Z)
    ...buildFace([ h, -h, -h], [-h, -h, -h], [-h,  h, -h], [ h,  h, -h], [0.92, 0.92, 0.94]),
    // Kanan (+X)
    ...buildFace([ h, -h,  h], [ h, -h, -h], [ h,  h, -h], [ h,  h,  h], [0.88, 0.88, 0.90]),
    // Kiri (-X)
    ...buildFace([-h, -h, -h], [-h, -h,  h], [-h,  h,  h], [-h,  h, -h], [0.88, 0.88, 0.90]),
    // Atas (+Y)
    ...buildFace([-h,  h,  h], [ h,  h,  h], [ h,  h, -h], [-h,  h, -h], [0.97, 0.97, 0.98]),
    // Bawah (-Y)
    ...buildFace([-h, -h, -h], [ h, -h, -h], [ h, -h,  h], [-h, -h,  h], [0.80, 0.80, 0.83]),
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
 * Membuat VAO bidang datar (quad) 1x1 menghadap +Z (untuk Layar Monitor CCTV).
 * Format interleaved: [x, y, z, u, v] (5 float per vertex).
 *
 * @param {WebGL2RenderingContext} gl
 * @param {{ a_position: number, a_texcoord: number }} attribs
 * @returns {{ vao: WebGLVertexArrayObject, buffer: WebGLBuffer, vertexCount: number }}
 */
export function createQuadGeometry(gl, attribs) {
  const h = 0.5;
  const vertices = new Float32Array([
    -h, -h, 0,  0, 0,
     h, -h, 0,  1, 0,
     h,  h, 0,  1, 1,

    -h, -h, 0,  0, 0,
     h,  h, 0,  1, 1,
    -h,  h, 0,  0, 1,
  ]);

  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const stride = 5 * Float32Array.BYTES_PER_ELEMENT;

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

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  return { vao, buffer, vertexCount: 6 };
}

// TODO [AYI - S2]:
// - Cek orientasi UV semua sisi kubus setelah tekstur Lafuan terpasang (pastikan tidak terbalik kiri-kanan).
// - Jika perlu, tambahkan helper geometri prosedural tambahan (misal bingkai bevel atau lampu plafon).
