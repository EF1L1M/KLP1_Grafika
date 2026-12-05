# Daftar Aset Tekstur Lokal Tim (PIC: Lafuan `@LafuanNaufal` — Syarat S3)

Letakkan 4 file gambar asli milik tim pada folder ini (`assets/textures/`) dengan **nama file persis** seperti tabel berikut agar otomatis dimuat oleh `js/textures.js`.

Selama file gambar belum ditaruh di folder ini, program tetap berjalan tanpa error memakai **tekstur fallback 1×1 piksel berwarna** sehingga Zaky dan Ayi tetap bisa mengerjakan bagiannya secara paralel.

| Key di Kode | Nama File Wajib | Fungsi di Akuarium | Wrap Mode | Rekomendasi Resolusi & Ukuran |
| :--- | :--- | :--- | :--- | :--- |
| `pasir` | `pasir.jpg` | Dasar pasir tangki (`u_uvScale = [4, 3]`) — **wajib utama** | `REPEAT` | 512×512 atau 1024×1024 (*seamless*), < 300 KB |
| `karang` | `karang.jpg` | Tumpukan batu karang (`u_uvScale = [2, 2]`) | `REPEAT` | 512×512 atau 1024×1024 (*seamless*), < 300 KB |
| `backdrop` | `backdrop_laut.jpg` | Dinding belakang akuarium (`10 × 6`) | `CLAMP_TO_EDGE` | Rasio ~5:3 (mis. 1000×600), < 300 KB |
| `sisik` | `sisik_ikan.jpg` | Pola sisik/garis badan ikan (dimodulasi `u_tintColor`) | `CLAMP_TO_EDGE` | 512×512, < 300 KB |

### Checklist Pengujian Tekstur (Lafuan)
- [ ] Semua 4 file tersedia di `assets/textures/` dengan 0 warning `[S3 Textures]` di Console Chrome.
- [ ] Setiap file berukuran `< 300 KB` (total folder `< 1,2 MB`).
- [ ] Gambar tidak terbalik (`UNPACK_FLIP_Y_WEBGL = true`).
- [ ] Mipmap (`LINEAR_MIPMAP_LINEAR`) aktif sehingga pola pasir/karang halus saat kamera zoom/orbit.
- [ ] Uji mode **Offline** di Chrome DevTools → Network → Offline.
