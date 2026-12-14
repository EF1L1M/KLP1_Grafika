# Pemetaan Kode S4, Urutan Render Pass, & Panduan Pengumpulan — Peran B (Zaky / `@zaky37`)

Dokumen referensi siap salin untuk **Tabel Pemetaan Kode S4**, **Tabel Urutan Render Pass (Pass 1 → Pass 2)** pada `Tim-nomor-laporan.pdf` (Pertemuan 16, maks. 6 halaman), persiapan tanya jawab individu S4 (20%), serta checklist pengumpulan final tim.

---

## 1. Tabel Lokasi Kode Exact — Syarat Wajib S4 (Framebuffer & Render Pipeline)

| Syarat | File | Fungsi / Blok Kode | Nomor Baris | Penjelasan Singkat |
| :--- | :--- | :--- | :--- | :--- |
| **S4 — Pembuatan FBO** | `js/fbo.js` | `createSceneFBO` | `20–62` | Membuat `WebGLFramebuffer` dengan `COLOR_ATTACHMENT0` (tekstur RGBA `LINEAR`, `CLAMP_TO_EDGE`) + `DEPTH_ATTACHMENT` (`DEPTH_COMPONENT16`) serta cek `FRAMEBUFFER_COMPLETE` |
| **S4 — Resize FBO Dinamis** | `js/fbo.js` | `resizeSceneFBO` | `68–90` | Menyesuaikan ukuran tekstur warna & depth renderbuffer saat jendela/DPR berubah tanpa membuat objek GPU baru (anti kebocoran VRAM) |
| **S4 — Binding Target & Cleanup** | `js/fbo.js` | `bindSceneFBO`, `bindDefaultFramebuffer`, `disposeSceneFBO` | `93–110` | Mengalihkan target render ke FBO (Pass 1) atau kanvas layar (Pass 2) lengkap dengan `gl.viewport`, serta melepas resource GPU saat tab ditutup |
| **S4 — Render Adegan 3D (Pass 1)** | `js/renderer.js` | `drawFish`, `drawDecorations`, `drawAquarium` | `115–402` | Merender seluruh objek padat (*opaque*, `DEPTH_TEST` ON, `depthMask(true)`) lalu objek semi-transparan (gelembung, percikan mikro, kaca samping, permukaan air dengan `BLEND` ON, `depthMask(false)`) |
| **S4 — Render Post-Process (Pass 2)** | `js/renderer.js` | `drawPostProcess` | `408–425` | Mematikan `DEPTH_TEST` sementara dan menggambar *full-screen quad* dengan `colorTexture` hasil Pass 1 menggunakan `underwaterProgram` (`u_time`, `u_mode`) |
| **S4 — Orkestrasi Multi-Pass & Loop** | `js/main.js` | `syncCanvasAndFBO`, `init`, `renderFrame` | `50–62`, `112–207` | Menginisialisasi WebGL 2 + `DEPTH_TEST`, menangani `webglcontextlost`, menyinkronkan FBO terhadap DPR, dan mengeksekusi alur Pass 1 → Pass 2 setiap frame |

---

## 2. Tabel Urutan Render Pass (Siap Salin ke Laporan Halaman 3)

| Urutan | Nama Pass | Target Framebuffer | Shader Program | Status GL Kunci | Objek / Operasi yang Digambar | Output |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1A** | **Pass 1 — Adegan 3D Padat (*Opaque*)** | `sceneFbo.fbo` (Off-Screen) | `sceneProgram` | `DEPTH_TEST` ON, `depthMask(true)`, `BLEND` OFF | Dasar pasir (`pasir.jpg`), dinding belakang (`backdrop_laut.jpg`), 12 rusuk rangka tangki, batu karang & aerator (`karang.jpg`), peti harta berengsel & lengkungan karang, 6 rumpun rumput laut hierarkis, 6 ikan 3D (`sisik_ikan.jpg`, ekor + sirip + mata), pelet makanan | `sceneFbo.colorTexture` + `sceneFbo.depthBuffer` |
| **1B** | **Pass 1 — Adegan 3D Semi-Transparan** | `sceneFbo.fbo` (Off-Screen) | `sceneProgram` | `DEPTH_TEST` ON, `depthMask(false)`, `BLEND` ON (`SRC_ALPHA`, `ONE_MINUS_SRC_ALPHA`) | 14 gelembung aerator, partikel percikan mikro & gelembung peti (`state.splashes`), dinding kaca samping tipis (`alpha 0.065`), permukaan air atas (`alpha 0.25`) | `sceneFbo.colorTexture` (terkomposit di atas 1A) |
| **2** | **Pass 2 — Pasca-Proses Bawah Air** | Default Framebuffer (`null` / Kanvas Layar) | `underwaterProgram` | `DEPTH_TEST` OFF, `BLEND` OFF | *Full-screen quad* NDC `[-1, 1]` membaca `sceneFbo.colorTexture` dengan efek gelombang UV, *caustics*, tint kedalaman, & *vignette* sesuai `u_mode` (`0` Normal / `1` Laut Dalam / `2` Off) | Tampilan akhir di kanvas `<canvas id="glCanvas">` |

