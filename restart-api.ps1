Write-Host "Reiniciando API..." -ForegroundColor Cyan
$processes = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
if ($processes) {
    foreach ($proc in $processes) {
        Stop-Process -Id $proc -Force -ErrorAction SilentlyContinue
        Write-Host "Processo $proc encerrado" -ForegroundColor Green
    }
}
Start-Sleep -Seconds 2
Set-Location "c:\Users\elize\OneDrive\Desktop\Projeto PDF\apps\api"
Write-Host "Iniciando servidor..." -ForegroundColor Cyan
npm run dev
