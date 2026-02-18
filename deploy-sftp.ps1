# FileFlow - Script de Upload SFTP para HostGator
# Este script faz upload dos arquivos via SFTP usando WinSCP

Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "FileFlow - Upload SFTP" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Verificar se WinSCP está instalado
$winscpPath = "C:\Program Files (x86)\WinSCP\WinSCP.com"
if (-not (Test-Path $winscpPath)) {
    Write-Host "✗ WinSCP não encontrado!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Opções:" -ForegroundColor Yellow
    Write-Host "1. Baixe e instale WinSCP de: https://winscp.net/download/WinSCP-6.3.2-Setup.exe" -ForegroundColor Gray
    Write-Host "2. Ou use FileZilla manualmente (veja DEPLOYMENT.md)" -ForegroundColor Gray
    Write-Host ""
    
    # Oferecer alternativa com PSFTP (PuTTY)
    Write-Host "Alternativa: Usar PSFTP (PuTTY)?" -ForegroundColor Yellow
    $usePsftp = Read-Host "Deseja tentar com PSFTP? (s/n)"
    if ($usePsftp -eq 's') {
        $winscpPath = "psftp"
    } else {
        exit 1
    }
}

# Coletar credenciais SFTP
Write-Host "Informe as credenciais SFTP do HostGator:" -ForegroundColor Yellow
Write-Host ""
$sftpHost = Read-Host "Host SFTP (ex: ns7880.hostgator.com.br)"
$sftpPort = Read-Host "Porta (padrão: 22, pressione Enter)"
if ([string]::IsNullOrWhiteSpace($sftpPort)) { $sftpPort = "22" }
$sftpUser = Read-Host "Usuário"
$sftpPassword = Read-Host "Senha" -AsSecureString
$sftpRemotePath = Read-Host "Caminho remoto (ex: /home/usuario/fileflow)"

# Converter senha segura para texto
$BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sftpPassword)
$sftpPasswordPlain = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)

# Diretório do projeto
$PROJECT_ROOT = $PSScriptRoot

# Verificar se o build foi feito
Write-Host ""
Write-Host "Verificando builds..." -ForegroundColor Yellow
$buildPaths = @(
    "apps/web/.next",
    "apps/api/dist",
    "apps/workers/dist"
)

$buildMissing = $false
foreach ($path in $buildPaths) {
    $fullPath = Join-Path $PROJECT_ROOT $path
    if (-not (Test-Path $fullPath)) {
        Write-Host "✗ Build não encontrado: $path" -ForegroundColor Red
        $buildMissing = $true
    }
}

if ($buildMissing) {
    Write-Host ""
    Write-Host "Execute primeiro: .\deploy-build.ps1" -ForegroundColor Yellow
    exit 1
}
Write-Host "✓ Builds encontrados" -ForegroundColor Green

# Criar script WinSCP temporário
Write-Host ""
Write-Host "Preparando upload..." -ForegroundColor Yellow

$scriptContent = @"
option batch abort
option confirm off
open sftp://${sftpUser}:${sftpPasswordPlain}@${sftpHost}:${sftpPort}
option transfer binary

# Criar diretório remoto se não existir
call mkdir -p $sftpRemotePath

# Sincronizar arquivos (excluindo .deployignore)
synchronize remote -delete -criteria=size "$PROJECT_ROOT" "$sftpRemotePath" ``
    -filemask="|.git/;.github/;.vscode/;.turbo/;node_modules/;*.log;.env;.env.local;.env.development;.DS_Store;Thumbs.db;coverage/;.nyc_output/;.cache/"

close
exit
"@

$scriptPath = Join-Path $env:TEMP "winscp_upload.txt"
$scriptContent | Out-File -FilePath $scriptPath -Encoding ASCII

# Executar WinSCP
Write-Host "Iniciando upload via SFTP..." -ForegroundColor Yellow
Write-Host "Destino: ${sftpUser}@${sftpHost}:${sftpRemotePath}" -ForegroundColor Gray
Write-Host ""

& $winscpPath /script=$scriptPath /log="$PROJECT_ROOT\sftp-upload.log"

# Limpar arquivo temporário
Remove-Item $scriptPath -Force

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "=====================================" -ForegroundColor Cyan
    Write-Host "UPLOAD CONCLUÍDO COM SUCESSO! ✓" -ForegroundColor Green
    Write-Host "=====================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Próximos passos (no servidor):" -ForegroundColor Yellow
    Write-Host "1. SSH no servidor:" -ForegroundColor White
    Write-Host "   ssh $sftpUser@$sftpHost" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Navegar até o diretório:" -ForegroundColor White
    Write-Host "   cd $sftpRemotePath" -ForegroundColor Gray
    Write-Host ""
    Write-Host "3. Instalar dependências:" -ForegroundColor White
    Write-Host "   npm ci --production" -ForegroundColor Gray
    Write-Host ""
    Write-Host "4. Configurar .env:" -ForegroundColor White
    Write-Host "   cp .env.production.template .env" -ForegroundColor Gray
    Write-Host "   nano .env (editar com suas credenciais)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "5. Rodar migrações:" -ForegroundColor White
    Write-Host "   npm run db:migrate" -ForegroundColor Gray
    Write-Host ""
    Write-Host "6. Iniciar com PM2:" -ForegroundColor White
    Write-Host "   pm2 start ecosystem.config.js" -ForegroundColor Gray
    Write-Host "   pm2 save" -ForegroundColor Gray
    Write-Host "   pm2 startup" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Consulte DEPLOYMENT.md para mais detalhes." -ForegroundColor Cyan
} else {
    Write-Host ""
    Write-Host "✗ Erro no upload! Verifique o log: sftp-upload.log" -ForegroundColor Red
    exit 1
}
