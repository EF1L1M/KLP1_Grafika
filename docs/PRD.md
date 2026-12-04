# Product Requirements Document (PRD): Galeri Seni Virtual Interaktif ("Galeri Unhas 3D & Live CCTV")

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | Galeri Seni Virtual Interaktif 3D (*Live CCTV Edition*) |
| **Mata Kuliah** | Grafika Komputer — Teknik Informatika, Universitas Hasanuddin |
| **Target Pengumpulan** | Pertemuan 15 (Proposal & Progres) dan Pertemuan 16 (Final) |
| **Platform & Teknologi** | WebGL 2 Murni (HTML5, JavaScript ES6, GLSL ES 3.00), pustaka `mat4` materi kuliah |
| **Tim Pengembang** | Lafuan (Peran A), Zaky (Peran B), Ayi (Peran C) |
| **Bobot Penilaian** | 25% dari nilai akhir mata kuliah |

---

## 1. Ringkasan Eksekutif & Alasan Pemilihan Tema

Proyek ini membangun ruang **Galeri Seni Virtual 3D Interaktif** yang dapat dijelajahi pengguna dari sudut pandang orang pertama (*first-person*). Di dalam galeri terdapat koleksi karya visual asli milik tim pada dinding pameran, sebuah patung kinetik 3D yang berputar di tengah ruangan, serta sebuah **monitor CCTV di dinding** yang menayangkan tangkapan kamera keamanan dari sudut langit-langit secara *real-time* menggunakan *Framebuffer Object* (FBO).

### Mengapa Tema "Galeri Seni Virtual" Paling Optimal?
* **Mudah & Minim Risiko Bug:** Seluruh geometri ruangan dibangun dari **primitif kubus/balok** (36 vertex per balok yang di-skala dan ditranslasi lewat matriks Model). Pembatasan ruang gerak menggunakan *clamping* batas koordinat $(x, z)$ ruangan.
* **Meyakinkan di Depan Penguji:**
  * **S3 (Tekstur):** Karya visual asli milik Lafuan, Zaky, dan Ayi (`CLAMP_TO_EDGE`), ditambah lantai dan dinding berpola (`REPEAT`).
  * **S4 (Framebuffer):** Pengguna melihat ruangan, patung berputar, dan avatar dirinya sendiri bergerak secara *live* di layar CCTV dari dua sudut pandang berbeda secara bersamaan.
* **Menyenangkan untuk Didemokan:** Pergerakan bebas, pergantian filter CCTV instan (*Normal*, *Night Vision*, *Retro Grayscale*), pergantian kamera CCTV, dan kontrol kecepatan patung kinetik.

---

## 2. Tujuan, Ruang Lingkup, & Batasan Proyek

| Kategori | Cakupan (*In-Scope*) | Di Luar Cakupan (*Out-of-Scope*) |
| :--- | :--- | :--- |
| **Geometri 3D** | Primitif balok/kubus dan bidang (*quad*) prosedural lewat *array* vertex JS. | Memuat model 3D eksternal (`.obj`, `.gltf`, `.fbx`). |
| **Rendering & Shader** | WebGL 2 murni + GLSL ES 3.00 tulisan sendiri; modulasi warna sederhana. | Pustaka 3D (*Three.js* / *Babylon.js*), PBR, *shadow mapping*, *ray tracing*. |
| **Fisika & Gerakan** | Pergerakan kamera halus berbasis *delta time* dan *bounding box clamping*. | Mesin fisika, gravitasi, lompatan, tabrakan poligon kompleks. |
| **Tekstur & FBO** | 7 gambar lokal milik tim (`assets/textures/`), *mipmap*, 1 FBO CCTV + filter *fragment shader*. | Aset gambar dari CDN internet atau *multi-FBO deferred shading*. |

---

## 3. Desain Adegan 3D & Pengalaman Pengguna (UX)

### 3.1. Tata Letak Ruang Galeri (12 × 5 × 14 unit, pusat lantai di `(0, 0, 0)`)

```text
                        DINDING UTARA (z = -7)
        +---------------------------------------------------+
        | [CCTV Cam]    [Lukisan 1]    [Monitor CCTV]       |
        | (-5.5,4.3,-6.5)  (x=-1.5)      (x=+3.0)           |
        |                                                   |
 DINDING| [Lukisan 2]                            [Lukisan 3]| DINDING
 BARAT  | (z=-2.0)         +---------+            (z=-2.0)  | TIMUR
 (x=-6) |                  | PATUNG  |                      | (x=+6)
        |                  | KINETIK |                      |
        | [Lukisan 4]      | (0,0,0) |           [Lukisan 5]|
        | (z=+2.5)         +---------+            (z=+2.5)  |
        |                                                   |
        |                  [Posisi Awal]                    |
        |                   (0, 1.7, 5)                     |
        +---------------------------------------------------+
                        DINDING SELATAN (z = +7)
```

