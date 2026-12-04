# Pembagian Tugas & Panduan Kerja Paralel — KLP 1 Grafika Komputer

Dokumen ini membagi pekerjaan proyek **Galeri Seni Virtual Interaktif 3D ("Galeri Unhas 3D & Live CCTV")** agar **Lafuan**, **Zaky**, dan **Ayi** bisa langsung bekerja secara paralel tanpa saling menimpa kode (*merge conflict*) dan tanpa saling menunggu.

> **Status Dasar Proyek Saat Ini:**
> Kerangka proyek WebGL 2 **sudah siap jalan** (*runnable baseline*) via `python -m http.server 8000`. Seluruh kontrak antarmuka fungsi (PRD §5.3) sudah terhubung di `js/main.js`, lengkap dengan tekstur *fallback* 1×1 piksel, sehingga setiap anggota bisa langsung mengerjakan dan menguji bagiannya secara mandiri di Chrome.

---

## 1. Peta Kepemilikan File (Aturan Anti-Konflik Git)

**Aturan Emas:** Edit **hanya** file di kolom kepemilikan Anda. Jika perlu mengubah kontrak fungsi di modul lain, diskusikan di grup terlebih dahulu.

| Anggota | Branch Git | File yang Dimiliki (Boleh Diedit Bebas) | File Baca Saja (Referensi) |
| :--- | :--- | :--- | :--- |
| **Lafuan** (Peran A: S1 & S3) | `Lafuan_S1_S3` | `js/shaders.js`, `js/textures.js`, `assets/textures/*` | `js/scene.js`, `js/main.js` |
| **Zaky** (Peran B: S4) | `Zaky_S4` | `js/fbo.js`, `js/scene.js`, `js/main.js`, `README.txt` | `js/shaders.js`, `js/camera.js` |
| **Ayi** (Peran C: S2 & S5) | `Ayi_S2_S5` | `js/mat4.js`, `js/geometry.js`, `js/camera.js`, `index.html`, `style.css` | `js/scene.js`, `js/main.js` |

---

## 2. Alur Git Harian (Mulai Kerja Sekarang)

### Langkah 0 — Setelah dasar proyek di-merge ke `main` (oleh Ayi)
Setiap anggota membuat/menyelaraskan branch-nya masing-masing dari `main`:

```bash
# Untuk Lafuan:
git checkout main && git pull origin main
git checkout -b Lafuan_S1_S3

# Untuk Zaky:
git checkout main && git pull origin main
git checkout -b Zaky_S4

# Untuk Ayi (branch sudah ada):
git checkout Ayi_S2_S5 && git pull origin Ayi_S2_S5
```

### Selama Pengembangan
1. Jalankan server lokal: `python -m http.server 8000` dan buka `http://localhost:8000` di Chrome (buka DevTools → tab **Console** untuk memastikan 0 error WebGL).
2. Commit progres rutin di branch masing-masing dengan pesan jelas, misal:
   - `feat(s1): polish night vision scanline and REC dot in cctvFS`
   - `feat(s3): add original team textures in assets/textures`
   - `feat(s4): refine gallery props and verify FBO pass separation`
   - `feat(s5): add pedestal collision guard and tune mouse sensitivity`
3. Buka **Pull Request** ke `main` setelah checklist bagian Anda lulus uji.

---

## 3. Kontrak Antarmuka Modul (Jangan Ubah Nama Fungsi/Properti!)

Semua modul sudah saling terhubung menggunakan kontrak dari PRD §5.3 berikut:

