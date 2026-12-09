param(
    [ValidateSet('sistema', 'backend', 'frontend')]
    [string]$Componente = 'sistema'
)

$ErrorActionPreference = 'Stop'
$raizSistema = $PSScriptRoot
$pastaLogs = Join-Path $raizSistema '.runtime'
$arquivoCredencial = Join-Path $raizSistema 'iniciar-local.cred.xml'

function Testar-Porta([int]$Porta) {
    $clienteTcp = New-Object System.Net.Sockets.TcpClient
    try {
        $conexaoTcp = $clienteTcp.BeginConnect('localhost', $Porta, $null, $null)
        if (-not $conexaoTcp.AsyncWaitHandle.WaitOne(1000)) { return $false }
        $clienteTcp.EndConnect($conexaoTcp)
        return $true
    } catch { return $false } finally { $clienteTcp.Dispose() }
}

function Testar-Api {
    try {
        $saudeApi = Invoke-RestMethod 'http://localhost:3000/api/health' -TimeoutSec 4
        return ($saudeApi.status -eq 'ok' -and $saudeApi.banco -eq 'conectado')
    } catch { return $false }
}

function Testar-Frontend {
    try {
        $respostaFront = Invoke-WebRequest 'http://localhost:4200/' -UseBasicParsing -TimeoutSec 4
        return ($respostaFront.StatusCode -eq 200 -and $respostaFront.Content -match '<app-root')
    } catch { return $false }
}

function Iniciar-Componente([string]$Nome) {
    $argumentosFilho = '-NoLogo -NoProfile -ExecutionPolicy Bypass -File "{0}" -Componente {1}' -f $PSCommandPath, $Nome
    return Start-Process -FilePath 'powershell.exe' -ArgumentList $argumentosFilho `
        -WorkingDirectory $raizSistema -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $pastaLogs "$Nome.log") `
        -RedirectStandardError (Join-Path $pastaLogs "$Nome.erro.log")
}

function Aguardar-Componente([string]$Nome, [System.Diagnostics.Process]$Processo) {
    $limite = (Get-Date).AddMinutes(3)
    while ((Get-Date) -lt $limite) {
        $pronto = if ($Nome -eq 'backend') { Testar-Api } else { Testar-Frontend }
        if ($pronto) { return }
        if ($Processo.HasExited) {
            throw "$Nome encerrou antes de iniciar. Veja os arquivos em $pastaLogs."
        }
        Start-Sleep -Seconds 2
    }
    throw "Tempo de espera do $Nome excedido. Veja os arquivos em $pastaLogs."
}

