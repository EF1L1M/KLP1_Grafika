/**
 * ============================================================================
 * js/fbo.js — Framebuffer Object (FBO) untuk Render-to-Texture Live CCTV
 * ============================================================================
 * PIC         : Zaky (Peran B — Syarat Wajib S4)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama properti return)
 *   - createCctvFBO(gl, width, height) -> { fbo, colorTexture, depthBuffer, width, height }
 * ============================================================================
 */

/**
 * Membuat Framebuffer off-screen beserta Color Texture Attachment (RGBA)
 * dan Depth Renderbuffer Attachment (DEPTH_COMPONENT16).
 *
 * Default resolusi 640x400 (rasio 16:10 mendekati skala layar monitor 2.6 x 1.6)
 * agar tangkapan CCTV tidak terlihat gepeng (PRD Bagian 4 S4).
 *
 * @param {WebGL2RenderingContext} gl
 * @param {number} [width=640]
 * @param {number} [height=400]
 * @returns {{
 *   fbo: WebGLFramebuffer,
 *   colorTexture: WebGLTexture,
 *   depthBuffer: WebGLRenderbuffer,
 *   width: number,
 *   height: number
 * }}
 */
export function createCctvFBO(gl, width = 640, height = 400) {
  // 1. Buat tekstur warna kosong sebagai target render Pass 1
  const colorTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, colorTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);

  // 2. Buat Depth Renderbuffer agar DEPTH_TEST tetap akurat saat merender CCTV
  const depthBuffer = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);

  // 3. Rakit Framebuffer Object (FBO)
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    colorTexture,
    0
  );
  gl.framebufferRenderbuffer(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.RENDERBUFFER,
    depthBuffer
  );

  // 4. Validasi kelengkapan FBO (PRD Bagian 4 S4)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`[S4 FBO Error] Framebuffer tidak lengkap (status: 0x${status.toString(16)})`);
  }

  return { fbo, colorTexture, depthBuffer, width, height };
}

/**
 * Mengaktifkan FBO sebagai target render (Pass 1) dan menyesuaikan viewport.
 */
export function bindCctvFBO(gl, cctvFbo) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, cctvFbo.fbo);
  gl.viewport(0, 0, cctvFbo.width, cctvFbo.height);
}

/**
 * Mengembalikan target render ke kanvas utama (Pass 2) dan menyesuaikan viewport.
 */
export function bindDefaultFramebuffer(gl, canvas) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
}

// TODO [ZAKY - S4]:
// 1. Uji di Chrome DevTools: pastikan tidak ada warning "GL_INVALID_OPERATION: Feedback loop"
//    saat Pass 1 berjalan (layar monitor CCTV tidak boleh dirender pada Pass 1).
// 2. Dokumentasikan alur Pass 1 -> Pass 2 beserta ukuran viewport & attachment FBO untuk
//    Tabel Render Pass di laporan Pertemuan 16.
// 3. (Opsional) Tambahkan fungsi disposeCctvFBO(gl, cctvFbo) untuk pembersihan memori GPU.
