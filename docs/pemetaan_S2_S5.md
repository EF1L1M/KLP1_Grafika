# Pemetaan Kode S2 & S5 + Panduan Tanya Jawab — Peran C (Ayi / `@EF1L1M`)

Dokumen referensi siap salin untuk **Tabel Pemetaan Kode S2 & S5** pada Halaman 2 `Tim-nomor-laporan.pdf` (Pertemuan 16) serta ringkasan persiapan tanya jawab individu (20%).

---

## 1. Tabel Lokasi Kode Exact — Syarat Wajib S2 & S5

| Syarat | File | Fungsi / Blok Kode | Nomor Baris | Penjelasan Singkat |
| :--- | :--- | :--- | :--- | :--- |
| **S2 — Matriks MVP Manual** | `js/mat4.js` | `mat4.multiply` | `29–42` | Perkalian matriks 4×4 *column-major* ($C = A \times B$) untuk komposisi $P \times V \times M$ |
| **S2 — Proyeksi Perspektif** | `js/mat4.js` | `mat4.perspective` | `100–111` | Membentuk matriks proyeksi perspektif WebGL (`fov = 45°`, `near = 0.1`, `far = 60.0`, NDC Z di `[-1, +1]`) |
| **S2 — Kamera View (`lookAt`)** | `js/mat4.js` | `mat4.lookAt` | `114–162` | Membangun basis ortonormal `(xAxis, yAxis, zAxis)` & matriks View dari `eye` menatap pusat akuarium `(0, 0, 0)` |
| **S2 — Matriks Model & Hierarki** | `js/mat4.js` | `mat4.composeModel` | `165–175` | Menyusun $M = T \times R_y \times R_x \times R_z \times S$ (juga menjadi dasar transformasi *parent–child* ekor ikan & 3 segmen rumput laut) |
| **S2 — Invers Matriks (Ray-Cast)** | `js/mat4.js` | `mat4.invert`, `mat4.transformVec4` | `178–232` | Menghitung $VP^{-1}$ secara analitik (kofaktor 4×4) untuk mengubah klik 2D layar menjadi sinar 3D dunia |
| **S2 — Geometri Prosedural & VAO** | `js/geometry.js` | `createCubeGeometry` | `34–91` | Membangun 36 vertex kubus satuan (posisi, UV CCW tegak, warna sisi) dalam VAO untuk seluruh objek Pass 1 |
| **S2 — Full-Screen Quad VAO** | `js/geometry.js` | `createFullscreenQuad` | `96–136` | Membangun 6 vertex *quad* NDC `[-1, 1]` + UV `[0, 1]` dalam VAO untuk Pass 2 pasca-proses FBO |
| **S2 — Kamera Orbit Perspektif** | `js/camera.js` | `ORBIT_LIMITS`, `getCameraVP` | `18–25`, `294–306` | Menghitung posisi `eye` koordinat bola `(radius, yaw, pitch)` terbatas (`yaw ±70°`, `pitch -15°..+55°`) lalu mengembalikan $P \times V$ |
| **S5 — Ray-Plane Klik Pelet** | `js/camera.js` | `screenToWaterPoint` | `58–110` | Memproyeksikan `(clientX, clientY)` → NDC → sinar dunia via `mat4.invert(VP)` lalu memotong bidang tangki & *clamp* ke batas akuarium |
| **S5 — Event Mouse & Keyboard** | `js/camera.js` | `initInput`, `updateCameraOrbit` | `119–289` | Klik kiri anti-goyang (*deadzone* 6 px), drag kiri/kanan orbit (`contextmenu` dicegah), *smooth zoom* scroll (`6..16`), `W/A/S/D`, `1/2/3` (+Numpad), `Spasi`, `P` (Pause), `R`, `H` |
| **S5 — Simulasi Akuarium** | `js/aquarium.js` | `TANK_BOUNDS`, `createInitialState`, `spawnPellet`, `spawnFeedingFrenzy`, `updateAquarium` | `17–445` | Renang *idle*, kejar pelet terdekat hingga dasar pasir (`y = -2.65`) & puncak karang, *separation* antar-ikan, obstacle avoidance AABB (ikan bisa melintas di kolong lengkungan karang), kepakan ekor dinamis, *auto-despawn* pelet 8 detik, 14 gelembung, percikan mikro, & mode *pause* |
| **S5 — Antarmuka HUD** | `index.html`, `style.css` | `#hud`, `.hud-metrics`, `.hud-controls` | `14–53` (`index.html`), `31–186` (`style.css`) | Overlay HUD transparan video-ready: FPS, lencana `PAUSED`, pelet aktif, total dimakan, mode FBO aktif, posisi orbit (`r`, `yaw`, `pitch`), & panduan tombol |

