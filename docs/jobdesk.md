# Jobdesk Tokyo 3 Oceanarium 3D

Pembagian tugas per peran untuk proyek **Akuarium 3D Interaktif ("Tokyo 3 Oceanarium 3D")** — Mata Kuliah Grafika Komputer (Pertemuan 15–16).

## Peran

- **A**: Shader & Tekstur (S1 & S3). Nama: Lafuan (`@LafuanNaufal`). Reviewer PR: B
- **B**: Framebuffer & Render Pipeline (S4). Nama: Zaky (`@zaky37`). Reviewer PR: C
- **C**: MVP, Kamera, Geometri, & Interaksi/Simulasi (S2 & S5). Nama: Ayi (`@EF1L1M`). Reviewer PR: A

## Prioritas

- **P0**: memblokir tugas lain atau jalur kritis
- **P1**: wajib untuk MVP & syarat rubrik penilaian (S1–S5)
- **P2**: bonus / poles visual tambahan

Tanda di daftar tugas: `[x]` selesai, `[ ]` belum selesai. Tugas yang baru sebagian diberi catatan di akhir baris.

---

## A: Shader & Tekstur (S1 & S3) — Lafuan (`@LafuanNaufal`)

**File yang dimiliki:** `js/shaders.js`, `js/textures.js`, `assets/textures/*`

### Fase 1: Kerangka & Kontrak (Menjelang Pertemuan 15)
- [x] [Shader] Kontrak fungsi `createSceneProgram` & `createUnderwaterProgram` siap dikompilasi (P0)
- [x] [Texture] Kerangka `loadAllTextures` dengan *fallback* 1×1 piksel & `Promise.all` (P0)

### Fase 2: Modul Inti S1 & S3 (Hari 1–3)
- [x] [Texture] Siapkan 4 gambar asli tim di `assets/textures/`: `pasir.jpg`, `karang.jpg`, `backdrop_laut.jpg`, `sisik_ikan.jpg` (< 300 KB per file) (P0)
- [x] [Texture] Verifikasi `UNPACK_FLIP_Y_WEBGL = true`, `generateMipmap`, `LINEAR_MIPMAP_LINEAR`, serta `REPEAT` (pasir & karang) vs `CLAMP_TO_EDGE` (backdrop & sisik) (P1)
- [x] [Shader] Sempurnakan `postFS` di `js/shaders.js`: gelombang bawah air halus, tint biru-toska & *caustics* (Mode `1`), nuansa laut dalam + *vignette* kuat (Mode `2`), serta *pass-through* bersih (Mode `3`) (P1)
- [x] [Shader] Pastikan 0 error kompilasi/link GLSL ES 3.00 dan tambahkan komentar ringkas pada tiap `in`, `out`, & `uniform` (P1)

### Fase 3: Integrasi & Poles (Hari 4–5)
- [x] [Shader] Sesuaikan intensitas *caustics* & warna tint agar tekstur `pasir.jpg` dan warna ikan tetap jelas terlihat (P1)
- [x] [Texture] Uji `assets/textures/` dalam mode offline (DevTools → Offline), pastikan 0 warning `[S3 Textures]` di Console (P1)
- [x] [Shader] Efek gradasi kedalaman halus atau variasi riak cahaya tambahan pada Mode Laut Dalam (P2)

### Fase 4: Laporan, Video, & Gladi (Hari 6–7)
- [x] [Docs] Isi baris S1 & S3 pada tabel pemetaan kode (nama file, fungsi, nomor baris exact) di laporan Pertemuan 16 (P1) — tersedia di `docs/pemetaan_S1_S3.md`
- [x] [Docs] Dokumentasikan daftar & ukuran 4 aset tekstur lokal tim (P1) — tersedia di `docs/pemetaan_S1_S3.md`
- [ ] [QA] Review PR milik Peran C (Ayi) dan siapkan penjelasan lisan S1 & S3 untuk tanya jawab individu (P1). Sebagian: poin Q&A tersedia di `docs/pemetaan_S1_S3.md`

---

## B: Framebuffer & Render Pipeline (S4) — Zaky (`@zaky37`)

**File yang dimiliki:** `js/fbo.js`, `js/renderer.js`, `js/main.js`, `README.txt`

### Fase 1: Kerangka & Kontrak (Menjelang Pertemuan 15)
- [x] [FBO] Kontrak `createSceneFBO`, `resizeSceneFBO`, `bindSceneFBO`, `disposeSceneFBO` di `js/fbo.js` (P0)
- [x] [Render] Kerangka orkestrasi Pass 1 (FBO) → Pass 2 (*full-screen quad*) di `js/renderer.js` & `js/main.js` (P0)

### Fase 2: Modul Inti S4 & Render Adegan (Hari 1–3)
- [x] [FBO] Verifikasi `COLOR_ATTACHMENT0` (`CLAMP_TO_EDGE`) + `DEPTH_ATTACHMENT` (`DEPTH_COMPONENT16`) & cek `FRAMEBUFFER_COMPLETE` termasuk saat jendela di-resize / minimize (P0)
- [x] [Render] Sempurnakan `drawAquarium` di `js/renderer.js`: tata letak dasar pasir, backdrop, 12 rusuk rangka tangki, tumpukan batu karang, & batu aerator (P1)
- [x] [Render] Sempurnakan render hierarkis (*parent–child*) untuk 3 segmen rumput laut bergoyang dan badan + ekor mengepak + sirip ikan (P1)
- [x] [Render] Pastikan urutan render Pass 1 (*opaque* dulu dengan `depthMask(true)`, lalu gelembung & permukaan air semi-transparan dengan `gl.BLEND` & `depthMask(false)`) bebas artefak *depth* (P1)

