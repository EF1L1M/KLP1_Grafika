# Daftar Aset Tekstur Lokal Tim (PIC: Lafuan — Syarat S3)

Letakkan seluruh file gambar milik tim pada folder ini (`assets/textures/`) dengan **nama file persis** seperti tabel di bawah agar otomatis terdeteksi oleh `js/textures.js`.

Selama gambar belum ditempatkan di folder ini, aplikasi tetap berjalan normal menggunakan **tekstur fallback 1×1 piksel berwarna** sehingga Zaky dan Ayi tetap bisa mengembangkan modulnya secara paralel.

| Key di Kode | Nama File Wajib | Fungsi di Galeri | Wrap Mode | Rekomendasi Resolusi & Ukuran |
| :--- | :--- | :--- | :--- | :--- |
| `lantai` | `lantai.jpg` | Lantai galeri (diulang 6×7) | `REPEAT` | 512×512 atau 1024×1024 (*seamless*), < 300 KB |
| `dinding` | `dinding.jpg` | 4 Dinding + Pedestal (diulang 4×2) | `REPEAT` | 512×512 atau 1024×1024 (*seamless*), < 300 KB |
| `karya1` | `karya1_lafuan.jpg` | Lukisan 1 — Dinding Utara | `CLAMP_TO_EDGE` | Rasio ~3:2 (mis. 900×600 / 1024×680), < 300 KB |
| `karya2` | `karya2_zaky.jpg` | Lukisan 2 — Dinding Barat | `CLAMP_TO_EDGE` | Rasio ~3:2, < 300 KB |
| `karya3` | `karya3_ayi.jpg` | Lukisan 3 — Dinding Timur | `CLAMP_TO_EDGE` | Rasio ~3:2, < 300 KB |
| `karya4` | `karya4_tim.jpg` | Lukisan 4 — Dinding Barat (Foto Unhas/Tim) | `CLAMP_TO_EDGE` | Rasio ~3:2, < 300 KB |
| `karya5` | `karya5_patung.jpg` | Lukisan 5 (Dinding Timur) & Patung Kinetik | `CLAMP_TO_EDGE` | 512×512 atau 1024×1024, < 300 KB |

### Checklist Pengujian Tekstur (Lafuan)
- [ ] Semua 7 file tersedia di `assets/textures/` tanpa warning `[S3 Textures]` di konsol Chrome.
- [ ] Total ukuran folder `assets/textures/` tetap ringan (< 2 MB) agar paket zip pengumpulan kecil.
- [ ] Semua lukisan tampil tegak (tidak terbalik vertikal) berkat `gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)`.
- [ ] Tidak ada *flickering*/bergerigi saat berjalan menjauh (verifikasi `LINEAR_MIPMAP_LINEAR` aktif).
- [ ] Tidak ada rembesan warna di tepi bingkai lukisan (`CLAMP_TO_EDGE`).
