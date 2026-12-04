<#
.SYNOPSIS
  Menjalankan Galeri Unhas 3D + membuka link HTTPS publik instan agar
  teman dari jaringan Wi-Fi/kuota berbeda (Laptop/HP) bisa langsung bergabung!

.USAGE
  .\start-public.ps1
#>

$ErrorActionPreference = "Stop"
$Port = 8000

Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "  GALERI UNHAS 3D — LAUNCHER MULTIPLAYER INTERNET (PUBLIK)" -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "[1/2] Menyalakan server lokal Node.js pada port $Port..." -ForegroundColor Yellow

$serverProc = Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 1

try {
  Write-Host "[2/2] Membuka tunnel HTTPS publik (bagikan link https:// yang muncul di bawah)..." -ForegroundColor Green
  Write-Host "      Tekan Ctrl+C untuk menghentikan server & tunnel.`n" -ForegroundColor DarkGray

  if (Get-Command cloudflared -ErrorAction SilentlyContinue) {
    cloudflared tunnel --url "http://localhost:$Port"
  } else {
    # Menggunakan OpenSSH bawaan Windows -> localhost.run (tanpa install apa pun)
    ssh -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -R "80:localhost:$Port" nokey@localhost.run
  }
} finally {
  if ($serverProc -and -not $serverProc.HasExited) {
    Write-Host "`nMenghentikan server lokal..." -ForegroundColor Yellow
    Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue
  }
}
