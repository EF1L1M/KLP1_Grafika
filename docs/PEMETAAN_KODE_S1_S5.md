# Pemetaan Kode Syarat Wajib (S1–S5) & Alur Render Pass

Dokumen referensi siap salin untuk **Halaman 2–3 Laporan Pertemuan 16 (`Tim-nomor-laporan.pdf`)** dan panduan sesi tanya jawab individu.

---

## 1. Tabel Pemetaan Syarat Wajib S1–S5 (Nomor Baris Exact)

| Syarat | PIC | File | Fungsi / Blok Kode | Baris | Penjelasan Singkat |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S1 — Shader GLSL ES 3.00** | Lafuan | `js/shaders.js` | `SCENE_VS_SOURCE`, `SCENE_FS_SOURCE` | `17–115` | Vertex & Fragment Shader galeri (modulasi tekstur × warna, pencahayaan 3 lampu plafon + sorotan karya + AO sudut) |
| **S1 — Shader GLSL ES 3.00** | Lafuan | `js/shaders.js` | `CCTV_VS_SOURCE`, `CCTV_FS_SOURCE` | `129–287` | Shader pasca-proses layar CCTV (4 mode: Normal, Night Vision, Retro Grayscale, Thermal; scanline, vignette, static transisi, REC, overlay) |
| **S1 — Kompilasi Manual** | Lafuan | `js/shaders.js` | `compileShader`, `linkProgram`, `createSceneProgram`, `createCctvProgram` | `294–375` | Kompilasi & linking manual via `gl.compileShader` & `gl.linkProgram` disertai pengecekan log error |
| **S2 — Matriks MVP Manual** | Ayi | `js/mat4.js` | `multiply`, `perspective`, `lookAt`, `composeModel` | `33–211` | Pustaka matriks 4×4 *column-major* manual ($P \times V \times M$) tanpa pustaka 3D eksternal |
| **S2 — Geometri & VAO** | Ayi | `js/geometry.js` | `createCubeGeometry`, `createQuadGeometry` | `38–144` | Geometri prosedural kubus 36-vertex (posisi, UV, warna sisi) dan quad layar CCTV 6-vertex dalam VAO |
| **S2 — Kamera Perspektif** | Ayi | `js/camera.js` | `getPlayerVP`, `getCctvVP`, `getCctvAim` | `592–632` | Matriks $P \times V$ pengunjung ($R_x(-\text{pitch}) \cdot R_y(-\text{yaw}) \cdot T(-\text{pos})$) & CCTV (`lookAt` + Auto-Pan) |
| **S2 — Depth Test** | Ayi / Zaky | `js/main.js` | `gl.enable(gl.DEPTH_TEST)` & `gl.clear(... \| DEPTH_BUFFER_BIT)` | `544–545`, `607`, `626` | Pengaktifan uji kedalaman (`LEQUAL`) dan pembersihan *depth buffer* di setiap *render pass* |
| **S3 — Tekstur Lokal Tim** | Lafuan | `js/textures.js` | `TEXTURE_MANIFEST`, `createFallbackTexture`, `loadTexture`, `loadAllTextures` | `16–134` | Pemuatan paralel 7 gambar lokal (`assets/textures/*.jpg`), `UNPACK_FLIP_Y_WEBGL`, `generateMipmap`, `LINEAR_MIPMAP_LINEAR`, `REPEAT` vs `CLAMP_TO_EDGE` |
| **S4 — Framebuffer (FBO)** | Zaky | `js/fbo.js` | `createCctvFBO`, `bindCctvFBO`, `bindDefaultFramebuffer`, `disposeCctvFBO` | `21–103` | FBO 640×400 dengan `COLOR_ATTACHMENT0` (RGBA texture) + `DEPTH_ATTACHMENT` (`DEPTH_COMPONENT16`) & cek `FRAMEBUFFER_COMPLETE` |
| **S4 — Adegan & Layar CCTV** | Zaky | `js/scene.js` | `renderKineticSculpture`, `renderAnimatedAvatar`, `renderSceneObjects`, `renderMonitorScreen` | `584–1030` | Fungsi render tunggal untuk Pass 1 & Pass 2 (avatar lokal & *skip* kamera aktif hanya Pass 1; pengunjung lain/NPC di kedua pass; quad layar CCTV hanya Pass 2) |
| **S4 — Orkestrasi 2-Pass** | Zaky | `js/main.js` | Blok `PASS 1 (Off-Screen FBO)` → `PASS 2 (On-Screen Canvas)` | `603–647` | Koordinasi *bind* FBO, perubahan `gl.viewport`, pemanggilan `renderSceneObjects` & `renderMonitorScreen` pada `requestAnimationFrame` |
| **S5 — Interaksi Keyboard/Mouse/Sentuh** | Ayi | `js/camera.js` | `resolveObstacleCollisions`, `initInput`, `updateCamera` | `149–587` | `WASD`/Panah + `Shift` sprint, gerak mouse bebas & Pointer Lock 360°, joystick/geser layar sentuh HP, `Q/E`, *smooth zoom* scroll/pinch FOV, `1`–`4`, `C`, `P`, `Spasi`, `N`, `M`, `R`, `H`, kolisi batas ruangan/pedestal/bangku |
| **S5 — HUD, Minimap, & Profil** | Ayi | `js/main.js`, `js/multiplayer.js`, `index.html`, `style.css` | `createMinimapRenderer`, `createNameTagsUpdater`, `createHudUpdater`, `initProfileModal` | `72–530` (`main.js`) | HUD status/FPS, Minimap Denah 2D real-time (`M`), badge Pointer Lock, tag nama 3D, kartu info karya otomatis, modal Profil & Undang, serta multiplayer LAN/Internet + NPC |

---

## 2. Tabel Alur Multi-Pass Rendering (Untuk Halaman 3 Laporan)

| Urutan Pass | Target Render | Viewport | Kamera ($P \times V$) | Shader Aktif | Objek yang Dirender | Output |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Pass 1 (Off-Screen)** | `cctvFbo.fbo` (640×400) | `0, 0, 640, 400` | `getCctvVP` (`lookAt` plafon + Auto-Pan ±15°) | `sceneProgram` | Ruangan, 5 Lukisan, Pintu Selatan, Pedestal & Stanchion, Patung Kinetik Orbital, 2 Bangku, **Avatar Pengunjung Beranimasi** *(tanpa layar monitor & tanpa rangka kamera CCTV aktif)* | Tekstur `cctvFbo.colorTexture` di VRAM |
| **Pass 2 (On-Screen)** | `null` (Canvas Utama) | `0, 0, canvas.width, canvas.height` | `getPlayerVP` (*First-Person* WASD + Mouse + *Head-Bob*) | 1. `sceneProgram`<br>2. `cctvProgram` | 1. Seluruh objek galeri + kedua unit kamera CCTV fisik *(tanpa Avatar)*<br>2. **Quad Layar Monitor CCTV** membaca `cctvFbo.colorTexture` dengan 4 mode filter & transisi static | Frame lengkap tampil ke layar pengguna (~60 FPS) |
