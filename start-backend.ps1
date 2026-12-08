$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot 'backend')
$env:PGHOST = if ($env:PGHOST) { $env:PGHOST } else { '127.0.0.1' }
$env:PGPORT = if ($env:PGPORT) { $env:PGPORT } else { '5432' }
$env:PGUSER = if ($env:PGUSER) { $env:PGUSER } else { 'admin' }
$env:PGDATABASE = if ($env:PGDATABASE) { $env:PGDATABASE } else { 'tabela_vida' }
$senhaSegura = Read-Host 'Senha do PostgreSQL' -AsSecureString
$senhaPonteiro = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($senhaSegura)
try {
  $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($senhaPonteiro)
  npm run start:dev
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($senhaPonteiro)
}
