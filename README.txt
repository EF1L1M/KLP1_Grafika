====================================================================
AKUARIUM 3D INTERAKTIF ("TOKYO 3 OCEANARIUM 3D")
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

KONTROL INTERAKSI
--------------------------------------------------------------------
- Klik Kiri Mouse           : Jatuhkan 1 pelet makanan di titik klik
- Drag Mouse (Kiri / Kanan) : Putar kamera orbit mengelilingi tangki
- Scroll Mouse              : Zoom in / zoom out (6 - 16 unit)
- W / S dan A / D           : Geser sudut pitch & yaw kamera orbit
- Tombol 1 / 2 / 3          : Efek FBO (Normal / Laut Dalam / Off)
- Spasi                     : Jatuhkan 5 pelet sekaligus (feeding frenzy)
- P                         : Pause / lanjutkan simulasi (kamera & FBO tetap aktif)
- R                         : Reset kamera, mode FBO, & status pause ke awal
- H                         : Sembunyikan / tampilkan HUD panduan
