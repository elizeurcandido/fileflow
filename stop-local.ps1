$ErrorActionPreference = "SilentlyContinue"

function Stop-PortProcess {
    param([int]$Port)

    $conns = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
    foreach ($conn in $conns) {
        if ($conn.OwningProcess -gt 0) {
            Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
            Write-Host "Porta $Port liberada (PID $($conn.OwningProcess))"
        }
    }
}

Write-Host "Parando processos locais do FileFlow..."

Stop-PortProcess -Port 3000
Stop-PortProcess -Port 3001
Stop-PortProcess -Port 3002

$projectPath = "C:\Users\elize\OneDrive\Desktop\Projeto PDF"
$nodeProcs = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue
foreach ($proc in $nodeProcs) {
    if ($proc.CommandLine -and $proc.CommandLine -like "*$projectPath*") {
        Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Host "Node parado (PID $($proc.ProcessId))"
    }
}

Write-Host "Concluido."
