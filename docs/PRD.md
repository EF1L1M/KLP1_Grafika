# Product Requirements Document (PRD): Akuarium 3D Interaktif ("Tokyo 3 Oceanarium 3D")

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | Akuarium 3D Interaktif — *Tokyo 3 Oceanarium 3D (Underwater Post-Processing & Feeding Edition)* |
| **Mata Kuliah** | Grafika Komputer — Teknik Informatika, Universitas Hasanuddin |
| **Target Pengumpulan** | Pertemuan 15 (Proposal & Progres) dan Pertemuan 16 (Final) |
| **Platform & Teknologi** | WebGL 2 Murni (HTML5, JavaScript ES6 Modules, GLSL ES 3.00), pustaka `mat4` ditulis sendiri |
| **Tim Pengembang** | Lafuan (Peran A), Zaky (Peran B), Ayi (Peran C) |
| **Bobot Penilaian** | 25% dari nilai akhir mata kuliah |

---

## 1. Ringkasan Eksekutif & Alasan Pemilihan Tema

Proyek ini membangun adegan **Akuarium 3D Interaktif** berbasis WebGL 2 murni. Di dalam tangki akuarium terdapat dasar pasir bertekstur, hiasan batu karang, rumpun rumput laut yang bergoyang lembut secara hierarkis, gelembung udara yang naik dari batu aerator, permukaan air semi-transparan, serta kawanan ikan 3D bergaya prosedural (*voxel/blocky*) yang berenang bebas. Seluruh adegan 3D dirender terlebih dahulu ke dalam *Framebuffer Object* (FBO) untuk menghasilkan **efek pasca-proses bawah air** (*underwater wave distortion*, nuansa biru-toska, riak cahaya/*caustics* ringan, dan *vignette*). Pengguna dapat **mengklik tangki untuk menjatuhkan pelet makanan** secara akurat di ruang 3D yang langsung dikejar dan dimakan oleh ikan-ikan di dalam akuarium.

### Mengapa Tema "Akuarium 3D" Sangat Menarik & Efektif?

* **Pembuktian S4 (*Post-Processing* FBO) Sangat Jelas:** Efek gelombang air, warna kebiruan, dan *caustics* dapat diganti modenya (*Normal*, *Laut Dalam*, hingga *Off / Pass-Through*) secara *real-time* lewat tombol `1`, `2`, `3`, sehingga perbedaan sebelum dan sesudah *fragment shader* pasca-proses langsung terlihat nyata di depan penguji.
* **Geometri Tetap Sederhana (Tanpa Model Eksternal):** Seluruh objek—dasar pasir, dinding latar, rangka tangki, batu karang, rumput laut bersegmen, ikan 3D (badan + ekor mengepak + sirip), gelembung, permukaan air, hingga pelet—dibangun 100% dari **primitif kubus/balok** dan **quad** yang ditransformasi lewat matriks Model dan matriks hierarkis (*parent–child*).
* **Interaksi Menyenangkan & Hidup (S5):** Klik mouse memproyeksikan titik jatuh pelet ke permukaan air via *ray-plane intersection*, memicu ikan berbelok halus menghampiri makanan, dikombinasikan dengan kamera orbit yang dibatasi agar sudut pandang selalu optimal.

---

## 2. Tujuan, Ruang Lingkup, & Batasan Proyek

### Tujuan Produk
1. Memenuhi seluruh 5 syarat teknis wajib (S1–S5) dengan arsitektur kode modular dan kepemilikan file yang terpisah tegas sehingga Lafuan, Zaky, dan Ayi dapat bekerja paralel tanpa *merge conflict* serta menguasai penuh bagiannya saat tanya jawab.
2. Menghasilkan adegan 3D yang berjalan mulus (target 60 FPS) di Google Chrome melalui server lokal tanpa ketergantungan koneksi internet maupun pustaka 3D eksternal.
3. Menyajikan interaksi memberi makan ikan, kontrol kamera orbit yang nyaman, serta HUD informatif di layar.

### Ruang Lingkup (*In-Scope* vs. *Out-of-Scope*)

| Kategori | Cakupan (*In-Scope*) | Di Luar Cakupan (*Out-of-Scope*) |
| :--- | :--- | :--- |
| **Geometri 3D** | Primitif kubus/balok (36 vertex) dan *full-screen quad* (6 vertex) dibuat prosedural lewat *array* vertex JS + VAO. | Memuat model 3D eksternal (`.obj`, `.gltf`, `.fbx`). |
| **Rendering & Shader** | WebGL 2 murni + GLSL ES 3.00 tulisan sendiri; modulasi warna (`tekstur × warna sisi × tint × alpha`) + *shader* pasca-proses bawah air; *alpha blending* sederhana untuk permukaan air. | Pustaka 3D (*Three.js* / *Babylon.js*), pencahayaan lanjut (*PBR*, *ray tracing*, *shadow mapping*). |
| **Animasi & Simulasi** | Kinematik berbasis *delta time* (`dt`): ikan berenang bebas (*idle*), mengejar pelet terdekat dengan *separation* & hindari karang, ekor & rumput laut via matriks hierarkis, pelet jatuh hingga dasar pasir + *auto-despawn*, gelembung naik berulang. | Mesin fisika fluida (CFD), simulasi arus air nyata, atau deteksi tabrakan poligon kompleks. |
| **Tekstur & FBO** | 4 gambar lokal milik tim (`assets/textures/`), *fallback* 1×1 piksel, *mipmap*, 1 FBO *post-processing* seukuran kanvas (responsif *resize*). | Aset gambar dari URL internet (*CDN*) atau *multi-FBO deferred shading*. |

---

## 3. Desain Adegan 3D & Pengalaman Pengguna (UX)

### 3.1. Tata Letak Tangki Akuarium (Sistem Koordinat Dunia)
Tangki akuarium berbentuk balok berukuran **10 unit (lebar X) $\times$ 6 unit (tinggi Y) $\times$ 6 unit (kedalaman Z)**, dengan pusat tangki di $(0, 0, 0)$ (permukaan atas dasar pasir di $y = -2.7$, permukaan air di $y = +2.8$).

```text
                       PERMUKAAN AIR (y = +2.8)
        +---------------------------------------------------+
        |   [Pelet Jatuh]        (o) Gelembung              |
        |         v                                         |
        |                   ><(((º>  Ikan 1                 |
  SISI  |    <º)))><  Ikan 2                     ><(((º>    | SISI
  KIRI  |                                          Ikan 3   | KANAN
 (x=-5) |    ||  (Rumput Laut)      [Batu Karang]    ||     | (x=+5)
        |    ||        ___             /     \       ||     |
        |====||=======/   \===========/       \======||=====|
        +---------------------------------------------------+
                  DASAR PASIR (permukaan y = -2.7)
```

### 3.2. Inventaris Objek Adegan 3D

| Objek | Geometri Dasar | Posisi Dunia $(x, y, z)$ | Skala $(sx, sy, sz)$ / Bentuk | Tekstur / Warna & Parameter |
| :--- | :--- | :--- | :--- | :--- |
| **Dasar Pasir** | Balok lebar | $(0, -2.9, 0)$ *(permukaan atas $y = -2.7$)* | $(10.0, 0.4, 6.0)$ | `pasir.jpg` (`REPEAT`, `u_uvScale = [4, 3]`) |
| **Dinding Belakang** | Balok tipis | $(0, 0, -3.05)$ | $(10.0, 6.0, 0.1)$ | `backdrop_laut.jpg` (`CLAMP_TO_EDGE`, `[1, 1]`) |
| **Rangka Tangki** | 12 Balok rusuk | Tepian tangki $10 \times 6 \times 6$ | Tebal `0.15` | Warna solid `#1F2937` |
| **Batu Karang & Aerator** | 5–6 Balok bertumpuk | Tersebar di dasar ($y = -2.4$ s.d. $-1.6$), termasuk batu aerator di $(-3.5, -2.6, -1.5)$ | Bervariasi, mis. $(1.4, 0.8, 1.1)$ | `karang.jpg` (`REPEAT`, `u_uvScale = [2, 2]`) |
| **Rumput Laut (5–6 rumpun)** | 3 segmen balok hierarkis (*parent–child*) | Tersebar di kiri & kanan dasar ($y = -2.7$) | $(0.15, 0.7, 0.15)$ per segmen, pivot di pangkal bawah | Hijau laut bergradasi (makin cerah ke pucuk) |
| **Ikan 3D (6 ekor)** | Hierarkis (moncong menghadap **`+Z`**): Badan + Ekor pivot di `-Z` + 2 Sirip samping | Berenang di volume aman $[-4.2, 4.2] \times [-1.8, 2.1] \times [-2.2, 2.2]$ | Badan $(0.25, 0.35, 0.70)$, Ekor $(0.08, 0.30, 0.28)$, Sirip $(0.16, 0.08, 0.18)$ | `sisik_ikan.jpg` (`CLAMP_TO_EDGE`) $\times$ `u_tintColor` (oranye, kuning, biru, merah, ungu, toska) |
| **Gelembung Udara (12–15 butir)** | Kubus kecil | Naik dari aerator $(-3.5, -2.6, -1.5)$ ke $y = 2.7$ lalu *respawn* di dasar | Variasi $(0.08$–$0.14)^3$, goyang lateral `sin` | Putih kebiruan terang (`u_alpha = 0.75`) |
| **Pelet Makanan (maks. 15 aktif)** | Kubus sangat kecil | Muncul di $(x_{\text{ray}}, 2.5, z_{\text{ray}})$ hasil klik, turun hingga $y = -2.65$, *auto-despawn* setelah 8 detik di dasar | $(0.10, 0.10, 0.10)$ | Cokelat keemasan `#D97706` |
| **Permukaan Air** | Balok sangat tipis *(dirender terakhir dengan `gl.BLEND`)* | $(0, 2.8, 0)$ | $(9.85, 0.04, 5.85)$ | Biru-toska semi-transparan (`u_alpha = 0.25`) |

> **Catatan Transparansi & `DEPTH_TEST`:** Seluruh objek padat (*opaque*) dirender terlebih dahulu pada Pass 1 dengan `gl.depthMask(true)` dan `gl.disable(gl.BLEND)`. Setelah itu, objek semi-transparan (gelembung & permukaan air) dirender paling akhir pada Pass 1 dengan `gl.enable(gl.BLEND)`, `gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)`, dan `gl.depthMask(false)` agar ikan dan karang di belakangnya tetap terlihat utuh tanpa artefak *depth*.

### 3.3. Kontrol Interaksi & HUD (Antarmuka Ringan)

| Input | Aksi pada Adegan | Aturan & Efek Visual |
| :--- | :--- | :--- |
| **Klik Kiri Mouse (pada kanvas)** | Menjatuhkan 1 pelet makanan (maks. 15 pelet aktif) | Hanya aktif jika pergeseran mouse saat klik $< 5\text{ px}$ (*drag threshold*). Posisi jatuh dihitung via *ray-plane intersection* ke permukaan air $y = 2.5$, lalu ikan terdekat berbelok mulus mengejar & memakannya |
| **Mouse Drag (klik kiri atau klik kanan tahan + geser)** | Memutar kamera orbit mengelilingi pusat akuarium $(0, 0, 0)$ | `yaw` dibatasi $[-70^\circ, +70^\circ]$ (tidak tertutup dinding belakang) dan `pitch` dibatasi $[-15^\circ, +55^\circ]$ (bebas *gimbal lock* & tidak tembus pasir). Event `contextmenu` dicegah agar klik kanan mulus |
| **Scroll Mouse** | Zoom in / Zoom out jarak kamera ($6.0$–$16.0$ unit) | Mengamati detail tekstur pasir, karang, dan kepakan ekor ikan lebih dekat |
| **`A` / `D` dan `W` / `S`** | Menggeser sudut orbit dengan keyboard (`A/D` = *yaw* kiri/kanan, `W/S` = *pitch* atas/bawah) | Alternatif kontrol kamera orbit yang halus berbasis `dt` |
| **`1`, `2`, `3`** | Mengganti mode *post-processing* FBO bawah air (`u_mode`) | `1` (`u_mode = 0`): **Bawah Air Normal** (gelombang + tint toska + *caustics*); `2` (`u_mode = 1`): **Laut Dalam** (gelap + *vignette* kuat); `3` (`u_mode = 2`): **Off / Pass-Through** (tanpa distorsi/tint untuk perbandingan langsung di depan dosen) |
| **`Spasi`** | Menjatuhkan 5 pelet makanan tersebar (*feeding frenzy*) | Seluruh ikan langsung berebut menuju area tengah tangki |
| **`R`** | Reset sudut orbit kamera, jarak zoom, dan mode FBO ke awal | Memudahkan pemulihan cepat saat presentasi/demo |
| **`H`** | Toggle tampil/sembunyi HUD panduan | Memudahkan pengambilan tangkapan layar & rekaman video bersih |

**HUD Minimalis (HTML/CSS Overlay transparan di sudut kiri atas):** Menampilkan panduan tombol ringkas, jumlah pelet aktif, total pelet yang dimakan ikan, mode efek bawah air aktif, serta FPS.

---

## 4. Spesifikasi Teknis & Pemetaan Syarat Wajib (S1–S5)

### S1 — Vertex Shader & Fragment Shader GLSL Ditulis Sendiri (PIC: Lafuan)
Program menggunakan **dua pasangan shader GLSL ES 3.00 (`#version 300 es`)** yang dikompilasi dan di-*link* secara manual lewat `gl.compileShader` dan `gl.linkProgram`:

1. **Program Shader Adegan 3D (`sceneProgram`)** — digunakan pada Pass 1:
   * **Vertex Shader (`sceneVS`):**
     * Input: `in vec3 a_position`, `in vec2 a_texcoord`, `in vec3 a_color`.
     * Uniform: `uniform mat4 u_mvp`, `uniform vec2 u_uvScale`.
     * Output: `gl_Position = u_mvp * vec4(a_position, 1.0);`, `v_texcoord = a_texcoord * u_uvScale;`, `v_color = a_color;`.
   * **Fragment Shader (`sceneFS`):**
     * Uniform: `uniform sampler2D u_texture`, `uniform vec3 u_tintColor`, `uniform int u_useTexture`, `uniform float u_alpha`.
     * Logika: Jika `u_useTexture == 1`, mengambil `texture(u_texture, v_texcoord)` lalu mengalikan dengan `v_color * u_tintColor`; jika `0`, memakai `v_color * u_tintColor`. Output menggunakan `u_alpha` untuk mendukung objek semi-transparan (`u_alpha = 1.0` untuk objek padat).
2. **Program Shader Pasca-Proses Bawah Air (`underwaterProgram`)** — digunakan pada Pass 2 (*full-screen quad*):
   * **Vertex Shader (`postVS`):** Menerima koordinat klip *quad* layar penuh `(-1..1)` dan meneruskan `v_texcoord` `(0..1)`.
   * **Fragment Shader (`postFS`):**
     * Uniform: `uniform sampler2D u_sceneTexture` (hasil FBO Pass 1), `uniform float u_time`, `uniform int u_mode` (`0` = Normal, `1` = Laut Dalam, `2` = Off / Pass-Through).
     * Logika per Mode:
       * **`u_mode == 2` (Off / Pass-Through):** Mengembalikan `texture(u_sceneTexture, v_texcoord)` murni tanpa distorsi, tint, maupun vignette (membuktikan bahwa FBO tetap berjalan bersih tanpa efek).
       * **`u_mode == 0` (Bawah Air Normal):** Distorsi gelombang halus (`uv.x += sin(uv.y * 18.0 + u_time * 2.5) * 0.004; uv.y += cos(uv.x * 14.0 + u_time * 2.0) * 0.003;`), modulasi tint biru-toska (`vec3(0.78, 0.94, 1.05)`), kilau *caustics* ringan di bagian atas layar, serta *vignette* lembut.
       * **`u_mode == 1` (Laut Dalam):** Gelombang sedikit lebih pelan, tint biru gelap (`vec3(0.45, 0.68, 0.88)`), dan *vignette* lebih kuat untuk efek kedalaman laut.

### S2 — Matriks MVP Dihitung Sendiri, Kamera Perspektif, & Depth Test (PIC: Ayi)
* **Depth Test:** Diaktifkan dengan `gl.enable(gl.DEPTH_TEST)` pada Pass 1 dan dibersihkan tiap *frame* lewat `gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)`. Pada Pass 2 (*full-screen quad*), `gl.disable(gl.DEPTH_TEST)` dijalankan sementara agar *quad* 2D tergambar penuh, lalu diaktifkan kembali pada *frame* berikutnya.
* **Perhitungan Matriks Manual (`js/mat4.js` & `js/camera.js`):**
  * **Operasi `mat4.js`:** `create`, `identity`, `multiply`, `translation`, `scaling`, `rotationX`, `rotationY`, `rotationZ`, `perspective`, `lookAt`, `composeModel`, dan **`invert`** (digunakan untuk *ray-casting* klik pelet).
  * **Projection ($P$):** `mat4.perspective(degToRad(45), aspect, 0.1, 60.0)` dengan `aspect = canvas.width / canvas.height`.
  * **View ($V$):** Kamera orbit menggunakan `mat4.lookAt(eye, [0, 0, 0], [0, 1, 0])`, dengan `eye` dihitung dari koordinat bola `(radius, yaw, pitch)` dalam batas `yaw ∈ [-70°, +70°]`, `pitch ∈ [-15°, +55°]`, `radius ∈ [6, 16]`.
  * **Model ($M$) & Hierarki (*Parent–Child*):**
    * Objek statis: $M = T \times R_y \times R_x \times S$.
    * **Ikan 3D:** Badan menghadap **`+Z`**, diputar dengan `yaw = atan2(vx, vz)` dan `pitch = -atan2(vy, hypot(vx, vz))` (di-interpolasi halus). Ekor & sirip menggunakan $M_{\text{child}} = M_{\text{body}} \times T(\text{pivot}) \times R_y(\text{flap}) \times T(\text{offset}) \times S$ sehingga ekor mengepak tepat dari pangkalnya.
    * **Rumput Laut (3 Segmen):** Segmen ke-$k$ mewarisi matriks puncak segmen ke-$(k-1)$ lalu memutar terhadap pangkalnya via `sin(t + fase)`, sehingga ketiga segmen menyambung mulus saat bergoyang.
  * **Komposisi Akhir:** $\text{MVP} = P \times V \times M$ dikirim ke GPU tiap objek dan tiap *frame* lewat `gl.uniformMatrix4fv(uMvp, false, mvp)`.

### S3 — Minimal Satu Tekstur dari Gambar Milik Tim (PIC: Lafuan)
* **Aset Asli Tim (Folder `assets/textures/`):** 4 gambar lokal berformat `.jpg`/`.png` (resolusi $512 \times 512$ atau $1024 \times 1024$, ukuran $< 300\text{ KB}$ per file):
  1. `pasir.jpg` — Foto/tekstur dasar pasir milik tim (**tekstur wajib utama**, *seamless* `REPEAT`).
  2. `karang.jpg` — Foto/tekstur batu karang (*seamless* `REPEAT`).
  3. `backdrop_laut.jpg` — Gambar latar belakang laut/akuarium buatan tim (`CLAMP_TO_EDGE`).
  4. `sisik_ikan.jpg` — Pola tekstur sisik/garis untuk badan ikan (`CLAMP_TO_EDGE`).
* **Pipeline Pemuatan Tekstur WebGL 2 (`js/textures.js`):**
  * **Fallback 1×1 piksel solid:** Dibuat segera sebelum `Image.onload` selesai sehingga tidak ada warning WebGL *incomplete texture* maupun layar hitam saat pemuatan asinkron.
  * Pemuatan paralel dengan `Promise.all`.
  * `gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)` agar orientasi gambar tidak terbalik.
  * `gl.generateMipmap(gl.TEXTURE_2D)` dengan `TEXTURE_MIN_FILTER = LINEAR_MIPMAP_LINEAR` dan `TEXTURE_MAG_FILTER = LINEAR`.
  * `REPEAT` untuk `pasir.jpg` dan `karang.jpg`, serta `CLAMP_TO_EDGE` untuk `backdrop_laut.jpg` dan `sisik_ikan.jpg`.
  * Wajib dijalankan melalui server lokal (`python -m http.server 8000`) agar tidak terblokir CORS `file://`.

### S4 — Minimal Satu Framebuffer: Pasca-Proses Efek Bawah Air (PIC: Zaky)
* **Konfigurasi FBO (`js/fbo.js`):**
  * Ukuran FBO mengikuti ukuran kanvas (`Math.max(1, canvas.width) × Math.max(1, canvas.height)`), dan diperbarui aman lewat `resizeSceneFBO` ketika jendela berubah ukuran (me-*reallocate* storage pada tekstur & renderbuffer yang sama tanpa kebocoran memori GPU, serta menyediakan `disposeSceneFBO` saat `beforeunload`).
  * **Color Attachment:** Tekstur `RGBA` kosong (`texImage2D` dengan data `null`), filter `LINEAR`, wrap `CLAMP_TO_EDGE` (wajib agar distorsi UV gelombang di tepi layar tidak bocor ke sisi berlawanan), ditautkan ke `gl.COLOR_ATTACHMENT0`.
  * **Depth Attachment:** `WebGLRenderbuffer` (`gl.DEPTH_COMPONENT16`) ditautkan ke `gl.DEPTH_ATTACHMENT` agar uji kedalaman ikan, karang, dan pasir akurat pada Pass 1.
  * **Validasi:** Memeriksa `gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE` saat inisialisasi maupun setelah *resize*.

### S5 — Interaksi Klik Memberi Makan, Simulasi Ikan, & Kontrol Kamera (PIC: Ayi)
* **Klik Memberi Makan Akurat (*Ray-Plane Intersection*):**
  * Pada `mouseup` klik kiri dengan pergeseran `< 5 px`, koordinat layar diubah ke NDC `(ndcX, ndcY)`.
  * Dengan `invVP = mat4.invert(vpMatrix)`, titik dekat `(ndcX, ndcY, -1, 1)` dan titik jauh `(ndcX, ndcY, 1, 1)` diubah ke koordinat dunia untuk membentuk sinar kamera, lalu dicari perpotongannya dengan bidang permukaan air $y = 2.5$ (fallback ke $z = 0$ jika sinar hampir horizontal), kemudian di-*clamp* ke $x \in [-4.2, 4.2], z \in [-2.2, 2.2]$.
* **Simulasi Perilaku Ikan, Pelet, & Gelembung (`js/aquarium.js`):**
  * **Mode *Idle* (tanpa pelet):** Setiap ikan berenang menuju *waypoint* acak lembut di dalam batas tangki (ganti *waypoint* saat jarak $< 0.6$ unit).
  * **Mode *Chase* (ada pelet):** Ikan mengarah ke pelet terdekat dengan variasi kecepatan tiap ekor ($1.6$–$2.3$ unit/detik). Saat jarak ke pelet $< 0.5$ unit, pelet dimakan (dihapus) dan skor HUD bertambah.
  * **Anti-Tumpuk (*Separation*) & Hindari Karang:** Jika dua ikan berjarak $< 0.75$ unit, ditambahkan vektor dorong saling menjauh; jika ikan mendekati kotak pembatas tumpukan batu karang di dasar, arah geraknya dibelokkan lembut ke atas/samping agar tidak menembus karang.
  * **Pelet Makanan:** Turun perlahan ($v_y = 0.85$ unit/detik) hingga menyentuh dasar pasir ($y = -2.65$), lalu bertahan maksimal 8 detik sebelum hilang otomatis (*auto-despawn*).
  * **Gelembung Udara:** 12–15 butir naik dari batu aerator $(-3.5, -2.6, -1.5)$ dengan variasi ukuran & kecepatan, bergoyang lateral, dan *respawn* di dasar begitu mencapai $y = 2.7$.

---

## 5. Arsitektur Sistem, Alur Render Pass, & Kontrak Integrasi

### 5.1. Alur Multi-Pass Rendering (Untuk Tabel Laporan Pertemuan 16)

| Urutan Pass | Target Render | Viewport | Kamera ($P \times V$) | Shader Aktif | State GL & Objek yang Dirender | Hasil / Output |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Pass 1 (Off-Screen)** | `sceneFBO` (`w × h`) | `0, 0, w, h` | Kamera Orbit Perspektif (`lookAt` pusat akuarium) | `sceneProgram` | `DEPTH_TEST` **ON**: (a) Objek padat (`BLEND` OFF, `depthMask` ON): dasar pasir, backdrop, rangka, karang, rumput laut, ikan 3D, pelet; (b) Objek transparan (`BLEND` ON, `depthMask` OFF): gelembung & permukaan air | Adegan 3D lengkap tersimpan ke `sceneFBO.colorTexture` |
| **Pass 2 (On-Screen / Post-Processing)** | `null` (Canvas Utama) | `0, 0, w, h` | Tidak perlu proyeksi 3D (*Full-Screen Quad* NDC) | `underwaterProgram` | `DEPTH_TEST` **OFF**, `BLEND` **OFF**: 1 *Full-Screen Quad* (6 vertex) membaca `sceneFBO.colorTexture` dengan `u_mode` (`0`/`1`/`2`) & `u_time` | Tampilan akuarium lengkap dengan efek gelombang, tint, *caustics*, & *vignette* bawah air |

### 5.2. Struktur Direktori & Kepemilikan File (Anti-Konflik Git)

```text
Tim-nomor/
├── index.html               # [Ayi]    Halaman utama, <canvas>, & HUD ringkas
├── style.css                # [Ayi]    Styling kanvas fullscreen & HUD transparan
├── README.txt               # [Zaky]   Cara menjalankan server lokal (python -m http.server)
├── assets/
│   └── textures/            # [Lafuan] Aset tekstur asli tim (< 300 KB per gambar)
│       ├── pasir.jpg        # S3 - Tekstur dasar pasir (REPEAT)
│       ├── karang.jpg       # S3 - Tekstur batu karang (REPEAT)
│       ├── backdrop_laut.jpg# S3 - Tekstur latar belakang tangki (CLAMP_TO_EDGE)
│       └── sisik_ikan.jpg   # S3 - Tekstur badan ikan (CLAMP_TO_EDGE)
└── js/
    ├── mat4.js              # [Ayi]    S2 - Matriks 4x4 manual (perspective, lookAt, invert, dll.)
    ├── geometry.js          # [Ayi]    S2 - VAO kubus (36 vertex) & full-screen quad (6 vertex)
    ├── shaders.js           # [Lafuan] S1 - GLSL sceneProgram & underwaterProgram
    ├── textures.js          # [Lafuan] S3 - Loader gambar, fallback 1x1, mipmap, wrap/filter
    ├── camera.js            # [Ayi]    S2 & S5 - State kamera orbit, input mouse/keyboard, ray-cast klik
    ├── aquarium.js          # [Ayi]    S5 - Data & simulasi ikan, pelet, gelembung, rumput laut, karang
    ├── fbo.js               # [Zaky]   S4 - Pembuatan, resize aman, bind, & dispose Framebuffer
    ├── renderer.js          # [Zaky]   S4 - drawAquarium() (Pass 1) & drawPostProcess() (Pass 2)
    └── main.js              # [Zaky]   Orkestrasi init WebGL 2, loop requestAnimationFrame, & update HUD
```

> **Kunci Anti-Konflik:** Setiap file di `js/` dimiliki tepat oleh **1 anggota**. Logika/data simulasi (`aquarium.js` milik Ayi) terpisah bersih dari logika render WebGL (`renderer.js` milik Zaky).

### 5.3. Kontrak Antarmuka Modul (Untuk Kerja Paralel 3 Orang)

* **Modul Lafuan (`shaders.js`, `textures.js`):**
  * `createSceneProgram(gl)` $\rightarrow$ `{ program, attribs: { a_position, a_texcoord, a_color }, uniforms: { u_mvp, u_uvScale, u_texture, u_tintColor, u_useTexture, u_alpha } }`.
  * `createUnderwaterProgram(gl)` $\rightarrow$ `{ program, attribs: { a_position, a_texcoord }, uniforms: { u_sceneTexture, u_time, u_mode } }`.
  * `loadAllTextures(gl)` $\rightarrow$ `Promise<{ pasir, karang, backdrop, sisik }>`.
* **Modul Ayi (`mat4.js`, `geometry.js`, `camera.js`, `aquarium.js`):**
  * `createCubeGeometry(gl, attribs)` $\rightarrow$ `{ vao, buffer, vertexCount: 36 }`.
  * `createFullscreenQuad(gl, attribs)` $\rightarrow$ `{ vao, buffer, vertexCount: 6 }`.
  * `createInitialState()` $\rightarrow$ state kamera orbit, mode FBO (`postMode: 0`), statistik HUD, & entitas akuarium.
  * `initInput(canvas, state, callbacks)` $\rightarrow$ mendaftarkan klik pelet (*ray-plane*), drag orbit (`contextmenu` dicegah, *drag threshold* 5 px), scroll zoom, dan tombol `W/A/S/D`, `1/2/3`, `Spasi`, `R`, `H`.
  * `getCameraVP(state, aspect)` $\rightarrow$ mengembalikan matriks $P \times V$ kamera orbit.
  * `updateAquarium(state, dt)` $\rightarrow$ memperbarui ikan, pelet, gelembung, fase rumput laut, & penghitung makanan.
* **Modul Zaky (`fbo.js`, `renderer.js`, `main.js`):**
  * `createSceneFBO(gl, width, height)` $\rightarrow$ `{ fbo, colorTexture, depthBuffer, width, height }`.
  * `resizeSceneFBO(gl, fboObj, width, height)` $\rightarrow$ memperbarui storage tekstur & renderbuffer dengan batas aman `Math.max(1, width/height)`.
  * `disposeSceneFBO(gl, fboObj)` $\rightarrow$ membebaskan resource GPU saat halaman ditutup.
  * `drawAquarium(gl, sceneProg, cubeGeom, vpMatrix, textures, state)` $\rightarrow$ merender seluruh objek padat lalu transparan pada Pass 1.
  * `drawPostProcess(gl, underwaterProg, quadGeom, colorTexture, state)` $\rightarrow$ merender *full-screen quad* pada Pass 2.

---

## 6. Pembagian Kerja, Rencana Eksekusi, & Mitigasi Risiko

### 6.1. Matriks Tanggung Jawab (Pola Tim 3 Orang)

| Anggota | Peran & Syarat | Tugas Implementasi Kode | Tugas Laporan & Deliverables | Fokus Tanya Jawab (Individu — 20%) |
| :--- | :--- | :--- | :--- | :--- |
| **Lafuan** | **Peran A:** S1 (Shader) & S3 (Tekstur) | Menulis `shaders.js` (`sceneProgram` & `underwaterProgram`), `textures.js` (termasuk *fallback* 1×1 & mipmap), serta menyiapkan 4 aset gambar asli di `assets/textures/`. | Mengisi tabel lokasi kode S1 & S3, dokumentasi aset tekstur, dan verifikasi folder aset offline. | Alur vertex $\rightarrow$ fragment shader, rumus distorsi UV & *caustics* bawah air, `UNPACK_FLIP_Y_WEBGL`, `LINEAR_MIPMAP_LINEAR`, dan `REPEAT` vs `CLAMP_TO_EDGE`. |
| **Zaky** | **Peran B:** S4 (*Framebuffer* & Render Pipeline) | Menulis `fbo.js` (termasuk *resize* aman & *dispose*), `renderer.js` (`drawAquarium` & `drawPostProcess` termasuk urutan *opaque* vs *blend*), dan orkestrasi Pass 1 & Pass 2 di `main.js`. | Menyusun tabel urutan *render pass* di laporan, membuat `README.txt`, serta mempaketkan & menguji `Tim-nomor.zip` di Chrome offline. | Cara kerja `gl.bindFramebuffer`, color texture vs depth renderbuffer, mengapa `DEPTH_TEST` aktif di Pass 1 dan dimatikan di Pass 2, serta urutan render objek transparan. |
| **Ayi** | **Peran C:** S2 (MVP, Kamera, Geometri) & S5 (Interaksi) | Menulis `mat4.js` (termasuk `invert`), `geometry.js`, `camera.js` (kamera orbit terbatas, *ray-plane* klik pelet, kontrol keyboard/mouse), `aquarium.js` (simulasi ikan, pelet, gelembung), serta HUD di `index.html` & `style.css`. | Mengisi tabel lokasi kode S2 & S5, mengambil tangkapan layar asli berkualitas tinggi, dan merekam/mengedit `Tim-nomor-video.mp4` (90 detik). | Urutan perkalian $P \times V \times M$, matriks hierarkis ekor/rumput laut, fungsi `perspective`/`lookAt`/`invert`, peran `DEPTH_TEST`, dan *ray-plane intersection* klik mouse. |

### 6.2. Jadwal Eksekusi (Menuju Pertemuan 16)

| Fase | Target Waktu | Deliverable Utama | Kriteria Selesai (*Definition of Done*) |
| :--- | :--- | :--- | :--- |
| **Fase 1: Proposal & Kerangka** | Menjelang Pertemuan 15 | Proposal tim + kerangka tangki dasar pasir dengan kamera orbit | Proposal disetujui; `index.html` menampilkan dasar pasir & 1 ikan lewat `python -m http.server` tanpa error konsol. |
| **Fase 2: Pengembangan Paralel** | Hari 1–3 pasca Pertemuan 15 | S1+S3 (Lafuan), S4 FBO & Renderer (Zaky), S2+S5 & Simulasi (Ayi) | Masing-masing modul lolos uji terpisah sesuai kontrak fungsi di Bagian 5.3. |
| **Fase 3: Integrasi & Poles Visual** | Hari 4–5 | Akuarium lengkap + ikan mengejar pelet + efek bawah air FBO | Pass 1 & Pass 2 berjalan 60 FPS; 0 error/warning di Chrome DevTools; klik memberi makan akurat di semua sudut orbit. |
| **Fase 4: Laporan, Video, & Gladi** | Hari 6–7 (sebelum Pertemuan 16) | `Tim-nomor.zip`, `Tim-nomor-laporan.pdf`, `Tim-nomor-video.mp4` | Zip lolos uji offline di laptop lain; tiap anggota simulasi menjawab pertanyaan teknis bagiannya. |

### 6.3. Mitigasi Risiko Teknis Klasik WebGL 2

| Risiko | Penyebab Umum | Langkah Mitigasi |
| :--- | :--- | :--- |
| **Tekstur gagal dimuat / layar hitam** | Membuka `index.html` langsung lewat `file://` (diblokir CORS) atau render berjalan sebelum `Image.onload` selesai. | Wajib jalankan lewat server lokal (`python -m http.server 8000`) dan pasang tekstur *fallback* 1×1 piksel di `textures.js`. |
| **Tepi layar bergetar/pecah saat efek gelombang aktif** | `TEXTURE_WRAP_S/T` pada tekstur FBO memakai `REPEAT` sehingga distorsi UV menarik piksel dari sisi seberang. | Wajib set `CLAMP_TO_EDGE` pada `colorTexture` milik `sceneFBO`. |
| **Ikan/karang saling tembus secara acak** | Lupa melampirkan `DEPTH_ATTACHMENT` pada `sceneFBO` atau lupa membersihkan *depth buffer* sebelum Pass 1. | Pastikan `WebGLRenderbuffer` (`DEPTH_COMPONENT16`) terpasang di FBO dan panggil `gl.clear(gl.COLOR_BUFFER_BIT \| gl.DEPTH_BUFFER_BIT)` di awal Pass 1. |
| **Error FBO saat jendela di-resize / di-minimize** | `canvas.width` atau `height` menjadi `0` atau FBO tidak ikut di-resize. | Panggil `resizeSceneFBO(gl, fbo, Math.max(1, w), Math.max(1, h))` setiap dimensi kanvas berubah dan cek `FRAMEBUFFER_COMPLETE`. |
| **Pelet muncul tidak sesuai klik saat kamera diputar** | Memetakan `clientX` langsung ke sumbu X dunia tanpa mempertimbangkan sudut kamera orbit. | Gunakan *ray-plane intersection* memakai `mat4.invert(vpMatrix)` ke bidang permukaan air $y = 2.5$ lalu *clamp* ke dalam tangki. |
| **Pelet jatuh saat selesai menggeser kamera** | Event `click` ikut terpicu setelah mouse drag selesai. | Terapkan *drag threshold* (`< 5 px`) sebelum memicu spawn pelet, dan cegah `contextmenu` pada kanvas. |

---

## 7. Kriteria Penerimaan & Spesifikasi Deliverables Pertemuan 16

### 7.1. Checklist Kualitas (Selaras Rubrik Penilaian 25%)
* **Syarat Teknis S1–S5 (40% tim):** Seluruh 5 syarat berjalan tanpa error/warning di konsol Chrome, shader GLSL ES 3.00 & pustaka `mat4` ditulis sendiri, tekstur berasal dari file lokal tim, efek bawah air FBO dapat dibandingkan langsung (`1`/`2`/`3`), dan interaksi klik memberi makan + kamera orbit mulus.
* **Kualitas Adegan & Interaksi (20% tim):** Komposisi akuarium proporsional, ekor ikan & rumput laut bergoyang halus, ikan tidak saling menumpuk atau menembus karang, pelet berhenti di pasir, dan HUD rapi.
* **Laporan, Video, & Dokumentasi Kode (20% tim):** Kode diberi komentar ringkas pada setiap blok S1–S5; laporan rapi maksimal 6 halaman; video tajam berdurasi ~90 detik.
* **Presentasi & Tanya Jawab (20% individu):** Lafuan, Zaky, dan Ayi masing-masing mampu membuka file miliknya di editor dan menjelaskan baris per baris syarat yang dipegangnya.

### 7.2. Kerangka `Tim-nomor-laporan.pdf` (Maksimal 6 Halaman)
1. **Halaman 1:** Judul proyek, identitas tim (Lafuan, Zaky, Ayi), deskripsi singkat tema Akuarium 3D, dan tabel pembagian kerja (Peran A, B, C).
2. **Halaman 2:** Tabel pemetaan syarat teknis **S1–S5** lengkap dengan nama file, nama fungsi, dan nomor baris kode exact.
3. **Halaman 3:** Tabel urutan **Render Pass** (Pass 1 Adegan 3D ke `sceneFBO` $\rightarrow$ Pass 2 *Full-Screen Quad* Efek Bawah Air) beserta diagram alur data tekstur FBO.
4. **Halaman 4–5:** Tangkapan layar asli program yang menunjukkan: (a) tampilan akuarium keseluruhan dengan efek bawah air, (b) perbandingan mode FBO **Bawah Air Normal vs. Laut Dalam vs. Off**, (c) momen ikan berkerumun mengejar pelet setelah diklik, dan (d) tampilan dekat tekstur pasir & batu karang milik tim.
5. **Halaman 6:** Daftar kontrol interaksi, kendala teknis & solusinya, serta petunjuk menjalankan program di server lokal tanpa internet.

### 7.3. Storyboard `Tim-nomor-video.mp4` (Durasi 90 Detik / 1,5 Menit)
* **00:00 – 00:15:** Pembukaan tampilan akuarium di Chrome (`localhost`), tunjukkan kawanan ikan berenang dengan ekor mengepak, gelembung naik dari aerator, rumput laut bergoyang, permukaan air transparan, dan tekstur dasar pasir.
* **00:15 – 00:40:** Demonstrasi interaksi S5 (Klik Memberi Makan) — klik beberapa titik di permukaan akuarium (termasuk dari sudut kamera agak menyamping untuk membuktikan akurasi *ray-casting*) dan tekan `Spasi` (*feeding frenzy*) agar terlihat ikan-ikan berbelok halus mengejar & memakan pelet (sorot skor HUD bertambah).
* **00:40 – 01:05:** Sorotan utama S4 (Framebuffer *Post-Processing*) — tekan tombol `3` (*Off / Pass-Through*), lalu `1` (Bawah Air Normal dengan gelombang & warna toska), lalu `2` (Laut Dalam) untuk membuktikan kerja FBO secara nyata.
* **01:05 – 01:25:** Demonstrasi S2 & S3 (Kamera Orbit & Tekstur) — putar kamera orbit dengan mouse drag / `WASD`, zoom in ke arah dasar pasir (`pasir.jpg`) dan batu karang (`karang.jpg`), lalu tekan `R` untuk reset.
* **01:25 – 01:30:** Penutup dengan tampilan penuh akuarium.
