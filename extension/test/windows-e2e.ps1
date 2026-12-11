# EVREN Playground eklentisinin Windows'ta uçtan uca denemesi.
# Kullanım: EVREN anahtarı panodayken PowerShell'de:
#   irm https://raw.githubusercontent.com/RsGoksel/evren-playground/main/extension/test/windows-e2e.ps1 | iex
# Ayrı ve boş bir VS Code profili açar (sizin ayarlarınıza dokunmaz), sonucu yazar, geçici dosyaları siler.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$surum = '0.1.2'
$t = Join-Path $env:TEMP ("evt" + (Get-Random))
New-Item -ItemType Directory -Path $t, "$t\u", "$t\x", "$t\w" | Out-Null
try {
  $vsix = "$t\e.zip"
  Invoke-WebRequest "https://github.com/RsGoksel/evren-playground/releases/download/vscode-v$surum/evren-playground-$surum.vsix" -OutFile $vsix
  Expand-Archive $vsix -DestinationPath "$t\p"
  $ext = "$t\p\extension"
  Invoke-WebRequest "https://raw.githubusercontent.com/RsGoksel/evren-playground/main/extension/test/e2e.cjs" -OutFile "$ext\e2e.cjs"
  $code = @("$env:LOCALAPPDATA\Programs\Microsoft VS Code\Code.exe", "$env:ProgramFiles\Microsoft VS Code\Code.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $code) { throw 'VS Code bulunamadı.' }
  $key = (Get-Clipboard | Out-String).Trim()
  if ($key.Length -lt 20) { throw 'Panoda EVREN anahtarı yok.' }
  $env:EVREN_API_KEY = $key
  $env:EVREN_TEST_OUT = "$t\sonuc.json"
  Start-Process -Wait -FilePath $code -ArgumentList @("--extensionDevelopmentPath=$ext", "--extensionTestsPath=$ext\e2e.cjs", "--user-data-dir=$t\u", "--extensions-dir=$t\x", '--disable-extensions', '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes', '--new-window', "$t\w")
  Write-Host "`n=== EVREN eklentisi Windows denemesi ($surum) ===" -ForegroundColor Cyan
  if (Test-Path "$t\sonuc.json") { Get-Content "$t\sonuc.json" } else { Write-Host 'Sonuç dosyası oluşmadı.' -ForegroundColor Red }
} finally {
  Remove-Item Env:EVREN_API_KEY -ErrorAction SilentlyContinue
  Set-Clipboard -Value ' '
  Start-Sleep 2
  Remove-Item -Recurse -Force $t -ErrorAction SilentlyContinue
}
