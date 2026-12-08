# LumiBooth Android USB Auto-Sync -> D:\LumiBooth_Inbox
# Yêu cầu: Điện thoại Android đã bật USB Debugging & máy tính đã cài adb (Android Platform Tools).
# Cách chạy: chuột phải -> Run with PowerShell (hoặc chạy: powershell -ExecutionPolicy Bypass -File .\scripts\android-usb-sync.ps1)

param(
  [string]$TargetFolder = "D:\LumiBooth_Inbox",
  [string]$AndroidCameraDir = "/sdcard/DCIM/Camera",
  [int]$PollSeconds = 1
)

if (-not (Test-Path $TargetFolder)) {
  New-Item -ItemType Directory -Path $TargetFolder -Force | Out-Null
}

if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
  Write-Host "[LumiBooth] Chưa tìm thấy 'adb' trong PATH. Hãy cài Android Platform Tools rồi chạy lại." -ForegroundColor Yellow
  exit 1
}

Write-Host "[LumiBooth] Đang theo dõi ảnh mới từ Android ($AndroidCameraDir) -> $TargetFolder ..." -ForegroundColor Cyan
$seen = @{}

# Lưu snapshot các ảnh cũ sẵn có để không hút lại ảnh cũ
$initial = adb shell "ls -1 $AndroidCameraDir" 2>$null
foreach ($line in $initial) {
  $name = $line.Trim()
  if ($name) { $seen[$name] = $true }
}
Write-Host "[LumiBooth] Sẵn sàng! Hãy mở bất kỳ app Camera nào trên Android và chụp ảnh." -ForegroundColor Green

while ($true) {
  $files = adb shell "ls -1 $AndroidCameraDir" 2>$null
  foreach ($line in $files) {
    $name = $line.Trim()
    if (-not $name) { continue }
    if ($name -notmatch '\.(jpg|jpeg|png|webp)$') { continue }
    if (-not $seen.ContainsKey($name)) {
      $seen[$name] = $true
      $dest = Join-Path $TargetFolder $name
      Write-Host "[+] Đang hút ảnh mới: $name" -ForegroundColor Magenta
      adb pull "$AndroidCameraDir/$name" "$dest" | Out-Null
    }
  }
  Start-Sleep -Seconds $PollSeconds
}
