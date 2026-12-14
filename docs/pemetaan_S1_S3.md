# Pemetaan Kode S1 & S3 (Lafuan)

| Syarat | File | Blok | Baris | Penjelasan |
|:--|:--|:--|:--|:--|
| S1 | `js/shaders.js` | `SCENE_VS_SOURCE` | 15–33 | Mengalikan posisi dengan MVP, menskala UV |
| S1 | `js/shaders.js` | `SCENE_FS_SOURCE` | 35–57 | Tekstur × warna sisi × tint, plus alpha |
| S1 | `js/shaders.js` | `POST_VS_SOURCE` | 63–75 | Full-screen quad |
| S1 | `js/shaders.js` | `POST_FS_SOURCE` | 77–137 | Distorsi, tint, caustics, vignette, pass-through |
| S1 | `js/shaders.js` | `compileShader` | 143–154 | Kompilasi dan cek error |
| S1 | `js/shaders.js` | `linkProgram` | 156–176 | Link VS + FS |
| S1 | `js/shaders.js` | `createSceneProgram`, `createUnderwaterProgram` | 182–216 | Membangun program shader Pass 1 & Pass 2 lengkap dengan lokasi *attrib* dan *uniform* |
| S3 | `js/textures.js` | `TEXTURE_MANIFEST` | 16–37 | Daftar file, wrap, warna fallback |
| S3 | `js/textures.js` | `createFallbackTexture` | 43–61 | Tekstur 1×1 sementara |
| S3 | `js/textures.js` | `loadTexture` | 67–100 | Flip Y, upload, mipmap, filter, wrap |
| S3 | `js/textures.js` | `loadAllTextures` | 106–115 | Muat paralel dengan Promise.all |

## Aset tekstur

Dibuat sendiri secara prosedural dengan `tools/buat_tekstur.py` (bukan foto, bukan unduhan).

| File | Ukuran | Wrap |
|:--|:--|:--|
| `pasir.jpg` | 65 KB | REPEAT |
| `karang.jpg` | 51 KB | REPEAT |
| `backdrop_laut.jpg` | 39 KB | CLAMP_TO_EDGE |
| `sisik_ikan.jpg` | 37 KB | CLAMP_TO_EDGE |

## Persiapan tanya jawab

1. **Alur VS ke FS?** VS jalan per vertex dan menentukan `gl_Position`. GPU meraster segitiga, menginterpolasi `v_texcoord` dan `v_color`, lalu FS menghitung warna tiap piksel.
2. **Bagaimana distorsi air bekerja?** Yang digeser adalah koordinat baca tekstur FBO, bukan geometri. `sin(uv.y * 18 + t * 2.5) * 0.004`: 18 mengatur kerapatan gelombang, 2.5 kecepatan, 0.004 besar geseran.
3. **Bagaimana caustics dibuat?** Jumlah tiga gelombang sinus yang koordinatnya dibelokkan. Garis terang muncul di dekat jumlah = 0, lalu dipertajam dengan `pow(..., 3)`.
4. **Vignette?** Makin jauh piksel dari pusat (0.5, 0.5), makin gelap, dihaluskan dengan `smoothstep`.
5. **Kenapa `UNPACK_FLIP_Y_WEBGL`?** Gambar dimulai dari baris atas, sedangkan V = 0 di WebGL ada di bawah.
6. **`LINEAR_MIPMAP_LINEAR`?** Interpolasi di dalam satu level mipmap dan antar dua level (trilinear), sehingga tidak berkedip saat jauh.
7. **`REPEAT` vs `CLAMP_TO_EDGE`?** `REPEAT` mengulang tekstur untuk UV > 1 (pasir 4×3, karang 2×2). `CLAMP_TO_EDGE` menahan piksel tepi sehingga sisi seberang tidak ikut terbaca.
8. **Kenapa sisik ikan polanya simetris dan terang?** UV sisi kanan dan kiri kubus saling bercermin, dan warnanya dikalikan `u_tintColor`.
