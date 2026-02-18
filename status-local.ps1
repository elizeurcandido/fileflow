$ErrorActionPreference = "SilentlyContinue"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Show-Port {
    param([int]$Port)
    $conns = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
    if ($conns) {
        foreach ($conn in $conns) {
            Write-Host "Porta ${Port}: LISTEN (PID $($conn.OwningProcess))" -ForegroundColor Green
        }
    } else {
        Write-Host "Porta ${Port}: fechada" -ForegroundColor Yellow
    }
}

function Show-Health {
    param(
        [string]$Name,
        [string]$Url
    )
    try {
        $status = (Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 8).StatusCode
        Write-Host "${Name}: HTTP $status ($Url)" -ForegroundColor Green
    } catch {
        Write-Host "${Name}: indisponivel ($Url)" -ForegroundColor Yellow
    }
}

function Show-LogTail {
    param(
        [string]$Title,
        [string]$PathToFile,
        [int]$Tail = 20
    )
    Write-Host "`n[$Title] $PathToFile" -ForegroundColor Cyan
    if (Test-Path $PathToFile) {
        Get-Content $PathToFile -Tail $Tail
    } else {
        Write-Host "arquivo nao encontrado"
    }
}

Write-Host "Status local do FileFlow" -ForegroundColor Cyan
Write-Host "Projeto: $root"

Write-Host "`nPortas" -ForegroundColor Cyan
Show-Port -Port 3000
Show-Port -Port 3001
Show-Port -Port 9000
Show-Port -Port 5432
Show-Port -Port 6379

Write-Host "`nHealthchecks" -ForegroundColor Cyan
Show-Health -Name "WEB" -Url "http://127.0.0.1:3000"
Show-Health -Name "API" -Url "http://127.0.0.1:3001/api/health"
Show-Health -Name "MINIO" -Url "http://127.0.0.1:9000/minio/health/live"

Write-Host "`nProcessos node (projeto)" -ForegroundColor Cyan
$nodeProcs = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue
if ($nodeProcs) {
    $printed = $false
    foreach ($proc in $nodeProcs) {
        if ($proc.CommandLine -and $proc.CommandLine -like "*$root*") {
            Write-Host "PID $($proc.ProcessId): $($proc.CommandLine)"
            $printed = $true
        }
    }
    if (-not $printed) {
        Write-Host "nenhum processo node do projeto encontrado"
    }
} else {
    Write-Host "nenhum processo node encontrado"
}

Show-LogTail -Title "API OUT" -PathToFile (Join-Path $root "api_dev_out.log")
Show-LogTail -Title "API ERR" -PathToFile (Join-Path $root "api_dev_err.log")
Show-LogTail -Title "WEB OUT" -PathToFile (Join-Path $root "web_dev_out.log")
Show-LogTail -Title "WEB ERR" -PathToFile (Join-Path $root "web_dev_err.log")

Write-Host "`nConcluido." -ForegroundColor Green