---

## 2. Poin Kunci Tanya Jawab Individu — S2 & S5 (20%)

1. **Mengapa urutan perkalian matriks harus `P * V * M` (bukan dibalik)?**  
   Karena GLSL memakai vektor kolom (`u_mvp * vec4(a_position, 1.0)`), transformasi diterapkan dari kanan ke kiri: `M` memindahkan vertex dari ruang lokal ke ruang dunia, `V` ke ruang kamera, lalu `P` memproyeksikan ke *clip space* perspektif.
2. **Bagaimana cara kerja `perspective` dan `lookAt` di `js/mat4.js`?**  
   `perspective` menggunakan $f = 1 / \tan(\text{fov}/2)$ untuk skala sumbu X/Y berdasarkan *aspect ratio* dan memetakan kedalaman $[-\text{near}, -\text{far}]$ ke $[-1, +1]$ sambil menyalin $-z$ ke komponen $w$ (*perspective divide*). `lookAt` membentuk tiga sumbu ortonormal kamera (`zAxis = normalize(eye - target)`, `xAxis = normalize(up × zAxis)`, `yAxis = zAxis × xAxis`) dan mentranslasi dunia sebesar `-eye`.
3. **Mengapa `yaw` dan `pitch` kamera orbit dibatasi (`yaw ±70°`, `pitch -15°..+55°`)?**  
   Membatasi `yaw` mencegah kamera memutar ke belakang dinding `backdrop_laut.jpg` (`z = -3.04`); membatasi `pitch` mencegah *gimbal lock* pada `lookAt` (di `±90°`) dan mencegah kamera menembus dasar pasir.
4. **Bagaimana klik mouse 2D bisa menjatuhkan pelet akurat di ruang 3D dari segala sudut orbit?**  
   `screenToWaterPoint` mengubah `(clientX, clientY)` ke NDC `[-1, 1]`, lalu mengalikan titik dekat `(ndcX, ndcY, -1, 1)` dan titik jauh `(ndcX, ndcY, 1, 1)` dengan `mat4.invert(VP)` (*unprojection*) untuk mendapatkan sinar 3D. Perpotongan sinar dengan bidang tangki menghasilkan `(x, z)` dunia yang akurat meskipun kamera sedang di-orbit.
5. **Mengapa kamera tidak ikut goyang saat pengguna mengklik kiri untuk memberi makan?**  
   `initInput` memisahkan `isPointerDown` dan `isOrbitDragging` dengan *deadzone* 6 piksel pada klik kiri: perubahan `yaw`/`pitch` baru terjadi setelah pointer bergeser `>= 6 px`; jika dilepas sebelum `6 px`, kamera tetap diam dan pelet dijatuhkan.
6. **Bagaimana ikan berenang alami tanpa bertumpuk, menembus karang, atau gagal memakan pelet di dasar?**  
   `updateAquarium` menggabungkan vektor arah target (pelet terdekat atau *waypoint* acak) + vektor tolak antar-ikan (*separation*) + vektor hindari rintangan (`FLOOR_OBSTACLES`), lalu memutar moncong (`+Z`) secara halus lewat `atan2(steerX, steerZ)` dan *pitch*. Jarak makan dicek dari posisi moncong ikan dengan `TANK_BOUNDS.minY = -2.32` sehingga pelet di dasar pasir (`y = -2.65`) maupun puncak karang selalu dapat dimakan.
