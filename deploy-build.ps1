# FileFlow - Build Script para Deployment
# Este script prepara o projeto para deployment no HostGator

Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "FileFlow - Build para Deployment" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Definir diretório raiz do projeto
$PROJECT_ROOT = $PSScriptRoot
Set-Location $PROJECT_ROOT

# Verificar se Node.js está instalado
Write-Host "[1/6] Verificando Node.js..." -ForegroundColor Yellow
$nodeVersion = node --version 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "Node.js encontrado: $nodeVersion" -ForegroundColor Green
}
else {
    Write-Host "Node.js nao encontrado! Instale Node.js >= 18.0.0" -ForegroundColor Red
    exit 1
}

# Limpar builds anteriores
Write-Host ""
Write-Host "[2/6] Limpando builds anteriores..." -ForegroundColor Yellow
$dirsToClean = @(
    "apps\web\.next",
    "apps\web\dist",
    "apps\api\dist",
    "apps\workers\dist",
    ".turbo"
)

foreach ($dir in $dirsToClean) {
    $fullPath = Join-Path $PROJECT_ROOT $dir
    if (Test-Path $fullPath) {
        Remove-Item -Path $fullPath -Recurse -Force
        Write-Host "  Removido: $dir" -ForegroundColor Gray
    }
}
Write-Host "Limpeza concluida" -ForegroundColor Green

# Instalar dependências
Write-Host ""
Write-Host "[3/6] Instalando dependencias..." -ForegroundColor Yellow
Write-Host "  Isto pode levar alguns minutos..." -ForegroundColor Gray
npm ci --loglevel=error
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erro ao instalar dependencias!" -ForegroundColor Red
    exit 1
}
Write-Host "Dependencias instaladas" -ForegroundColor Green

# Build do Web App (Next.js)
Write-Host ""
Write-Host "[4/6] Building Web App (Next.js)..." -ForegroundColor Yellow
$env:NODE_ENV = "production"
npm run build --workspace=web
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erro ao buildar Web App!" -ForegroundColor Red
    exit 1
}
Write-Host "Web App buildado com sucesso" -ForegroundColor Green

# Build da API (NestJS)
Write-Host ""
Write-Host "[5/6] Building API (NestJS)..." -ForegroundColor Yellow
npm run build --workspace=api
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erro ao buildar API!" -ForegroundColor Red
    exit 1
}
Write-Host "API buildada com sucesso" -ForegroundColor Green

# Build dos Workers (NestJS)
Write-Host ""
Write-Host "[6/6] Building Workers (NestJS)..." -ForegroundColor Yellow
npm run build --workspace=@fileflow/workers
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erro ao buildar Workers!" -ForegroundColor Red
    exit 1
}
Write-Host "Workers buildados com sucesso" -ForegroundColor Green

# Resumo dos builds
Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "BUILD CONCLUIDO COM SUCESSO!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Arquivos prontos para deployment:" -ForegroundColor White
Write-Host "  Web App: apps\web\.next\" -ForegroundColor Gray
Write-Host "  API: apps\api\dist\" -ForegroundColor Gray
Write-Host "  Workers: apps\workers\dist\" -ForegroundColor Gray
Write-Host ""
Write-Host "Proximo passo:" -ForegroundColor Yellow
Write-Host "  Execute: .\deploy-sftp.ps1" -ForegroundColor Cyan
Write-Host ""
