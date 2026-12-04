/**
 * ============================================================================
 * js/textures.js — Loader Tekstur WebGL 2, Mipmap, & Fallback 1x1
 * ============================================================================
 * PIC         : Lafuan (Peran A — Syarat Wajib S3)
 * Kontrak API : (PRD Bagian 5.3)
 *   - loadAllTextures(gl) -> Promise<{ lantai, dinding, karya1, karya2, karya3, karya4, karya5 }>
 * Fitur S3    :
 *   - Pembalikan sumbu Y (UNPACK_FLIP_Y_WEBGL = true) agar gambar tidak terbalik
 *   - Mipmap otomatis (gl.generateMipmap) + trilinear (LINEAR_MIPMAP_LINEAR)
 *   - Wrap REPEAT untuk lantai & dinding, CLAMP_TO_EDGE untuk seluruh lukisan
 *   - Pemuatan paralel via Promise.all dengan fallback tekstur 1x1 solid
 * ============================================================================
 */

export const TEXTURE_MANIFEST = {
  lantai: {
    url: "assets/textures/lantai.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [195, 190, 182, 255],
  },
  dinding: {
    url: "assets/textures/dinding.jpg",
    wrap: "REPEAT",
    fallbackRGBA: [232, 229, 222, 255],
  },
  karya1: {
    url: "assets/textures/karya1_lafuan.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [59, 130, 246, 255],
  },
  karya2: {
    url: "assets/textures/karya2_zaky.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [16, 185, 129, 255],
  },
  karya3: {
    url: "assets/textures/karya3_ayi.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [245, 158, 11, 255],
  },
  karya4: {
    url: "assets/textures/karya4_tim.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [139, 92, 246, 255],
  },
  karya5: {
    url: "assets/textures/karya5_patung.jpg",
    wrap: "CLAMP_TO_EDGE",
    fallbackRGBA: [236, 72, 153, 255],
  },
};

/**
 * Membuat tekstur placeholder 1x1 piksel solid sebagai fallback sementara
 * sebelum gambar dari disk selesai dimuat.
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
 * Memuat satu gambar lokal menjadi WebGLTexture dengan konfigurasi:
 * - UNPACK_FLIP_Y_WEBGL = true (menyamakan orientasi gambar & UV WebGL)
 * - generateMipmap + LINEAR_MIPMAP_LINEAR (anti-aliasing saat kamera menjauh)
 * - LINEAR untuk pembesaran (TEXTURE_MAG_FILTER)
 * - Wrap REPEAT atau CLAMP_TO_EDGE sesuai jenis objek
 */
export function loadTexture(gl, { url, wrap = "CLAMP_TO_EDGE", fallbackRGBA }) {
  const texture = createFallbackTexture(gl, fallbackRGBA);
  const glWrap = wrap === "REPEAT" ? gl.REPEAT : gl.CLAMP_TO_EDGE;

  return new Promise((resolve) => {
    const img = new Image();

    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      // WebGL 2 mendukung generateMipmap pada tekstur NPOT secara native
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
        `[S3 Textures] Gagal memuat "${url}" — menggunakan tekstur fallback 1x1.`
      );
      resolve({ texture, loaded: false, url });
    };

    img.src = url;
  });
}

/**
 * Memuat seluruh tekstur proyek secara asinkron & paralel via Promise.all.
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
