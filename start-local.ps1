param(
    [switch]$SkipDocker,
    [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"

function Write-Step {
    param([string]$Message)
    Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Wait-Port {
    param(
        [int]$Port,
        [int]$TimeoutSeconds = 45
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $conn = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
            if ($conn) {
                return $true
            }
        } catch {
            # ignore transient netstat errors
        }
        Start-Sleep -Seconds 1
    }
    return $false
}

function Wait-Http {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 60
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $status = (Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 8).StatusCode
            if ($status -ge 200 -and $status -lt 500) {
                return $true
            }
        } catch {
            # keep waiting
        }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Stop-PortProcess {
    param([int]$Port)
    $conns = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
    foreach ($conn in $conns) {
        if ($conn.OwningProcess -gt 0) {
            Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
}

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Step "Projeto: $root"

Write-Step "Limpando portas 3000 e 3001 (processos antigos)"
Stop-PortProcess -Port 3000
Stop-PortProcess -Port 3001
Start-Sleep -Seconds 1

if (-not $SkipDocker) {
    Write-Step "Subindo dependencias Docker (postgres, redis, minio)"
    docker compose up -d

    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao executar 'docker compose up -d'. Verifique se Docker Desktop esta ativo."
    }

    Write-Step "Aguardando portas do Docker"
    $ports = @(5432, 6379, 9000)
    foreach ($port in $ports) {
        if (-not (Wait-Port -Port $port -TimeoutSeconds 60)) {
            throw "Porta $port nao abriu no tempo esperado."
        }
    }
}

if (-not $SkipInstall) {
    Write-Step "Garantindo dependencias NPM"
    npm.cmd install
    if ($LASTEXITCODE -ne 0) {
        throw "Falha no npm install."
    }
}

$apiOut = Join-Path $root "api_dev_out.log"
$apiErr = Join-Path $root "api_dev_err.log"
$webOut = Join-Path $root "web_dev_out.log"
$webErr = Join-Path $root "web_dev_err.log"

Write-Step "Iniciando API (npm run dev:api)"
Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev:api" `
    -WorkingDirectory $root `
    -RedirectStandardOutput $apiOut `
    -RedirectStandardError $apiErr

Write-Step "Iniciando WEB (npm run dev:web)"
Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev:web" `
    -WorkingDirectory $root `
    -RedirectStandardOutput $webOut `
    -RedirectStandardError $webErr

Write-Step "Aguardando API/Web subirem"
Start-Sleep -Seconds 16

$apiReady = Wait-Http -Url "http://127.0.0.1:3001/api/health" -TimeoutSeconds 70
$webReady = Wait-Http -Url "http://127.0.0.1:3000" -TimeoutSeconds 25

if (-not $webReady) {
    $webEperm = $false
    if (Test-Path $webOut) {
        $webEperm = Select-String -Path $webOut -Pattern "spawn EPERM" -SimpleMatch -Quiet
    }
    if (-not $webEperm -and (Test-Path $webErr)) {
        $webEperm = Select-String -Path $webErr -Pattern "spawn EPERM" -SimpleMatch -Quiet
    }

    if ($webEperm) {
        Write-Step "Fallback WEB: dev falhou com EPERM"

        Stop-PortProcess -Port 3000
        $buildId = Join-Path $root "apps\web\.next\BUILD_ID"
        if (-not (Test-Path $buildId)) {
            Write-Step "WEB sem build detectado, executando build"
            npm.cmd run build --workspace=web
        }

        if ($LASTEXITCODE -eq 0) {
            Start-Process -FilePath "npm.cmd" `
                -ArgumentList "run", "start", "--workspace=web" `
                -WorkingDirectory $root `
                -RedirectStandardOutput $webOut `
                -RedirectStandardError $webErr

            $webReady = Wait-Http -Url "http://127.0.0.1:3000" -TimeoutSeconds 60
        }
    }
}

Write-Step "Resultado"
Write-Host ("API  : " + ($(if ($apiReady) { "OK" } else { "FALHOU" }))) -ForegroundColor $(if ($apiReady) { "Green" } else { "Yellow" })
Write-Host ("WEB  : " + ($(if ($webReady) { "OK" } else { "FALHOU" }))) -ForegroundColor $(if ($webReady) { "Green" } else { "Yellow" })
Write-Host "Web URL      : http://localhost:3000"
Write-Host "API URL      : http://localhost:3001/api"
Write-Host "API Docs URL : http://localhost:3001/api/docs"

Write-Step "Ultimas linhas de log (API)"
if (Test-Path $apiOut) { Get-Content $apiOut -Tail 40 }
if (Test-Path $apiErr) { Get-Content $apiErr -Tail 40 }

Write-Step "Ultimas linhas de log (WEB)"
if (Test-Path $webOut) { Get-Content $webOut -Tail 40 }
if (Test-Path $webErr) { Get-Content $webErr -Tail 40 }

Write-Host "`nConcluido. Para parar manualmente, encerre os processos node/npm ou reinicie o terminal." -ForegroundColor Green
