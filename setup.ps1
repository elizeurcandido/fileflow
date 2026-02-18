#!/usr/bin/env pwsh
# FileFlow - Setup Automatizado (Windows PowerShell)
# Este script configura todo o ambiente de desenvolvimento

$ErrorActionPreference = "Stop"

Write-Host "🚀 FileFlow - Setup Automatizado" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan
Write-Host ""

# Função para verificar comandos
function Test-Command {
    param($Command)
    try {
        if (Get-Command $Command -ErrorAction Stop) {
            return $true
        }
    }
    catch {
        return $false
    }
}

# 1. Verificar pré-requisitos
Write-Host "📋 Verificando pré-requisitos..." -ForegroundColor Yellow

if (-not (Test-Command "node")) {
    Write-Host "❌ Node.js não encontrado. Instale: https://nodejs.org" -ForegroundColor Red
    exit 1
}

if (-not (Test-Command "docker")) {
    Write-Host "❌ Docker não encontrado. Instale: https://www.docker.com/products/docker-desktop" -ForegroundColor Red
    exit 1
}

if (-not (Test-Command "npm")) {
    Write-Host "❌ npm não encontrado. Instale Node.js" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Pré-requisitos OK" -ForegroundColor Green
Write-Host ""

# 2. Criar arquivo .env se não existir
Write-Host "📝 Configurando arquivo .env..." -ForegroundColor Yellow

if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "✅ Arquivo .env criado a partir do .env.example" -ForegroundColor Green
        
        # Gerar JWT secrets
        Write-Host "🔐 Gerando JWT secrets..." -ForegroundColor Yellow
        $jwtSecret = node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
        $jwtRefreshSecret = node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
        
        # Substituir no .env
        $envContent = Get-Content ".env" -Raw
        $envContent = $envContent -replace "your-super-secret-jwt-key-change-me-in-production", $jwtSecret
        $envContent = $envContent -replace "your-super-secret-refresh-key-change-me-in-production", $jwtRefreshSecret
        Set-Content ".env" $envContent
        
        Write-Host "✅ JWT secrets gerados automaticamente" -ForegroundColor Green
    }
    else {
        Write-Host "⚠️  .env.example não encontrado. Criando .env básico..." -ForegroundColor Yellow
        @"
DATABASE_URL=postgresql://fileflow:fileflow123@localhost:5432/fileflow
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=fileflow-files
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
JWT_REFRESH_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
APP_URL=http://localhost:3000
API_URL=http://localhost:3001
NEXT_PUBLIC_API_URL=http://localhost:3001/api
"@ | Out-File -FilePath ".env" -Encoding utf8
        Write-Host "✅ Arquivo .env criado" -ForegroundColor Green
    }
}
else {
    Write-Host "✅ Arquivo .env já existe" -ForegroundColor Green
}
Write-Host ""

# 3. Subir infraestrutura Docker
Write-Host "🐳 Iniciando infraestrutura Docker..." -ForegroundColor Yellow
Write-Host "   (PostgreSQL, Redis, MinIO)" -ForegroundColor Gray

docker-compose up -d

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Docker containers iniciados" -ForegroundColor Green
    Write-Host "   - PostgreSQL: localhost:5432" -ForegroundColor Gray
    Write-Host "   - Redis: localhost:6379" -ForegroundColor Gray
    Write-Host "   - MinIO: localhost:9000 (API)" -ForegroundColor Gray
    Write-Host "   - MinIO Console: localhost:9001" -ForegroundColor Gray
}
else {
    Write-Host "❌ Erro ao iniciar Docker containers" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "⏳ Aguardando containers ficarem prontos (15 segundos)..." -ForegroundColor Yellow
Start-Sleep -Seconds 15

# 4. Instalar dependências
Write-Host "📦 Instalando dependências..." -ForegroundColor Yellow
Write-Host "   (Isso pode levar alguns minutos)" -ForegroundColor Gray

npm install

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Dependências instaladas" -ForegroundColor Green
}
else {
    Write-Host "❌ Erro ao instalar dependências" -ForegroundColor Red
    exit 1
}
Write-Host ""

# 5. Gerar Prisma Client
Write-Host "🔧 Gerando Prisma Client..." -ForegroundColor Yellow

npm run db:generate

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Prisma Client gerado" -ForegroundColor Green
}
else {
    Write-Host "❌ Erro ao gerar Prisma Client" -ForegroundColor Red
    exit 1
}
Write-Host ""

# 6. Rodar migrations
Write-Host "🗄️  Executando migrations do banco de dados..." -ForegroundColor Yellow

