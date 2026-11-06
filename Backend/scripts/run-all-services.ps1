# Barcha mikroservislarni alohida PowerShell oynalarida ishga tushiradi.
# Talab: backend\.venv faol yoki python PATH da; PostgreSQL ishlayotgan bo‘lsin.

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"
$Python = if (Test-Path $VenvPython) { $VenvPython } else { "python" }

$services = @(
  @{ Name = "auth"; Port = 8001 },
  @{ Name = "tenant"; Port = 8002 },
  @{ Name = "catalog"; Port = 8003 },
  @{ Name = "inventory"; Port = 8004 },
  @{ Name = "sales"; Port = 8005 },
  @{ Name = "gateway"; Port = 8000 }
)

Write-Host "POS backend: $Root"
Write-Host "Python: $Python"
Write-Host ""

foreach ($s in $services) {
  $title = "POS $($s.Name) :$($s.Port)"
  $cmd = "Set-Location `"$Root`"; & `"$Python`" run.py $($s.Name)"
  Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd -WindowStyle Normal
  Write-Host "  started $($s.Name) → http://127.0.0.1:$($s.Port)"
  Start-Sleep -Milliseconds 400
}

Write-Host ""
Write-Host "Gateway: http://localhost:8000/health"
Write-Host "Docs:    http://localhost:8000/docs (proxy orqali emas — har bir servis /docs)"
