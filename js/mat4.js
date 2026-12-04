/**
 * ============================================================================
 * js/mat4.js — Pustaka Matriks 4x4 Manual (Column-Major, WebGL 2)
 * ============================================================================
 * PIC         : Ayi (Peran C — Syarat Wajib S2)
 * Tanggung    : Menyediakan operasi matriks Model, View, Projection (MVP)
 *               tanpa pustaka 3D eksternal.
 * Format      : Float32Array(16) dengan tata letak column-major (standar GLSL).
 *               Elemen baris r, kolom c berada di indeks (c * 4 + r).
 * ============================================================================
 */

export const mat4 = {
  /** Membuat matriks identitas 4x4 baru. */
  create() {
    const out = new Float32Array(16);
    out[0] = 1;
    out[5] = 1;
    out[10] = 1;
    out[15] = 1;
    return out;
  },

  /** Alias untuk membuat matriks identitas 4x4 baru. */
  identity() {
    return this.create();
  },

  /**
   * Perkalian dua matriks 4x4: out = a * b.
   * Urutan penerapan transformasi pada vektor v: (a * b) * v = a * (b * v).
   */
  multiply(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4 + 0];
      const b1 = b[col * 4 + 1];
      const b2 = b[col * 4 + 2];
      const b3 = b[col * 4 + 3];

      out[col * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  },

  /** Matriks translasi T(tx, ty, tz). */
  translation(tx, ty, tz) {
    const out = this.create();
    out[12] = tx;
    out[13] = ty;
    out[14] = tz;
    return out;
  },

  /** Matriks skala S(sx, sy, sz). */
  scaling(sx, sy, sz) {
    const out = this.create();
    out[0] = sx;
    out[5] = sy;
    out[10] = sz;
    return out;
  },

  /** Matriks rotasi terhadap sumbu X sebesar rad (radian). */
  rotationX(rad) {
    const out = this.create();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    out[5] = c;
    out[6] = s;
    out[9] = -s;
    out[10] = c;
    return out;
  },

  /** Matriks rotasi terhadap sumbu Y sebesar rad (radian). */
  rotationY(rad) {
    const out = this.create();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    out[0] = c;
    out[2] = -s;
    out[8] = s;
    out[10] = c;
    return out;
  },

  /** Matriks rotasi terhadap sumbu Z sebesar rad (radian). */
  rotationZ(rad) {
    const out = this.create();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    out[0] = c;
    out[1] = s;
    out[4] = -s;
    out[5] = c;
    return out;
  },

  /**
   * Matriks proyeksi perspektif WebGL (NDC Z di [-1, +1]).
   * @param {number} fovRad - Sudut pandang vertikal dalam radian
   * @param {number} aspect - Rasio lebar / tinggi viewport
   * @param {number} near   - Jarak bidang potong dekat (> 0)
   * @param {number} far    - Jarak bidang potong jauh (> near)
   */
  perspective(fovRad, aspect, near, far) {
    const out = new Float32Array(16);
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1.0 / (near - far);

    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  },

  /**
   * Matriks View dari posisi kamera (eye) menatap titik (target) dengan vektor atas (up).
   * Digunakan oleh Kamera CCTV pada Pass 1 (PRD Bagian 4 S2).
   */
  lookAt(eye, target, up) {
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    let zLen = Math.hypot(zx, zy, zz);
    if (zLen === 0) {
      zz = 1;
    } else {
      zx /= zLen;
      zy /= zLen;
      zz /= zLen;
    }

    // xAxis = normalize(up x zAxis)
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xLen = Math.hypot(xx, xy, xz);
    if (xLen === 0) {
      xx = 1;
      xy = 0;
      xz = 0;
    } else {
      xx /= xLen;
      xy /= xLen;
      xz /= xLen;
    }

    // yAxis = zAxis x xAxis
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const out = this.create();
    out[0] = xx;
    out[1] = yx;
    out[2] = zx;
    out[3] = 0;

    out[4] = xy;
    out[5] = yy;
    out[6] = zy;
    out[7] = 0;

    out[8] = xz;
    out[9] = yz;
    out[10] = zz;
    out[11] = 0;

    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  },

  /**
   * Menyusun matriks Model M = T * Ry * Rx * S sesuai PRD Bagian 4 S2.
   * @param {object} transform
   * @param {number[]} [transform.position=[0,0,0]]
   * @param {number[]} [transform.rotation=[0,0,0]] - [rx, ry, rz] dalam radian
   * @param {number[]} [transform.scale=[1,1,1]]
   */
  composeModel({
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
  }) {
    const T = this.translation(position[0], position[1], position[2]);
    const Ry = this.rotationY(rotation[1] || 0);
    const Rx = this.rotationX(rotation[0] || 0);
    const Rz = rotation[2] ? this.rotationZ(rotation[2]) : null;
    const S = this.scaling(scale[0], scale[1], scale[2]);

    let M = this.multiply(T, Ry);
    M = this.multiply(M, Rx);
    if (Rz) {
      M = this.multiply(M, Rz);
    }
    return this.multiply(M, S);
  },
};

/** Helper konversi derajat ke radian. */
export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

// TODO [AYI - S2]:
// 1. Pahami & dokumentasikan nomor baris tiap fungsi (perspective, lookAt, multiply, composeModel)
//    untuk Tabel Pemetaan S2 di laporan Pertemuan 16.
// 2. Pastikan urutan komposisi P * V * M konsisten di seluruh pemanggilan scene.js & camera.js.