| Modul | Fungsi Ekspor | Return / Perilaku Wajib |
| :--- | :--- | :--- |
| `js/shaders.js` (Lafuan) | `createSceneProgram(gl)` | `{ program, attribs: { a_position, a_texcoord, a_color }, uniforms: { u_mvp, u_uvScale, u_texture, u_tintColor, u_useTexture } }` |
| `js/shaders.js` (Lafuan) | `createCctvProgram(gl)` | `{ program, attribs: { a_position, a_texcoord }, uniforms: { u_mvp, u_cctvTexture, u_mode, u_time } }` |
| `js/textures.js` (Lafuan) | `loadAllTextures(gl)` | `Promise<{ lantai, dinding, karya1, karya2, karya3, karya4, karya5 }>` |
| `js/fbo.js` (Zaky) | `createCctvFBO(gl, width, height)` | `{ fbo, colorTexture, depthBuffer, width, height }` |
| `js/scene.js` (Zaky) | `renderSceneObjects(gl, sceneProg, cubeGeom, vpMatrix, textures, state, options)` | Merender galeri; `options.includeAvatar = true` hanya di Pass 1 |
| `js/scene.js` (Zaky) | `renderMonitorScreen(gl, cctvProg, quadGeom, vpMatrix, cctvTexture, state)` | Merender quad layar CCTV hanya di Pass 2 |
| `js/camera.js` (Ayi) | `createInitialState()`, `initInput(canvas, state)`, `updateCamera(state, dt)`, `getPlayerVP(state, aspect)`, `getCctvVP(cctvIndex, aspect)` | Mengelola state kamera, input keyboard/mouse, dan matriks $P \times V$ |

---

## 4. Rincian Tugas Siap Kerjakan Per Anggota

### A. Tugas LAFUAN — Peran A (Syarat S1: Shader & S3: Tekstur)
**File milik Lafuan:** `js/shaders.js`, `js/textures.js`, `assets/textures/*`

#### Checklist Kode & Aset
1. **Aset Tekstur Asli (`assets/textures/`) — Prioritas 1:**
   - [ ] Kumpulkan/buat 7 file gambar sesuai `assets/textures/README.md`:
     - `lantai.jpg` & `dinding.jpg` (*seamless* untuk mode `REPEAT`).
     - `karya1_lafuan.jpg`, `karya2_zaky.jpg`, `karya3_ayi.jpg`, `karya4_tim.jpg`, `karya5_patung.jpg`.
   - [ ] Kompres setiap gambar agar `< 300 KB` (resolusi 512×512 atau 1024×1024, rasio ~3:2 untuk lukisan agar tidak gepeng di kanvas `2.2 x 1.5`).
   - [ ] Verifikasi di Console Chrome bahwa seluruh 7 gambar berhasil dimuat (0 warning `[S3 Textures]`).
2. **Validasi Pipeline Tekstur (`js/textures.js`):**
   - [ ] Uji langsung perbedaan visual `REPEAT` (lantai/dinding) vs `CLAMP_TO_EDGE` (lukisan).
   - [ ] Pastikan `UNPACK_FLIP_Y_WEBGL = true` membuat semua lukisan tegak (tidak terbalik).
   - [ ] Pastikan `generateMipmap` + `LINEAR_MIPMAP_LINEAR` aktif dan tidak ada kilau bergerigi saat menjauh.
3. **Poles Shader GLSL ES 3.00 (`js/shaders.js`):**
   - [ ] Sempurnakan `CCTV_FS_SOURCE`:
     - Mode `1` (*Normal*): warna jernih + *scanline* tipis.
     - Mode `2` (*Night Vision*): rona hijau khas kamera malam + *scanline* bergerak + sedikit *grain/noise* berbasis `u_time`.
     - Mode `3` (*Retro Grayscale*): hitam-putih kontras + *vignette* tepi layar.
     - Indikator titik merah berkedip (`REC`) di pojok kanan atas layar dan (opsional) sudut bingkai (*corner bracket*) CCTV.
   - [ ] Beri komentar ringkas yang menjelaskan fungsi setiap `in`, `out`, dan `uniform` untuk memudahkan presentasi.

