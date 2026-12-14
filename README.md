# Tokyo 3 Oceanarium 3D (KLP 1 — Grafika Komputer)

Proyek **Akuarium 3D Interaktif** (*Underwater Post-Processing & Feeding Edition*) berbasis **WebGL 2 murni** (HTML5, JavaScript ES6 Modules, GLSL ES 3.00, pustaka `mat4` manual).

## Tim Pengembang & Pembagian Peran

| Peran | Anggota | GitHub | Reviewer PR | Syarat Wajib | File yang Dimiliki |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | Lafuan | `@LafuanNaufal` | B (`@zaky37`) | **S1** (Shader) & **S3** (Tekstur) | `js/shaders.js`, `js/textures.js`, `assets/textures/` |
| **B** | Zaky | `@zaky37` | C (`@EF1L1M`) | **S4** (Framebuffer & Render Pipeline) | `js/fbo.js`, `js/renderer.js`, `js/main.js`, `README.txt` |
| **C** | Ayi | `@EF1L1M` | A (`@LafuanNaufal`) | **S2** (MVP, Kamera, Geometri) & **S5** (Interaksi) | `js/mat4.js`, `js/geometry.js`, `js/camera.js`, `js/aquarium.js`, `index.html`, `style.css` |

> **Daftar tugas detail per fase & prioritas (P0/P1/P2):** [`docs/jobdesk.md`](docs/jobdesk.md)  
> **Spesifikasi teknis & kontrak modul (§5.3):** [`docs/PRD.md`](docs/PRD.md)

---

## Cara Menjalankan Lokal

Jangan membuka `index.html` langsung lewat `file://` karena browser memblokir ES6 Modules dan tekstur lokal (CORS). Jalankan server lokal di folder root proyek:

```bash
python -m http.server 8000
```

Lalu buka **Google Chrome** ke: `http://localhost:8000`

*(Alternatif: VS Code Live Server → klik kanan `index.html` → **Open with Live Server**).*

---

## Kontrol Interaksi

| Input | Fungsi |
| :--- | :--- |
| **Klik Kiri Mouse** | Menjatuhkan 1 pelet makanan akurat di permukaan air (*ray-plane intersection*) |
| **Drag Mouse (Kiri / Kanan)** | Memutar kamera orbit mengelilingi akuarium (`yaw ±70°`, `pitch -15°..+55°`) |
| **Scroll Mouse** | Zoom in / zoom out jarak kamera (`6`–`16` unit) |
| `W` `S` / `A` `D` | Geser *pitch* (atas/bawah) dan *yaw* (kiri/kanan) kamera orbit |
| `1` / `2` / `3` | Mode efek FBO bawah air: **Normal** / **Laut Dalam** / **Off (Pass-Through)** |
| `Spasi` | Menjatuhkan 5 pelet sekaligus (*feeding frenzy*) |
| `P` | Pause / lanjutkan simulasi (kamera orbit & mode FBO tetap aktif) |
| `R` | Reset kamera, mode FBO, & status pause ke awal |
| `H` | Sembunyikan / tampilkan HUD |
