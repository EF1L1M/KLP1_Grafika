/**
 * ============================================================================
 * js/fbo.js — Framebuffer Object (FBO) untuk Post-Processing Efek Bawah Air
 * ============================================================================
 * PIC         : Zaky / @zaky37 (Peran B — Syarat Wajib S4)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama fungsi & properti return)
 *   - createSceneFBO(gl, width, height) -> { fbo, colorTexture, depthBuffer, width, height }
 *   - resizeSceneFBO(gl, fboObj, width, height)
 *   - bindSceneFBO(gl, fboObj)
 *   - bindDefaultFramebuffer(gl, canvas)
 *   - disposeSceneFBO(gl, fboObj)
 * ============================================================================
 */

/**
 * Membuat FBO seukuran kanvas dengan:
 * - COLOR_ATTACHMENT0: tekstur RGBA (LINEAR, CLAMP_TO_EDGE agar distorsi UV tidak bocor)
 * - DEPTH_ATTACHMENT : Renderbuffer DEPTH_COMPONENT16 agar DEPTH_TEST akurat pada Pass 1
 */
export function createSceneFBO(gl, width, height) {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));

  const colorTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, colorTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);

  const depthBuffer = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);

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

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`[S4 FBO Error] Framebuffer tidak lengkap (status: 0x${status.toString(16)})`);
  }

  return { fbo, colorTexture, depthBuffer, width: w, height: h };
}

/**
 * Menyesuaikan ukuran tekstur & depth renderbuffer FBO saat jendela di-resize
 * tanpa membuat objek GPU baru (mencegah kebocoran VRAM & aman jika w/h = 0).
 */
export function resizeSceneFBO(gl, fboObj, width, height) {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (fboObj.width === w && fboObj.height === h) return;

  gl.bindTexture(gl.TEXTURE_2D, fboObj.colorTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  gl.bindRenderbuffer(gl.RENDERBUFFER, fboObj.depthBuffer);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);

  fboObj.width = w;
  fboObj.height = h;

  gl.bindFramebuffer(gl.FRAMEBUFFER, fboObj.fbo);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    console.warn(`[S4 FBO Warning] Status setelah resize: 0x${status.toString(16)}`);
  }
}

/** Mengaktifkan FBO sebagai target render Pass 1 & menyesuaikan viewport. */
export function bindSceneFBO(gl, fboObj) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboObj.fbo);
  gl.viewport(0, 0, fboObj.width, fboObj.height);
}

/** Mengembalikan target render ke kanvas utama (Pass 2) & menyesuaikan viewport. */
export function bindDefaultFramebuffer(gl, canvas) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
}

/** Melepaskan seluruh resource GPU milik FBO saat tab/halaman ditutup. */
export function disposeSceneFBO(gl, fboObj) {
  if (!fboObj) return;
  if (fboObj.fbo) gl.deleteFramebuffer(fboObj.fbo);
  if (fboObj.colorTexture) gl.deleteTexture(fboObj.colorTexture);
  if (fboObj.depthBuffer) gl.deleteRenderbuffer(fboObj.depthBuffer);
}

// TODO [ZAKY - S4]:
// - Uji resize & minimize/restore jendela Chrome — pastikan 0 error WebGL pada FBO.
// - Catat nomor baris fungsi createSceneFBO & resizeSceneFBO untuk laporan S4.
