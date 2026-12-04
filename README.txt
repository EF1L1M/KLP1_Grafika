====================================================================
GALERI SENI VIRTUAL INTERAKTIF 3D ("GALERI UNHAS 3D & LIVE CCTV")
Mata Kuliah Grafika Komputer - Teknik Informatika, Univ. Hasanuddin
Tim Pengembang: Lafuan (S1, S3), Zaky (S4), Ayi (S2, S5)
====================================================================

CARA MENJALANKAN PROGRAM SECARA LOKAL (WAJIB LEWAT LOCAL SERVER)
--------------------------------------------------------------------
Jangan membuka index.html secara langsung (file://) karena browser
memblokir pemuatan ES6 Module dan tekstur gambar lokal (CORS).

Opsi 1 - Python 3 (Direkomendasikan):
  1. Buka terminal / Command Prompt di folder proyek ini.
  2. Jalankan perintah:
       python -m http.server 8000
     (atau `python3 -m http.server 8000` di macOS/Linux)
  3. Buka Google Chrome dan akses:
       http://localhost:8000

Opsi 2 - VS Code Live Server:
  1. Buka folder proyek di Visual Studio Code.
  2. Klik kanan file `index.html` -> pilih "Open with Live Server".

Opsi 3 - Node.js (npx):
  1. Jalankan perintah:
       npx serve .
  2. Buka alamat localhost yang tampil di terminal pada Google Chrome.

KONTROL INTERAKSI
--------------------------------------------------------------------
- W / S atau Panah Atas / Bawah  : Maju / Mundur
- A / D atau Panah Kiri / Kanan  : Geser (strafe) kiri / kanan
- Klik-Tahan + Geser Mouse / Q E : Putar arah pandang (yaw & pitch)
- Scroll Mouse                   : Zoom FOV kamera (35 - 65 derajat)
- Tombol 1 / 2 / 3               : Mode CCTV (Normal / Night Vision / Grayscale)
- Spasi                          : Ganti kecepatan patung (Normal / Cepat / Stop)
- C                              : Ganti sudut kamera CCTV (Plafon 1 <-> 2)
- R                              : Reset posisi kamera & patung ke awal
- H                              : Sembunyikan / tampilkan HUD panduan
