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
uniform float u_alpha;

out vec4 outColor;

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
precision mediump float;

in vec2 a_position;
in vec2 a_texcoord;

out vec2 v_texcoord;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texcoord = a_texcoord;
}
`;

const POST_FS_SOURCE = `#version 300 es
precision mediump float;

in vec2 v_texcoord;

uniform sampler2D u_sceneTexture;
uniform float u_time;
uniform int u_mode; // 0 = Normal, 1 = Laut Dalam, 2 = Off (Pass-Through)

out vec4 outColor;

void main() {
  // Mode 3 (u_mode == 2): Pass-Through murni tanpa distorsi/tint untuk perbandingan
  if (u_mode == 2) {
    outColor = texture(u_sceneTexture, v_texcoord);
    return;
  }

  // Distorsi gelombang bawah air (CLAMP_TO_EDGE pada FBO mencegah bocor tepi)
  vec2 uv = v_texcoord;
  float waveScale = (u_mode == 1) ? 0.75 : 1.0;
  uv.x += sin(uv.y * 18.0 + u_time * 2.5) * 0.004 * waveScale;
  uv.y += cos(uv.x * 14.0 + u_time * 2.0) * 0.003 * waveScale;

  vec3 color = texture(u_sceneTexture, uv).rgb;

  // Vignette lembut di keempat tepi layar
  float dist = length(v_texcoord - 0.5);
  float vignette = smoothstep(0.9, 0.25, dist);

  // TODO [LAFUAN - S1]:
  // 1. Sempurnakan kilau caustics (riak cahaya matahari) di bagian atas layar (v_texcoord.y > 0.5).
  // 2. Tuning tint warna air & vignette Mode 0 (Normal) vs Mode 1 (Laut Dalam) setelah tekstur asli masuk.
  // 3. Tambahkan komentar ringkas di tiap uniform/variabel untuk laporan S1 & tanya jawab.
  if (u_mode == 1) {
    // Mode 2: Laut Dalam (biru gelap + vignette lebih kuat)
    color *= vec3(0.48, 0.70, 0.90);
    color *= (0.48 + 0.52 * vignette);
  } else {
    // Mode 1: Bawah Air Normal (biru-toska + caustics ringan)
    float caustic = sin(uv.x * 24.0 + u_time * 2.2) * cos(uv.y * 18.0 - u_time * 1.7);
    float topMask = smoothstep(0.35, 1.0, v_texcoord.y);
    color *= vec3(0.78, 0.94, 1.05);
    color += vec3(0.03, 0.06, 0.07) * max(0.0, caustic) * topMask;
    color *= (0.76 + 0.24 * vignette);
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
