/**
 * ============================================================================
 * js/shaders.js — Program Shader GLSL ES 3.00 (Scene 3D & Post-Process Air)
 * ============================================================================
 * PIC         : Lafuan / @LafuanNaufal (Peran A — Syarat Wajib S1)
 * Kontrak API : (PRD Bagian 5.3 — JANGAN ubah nama properti return)
 *   - createSceneProgram(gl)      -> { program, attribs, uniforms }
 *   - createUnderwaterProgram(gl) -> { program, attribs, uniforms }
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 1. SHADER ADEGAN 3D (sceneProgram) — dipakai pada Pass 1 (ke sceneFBO)
// ---------------------------------------------------------------------------
const SCENE_VS_SOURCE = `#version 300 es
precision highp float;

in vec3 a_position; // posisi vertex kubus (ruang lokal)
in vec2 a_texcoord; // koordinat UV 0..1 tiap sisi
in vec3 a_color;    // warna/kecerahan tiap sisi

uniform mat4 u_mvp;    // Projection * View * Model
uniform vec2 u_uvScale; // jumlah pengulangan tekstur

out vec2 v_texcoord; // UV setelah diskala, diinterpolasi ke FS
out vec3 v_color;    // warna sisi, diinterpolasi ke FS

void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_texcoord = a_texcoord * u_uvScale;
  v_color = a_color;
}
`;

const SCENE_FS_SOURCE = `#version 300 es
precision mediump float;

in vec2 v_texcoord; // UV dari vertex shader
in vec3 v_color;    // warna sisi dari vertex shader

uniform sampler2D u_texture; // tekstur objek
uniform vec3 u_tintColor;    // warna pengali per objek
uniform int u_useTexture;    // 1 = pakai tekstur, 0 = warna solid
uniform float u_alpha;       // transparansi (air, gelembung)

out vec4 outColor; // warna piksel ke color attachment FBO

void main() {
  vec3 baseColor = v_color * u_tintColor;
  if (u_useTexture == 1) {
    vec4 texColor = texture(u_texture, v_texcoord);
    outColor = vec4(texColor.rgb * baseColor, texColor.a * u_alpha);
  } else {
    outColor = vec4(baseColor, u_alpha);
  }
}
`;

// ---------------------------------------------------------------------------
// 2. SHADER PASCA-PROSES BAWAH AIR (underwaterProgram) — khusus Pass 2
//    u_mode: 0 = Bawah Air Normal, 1 = Laut Dalam, 2 = Off / Pass-Through
// ---------------------------------------------------------------------------
const POST_VS_SOURCE = `#version 300 es
precision highp float;

in vec2 a_position; // sudut quad dalam NDC -1..1
in vec2 a_texcoord; // UV 0..1 untuk membaca tekstur FBO

out vec2 v_texcoord; // UV diteruskan ke FS

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texcoord = a_texcoord;
}
`;

const POST_FS_SOURCE = `#version 300 es
precision highp float; // highp agar animasi tetap halus saat u_time besar

in vec2 v_texcoord; // UV layar 0..1

uniform sampler2D u_sceneTexture; // hasil render Pass 1
uniform float u_time;             // waktu berjalan (detik)
uniform int u_mode;               // 0 = Normal, 1 = Laut Dalam, 2 = Off

out vec4 outColor; // warna akhir ke kanvas

// Pola caustics: dua gelombang saling membelokkan, lalu puncaknya
// dipertajam menjadi garis-garis cahaya tipis (hasil 0..1).
float causticPattern(vec2 p, float t) {
  p += vec2(sin(p.y * 1.7 + t * 0.9), cos(p.x * 1.3 - t * 0.7)) * 0.6;
  float w = sin(p.x * 2.0 + t) + sin(p.y * 2.3 - t * 1.2) + sin((p.x + p.y) * 1.4 + t * 0.6);
  return pow(clamp(1.0 - abs(w) * 0.7, 0.0, 1.0), 3.0);
}

void main() {
  // Mode 3 (u_mode == 2): pass-through murni sebagai pembanding
  if (u_mode == 2) {
    outColor = texture(u_sceneTexture, v_texcoord);
    return;
  }

  // Distorsi gelombang (CLAMP_TO_EDGE pada FBO mencegah bocor tepi)
  vec2 uv = v_texcoord;
  float waveScale = (u_mode == 1) ? 0.75 : 1.0;
  float t = u_time * waveScale;
  uv.x += sin(uv.y * 18.0 + t * 2.5) * 0.004 * waveScale;
  uv.y += cos(uv.x * 14.0 + t * 2.0) * 0.003 * waveScale;

  vec3 color = texture(u_sceneTexture, uv).rgb;

  // Koreksi aspek agar pola caustics tidak gepeng
  vec2 size = vec2(textureSize(u_sceneTexture, 0));
  vec2 p = vec2(uv.x * size.x / size.y, uv.y) * 9.0;

  // Jarak dari pusat layar, dasar vignette
  float dist = length(v_texcoord - 0.5);

  if (u_mode == 1) {
    // Laut Dalam: tint biru gelap, makin gelap ke bawah, vignette kuat
    color *= vec3(0.45, 0.68, 0.88);
    color *= mix(0.62, 1.05, smoothstep(0.0, 1.0, v_texcoord.y));
    float ripple = causticPattern(p * 0.6, t * 0.6);
    color += vec3(0.01, 0.04, 0.07) * ripple * smoothstep(0.45, 1.0, v_texcoord.y);
    color *= mix(1.0, 0.35, smoothstep(0.2, 0.75, dist));
  } else {
    // Bawah Air Normal: tint biru-toska, caustics, vignette lembut
    color *= vec3(0.78, 0.94, 1.05);
    float light = causticPattern(p, t * 1.4);
    float topMask = smoothstep(0.35, 1.0, v_texcoord.y);
    color += vec3(0.07, 0.13, 0.14) * light * (0.2 + 0.8 * topMask);
    color *= mix(1.0, 0.76, smoothstep(0.25, 0.75, dist));
  }

  outColor = vec4(color, 1.0);
}
`;

// ---------------------------------------------------------------------------
// HELPER KOMPILASI & LINKING MANUAL (S1)
// ---------------------------------------------------------------------------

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

  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

// ---------------------------------------------------------------------------
// KONTRAK EKSPOR MODUL LAFUAN (PRD Bagian 5.3)
// ---------------------------------------------------------------------------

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
      u_alpha: gl.getUniformLocation(program, "u_alpha"),
    },
  };
}

export function createUnderwaterProgram(gl) {
  const program = linkProgram(gl, POST_VS_SOURCE, POST_FS_SOURCE, "underwaterProgram");
  return {
    program,
    attribs: {
      a_position: gl.getAttribLocation(program, "a_position"),
      a_texcoord: gl.getAttribLocation(program, "a_texcoord"),
    },
    uniforms: {
      u_sceneTexture: gl.getUniformLocation(program, "u_sceneTexture"),
      u_time: gl.getUniformLocation(program, "u_time"),
      u_mode: gl.getUniformLocation(program, "u_mode"),
    },
  };
}
