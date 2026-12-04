/**
 * ============================================================================
 * js/shaders.js — Program Shader GLSL ES 3.00 (Scene & Layar CCTV)
 * ============================================================================
 * PIC         : Lafuan (Peran A — Syarat Wajib S1)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama properti return)
 *   - createSceneProgram(gl) -> { program, attribs, uniforms }
 *   - createCctvProgram(gl)  -> { program, attribs, uniforms }
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 1. SHADER UTAMA GALERI (sceneProgram) — dipakai di Pass 1 & Pass 2
// ---------------------------------------------------------------------------
const SCENE_VS_SOURCE = `#version 300 es
precision mediump float;

in vec3 a_position;
in vec2 a_texcoord;
in vec3 a_color;

uniform mat4 u_mvp;
uniform vec2 u_uvScale;

out vec2 v_texcoord;
out vec3 v_color;

void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_texcoord = a_texcoord * u_uvScale;
  v_color = a_color;
}
`;

const SCENE_FS_SOURCE = `#version 300 es
precision mediump float;

in vec2 v_texcoord;
in vec3 v_color;

uniform sampler2D u_texture;
uniform vec3 u_tintColor;
uniform int u_useTexture;

out vec4 outColor;

void main() {
  vec3 baseColor = v_color * u_tintColor;
  if (u_useTexture == 1) {
    vec4 texColor = texture(u_texture, v_texcoord);
    outColor = vec4(texColor.rgb * baseColor, texColor.a);
  } else {
    outColor = vec4(baseColor, 1.0);
  }
}
`;

// ---------------------------------------------------------------------------
// 2. SHADER LAYAR MONITOR CCTV (cctvProgram) — khusus Pass 2
// ---------------------------------------------------------------------------
const CCTV_VS_SOURCE = `#version 300 es
precision mediump float;

in vec3 a_position;
in vec2 a_texcoord;

uniform mat4 u_mvp;

out vec2 v_texcoord;

void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_texcoord = a_texcoord;
}
`;

const CCTV_FS_SOURCE = `#version 300 es
precision mediump float;

in vec2 v_texcoord;

uniform sampler2D u_cctvTexture;
uniform int u_mode;   // 0 = Normal, 1 = Night Vision, 2 = Retro Grayscale
uniform float u_time;

out vec4 outColor;

void main() {
  vec3 color = texture(u_cctvTexture, v_texcoord).rgb;

  // Efek scanline halus bergerak (dasar — silakan sempurnakan!)
  float scanline = 0.94 + 0.06 * sin(v_texcoord.y * 180.0 + u_time * 4.0);

  // Efek vignette di tepi layar CCTV
  vec2 centered = v_texcoord - 0.5;
  float dist = length(centered);
  float vignette = smoothstep(0.85, 0.25, dist);

  if (u_mode == 1) {
    // Mode 2: Night Vision (hijau + scanline lebih terasa)
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    color = vec3(lum * 0.2, lum * 1.15, lum * 0.25) * scanline;
  } else if (u_mode == 2) {
    // Mode 3: Retro Grayscale + kontras + vignette
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    color = vec3(lum) * scanline * (0.75 + 0.25 * vignette);
  } else {
    // Mode 1: Normal CCTV dengan scanline sangat tipis
    color = color * (0.97 + 0.03 * scanline);
  }

  // TODO [LAFUAN - S1]:
  // 1. Sempurnakan efek Night Vision (misal noise halus berbasis u_time / kontras).
  // 2. Sempurnakan indikator titik merah berkedip ("REC") di pojok kanan atas layar
  //    (sesuaikan posisi & radius UV agar proposional dengan rasio 2.6 x 1.6).
  // 3. Tambahkan garis bingkai tipis (crosshair / sudut kamera) jika ingin tampilan CCTV lebih realistis.
  vec2 recCenter = vec2(0.92, 0.88);
  float recDist = length((v_texcoord - recCenter) * vec2(1.6, 1.0));
  bool recBlink = mod(floor(u_time * 2.0), 2.0) < 1.0;
  if (recBlink && recDist < 0.032) {
    color = vec3(0.95, 0.12, 0.12);
  }

  outColor = vec4(color * (0.85 + 0.15 * vignette), 1.0);
}
`;

// ---------------------------------------------------------------------------
// HELPER KOMPILASI & LINK SHADER MANUAL (S1)
// ---------------------------------------------------------------------------

/**
 * Mengompilasi satu shader (VERTEX_SHADER atau FRAGMENT_SHADER) secara manual.
 */
export function compileShader(gl, type, source, label = "shader") {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`[S1 Shader Compile Error - ${label}]: ${info}`);
  }
  return shader;
}

/**
 * Menghubungkan (link) Vertex Shader dan Fragment Shader menjadi WebGLProgram.
 */
export function linkProgram(gl, vsSource, fsSource, label = "program") {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, `${label}:VS`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, `${label}:FS`);

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error(`[S1 Program Link Error - ${label}]: ${info}`);
  }

  // Shader object dapat dilepas setelah program berhasil di-link
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

// ---------------------------------------------------------------------------
// KONTRAK EKSPOR MODUL LAFUAN (PRD Bagian 5.3)
// ---------------------------------------------------------------------------

/**
 * Membuat program shader utama untuk seluruh objek 3D galeri.
 * Kontrak return:
 * {
 *   program,
 *   attribs: { a_position, a_texcoord, a_color },
 *   uniforms: { u_mvp, u_uvScale, u_texture, u_tintColor, u_useTexture }
 * }
 */
export function createSceneProgram(gl) {
  const program = linkProgram(gl, SCENE_VS_SOURCE, SCENE_FS_SOURCE, "sceneProgram");
  return {
    program,
    attribs: {
      a_position: gl.getAttribLocation(program, "a_position"),
      a_texcoord: gl.getAttribLocation(program, "a_texcoord"),
      a_color: gl.getAttribLocation(program, "a_color"),
    },
    uniforms: {
      u_mvp: gl.getUniformLocation(program, "u_mvp"),
      u_uvScale: gl.getUniformLocation(program, "u_uvScale"),
      u_texture: gl.getUniformLocation(program, "u_texture"),
      u_tintColor: gl.getUniformLocation(program, "u_tintColor"),
      u_useTexture: gl.getUniformLocation(program, "u_useTexture"),
    },
  };
}

/**
 * Membuat program shader khusus layar Monitor CCTV (Pass 2).
 * Kontrak return:
 * {
 *   program,
 *   attribs: { a_position, a_texcoord },
 *   uniforms: { u_mvp, u_cctvTexture, u_mode, u_time }
 * }
 */
export function createCctvProgram(gl) {
  const program = linkProgram(gl, CCTV_VS_SOURCE, CCTV_FS_SOURCE, "cctvProgram");
  return {
    program,
    attribs: {
      a_position: gl.getAttribLocation(program, "a_position"),
      a_texcoord: gl.getAttribLocation(program, "a_texcoord"),
    },
    uniforms: {
      u_mvp: gl.getUniformLocation(program, "u_mvp"),
      u_cctvTexture: gl.getUniformLocation(program, "u_cctvTexture"),
      u_mode: gl.getUniformLocation(program, "u_mode"),
      u_time: gl.getUniformLocation(program, "u_time"),
    },
  };
}