### Fase 3: Integrasi & Poles (Hari 4–5)
- [x] [Render] Uji peralihan mode FBO (`1` Normal, `2` Laut Dalam, `3` Off/Pass-Through) di Chrome DevTools dengan 0 warning WebGL pada 60 FPS (P1)
- [x] [Render] Cek bebas *z-fighting* antara dasar pasir, batu karang, rangka tangki, & dinding belakang (P1)
- [x] [Render] Tambahkan detail dekorasi akuarium opsional berbasis kubus (mis. peti harta / lengkungan karang kecil) (P2)

### Fase 4: Laporan, Video, & Gladi (Hari 6–7)
- [x] [Docs] Susun tabel urutan *render pass* (Pass 1 → Pass 2) beserta diagram alur data FBO di laporan Pertemuan 16 (P1) — tersedia di `docs/pemetaan_S4.md`
- [ ] [Docs] Finalisasi `README.txt`, paketkan `Tim-nomor.zip` bersih tanpa file sampah, dan uji 100% offline di laptop lain (P0). Sebagian: `README.txt` & checklist zip selesai; tinggal buat file `.zip` final setelah PR di-merge
- [ ] [QA] Review PR milik Peran C (Ayi) dan siapkan penjelasan lisan S4 untuk tanya jawab individu (P1). Sebagian: poin Q&A tersedia di `docs/pemetaan_S4.md`

---

## C: MVP, Kamera, Geometri, & Interaksi (S2 & S5) — Ayi (`@EF1L1M`)

**File yang dimiliki:** `js/mat4.js`, `js/geometry.js`, `js/camera.js`, `js/aquarium.js`, `index.html`, `style.css`

### Fase 1: Kerangka & Kontrak (Menjelang Pertemuan 15)
- [x] [Math] Pustaka `js/mat4.js` (`perspective`, `lookAt`, `multiply`, `composeModel`, `invert`) & `js/geometry.js` (kubus 36-vertex + *full-screen quad*) (P0)
- [x] [Input] Kerangka `js/camera.js` (orbit terbatas, `contextmenu` dicegah, *drag threshold* 5 px, *ray-plane* klik pelet) & `js/aquarium.js` (P0)
- [x] [UI] Halaman `index.html` & `style.css` (kanvas fullscreen + HUD minimalis) (P1)

### Fase 2: Modul Inti S2 & S5 (Hari 1–3)
- [x] [Input] Uji akurasi *ray-plane intersection* klik mouse menjatuhkan pelet dari berbagai sudut orbit (`yaw -70°..+70°`, `pitch -15°..+55°`) (P0)
- [x] [Sim] Sempurnakan simulasi ikan di `js/aquarium.js`: renang *idle* alami, *smooth yaw & pitch* mengejar pelet terdekat, gaya pisah antar-ikan (*separation*), dan hindari tumpukan batu karang (P1)
- [x] [Sim] Pastikan pelet berhenti rapi di dasar pasir (`y = -2.65`), *auto-despawn* setelah 8 detik, dan gelembung naik berulang dari aerator (P1)
- [x] [Input] Uji seluruh shortcut keyboard (`W/A/S/D`, `1/2/3`, `Spasi`, `R`, `H`) dan zoom scroll mouse (`6..16` unit) (P1)

### Fase 3: Integrasi & Poles (Hari 4–5)
- [x] [UI] Poles tampilan HUD (jumlah pelet aktif, skor dimakan, mode FBO, FPS) agar terbaca jelas untuk rekaman video (P1)
- [x] [Sim] Tambah variasi frekuensi kepakan ekor (lebih cepat saat ikan mengejar pelet dibanding saat santai) (P2)
- [x] [Math] Cek orientasi UV kubus setelah 4 tekstur Lafuan masuk agar `backdrop_laut.jpg` & `sisik_ikan.jpg` tidak terbalik (P1) — terverifikasi visual di Chrome dengan 0 HTTP 404 & 0 error WebGL

### Fase 4: Laporan, Video, & Gladi (Hari 6–7)
- [x] [Docs] Isi baris S2 & S5 pada tabel pemetaan kode (nama file, fungsi, nomor baris exact) di laporan Pertemuan 16 (P1) — referensi lengkap tersedia di `docs/pemetaan_S2_S5.md`
- [ ] [Docs] Ambil tangkapan layar asli (keseluruhan, FBO Aktif vs Off, momen *feeding frenzy*, detail pasir/karang) & rekam `Tim-nomor-video.mp4` 90 detik (P0). Storyboard siap di `docs/pemetaan_S4.md`
- [ ] [QA] Review PR milik Peran A (Lafuan) dan siapkan penjelasan lisan S2 & S5 untuk tanya jawab individu (P1). Sebagian: materi Q&A S2 & S5 siap di `docs/pemetaan_S2_S5.md`

---
