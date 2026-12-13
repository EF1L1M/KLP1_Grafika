/**
 * ============================================================================
 * js/textures.js — Loader Tekstur WebGL 2, Fallback 1x1, & Mipmap
 * ============================================================================
 * PIC         : Lafuan / @LafuanNaufal (Peran A — Syarat Wajib S3)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama key map return)
 *   - loadAllTextures(gl) -> Promise<{ pasir, karang, backdrop, sisik }>
 * ============================================================================
 */

/**
 * Daftar 4 aset gambar lokal milik tim di `assets/textures/`.
 *
 * Dibuat secara prosedural oleh tools/buat_tekstur.py (tiap file < 300 KB).
 */
export const TEXTURE_MANIFEST = {
  pasir: {
    url: "assets/textures/pasir.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [216, 194, 146, 255], // Warna pasir hangat sementara
  },
  karang: {
    url: "assets/textures/karang.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [122, 114, 108, 255], // Warna batu karang sementara
  },
  backdrop: {
    url: "assets/textures/backdrop_laut.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [16, 78, 118, 255], // Biru laut dalam sementara
  },
  sisik: {
    url: "assets/textures/sisik_ikan.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [242, 245, 248, 255], // Putih netral agar u_tintColor ikan tampil cerah
  },
};

/**
 * Membuat tekstur fallback 1x1 piksel solid agar render langsung aman tanpa
 * warning WebGL ketika gambar sedang dimuat atau belum tersedia di disk.
 */
export function createFallbackTexture(gl, rgba = [200, 200, 200, 255]) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(rgba)
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}

/**
 * Memuat satu gambar lokal menjadi WebGLTexture dengan flip Y, mipmap,
 * filtering trilinear (LINEAR_MIPMAP_LINEAR), dan wrap mode sesuai konfigurasi.
 */
export function loadTexture(gl, { url, wrap = "CLAMP_TO_EDGE", fallbackRGBA }) {
  const texture = createFallbackTexture(gl, fallbackRGBA);
  const glWrap = wrap === "REPEAT" ? gl.REPEAT : gl.CLAMP_TO_EDGE;

  return new Promise((resolve) => {
    const img = new Image();

    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      // Baris pertama gambar = atas, sedangkan V=0 WebGL = bawah, jadi dibalik
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      // Mipmap + trilinear: mengurangi kedip/aliasing saat objek jauh
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, glWrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, glWrap);

      gl.bindTexture(gl.TEXTURE_2D, null);
      resolve({ texture, loaded: true, url });
    };

    img.onerror = () => {
      console.warn(
        `[S3 Textures] File "${url}" belum ditemukan — memakai tekstur fallback 1x1 sementara.`
      );
      resolve({ texture, loaded: false, url });
    };

    img.src = url;
  });
}

/**
 * Memuat seluruh tekstur akuarium secara paralel via Promise.all.
 * Kontrak return: Promise<{ pasir, karang, backdrop, sisik }>
 */
export async function loadAllTextures(gl) {
  const entries = Object.entries(TEXTURE_MANIFEST);
  const results = await Promise.all(
    entries.map(async ([key, config]) => {
      const res = await loadTexture(gl, config);
      return [key, res.texture];
    })
  );
  return Object.fromEntries(results);
}
