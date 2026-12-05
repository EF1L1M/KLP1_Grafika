/**
 * ============================================================================
 * js/mat4.js — Pustaka Matriks 4x4 Manual (Column-Major, WebGL 2)
 * ============================================================================
 * PIC         : Ayi / @EF1L1M (Peran C — Syarat Wajib S2)
 * Tanggung    : Menyediakan operasi matriks MVP & invers matriks untuk
 *               ray-plane intersection klik pelet tanpa pustaka 3D eksternal.
 * Format      : Float32Array(16) tata letak column-major (indeks = col * 4 + row).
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

  /** Perkalian dua matriks 4x4: out = a * b. */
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
   */
  lookAt(eye, target, up) {
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    const zLen = Math.hypot(zx, zy, zz);
    if (zLen === 0) {
      zz = 1;
    } else {
      zx /= zLen;
      zy /= zLen;
      zz /= zLen;
    }

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    const xLen = Math.hypot(xx, xy, xz);
    if (xLen === 0) {
      xx = 1;
      xy = 0;
      xz = 0;
    } else {
      xx /= xLen;
      xy /= xLen;
      xz /= xLen;
    }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const out = this.create();
    out[0] = xx;
    out[1] = yx;
    out[2] = zx;

    out[4] = xy;
    out[5] = yy;
    out[6] = zy;

    out[8] = xz;
    out[9] = yz;
    out[10] = zz;

    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    return out;
  },

  /**
   * Menyusun matriks Model M = T * Ry * Rx * Rz * S sesuai PRD Bagian 4 S2.
   */
  composeModel({
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
  }) {
    let M = this.translation(position[0], position[1], position[2]);
    if (rotation[1]) M = this.multiply(M, this.rotationY(rotation[1]));
    if (rotation[0]) M = this.multiply(M, this.rotationX(rotation[0]));
    if (rotation[2]) M = this.multiply(M, this.rotationZ(rotation[2]));
    return this.multiply(M, this.scaling(scale[0], scale[1], scale[2]));
  },

  /**
   * Menghitung invers matriks 4x4 (mengembalikan null jika determinan ~ 0).
   * Dipakai oleh ray-plane intersection klik mouse di camera.js (PRD §4 S2 & S5).
   */
  invert(a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det =
      b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < 1e-10) return null;
    det = 1.0 / det;

    const out = new Float32Array(16);
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  },

  /** Mengalikan matriks 4x4 dengan vektor homogen [x, y, z, w]. */
  transformVec4(m, v) {
    const [x, y, z, w] = v;
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12] * w,
      m[1] * x + m[5] * y + m[9] * z + m[13] * w,
      m[2] * x + m[6] * y + m[10] * z + m[14] * w,
      m[3] * x + m[7] * y + m[11] * z + m[15] * w,
    ];
  },
};

/** Helper konversi derajat ke radian. */
export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/** Helper konversi radian ke derajat. */
export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}
