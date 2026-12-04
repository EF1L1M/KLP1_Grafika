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

## Cara Menjalankan Lokal & Multiplayer Antar Perangkat

Jangan buka `index.html` langsung lewat `file://` (ES6 Modules & tekstur lokal diblokir CORS).

### Mode A — Multiplayer Lintas Jaringan / Internet (Laptop & HP dari Mana Saja)
- **Cara Instan dari Laptop (Link HTTPS Publik):**
  ```powershell
  .\start-public.ps1
  ```
  Script otomatis menyalakan `node server.js` + membuka tunnel HTTPS publik (memakai `cloudflared` atau `ssh` bawaan Windows). Bagikan link `https://...` yang tampil ke teman lewat WhatsApp — langsung bisa gabung dari Laptop maupun HP (dengan joystick sentuh otomatis)!
- **Cara Permanen Gratis (Deploy di Render.com):**
  Repo sudah dilengkapi [`package.json`](package.json) & [`render.yaml`](render.yaml). Hubungkan repo GitHub ini ke **Render.com → New Blueprint** untuk mendapatkan link publik permanen gratis (`https://galeri-unhas-3d.onrender.com`).

### Mode B — Multiplayer LAN (1 Wi-Fi / Hotspot, 0 `npm install`)
```bash
node server.js
```
Buka `http://localhost:8000` di laptop host, lalu bagikan alamat LAN yang tampil (mis. `http://192.168.x.x:8000`) ke perangkat lain di Wi-Fi yang sama. Klik tombol **Profil / Undang** di pojok kanan atas untuk ganti nama, warna jaket, kode ruangan (`room`), dan salin link undangan.

### Mode C — Offline / Multi-Tab Lokal (`python -m http.server`)
```bash
python -m http.server 8000
```
Buka **Google Chrome** ke `http://localhost:8000` (buka 2–3 tab sekaligus untuk mencoba multiplayer antar-tab otomatis via `BroadcastChannel`, 100% offline tanpa server tambahan).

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
| `W` `A` `S` `D` / Tombol Panah (`Shift` cepat) | Berjalan & *strafe* di dalam ruang galeri |
| Gerak Kursor Mouse (Klik kanvas = 360° FPS, `Esc` lepas) / `Q` `E` | Menoleh (*yaw* 360° & *pitch* ±60°) |
| Scroll Mouse | Smooth zoom FOV kamera (35°–65°) |
| `1` / `2` / `3` / `4` | Filter CCTV: Normal / Night Vision / Retro Grayscale / Thermal Vision |
| `C` | Ganti sudut kamera CCTV (Barat Laut ↔ Tenggara) |
| `P` | Toggle Auto-Pan kamera CCTV (Menyapu ↔ Statis) |
| `Spasi` | Ganti mode rotasi patung kinetik orbital (Normal / Cepat / Berhenti) |
| `N` | Sembunyikan / tampilkan Pengunjung NPC otomatis |
| `M` | Sembunyikan / tampilkan Minimap Denah 2D |
| `R` | Reset kamera, patung, & CCTV ke kondisi awal |
| `H` | Sembunyikan / tampilkan HUD |
