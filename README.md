# Galeri Unhas 3D & Live CCTV (KLP 1 — Grafika Komputer)

Proyek **Galeri Seni Virtual Interaktif 3D** berbasis **WebGL 2 murni** (HTML5, JavaScript ES6 Modules, GLSL ES 3.00, pustaka `mat4` manual) dengan fitur **Live CCTV** menggunakan *Framebuffer Object* (FBO).

## Tim Pengembang & Pembagian Peran

| Anggota | Peran | Syarat Wajib | Modul Utama | Branch Kerja |
| :--- | :--- | :--- | :--- | :--- |
| **Lafuan** | Peran A | **S1** (Shader) & **S3** (Tekstur) | `js/shaders.js`, `js/textures.js`, `assets/textures/` | `Lafuan_S1_S3` |
| **Zaky** | Peran B | **S4** (Framebuffer & Render Pass) | `js/fbo.js`, `js/scene.js`, `js/main.js` | `Zaky_S4` |
| **Ayi** | Peran C | **S2** (MVP, Kamera, Geometri) & **S5** (Interaksi) | `js/mat4.js`, `js/geometry.js`, `js/camera.js`, `index.html`, `style.css` | `Ayi_S2_S5` |

> **Panduan kerja paralel lengkap, kontrak fungsi, checklist masing-masing anggota, dan alur Git tersedia di [`docs/PEMBAGIAN_TUGAS.md`](docs/PEMBAGIAN_TUGAS.md).**
> **Dokumen spesifikasi lengkap tersedia di [`docs/PRD.md`](docs/PRD.md).**

---

## Cara Menjalankan Lokal

Jangan buka `index.html` langsung lewat `file://` (ES6 Modules & tekstur lokal diblokir CORS). Jalankan server lokal di root folder proyek:

```bash
python -m http.server 8000
```

Lalu buka **Google Chrome** ke: `http://localhost:8000`

*(Alternatif: VS Code Live Server → klik kanan `index.html` → **Open with Live Server**).*

---

## Struktur Direktori

```text
KLP1_Grafika/
├── index.html                  # Kanvas WebGL 2 & HUD minimalis
├── style.css                   # Styling kanvas fullscreen & HUD
├── README.md                   # Dokumentasi utama repositori
├── README.txt                  # Petunjuk cepat server lokal (deliverable zip)
├── docs/
│   ├── PRD.md                  # Product Requirements Document
│   └── PEMBAGIAN_TUGAS.md      # Pembagian tugas siap kerjakan (Lafuan, Zaky, Ayi)
├── assets/
│   └── textures/
│       └── README.md           # Daftar & spesifikasi 7 aset tekstur lokal tim
└── js/
    ├── mat4.js                 # [Ayi]    Pustaka matriks 4x4 manual (S2)
    ├── geometry.js             # [Ayi]    Kubus 36-vertex & quad layar CCTV (S2)
    ├── shaders.js              # [Lafuan] Shader GLSL ES 3.00 scene & CCTV (S1)
    ├── textures.js             # [Lafuan] Loader tekstur, mipmap, fallback 1x1 (S3)
    ├── fbo.js                  # [Zaky]   Framebuffer Object CCTV (S4)
    ├── camera.js               # [Ayi]    Kamera MVP & kontrol keyboard/mouse (S2, S5)
    ├── scene.js                # [Zaky]   Inventaris objek galeri & render Pass 1/2 (S4)
    └── main.js                 # [Zaky+]  Inisialisasi WebGL 2 & loop requestAnimationFrame
```

---

## Kontrol Interaksi

| Input | Fungsi |
| :--- | :--- |
| `W` `A` `S` `D` / Tombol Panah | Berjalan & *strafe* di dalam ruang galeri |
| Klik-Tahan + Geser Mouse / `Q` `E` | Menoleh (*yaw* 360° & *pitch* ±60°) |
| Scroll Mouse | Zoom FOV kamera (35°–65°) |
| `1` / `2` / `3` | Filter CCTV: Normal / Night Vision / Retro Grayscale |
| `C` | Ganti sudut kamera CCTV (Barat Laut ↔ Tenggara) |
| `Spasi` | Ganti mode rotasi patung kinetik (Normal / Cepat / Berhenti) |
| `R` | Reset kamera & patung ke kondisi awal |
| `H` | Sembunyikan / tampilkan HUD |
