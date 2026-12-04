====================================================================
GALERI SENI VIRTUAL INTERAKTIF 3D ("GALERI UNHAS 3D & LIVE CCTV")
Mata Kuliah Grafika Komputer - Teknik Informatika, Univ. Hasanuddin
Tim Pengembang: Lafuan (S1, S3), Zaky (S4), Ayi (S2, S5)
====================================================================

CARA MENJALANKAN PROGRAM SECARA LOKAL (WAJIB LEWAT LOCAL SERVER)
--------------------------------------------------------------------
Jangan membuka index.html secara langsung (file://) karena browser
memblokir pemuatan ES6 Module dan tekstur gambar lokal (CORS).

Opsi 1 - Mode Multiplayer LAN (Multi-Laptop dalam 1 Wi-Fi, 0 npm install):
  1. Buka terminal / Command Prompt di folder proyek ini.
  2. Jalankan perintah:
       node server.js
  3. Buka http://localhost:8000 di laptop ini, lalu bagikan alamat LAN
     (mis. http://192.168.x.x:8000/?name=Lafuan) ke laptop lain di 1 Wi-Fi.

Opsi 2 - Python 3 (Mode Offline / Multi-Tab Lokal):
  1. Buka terminal / Command Prompt di folder proyek ini.
  2. Jalankan perintah:
       python -m http.server 8000
     (atau `python3 -m http.server 8000` di macOS/Linux)
  3. Buka Google Chrome dan akses:
       http://localhost:8000
     (Buka 2-3 tab sekaligus untuk mencoba multiplayer Multi-Tab lokal!)

Opsi 3 - VS Code Live Server:
  1. Buka folder proyek di Visual Studio Code.
  2. Klik kanan file `index.html` -> pilih "Open with Live Server".

KONTROL INTERAKSI
--------------------------------------------------------------------
- W / S atau Panah Atas / Bawah  : Maju / Mundur (tahan Shift untuk cepat)
- A / D atau Panah Kiri / Kanan  : Geser (strafe) kiri / kanan
- Gerak Mouse (Klik = 360° FPS)  : Putar arah pandang (yaw & pitch, Esc lepas)
- Q / E                          : Putar arah pandang kiri / kanan via keyboard
- Scroll Mouse                   : Smooth zoom FOV kamera (35 - 65 derajat)
- Tombol 1 / 2 / 3 / 4           : Mode CCTV (Normal / Night Vision / Grayscale / Thermal)
- C                              : Ganti sudut kamera CCTV (Plafon 1 <-> 2)
- P                              : Toggle Auto-Pan kamera CCTV (Menyapu <-> Statis)
- Spasi                          : Ganti kecepatan patung (Normal / Cepat / Stop)
- N                              : Sembunyikan / tampilkan Pengunjung NPC (Bot)
- M                              : Sembunyikan / tampilkan Minimap Denah 2D
- R                              : Reset posisi kamera, patung, & CCTV ke awal
- H                              : Sembunyikan / tampilkan HUD panduan
