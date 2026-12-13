"""Membuat 4 tekstur prosedural (S3). Jalankan dari root proyek: python tools/buat_tekstur.py
Butuh: pip install numpy pillow"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(3)
OUT = "assets/textures/"

def noise(n, freq):
    """Value noise yang tileable (tepi kiri=kanan, atas=bawah)."""
    g = rng.random((freq, freq))
    t = np.arange(n) * freq / n
    i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f); j = (i + 1) % freq
    a = g[np.ix_(i, i)] * (1 - f) + g[np.ix_(i, j)] * f
    b = g[np.ix_(j, i)] * (1 - f) + g[np.ix_(j, j)] * f
    return a * (1 - f[:, None]) + b * f[:, None]

def save(a, name, q=85):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT + name, quality=q, optimize=True)

N = 512
y, x = np.mgrid[0:N, 0:N] / N

# 1. Pasir: butiran halus + riak pasir periodik
ripple = np.sin(2 * np.pi * (5 * y + 0.6 * noise(N, 4) + 0.3 * np.sin(2 * np.pi * x)))
v = 12 * ripple + 30 * (noise(N, 8) - .5) + 25 * (noise(N, 64) - .5) + 55 * (noise(N, 256) - .5)
sand = np.array([208, 184, 134]) + v[..., None]
speck = rng.random((N, N))
sand[speck > .985] -= 55
sand[speck < .012] += 40
save(sand, "pasir.jpg", 80)

# 2. Karang: batu berbintik dengan retakan dan pori
base = .5 * noise(N, 6) + .3 * noise(N, 16) + .2 * noise(N, 64)
crack = np.clip(1 - np.abs(noise(N, 10) - .5) * 14, 0, 1)
pore = np.clip((noise(N, 40) - .68) * 5, 0, 1)
v = 150 * (base - .5) - 40 * crack - 55 * pore + 35 * (noise(N, 256) - .5)
rock = np.array([150, 134, 126]) + v[..., None]
pink = np.clip((noise(N, 5) - .55) * 3, 0, 1)[..., None]
rock += pink * np.array([40, -5, -8])
save(rock, "karang.jpg", 82)

# 3. Sisik: terang (dikali u_tintColor) dan simetris kiri-kanan,
#    karena UV sisi +X dan -X pada kubus saling bercermin.
sx, sy = 10, 12
gx = x * sx; gy = y * sy
d = np.full((N, N), 9.0)
row0 = np.floor(gy).astype(int)
shade = np.full((N, N), 235.0)
for dr in (1, 0):
    r = row0 + dr
    cx = np.floor(gx - (r % 2) * .5) + .5 + (r % 2) * .5
    dist = np.hypot(gx - cx, (gy - r) * 1.1)
    m = (dist < .75) & (d > 8)
    d[m] = dist[m]
shade = 255 - 75 * np.clip((d - .45) / .3, 0, 1)
for c, w in ((.5, .075), (.14, .045), (.86, .045)):
    band = np.abs(x - c)
    shade = np.where(band < w, np.minimum(255, shade * 1.06), shade)
    shade = np.where((band >= w) & (band < w + .018), shade * .45, shade)
shade *= 1 - .18 * np.clip((.3 - y) / .3, 0, 1)
save(np.dstack([shade] * 3), "sisik_ikan.jpg", 88)

# 4. Backdrop: gradasi laut, berkas cahaya, siluet karang dan rumput laut
W, H = 1000, 600
yy, xx = np.mgrid[0:H, 0:W]
t = (yy / H)[..., None]
bg = np.array([40, 150, 185]) * (1 - t) + np.array([5, 30, 62]) * t
ang = (xx - W * .45) / (yy + 260)
rays = np.clip(np.sin(ang * 23) * .6 + np.sin(ang * 41 + 1.7) * .4, 0, 1)
bg = bg + (rays * (1 - yy / H) ** 1.5)[..., None] * np.array([55, 80, 75])
img = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
for base_y, amp, col, blur in ((470, 90, (13, 62, 88), 5), (535, 60, (6, 38, 58), 2)):
    d_ = ImageDraw.Draw(img)
    pts = [(0, H)]
    for px in range(0, W + 41, 40):
        pts.append((px, base_y - rng.random() * amp))
    d_.polygon(pts + [(W, H)], fill=col)
    for _ in range(22):
        px = rng.random() * W; h = 50 + rng.random() * 120; ph = rng.random() * 6
        line = [(px + np.sin(s / 22 + ph) * 9, base_y + 20 - s) for s in range(0, int(h), 6)]
        d_.line(line, fill=col, width=6)
    img = img.filter(ImageFilter.GaussianBlur(blur))
a = np.array(img, float) + (rng.random((H, W)) - .5)[..., None] * 6
save(a, "backdrop_laut.jpg", 85)