#### Deliverables Laporan & Tanya Jawab (Lafuan)
- [ ] Isi baris **S1** dan **S3** pada Tabel Pemetaan Kode di laporan (nama file, fungsi, nomor baris exact).
- [ ] Dokumentasikan daftar aset tekstur asli tim dan ukuran filenya.
- [ ] **Siap menjelaskan saat Q&A:** alur Vertex → Fragment Shader, fungsi `uniform`/`in`/`out`, `UNPACK_FLIP_Y_WEBGL`, perbedaan `NEAREST`/`LINEAR`/`MIPMAP`, dan `REPEAT` vs `CLAMP_TO_EDGE`.

---

### B. Tugas ZAKY — Peran B (Syarat S4: Framebuffer & Integrasi Adegan)
**File milik Zaky:** `js/fbo.js`, `js/scene.js`, `js/main.js`, `README.txt`

#### Checklist Kode & Integrasi
1. **Verifikasi Framebuffer & Anti-Feedback Loop (`js/fbo.js`, `js/main.js`):**
   - [ ] Uji Pass 1 (`bindCctvFBO`) dan Pass 2 (`bindDefaultFramebuffer`) di Chrome DevTools — pastikan **0 warning WebGL** (*feedback loop*, incomplete framebuffer, atau mismatch viewport).
   - [ ] Pastikan rasio aspek FBO (`640x400`) cocok dengan skala layar monitor CCTV (`2.6 x 1.6`) sehingga tangkapan CCTV tidak terdistorsi.
   - [ ] Uji pergantian sudut kamera CCTV (tombol `C`) dan pastikan Pass 1 benar-benar berubah dinamis dari Sudut 1 (Barat Laut) ke Sudut 2 (Tenggara).
   - [ ] Uji pergerakan **Avatar Pengunjung**: berdiri di depan Monitor CCTV lalu tekan `A`/`D` — pastikan siluet avatar ikut bergerak *real-time* di layar CCTV tetapi tidak menghalangi kamera utama (Pass 2).
2. **Penyempurnaan Komposisi Adegan (`js/scene.js`):**
   - [ ] Verifikasi posisi, skala, dan orientasi 5 lukisan + bingkai, pedestal, 2 kubus patung kinetik, bingkai monitor, dan 2 body kamera CCTV di plafon.
   - [ ] Pastikan tidak ada *z-fighting* antara dinding, bingkai, kanvas lukisan, maupun quad layar CCTV.
   - [ ] *(Opsional nilai plus)* Tambahkan properti estetika sederhana berbasis kubus (mis. bangku pengunjung di galeri atau plang nama kecil di bawah lukisan) tanpa menghalangi jalur jalan.
3. **Finalisasi Paket Offline (`README.txt` & Zip):**
   - [ ] Uji proyek hasil integrasi akhir secara **100% offline** (matikan Wi-Fi/internet) di Chrome pada laptop lain.
   - [ ] Pastikan `Tim-nomor.zip` rapi, tanpa file sampah, dan langsung jalan sesuai `README.txt`.

#### Deliverables Laporan & Tanya Jawab (Zaky)
- [ ] Susun **Tabel Urutan Render Pass** (Pass 1 FBO → Pass 2 Canvas) beserta diagram alur data tekstur FBO di laporan (halaman 3).
- [ ] Isi baris **S4** pada Tabel Pemetaan Kode di laporan (file, fungsi, nomor baris exact).
- [ ] **Siap menjelaskan saat Q&A:** cara kerja `gl.bindFramebuffer`, perbedaan Color Texture Attachment vs Depth Renderbuffer Attachment, mengapa `gl.viewport` harus diubah tiap pass, cara mencegah *feedback loop*, dan alur *post-processing* layar CCTV.

---

### C. Tugas AYI — Peran C (Syarat S2: MVP/Kamera/Geometri & S5: Interaksi)
**File milik Ayi:** `js/mat4.js`, `js/geometry.js`, `js/camera.js`, `index.html`, `style.css`

