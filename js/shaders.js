/**
 * ============================================================================
 * js/shaders.js — Program Shader GLSL ES 3.00 (Scene & Layar CCTV)
 * ============================================================================
 * PIC         : Lafuan (Peran A — Syarat Wajib S1)
 * Kontrak API : (PRD Bagian 5.3)
 *   - createSceneProgram(gl) -> { program, attribs, uniforms }
 *   - createCctvProgram(gl)  -> { program, attribs, uniforms }
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 1. SHADER UTAMA GALERI (sceneProgram) — dipakai di Pass 1 & Pass 2
//    Modulasi warna (tekstur * warna sisi * u_tintColor) diperkaya dengan
//    pencahayaan galeri sederhana (3 lampu plafon + sorotan karya + AO sudut).
// ---------------------------------------------------------------------------
const SCENE_VS_SOURCE = `#version 300 es
precision mediump float;

// Atribut per-vertex dari VAO kubus (geometry.js)
in vec3 a_position;
in vec2 a_texcoord;
in vec3 a_color;

// Uniform matriks MVP, matriks Model (untuk koordinat dunia), & skala UV
uniform mat4 u_mvp;
uniform mat4 u_model;
uniform vec2 u_uvScale;

// Data terinterpolasi menuju Fragment Shader
out vec2 v_texcoord;
out vec3 v_color;
out vec3 v_worldPos;

void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_worldPos = (u_model * vec4(a_position, 1.0)).xyz;
  v_texcoord = a_texcoord * u_uvScale;
  v_color = a_color;
}
`;

const SCENE_FS_SOURCE = `#version 300 es
precision mediump float;

in vec2 v_texcoord;
in vec3 v_color;
in vec3 v_worldPos;

// Tekstur aktif (TEXTURE0), tint objek, flag tekstur, & flag emisif (lampu/LED)
uniform sampler2D u_texture;
uniform vec3 u_tintColor;
uniform int u_useTexture;
uniform float u_emissive;

out vec4 outColor;

// Menghitung pendar cahaya galeri ringan + ambient occlusion sudut ruangan
vec3 computeGalleryLighting(vec3 p) {
  // 1. Pendar lembut dari 3 panel lampu plafon galeri
  vec3 l1 = p - vec3(0.0, 4.9, -3.6);
  vec3 l2 = p - vec3(0.0, 4.9,  0.0);
  vec3 l3 = p - vec3(0.0, 4.9,  3.6);

  float ceilingGlow =
    1.0 / (1.0 + 0.022 * dot(l1, l1)) +
    1.0 / (1.0 + 0.022 * dot(l2, l2)) +
    1.0 / (1.0 + 0.022 * dot(l3, l3));

  // 2. Aksen sorotan hangat pada 5 karya dinding & patung tengah
  float spot = 0.0;
  vec3 s0 = p - vec3( 0.0, 2.2,  0.0); // Patung kinetik
  vec3 s1 = p - vec3(-1.5, 2.1, -6.7); // Lukisan 1
  vec3 s2 = p - vec3(-5.7, 2.1, -2.0); // Lukisan 2
  vec3 s3 = p - vec3( 5.7, 2.1, -2.0); // Lukisan 3
  vec3 s4 = p - vec3(-5.7, 2.1,  2.5); // Lukisan 4
  vec3 s5 = p - vec3( 5.7, 2.1,  2.5); // Lukisan 5

  spot += 0.22 / (1.0 + 0.28 * dot(s0, s0));
  spot += 0.20 / (1.0 + 0.35 * dot(s1, s1));
  spot += 0.20 / (1.0 + 0.35 * dot(s2, s2));
  spot += 0.20 / (1.0 + 0.35 * dot(s3, s3));
  spot += 0.20 / (1.0 + 0.35 * dot(s4, s4));
  spot += 0.20 / (1.0 + 0.35 * dot(s5, s5));

  // 3. Ambient occlusion prosedural ringan di lipatan sudut dinding/lantai/plafon
  float nearX = smoothstep(4.6, 5.95, abs(p.x));
  float nearZ = smoothstep(5.6, 6.95, abs(p.z));
  float nearFloor = 1.0 - smoothstep(0.0, 0.85, p.y);
  float nearCeil = smoothstep(4.2, 4.98, p.y);

  float cornerCrease =
    nearX * nearZ * 0.20 +
    max(nearX, nearZ) * nearFloor * 0.14 +
    max(nearX, nearZ) * nearCeil * 0.10;
  float ao = clamp(1.0 - cornerCrease, 0.72, 1.0);

  float intensity = clamp((0.64 + 0.24 * ceilingGlow + spot) * ao, 0.72, 1.14);
  // Sedikit rona hangat khas pencahayaan museum
  return vec3(1.02, 1.0, 0.96) * intensity;
}

void main() {
  vec3 baseColor = v_color * u_tintColor;
  vec3 surface = baseColor;
  float alpha = 1.0;

  if (u_useTexture == 1) {
    vec4 texColor = texture(u_texture, v_texcoord);
    surface = texColor.rgb * baseColor;
    alpha = texColor.a;
  }

  // Objek emisif (panel lampu plafon, LED CCTV, lensa visor) tidak digelapkan
  vec3 light = mix(computeGalleryLighting(v_worldPos), vec3(1.0), u_emissive);
  outColor = vec4(surface * light, alpha);
}
`;

// ---------------------------------------------------------------------------
// 2. SHADER LAYAR MONITOR CCTV (cctvProgram) — khusus Pass 2 (Post-Processing)
//    Membaca tekstur hasil FBO Pass 1 (u_cctvTexture) lalu menerapkan:
//    - Mode 0: Normal CCTV (warna asli + scanline ultra-halus + overlay HUD)
//    - Mode 1: Night Vision (fosfor hijau + scanline bergerak + film grain)
//    - Mode 2: Retro Grayscale (monokrom kontras tinggi + CRT vignette + grain)
//    - Mode 3: Thermal / Infrared Vision (peta warna panas ironbow)
//    - Transisi static noise & tear singkat saat ganti sudut kamera (tombol C)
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
uniform int u_mode;           // 0 = Normal, 1 = Night Vision, 2 = Grayscale, 3 = Thermal
uniform float u_time;
uniform float u_staticAmount; // 0..1 efek gangguan sinyal singkat saat ganti kamera (C)
uniform int u_camIndex;       // 0 = CAM-1, 1 = CAM-2 (indikator saluran di pojok kiri atas)

out vec4 outColor;

// Noise pseudo-acak ringan untuk grain & static sinyal CCTV
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Peta warna termal (ironbow): biru gelap -> ungu -> merah-oranye -> kuning-putih
vec3 thermalPalette(float t) {
  vec3 c0 = vec3(0.05, 0.05, 0.26);
  vec3 c1 = vec3(0.48, 0.08, 0.56);
  vec3 c2 = vec3(0.92, 0.24, 0.10);
  vec3 c3 = vec3(1.00, 0.78, 0.12);
  vec3 c4 = vec3(1.00, 0.98, 0.86);

  if (t < 0.25) return mix(c0, c1, t / 0.25);
  if (t < 0.55) return mix(c1, c2, (t - 0.25) / 0.30);
  if (t < 0.82) return mix(c2, c3, (t - 0.55) / 0.27);
  return mix(c3, c4, (t - 0.82) / 0.18);
}

// Menggambar bingkai sudut L (corner brackets), crosshair tengah, & indikator saluran
float cctvOverlayMask(vec2 uv, int camIndex) {
  float aspect = 1.625; // Rasio fisik monitor CCTV (2.6 / 1.6)
  float m = 0.0;

  float pad = 0.055;
  float len = 0.075;
  float thickY = 0.008;
  float thickX = thickY / aspect;

  vec2 d = min(uv, 1.0 - uv);
  bool inHorizBar = (d.y > pad && d.y < pad + thickY) && (d.x > pad && d.x < pad + len / aspect);
  bool inVertBar  = (d.x > pad && d.x < pad + thickX) && (d.y > pad && d.y < pad + len);
  if (inHorizBar || inVertBar) {
    m = 1.0;
  }

  // Crosshair halus di tengah layar
  vec2 c = abs(uv - 0.5);
  bool chH = (c.y < 0.0035 && c.x > 0.008 && c.x < 0.026);
  bool chV = (c.x < 0.0035 / aspect && c.y > 0.012 && c.y < 0.040);
  if (chH || chV) {
    m = max(m, 0.55);
  }

  // Indikator saluran kamera di pojok kiri atas: 1 balok (CAM 1) atau 2 balok (CAM 2)
  bool bar1 = (uv.x > 0.085 && uv.x < 0.105 && uv.y > 0.845 && uv.y < 0.905);
  bool bar2 = (camIndex == 1) && (uv.x > 0.115 && uv.x < 0.135 && uv.y > 0.845 && uv.y < 0.905);
  if (bar1 || bar2) {
    m = max(m, 0.92);
  }

  return m;
}

void main() {
  // Efek horizontal sync tear ringan selama transisi pergantian kamera
  vec2 sampleUv = v_texcoord;
  if (u_staticAmount > 0.001) {
    float band = floor(v_texcoord.y * 24.0);
    float tear = (hash12(vec2(band, floor(u_time * 40.0))) - 0.5) * 0.08 * u_staticAmount;
    sampleUv.x = clamp(sampleUv.x + tear, 0.0, 1.0);
  }

  vec3 raw = texture(u_cctvTexture, sampleUv).rgb;

  // Garis scanline tipis bergerak vertikal
  float scanWave = 0.5 + 0.5 * sin(v_texcoord.y * 190.0 + u_time * 4.5);
  float scanline = 0.90 + 0.10 * scanWave;

  // Vignette lembut di keempat tepi layar monitor
  vec2 centered = (v_texcoord - 0.5) * vec2(1.15, 1.0);
  float dist = length(centered);
  float vignette = smoothstep(0.88, 0.28, dist);

  // Film grain halus berubah ~18 fps agar terasa seperti sinyal kamera nyata
  float grain = (hash12(floor(v_texcoord * vec2(320.0, 200.0)) + floor(u_time * 18.0)) - 0.5);

  vec3 color;
  float lum = dot(raw, vec3(0.299, 0.587, 0.114));

  if (u_mode == 1) {
    // Mode 2: Night Vision — fosfor hijau terang + scanline + noise kamera malam
    float nv = clamp(lum * 1.18 + 0.05 + grain * 0.09, 0.0, 1.0);
    color = vec3(nv * 0.16, min(1.0, nv * 1.15), nv * 0.22) * scanline;
    color *= (0.72 + 0.28 * vignette);
  } else if (u_mode == 2) {
    // Mode 3: Retro Grayscale — monokrom kontras tinggi + scanline + CRT vignette
    float mono = smoothstep(0.04, 0.96, lum) + grain * 0.07;
    mono = clamp(mono, 0.0, 1.0);
    color = vec3(mono * 0.98, mono * 0.97, mono * 0.94) * scanline;
    color *= (0.65 + 0.35 * vignette);
  } else if (u_mode == 3) {
    // Mode 4: Thermal / Infrared — objek berwarna hangat (seperti avatar oranye) menyala panas
    float warmth = clamp(lum * 0.72 + raw.r * 0.42 - raw.b * 0.18 + grain * 0.04, 0.0, 1.0);
    color = thermalPalette(warmth) * (0.93 + 0.07 * scanWave);
    color *= (0.80 + 0.20 * vignette);
  } else {
    // Mode 1: Normal CCTV — warna asli tajam + scanline sangat tipis
    color = raw * (0.96 + 0.04 * scanWave);
    color *= (0.88 + 0.12 * vignette);
  }

  // Campurkan static snow saat transisi ganti sudut kamera CCTV (tombol C)
  if (u_staticAmount > 0.001) {
    float snow = hash12(floor(v_texcoord * vec2(260.0, 160.0)) + floor(u_time * 60.0));
    vec3 staticTint = (u_mode == 1) ? vec3(0.2, 0.95, 0.3) : vec3(0.9, 0.93, 0.98);
    color = mix(color, staticTint * snow, clamp(u_staticAmount * 0.85, 0.0, 0.85));
  }

  // Tambahkan garis sudut, crosshair, & indikator saluran kamera
  float hudLine = cctvOverlayMask(v_texcoord, u_camIndex);
  vec3 hudColor = (u_mode == 1) ? vec3(0.45, 1.0, 0.55) : vec3(0.95, 0.97, 1.0);
  color = mix(color, hudColor, hudLine * 0.68);

  // Indikator titik merah berkedip ("REC") di pojok kanan atas layar
  vec2 recCenter = vec2(0.91, 0.875);
  float recDist = length((v_texcoord - recCenter) * vec2(1.625, 1.0));
  bool recBlink = mod(floor(u_time * 2.0), 2.0) < 1.0;

  if (recDist >= 0.032 && recDist < 0.041) {
    color = mix(color, vec3(0.95, 0.95, 0.95), 0.72);
  } else if (recDist < 0.032) {
    color = recBlink ? vec3(0.98, 0.12, 0.12) : vec3(0.35, 0.06, 0.06);
  }

  outColor = vec4(color, 1.0);
}
`;

// ---------------------------------------------------------------------------
// HELPER KOMPILASI & LINK SHADER MANUAL (Syarat Wajib S1)
// ---------------------------------------------------------------------------

/** Mengompilasi satu shader (VERTEX_SHADER atau FRAGMENT_SHADER) secara manual. */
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

/** Menghubungkan (link) Vertex Shader dan Fragment Shader menjadi WebGLProgram. */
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

/** Membuat program shader utama untuk seluruh objek 3D galeri. */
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
      u_model: gl.getUniformLocation(program, "u_model"),
      u_uvScale: gl.getUniformLocation(program, "u_uvScale"),
      u_texture: gl.getUniformLocation(program, "u_texture"),
      u_tintColor: gl.getUniformLocation(program, "u_tintColor"),
      u_useTexture: gl.getUniformLocation(program, "u_useTexture"),
      u_emissive: gl.getUniformLocation(program, "u_emissive"),
    },
  };
}

/** Membuat program shader khusus layar Monitor CCTV (Pass 2). */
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
      u_staticAmount: gl.getUniformLocation(program, "u_staticAmount"),
      u_camIndex: gl.getUniformLocation(program, "u_camIndex"),
    },
  };
}
