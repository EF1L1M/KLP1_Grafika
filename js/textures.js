/**
 * ============================================================================
 * js/textures.js — Loader Tekstur WebGL 2, Mipmap, & Fallback 1x1
 * ============================================================================
 * PIC         : Lafuan (Peran A — Syarat Wajib S3)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama key map return)
 *   - loadAllTextures(gl) -> Promise<{ lantai, dinding, karya1, karya2, karya3, karya4, karya5 }>
 * ============================================================================
 */

/**
 * Daftar seluruh aset tekstur lokal milik tim (PRD Bagian 4 S3 & 5.2).
 *
 * TODO [LAFUAN - S3]:
 * 1. Siapkan 7 file gambar asli di folder `assets/textures/` dengan nama persis di bawah ini
 *    (rekomendasi 512x512 atau 1024x1024, < 300 KB per gambar).
 * 2. Pastikan `lantai.jpg` dan `dinding.jpg` terlihat rapi saat diulang (REPEAT).
 * 3. Pastikan `karya1` s.d. `karya5` tidak terbalik (UNPACK_FLIP_Y_WEBGL = true) dan
 *    pinggirannya bersih (CLAMP_TO_EDGE).
 */
export const TEXTURE_MANIFEST = {
  lantai: {
    url: "assets/textures/lantai.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [165, 160, 152, 255],
  },
  dinding: {
    url: "assets/textures/dinding.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [232, 229, 222, 255],
  },
  karya1: {
    url: "assets/textures/karya1_lafuan.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [59, 130, 246, 255], // Biru placeholder sebelum gambar diisi
  },
  karya2: {
    url: "assets/textures/karya2_zaky.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [16, 185, 129, 255], // Hijau placeholder
  },
  karya3: {
    url: "assets/textures/karya3_ayi.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [245, 158, 11, 255], // Kuning-oranye placeholder
  },
  karya4: {
    url: "assets/textures/karya4_tim.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [139, 92, 246, 255], // Ungu placeholder
  },
  karya5: {
    url: "assets/textures/karya5_patung.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [236, 72, 153, 255], // Magenta placeholder
  },
};

/**
 * Membuat tekstur placeholder 1x1 piksel solid agar adegan langsung bisa
 * dirender tanpa error saat gambar sedang dimuat atau belum tersedia di disk.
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
      // Membalik sumbu Y agar koordinat (0,0) gambar cocok dengan UV WebGL (kiri-bawah)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      // WebGL 2 mendukung mipmap untuk tekstur berukuran non-power-of-two (NPOT)
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, glWrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, glWrap);

      gl.bindTexture(gl.TEXTURE_2D, null);
      resolve({ texture, loaded: true, url });
    };

    img.onerror = () => {
      // Tetap gunakan fallback 1x1 agar tim lain (Zaky & Ayi) tetap bisa menguji kode
      console.warn(
        `[S3 Textures] File "${url}" belum ditemukan — memakai tekstur fallback 1x1 sementara.`
      );
      resolve({ texture, loaded: false, url });
    };

    img.src = url;
  });
}

/**
 * Memuat seluruh tekstur proyek secara paralel menggunakan Promise.all.
 * Kontrak return: Promise<{ lantai, dinding, karya1, karya2, karya3, karya4, karya5 }>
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