```mermaid
flowchart LR
  P1A["Pass 1A: Opaque 3D<br/>depthMask(true), BLEND OFF"] --> P1B["Pass 1B: Translucent 3D<br/>depthMask(false), BLEND ON"]
  P1B -->|"sceneFbo.colorTexture"| P2["Pass 2: Full-Screen Quad<br/>DEPTH_TEST OFF, underwaterProgram"]
  P2 --> SCREEN["Default Framebuffer (Kanvas Layar)"]
```

---

## 3. Poin Kunci Tanya Jawab Individu — S4 (20%)

1. **Mengapa perlu dua render pass (FBO off-screen lalu full-screen quad) untuk efek bawah air?**  
   Karena efek distorsi gelombang UV, *caustics* layar penuh, dan *vignette* harus memproses **seluruh citra adegan 3D yang sudah ter-rasterisasi** secara seragam. Pass 1 menggambar seluruh dunia 3D ke tekstur `sceneFbo.colorTexture`, lalu Pass 2 membacanya sebagai `sampler2D` untuk dimodifikasi per piksel di fragment shader pasca-proses.
2. **Mengapa `sceneFBO` wajib punya `DEPTH_ATTACHMENT` (`DEPTH_COMPONENT16`)?**  
   Tanpa *depth renderbuffer*, WebGL tidak dapat menjalankan `DEPTH_TEST` saat merender ke FBO off-screen sehingga objek yang jauh (seperti dinding belakang atau batu karang) dapat menimpa ikan di depannya.
3. **Mengapa tekstur FBO memakai `CLAMP_TO_EDGE` dan bukan `REPEAT`?**  
   Saat Pass 2 menggeser koordinat UV untuk efek riak gelombang air, UV di dekat tepi layar bisa melampaui `[0, 1]`. `CLAMP_TO_EDGE` menahan warna piksel tepi agar piksel dari sisi layar seberang tidak bocor (*wrap-around*).
4. **Mengapa objek transparan digambar setelah objek padat dengan `depthMask(false)`?**  
   Dengan `DEPTH_TEST` tetap aktif dan `depthMask(false)`, gelembung dan permukaan air tetap terpotong rapi di belakang batu karang/ikan (tidak tembus ke depan), namun tidak menuliskan nilai kedalaman yang akan memblokir objek transparan lain di belakangnya.
5. **Apa yang terjadi saat jendela browser di-resize?**  
   `syncCanvasAndFBO` memanggil `resizeSceneFBO`, yang mengalokasi ulang ukuran tekstur warna dan depth renderbuffer pada handle GPU yang sama lalu memeriksa ulang `FRAMEBUFFER_COMPLETE` agar tampilan selalu tajam mengikuti `devicePixelRatio` tanpa kebocoran memori GPU.

---

## 4. Checklist Paket Pengumpulan Pertemuan 16

### A. `Tim-nomor.zip` (Kode & Aset — 100% Offline)
Sertakan hanya file bersih berikut (hapus `.git/`, `.vscode/`, `package-lock.json`, file sementara):
- `index.html`, `style.css`, `README.txt`, `README.md`
- `js/` (`shaders.js`, `textures.js`, `fbo.js`, `renderer.js`, `main.js`, `mat4.js`, `geometry.js`, `camera.js`, `aquarium.js`)
- `assets/textures/` (`pasir.jpg`, `karang.jpg`, `backdrop_laut.jpg`, `sisik_ikan.jpg`, `README.md`)
- `tools/buat_tekstur.py` *(opsional bukti generator tekstur prosedural tim)*
- `docs/` (`pemetaan_S1_S3.md`, `pemetaan_S2_S5.md`, `pemetaan_S4.md`, `jobdesk.md`)

### B. Storyboard Singkat `Tim-nomor-video.mp4` (90 Detik)
1. **0:00–0:15** — Pembukaan tampilan awal (Mode `1` Normal): perlihatkan kawanan 6 ikan bertekstur sisik, pasir, karang, peti harta terbuka berkala, gelembung, & HUD terbaca jelas.
2. **0:15–0:35** — Uji **S2 Kamera Orbit & Zoom**: drag mouse memutar `yaw` kiri/kanan, `pitch` atas/bawah, `W A S D`, dan scroll zoom in/out memperlihatkan kedalaman tangki & kaca samping.
3. **0:35–0:55** — Uji **S5 Pemberian Makan**: klik kiri di beberapa posisi (kamera tetap diam, percikan mikro muncul, ikan menyambar sampai dasar pasir) lalu tekan `Spasi` (*feeding frenzy* 5 pelet, skor HUD naik).
4. **0:55–1:18** — Uji **S1 & S4 Pasca-Proses FBO**: tekan `P` (Pause) agar posisi ikan diam di frame yang sama, lalu ganti `1` (*Normal*) → `2` (*Laut Dalam*) → `3` (*Off / Pass-Through*) → `1` agar perbedaan efek FBO sangat kontras!
5. **1:18–1:30** — Tekan `R` (reset kamera + unpause), tekan `H` (tampilan bersih tanpa HUD), lalu akhiri dengan penutupan 5 detik.