try {
    Set-Location -LiteralPath $raizSistema
    if ($Componente -ne 'sistema') {
        if ($Componente -eq 'backend') {
            $credencialBanco = Import-Clixml -LiteralPath $arquivoCredencial
            $env:PGHOST = '127.0.0.1'
            $env:PGPORT = '5432'
            $env:PGDATABASE = 'tabela_vida'
            $env:PGUSER = $credencialBanco.UserName
            $env:PGPASSWORD = $credencialBanco.GetNetworkCredential().Password
            $env:PORT = '3000'
            Set-Location -LiteralPath (Join-Path $raizSistema 'backend')
            & npm.cmd run start:dev
        } else {
            Set-Location -LiteralPath (Join-Path $raizSistema 'tabela-de-vida')
            & npm.cmd start
        }
        if ($LASTEXITCODE -ne 0) { throw "$Componente encerrou com codigo $LASTEXITCODE." }
        exit 0
    }

    $identidadeWindows = [Security.Principal.WindowsIdentity]::GetCurrent()
    $usuarioWindows = New-Object Security.Principal.WindowsPrincipal($identidadeWindows)
    if (-not $usuarioWindows.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Host 'Solicitando permissao de administrador...'
        $argumentosAdmin = '-NoLogo -NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $PSCommandPath
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argumentosAdmin
        exit 0
    }

    Write-Host 'Iniciando Tabela de Vida Ecologica - UniRV' -ForegroundColor Green
    foreach ($pastaProjeto in @('backend', 'tabela-de-vida')) {
        if (-not (Test-Path -LiteralPath (Join-Path $raizSistema "$pastaProjeto\package.json"))) {
            throw "Pasta $pastaProjeto nao encontrada. Mantenha o iniciador na raiz da pasta sistema."
        }
    }
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue) -or
        -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Instale o Node.js 20 ou superior com npm e execute novamente.'
    }
    New-Item -ItemType Directory -Path $pastaLogs -Force | Out-Null
    if (-not (Test-Path -LiteralPath $arquivoCredencial)) {
        Write-Host 'Primeira execucao neste usuario Windows: informe a senha do banco admin.'
        $senhaBanco = Read-Host 'Senha do PostgreSQL' -AsSecureString
        $credencialBanco = New-Object System.Management.Automation.PSCredential('admin', $senhaBanco)
        $credencialBanco | Export-Clixml -LiteralPath $arquivoCredencial
    }
    # DPAPI: somente o mesmo usuario Windows, nesta maquina, consegue ler a senha.
    $credencialBanco = Import-Clixml -LiteralPath $arquivoCredencial
    if ($credencialBanco -isnot [System.Management.Automation.PSCredential]) {
        throw 'Configuracao local do banco invalida.'
    }

    Write-Host '[1/3] PostgreSQL...'
    $servicoBanco = Get-Service -Name 'postgresql-x64-18' -ErrorAction SilentlyContinue
    if (-not $servicoBanco) {
        $servicosBanco = @(Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue)
        if ($servicosBanco.Count -ne 1) {
            throw 'Nao foi possivel identificar um unico servico PostgreSQL. Verifique a instalacao.'
        }
        $servicoBanco = $servicosBanco[0]
    }
    Set-Service -Name $servicoBanco.Name -StartupType Automatic
    if ($servicoBanco.Status -ne 'Running') { Start-Service -Name $servicoBanco.Name }
    $servicoBanco.WaitForStatus('Running', [TimeSpan]::FromSeconds(30))
    Write-Host ('PostgreSQL iniciado: ' + $servicoBanco.Name) -ForegroundColor Green

    foreach ($pastaProjeto in @('backend', 'tabela-de-vida')) {
        $pastaDependencias = Join-Path $raizSistema "$pastaProjeto\node_modules"
        if (-not (Test-Path -LiteralPath $pastaDependencias)) {
            Write-Host "Instalando dependencias de $pastaProjeto..."
            Push-Location -LiteralPath (Join-Path $raizSistema $pastaProjeto)
            try {
                if (Test-Path -LiteralPath 'package-lock.json') { & npm.cmd ci } else { & npm.cmd install }
                if ($LASTEXITCODE -ne 0) { throw "Falha ao instalar dependencias de $pastaProjeto." }
            } finally { Pop-Location }
        }
    }

    Write-Host '[2/3] Backend NestJS e conexao real com o banco...'
    if (-not (Testar-Api)) {
        if (Testar-Porta 3000) {
            throw 'Porta 3000 ocupada, mas API/banco sem resposta saudavel. Feche o backend antigo e tente novamente.'
        }
        $processoBackend = Iniciar-Componente 'backend'
        Aguardar-Componente 'backend' $processoBackend
    }
    Write-Host 'API e PostgreSQL conectados.' -ForegroundColor Green

    Write-Host '[3/3] Frontend Angular...'
    if (-not (Testar-Frontend)) {
        if (Testar-Porta 4200) {
            throw 'Porta 4200 ocupada por outro processo. Feche o frontend antigo e tente novamente.'
        }
        $processoFrontend = Iniciar-Componente 'frontend'
        Aguardar-Componente 'frontend' $processoFrontend
    }
    Start-Process 'http://localhost:4200/'
    Write-Host ''
    Write-Host 'Tudo pronto! Sistema: http://localhost:4200/' -ForegroundColor Green
    Write-Host 'API e banco: http://localhost:3000/api/health'
    Write-Host "Servidores em segundo plano. Logs em: $pastaLogs"
    Write-Host 'Pode fechar esta janela. Os servidores continuam funcionando ate desligar o computador.'
    Read-Host 'Pressione Enter para fechar' | Out-Null
} catch {
    Write-Host ''
    Write-Host ('Falha: ' + $_.Exception.Message) -ForegroundColor Red
    if ($Componente -eq 'sistema') { Read-Host 'Pressione Enter para fechar' | Out-Null }
    exit 1
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