#### Checklist Kode & UX
1. **Verifikasi Matematika Matriks & Geometri (`js/mat4.js`, `js/geometry.js`):**
   - [ ] Pastikan semua fungsi matriks (`perspective`, `lookAt`, `multiply`, `translation`, `rotationX/Y/Z`, `scaling`, `composeModel`) akurat dan terdokumentasi jelas.
   - [ ] Setelah tekstur asli Lafuan masuk, verifikasi UV ke-6 sisi kubus di `js/geometry.js` (pastikan gambar lukisan tidak terbalik horizontal/mirroring di dinding Utara, Barat, maupun Timur).
   - [ ] Verifikasi `gl.enable(gl.DEPTH_TEST)` dan `gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)` bekerja baik di Pass 1 maupun Pass 2.
2. **Penyempurnaan Kontrol Interaksi & Kamera (`js/camera.js`):**
   - [ ] Uji seluruh kontrol PRD §3.3:
     - `W/A/S/D` & tombol panah (termasuk gerak diagonal seperti `W+D` agar mulus dan kecepatan konstan).
     - Mouse drag & `Q/E` (*yaw* 360° & *pitch* terbatas ±60°).
     - Scroll mouse (zoom FOV 35°–65°).
     - Tombol `1`, `2`, `3` (mode CCTV), `C` (ganti sudut kamera CCTV), `Spasi` (kecepatan patung), `R` (reset), `H` (toggle HUD).
   - [ ] Tambahkan *collision guard* sederhana di sekitar pedestal tengah `(0, 0)` (misal jarak minimal `1.1` unit) agar kamera pengunjung tidak bisa menembus meja pedestal patung.
   - [ ] Sesuaikan kecepatan jalan (`moveSpeed`) dan sensitivitas mouse (`mouseSensitivity`) agar nyaman didemokan di video.
3. **Poles HUD (`index.html`, `style.css`):**
   - [ ] Pastikan HUD tampil bersih, terbaca jelas, tidak menutupi objek utama, dan responsif di resolusi layar presentasi (1280×720 / 1920×1080).

#### Deliverables Laporan, Video, & Tanya Jawab (Ayi)
- [ ] Isi baris **S2** dan **S5** pada Tabel Pemetaan Kode di laporan (file, fungsi, nomor baris exact).
- [ ] Ambil **tangkapan layar asli** berkualitas tinggi untuk halaman 4–5 laporan:
  1. Tampilan keseluruhan galeri & patung kinetik.
  2. Tampilan dekat tekstur lukisan karya tim.
  3. Tampilan layar CCTV *live* beserta avatar pengunjung (bandingkan mode Normal vs Night Vision).
- [ ] Rekam & edit **`Tim-nomor-video.mp4`** (durasi 90 detik mengikuti storyboard PRD §7.3).
- [ ] **Siap menjelaskan saat Q&A:** urutan perkalian matriks $P \times V \times M$, rumus/parameter `perspective` dan `lookAt`, peran `DEPTH_TEST`, cara kerja `deltaTime`, dan pemetaan event keyboard/mouse ke transformasi kamera & objek.

---

## 5. Checklist Integrasi Menuju Pertemuan 15 & 16

- [ ] **Target Pertemuan 15 (Proposal & Progres):**
  - Dasar proyek berjalan di `localhost:8000` tanpa error konsol.
  - Ruang galeri, patung berputar, kamera WASD+Mouse, dan FBO CCTV dasar sudah berfungsi.
- [ ] **Target Pertemuan 16 (Final):**
  - Seluruh 7 tekstur asli tim terpasang dan lulus uji offline.
  - Semua syarat S1–S5 terverifikasi tanpa warning di Chrome DevTools.
  - `Tim-nomor.zip`, `Tim-nomor-laporan.pdf` (maks. 6 halaman), dan `Tim-nomor-video.mp4` (90 detik) selesai dan sudah digladi presentasi oleh ketiga anggota.
