# Copia a configuração de e-mail (SMTP do Brevo) do .env deste computador para o
# segredo valora/prod, sem mostrar nada na tela, e publica de novo. Depois disso o
# site manda os códigos de "Esqueci minha senha", de confirmação e os convites.
# Uso: powershell -ExecutionPolicy Bypass -File infra\aws\set-smtp.ps1
param(
  [string]$Profile = "clampfy-dev",
  [string]$Region = "sa-east-1",
  [string]$EnvFile = (Join-Path $PSScriptRoot "..\..\valora\VALORA-codigo-fonte\.env")
)
$ErrorActionPreference = "Continue"
$env:AWS_PROFILE = $Profile
$env:AWS_REGION = $Region
$keys = @("SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "SMTP_FROM")

if (-not (Test-Path $EnvFile)) { Write-Host "Não achei o .env em $EnvFile." -ForegroundColor Red; exit 1 }
$smtp = @{}
foreach ($line in Get-Content $EnvFile -Encoding UTF8) {
  if ($line -match '^\s*(SMTP_[A-Z]+)\s*=\s*(.*?)\s*$' -and $keys -contains $Matches[1]) {
    $smtp[$Matches[1]] = $Matches[2].Trim('"').Trim("'")
  }
}
foreach ($required in @("SMTP_HOST", "SMTP_USER", "SMTP_PASS")) {
  if (-not $smtp[$required]) { Write-Host "Falta $required no .env." -ForegroundColor Red; exit 1 }
}

$current = aws secretsmanager get-secret-value --secret-id valora/prod --query SecretString --output text | ConvertFrom-Json
if (-not $current) { Write-Host "Não consegui ler o segredo valora/prod. Confira o acesso à AWS ($Profile)." -ForegroundColor Red; exit 1 }
foreach ($key in $smtp.Keys) { $current | Add-Member -NotePropertyName $key -NotePropertyValue $smtp[$key] -Force }
$file = Join-Path $env:TEMP "valora-secret.json"
[IO.File]::WriteAllText($file, ($current | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding($false)))
aws secretsmanager put-secret-value --secret-id valora/prod --secret-string "file://$($file -replace '\\','/')" | Out-Null
$saved = $LASTEXITCODE -eq 0
Remove-Item $file
Remove-Variable smtp, current
if (-not $saved) { Write-Host "Não consegui gravar o segredo." -ForegroundColor Red; exit 1 }
Write-Host "Configuração de e-mail gravada ($($keys -join ', ')). Publicando de novo..." -ForegroundColor Green
& (Join-Path $PSScriptRoot "deploy.ps1") -Profile $Profile -Region $Region