### 3.2. Inventaris Objek Adegan 3D

| Objek | Geometri Dasar | Posisi Dunia $(x, y, z)$ | Skala $(sx, sy, sz)$ | Tekstur / Warna |
| :--- | :--- | :--- | :--- | :--- |
| **Lantai** | Balok tipis | $(0, -0.05, 0)$ | $(12, 0.1, 14)$ | `lantai.jpg` (`REPEAT` $6 \times 7$) |
| **Langit-langit** | Balok tipis | $(0, 5.05, 0)$ | $(12, 0.1, 14)$ | Warna solid `#E5E7EB` |
| **4 Dinding Ruangan** | 4 Balok | Utara/Selatan/Barat/Timur | Tebal `0.2`, tinggi `5.0` | `dinding.jpg` (`REPEAT` $4 \times 2$) |
| **5 Lukisan + Bingkai** | 2 Balok per karya | Menempel di dinding ($y = 2.1$) | Kanvas $(2.2, 1.5, 0.03)$ | `karya1` s.d. `karya5` (`CLAMP_TO_EDGE`) |
| **Pedestal Patung** | Balok | $(0, 0.6, 0)$ | $(1.4, 1.2, 1.4)$ | `dinding.jpg` + tint gelap |
| **Patung Kinetik** | 2 Kubus bersarang | $(0, 2.0, 0)$ & $(0, 2.9, 0)$ | $(0.9)^3$ & $(0.45)^3$ | `karya5_patung.jpg` × `u_tintColor` |
| **Monitor CCTV** | Bingkai + Quad layar | $(3.0, 2.2, -6.85)$ | $(2.6, 1.6, 0.1)$ | Tekstur dinamis FBO (Pass 1) |
| **Body Kamera CCTV** | Balok kecil + LED merah | $(-5.5, 4.3, -6.5)$ & $(5.5, 4.3, 6.5)$ | $(0.3, 0.25, 0.5)$ | Abu gelap + LED merah |
| **Avatar Pengunjung** | Siluet *(Pass 1 saja)* | Mengikuti $(camX, y, camZ)$ | Badan + kepala | Oranye cerah agar mencolok di CCTV |

### 3.3. Kontrol Interaksi

| Input | Aksi |
| :--- | :--- |
| `W` / `S` atau Panah Atas / Bawah | Maju / mundur dalam batas $[-5.2, 5.2] \times [-6.2, 6.2]$ |
| `A` / `D` atau Panah Kiri / Kanan | Geser (*strafe*) kiri / kanan |
| Mouse Drag atau `Q` / `E` | Putar arah pandang (*yaw* $360^\circ$, *pitch* $\pm 60^\circ$) |
| Scroll Mouse | Zoom FOV kamera ($35^\circ$–$65^\circ$) |
| `1`, `2`, `3` | Filter CCTV: Normal, Night Vision, Retro Grayscale |
| `Spasi` | Toggle kecepatan patung kinetik (Normal / Cepat / Berhenti) |
| `C` | Ganti sudut kamera CCTV (Plafon Barat Laut ↔ Plafon Tenggara) |
| `R` | Reset posisi kamera & patung |
| `H` | Sembunyikan / tampilkan HUD |

---

## 4. Pemetaan Syarat Wajib (S1–S5) & Kontrak Modul

* **S1 — Shader GLSL ES 3.00 (Lafuan):** `js/shaders.js` (`createSceneProgram`, `createCctvProgram`)
* **S2 — Matriks MVP Manual, Kamera Perspektif, & Depth Test (Ayi):** `js/mat4.js`, `js/geometry.js`, `js/camera.js`
* **S3 — Tekstur Gambar Milik Tim (Lafuan):** `js/textures.js` (`loadAllTextures`), `assets/textures/*`
* **S4 — Framebuffer Render-to-Texture + Efek Layar (Zaky):** `js/fbo.js` (`createCctvFBO`), `js/scene.js`, `js/main.js`
* **S5 — Interaksi Keyboard & Mouse (Ayi):** `js/camera.js` (`initInput`, `updateCamera`), HUD di `index.html` & `style.css`

Detail tugas operasional masing-masing anggota lihat di [`docs/PEMBAGIAN_TUGAS.md`](PEMBAGIAN_TUGAS.md).