npm run db:migrate

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Migrations executadas" -ForegroundColor Green
}
else {
    Write-Host "⚠️  Erro ao executar migrations (pode ser que já foram executadas)" -ForegroundColor Yellow
}
Write-Host ""

# 7. Seed de dados
Write-Host "🌱 Populando banco de dados com dados iniciais..." -ForegroundColor Yellow

npm run db:seed

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Dados iniciais criados" -ForegroundColor Green
    Write-Host "   - Planos: FREE, PRO, BUSINESS" -ForegroundColor Gray
    Write-Host "   - Admin: admin@fileflow.com / admin123" -ForegroundColor Gray
    Write-Host "   - Demo Team" -ForegroundColor Gray
}
else {
    Write-Host "⚠️  Erro ao popular banco (pode ser que já foi populado)" -ForegroundColor Yellow
}
Write-Host ""

# 8. Build dos packages e apps
Write-Host "🏗️  Building packages e apps..." -ForegroundColor Yellow
Write-Host "   (Isso pode levar alguns minutos)" -ForegroundColor Gray

npm run build

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Build concluído" -ForegroundColor Green
}
else {
    Write-Host "⚠️  Erro no build (você pode tentar npm run build novamente)" -ForegroundColor Yellow
}
Write-Host ""

# 9. Verificação final
Write-Host "🔍 Verificando instalação..." -ForegroundColor Yellow

$allOk = $true

# Verificar Docker containers
$postgresRunning = docker ps --filter "name=fileflow-postgres" --format "{{.Names}}"
$redisRunning = docker ps --filter "name=fileflow-redis" --format "{{.Names}}"
$minioRunning = docker ps --filter "name=fileflow-minio" --format "{{.Names}}"

if ($postgresRunning) {
    Write-Host "✅ PostgreSQL rodando" -ForegroundColor Green
}
else {
    Write-Host "❌ PostgreSQL não está rodando" -ForegroundColor Red
    $allOk = $false
}

if ($redisRunning) {
    Write-Host "✅ Redis rodando" -ForegroundColor Green
}
else {
    Write-Host "❌ Redis não está rodando" -ForegroundColor Red
    $allOk = $false
}

if ($minioRunning) {
    Write-Host "✅ MinIO rodando" -ForegroundColor Green
}
else {
    Write-Host "❌ MinIO não está rodando" -ForegroundColor Red
    $allOk = $false
}

# Verificar se .env existe
if (Test-Path ".env") {
    Write-Host "✅ Arquivo .env configurado" -ForegroundColor Green
}
else {
    Write-Host "❌ Arquivo .env não encontrado" -ForegroundColor Red
    $allOk = $false
}

# Verificar node_modules
if (Test-Path "node_modules") {
    Write-Host "✅ Dependências instaladas" -ForegroundColor Green
}
else {
    Write-Host "❌ Dependências não instaladas" -ForegroundColor Red
    $allOk = $false
}

Write-Host ""
Write-Host "=================================" -ForegroundColor Cyan

if ($allOk) {
    Write-Host "🎉 Setup concluído com sucesso!" -ForegroundColor Green
    Write-Host ""
    Write-Host "📚 Próximos passos:" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "1. Iniciar API:" -ForegroundColor White
    Write-Host "   npm run dev:api" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Iniciar Workers:" -ForegroundColor White
    Write-Host "   npm run dev:workers" -ForegroundColor Gray
    Write-Host ""
    Write-Host "3. (Opcional) Iniciar Web:" -ForegroundColor White
    Write-Host "   npm run dev:web" -ForegroundColor Gray
    Write-Host ""
    Write-Host "🌐 URLs importantes:" -ForegroundColor Cyan
    Write-Host "   - API: http://localhost:3001/api" -ForegroundColor Gray
    Write-Host "   - Swagger: http://localhost:3001/api/docs" -ForegroundColor Gray
    Write-Host "   - MinIO Console: http://localhost:9001 (minioadmin/minioadmin)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "🔑 Credenciais de teste:" -ForegroundColor Cyan
    Write-Host "   - Email: admin@fileflow.com" -ForegroundColor Gray
    Write-Host "   - Senha: admin123" -ForegroundColor Gray
    Write-Host ""
}
else {
    Write-Host "⚠️  Setup concluído com avisos" -ForegroundColor Yellow
    Write-Host "   Alguns componentes podem não estar funcionando corretamente" -ForegroundColor Gray
    Write-Host "   Revise as mensagens de erro acima" -ForegroundColor Gray
    Write-Host ""
}

Write-Host "📖 Para mais informações, veja: WHAT_IS_MISSING.md" -ForegroundColor Cyan
Write-Host ""
