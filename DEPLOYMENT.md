# 🚀 FileFlow - Guia de Deployment para HostGator

Este documento fornece instruções completas para fazer deploy do FileFlow no HostGator VPS via SFTP.

## 📋 Índice

1. [Pré-requisitos](#pré-requisitos)
2. [Preparação Local](#preparação-local)
3. [Upload via SFTP](#upload-via-sftp)
4. [Configuração do Servidor](#configuração-do-servidor)
5. [Primeiro Deploy](#primeiro-deploy)
6. [Deploys Subsequentes](#deploys-subsequentes)
7. [Troubleshooting](#troubleshooting)
8. [Rollback](#rollback)

---

## 🔧 Pré-requisitos

### No seu computador local:
- ✅ Node.js >= 18.0.0
- ✅ npm >= 9.0.0
- ✅ WinSCP (baixar de [winscp.net](https://winscp.net)) ou FileZilla
- ✅ Credenciais SFTP do HostGator

### No servidor HostGator:
- ✅ Acesso SSH/SFTP
- ✅ Node.js >= 18.0.0
- ✅ PostgreSQL
- ✅ Redis
- ✅ PM2 (gerenciador de processos)
- ✅ qpdf (proteção de PDF por senha)
- ✅ Ghostscript (compressão forte de PDF)

---

## 💻 Preparação Local

### 1. Build do Projeto

Execute o script de build para compilar todos os apps:

```powershell
.\deploy-build.ps1
```

Este script irá:
- ✓ Limpar builds anteriores
- ✓ Instalar dependências
- ✓ Buildar Web App (Next.js)
- ✓ Buildar API (NestJS)
- ✓ Buildar Workers (NestJS)

**Tempo estimado:** 5-10 minutos (dependendo da velocidade do seu computador)

---

## 📤 Upload via SFTP

### Opção 1: Script Automatizado (Recomendado)

```powershell
.\deploy-sftp.ps1
```

O script irá solicitar:
- Host SFTP (ex: `ns7880.hostgator.com.br`)
- Porta (geralmente `22`)
- Usuário
- Senha
- Caminho remoto (ex: `/home/usuario/fileflow`)

### Opção 2: Upload Manual com FileZilla

Se preferir usar FileZilla:

1. **Conectar ao servidor:**
   - Host: `sftp://ns7880.hostgator.com.br`
   - Usuário: seu usuário SFTP
   - Senha: sua senha
   - Porta: `22`

2. **Fazer upload dos arquivos:**
   - Navegue até o diretório do projeto local
   - Selecione TODOS os arquivos (exceto os listados em `.deployignore`)
   - Arraste para o diretório remoto `/home/usuario/fileflow`

3. **Arquivos importantes para upload:**
   ```
   ✓ apps/
   ✓ packages/
   ✓ node_modules/ (opcional, melhor instalar no servidor)
   ✓ package.json
   ✓ package-lock.json
   ✓ ecosystem.config.js
   ✓ .env.production.template
   ✓ turbo.json
   ```

4. **NÃO fazer upload de:**
   ```
   ✗ .git/
   ✗ .github/
   ✗ .vscode/
   ✗ .turbo/
   ✗ node_modules/ (se for instalar no servidor)
   ✗ *.log
   ✗ .env (arquivo local)
   ```

**Tempo estimado:** 10-30 minutos (dependendo da velocidade da internet)

---

## ⚙️ Configuração do Servidor

### 1. Conectar via SSH

```bash
ssh usuario@ns7880.hostgator.com.br
```

### 2. Instalar Node.js (se necessário)

Verifique se Node.js está instalado:
```bash
node --version
```

Se não estiver instalado ou a versão for < 18:
```bash
# Via NVM (recomendado para gerenciar versões)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18

# OU via DNF (nativo do AlmaLinux)
sudo dnf module enable nodejs:18 -y
sudo dnf install nodejs -y
```

### 3. Instalar PostgreSQL (se necessário)

```bash
# AlmaLinux 9 / RHEL
sudo dnf install -y postgresql-server postgresql-contrib

# Inicializar banco de dados (apenas na primeira vez)
sudo postgresql-setup --initdb

# Iniciar e habilitar serviço
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Configurar autenticação (permitir senha local)
# Edite o arquivo pg_hba.conf se tiver problemas de conexão "ident authentication failed"
# sudo nano /var/lib/pgsql/data/pg_hba.conf
# Mude "ident" para "md5" ou "scram-sha-256" nas linhas locais

# Criar banco de dados e usuário
sudo -u postgres psql
CREATE DATABASE fileflow_prod;
CREATE USER fileflow WITH ENCRYPTED PASSWORD 'senha_segura_aqui';
GRANT ALL PRIVILEGES ON DATABASE fileflow_prod TO fileflow;
\q
```

### 4. Instalar Redis (se necessário)

```bash
# AlmaLinux 9 (Requer EPEL)
sudo dnf install -y epel-release
sudo dnf install -y redis

# Iniciar e habilitar
sudo systemctl enable --now redis

# Verificar
redis-cli ping
# Deve retornar: PONG
```

### 5. Instalar PM2 e Ferramentas Globais

```bash
npm install -g pm2
npm install -g yarn # Opcional, se preferir yarn
```

### 5.1 Instalar binários de PDF dos workers (obrigatório)

```bash
# AlmaLinux / RHEL
sudo dnf install -y qpdf ghostscript

# Ubuntu / Debian (alternativa)
sudo apt-get update && sudo apt-get install -y qpdf ghostscript

# Verificar instalação
qpdf --version
gs --version
```

### 6. Configurar Firewall (firewalld)

AlmaLinux usa `firewalld` por padrão. É importante liberar as portas:

```bash
# Liberar porta 3000 (Web) e 3001 (API)
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --permanent --add-port=3001/tcp
# Se usar Nginx (recomendado), liberar HTTP/HTTPS
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

---

## 🎯 Primeiro Deploy

### 1. Navegar até o diretório

```bash
cd /home/usuario/fileflow
```

### 2. Instalar dependências

```bash
# Instalar apenas dependências de produção
npm ci --production
```

**Tempo estimado:** 5-15 minutos

### 3. Configurar variáveis de ambiente

```bash
# Copiar template
cp .env.production.template .env

# Editar com suas credenciais
nano .env
```

**Variáveis obrigatórias:**
- `DATABASE_URL` - String de conexão PostgreSQL
- `REDIS_HOST` - Host do Redis (geralmente `localhost`)
- `JWT_SECRET` - Gerar com: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- `JWT_REFRESH_SECRET` - Gerar outra chave diferente
- `APP_URL` - URL do frontend (ex: `https://seudominio.com`)
- `API_URL` - URL da API (ex: `https://api.seudominio.com`)

**Variáveis opcionais mas recomendadas:**
- `S3_*` - Configuração de storage
- `STRIPE_*` - Pagamentos
- `SMTP_*` - Envio de emails

Salve com `Ctrl+X`, depois `Y`, depois `Enter`.

### 4. Criar diretório de logs

```bash
mkdir -p logs
```

### 5. Validar e executar migrações do banco de dados

```bash
npm run db:migrate:status
npm run db:migrate:deploy
```

### 6. (Opcional) Popular banco com dados iniciais

```bash
npm run db:seed
```

### 7. Iniciar aplicações com PM2

```bash
pm2 start ecosystem.config.js
```

### 8. Verificar status

```bash
pm2 status
```

Você deve ver 3 processos rodando:
- ✅ `fileflow-web` (porta 3000)
- ✅ `fileflow-api` (porta 3001)
- ✅ `fileflow-workers`

### 9. Ver logs

```bash
# Ver todos os logs
pm2 logs

# Ver logs de um app específico
pm2 logs fileflow-api

# Ver erros
pm2 logs --err
```

### 10. Configurar PM2 para iniciar no boot

```bash
pm2 startup
# Copie e execute o comando que aparece

pm2 save
```

### 11. Testar aplicação

```bash
# Testar API
curl http://localhost:3001/health

# Testar Web
curl http://localhost:3000
```

Se tudo estiver funcionando, você verá respostas HTTP 200.

---

## 🔄 Deploys Subsequentes

Para atualizações futuras:

### 1. Build local

```powershell
.\deploy-build.ps1
```

### 2. Upload via SFTP

```powershell
.\deploy-sftp.ps1
```

### 3. No servidor

```bash
cd /home/usuario/fileflow

# Instalar novas dependências (se houver)
npm ci --production

# Validar + rodar migrações novas (se houver)
npm run db:migrate:status
npm run db:migrate:deploy

# Reiniciar aplicações
pm2 restart all

# Verificar status
pm2 status
pm2 logs --lines 50
```

---

## 🔥 Troubleshooting

### Problema: Apps não iniciam

**Verificar logs:**
```bash
pm2 logs fileflow-api --lines 100
pm2 logs fileflow-web --lines 100
```

**Causas comuns:**
- ❌ `.env` não configurado corretamente
- ❌ Banco de dados não acessível
- ❌ Redis não rodando
- ❌ Porta já em uso

**Soluções:**
```bash
# Verificar .env
cat .env | grep DATABASE_URL

# Testar conexão PostgreSQL
psql $DATABASE_URL -c "SELECT 1;"

# Verificar Redis
redis-cli ping

# Verificar portas
netstat -tlnp | grep :3000
netstat -tlnp | grep :3001
```

### Problema: Build falha localmente

**Verificar versão do Node:**
```powershell
node --version  # Deve ser >= 18.0.0
```

**Limpar e reinstalar:**
```powershell
Remove-Item -Recurse -Force node_modules, .turbo
npm install
.\deploy-build.ps1
```

### Problema: Upload SFTP falha

**WinSCP não instalado:**
- Baixe de [winscp.net](https://winscp.net)
- Ou use FileZilla manualmente

**Credenciais inválidas:**
- Verifique host, usuário e senha no painel HostGator
- Teste SSH primeiro: `ssh usuario@host`

### Problema: "Module not found" no servidor

**Instalar dependências:**
```bash
cd /home/usuario/fileflow
rm -rf node_modules
npm ci --production
pm2 restart all
```

### Problema: Memória insuficiente

**Ajustar limites no `ecosystem.config.js`:**
```javascript
max_memory_restart: '512M'  // Reduzir se necessário
```

**Verificar memória disponível:**
```bash
free -h
```

---

## ⏪ Rollback

Se algo der errado, você pode fazer rollback:

### 1. Manter backup antes do deploy

```bash
# No servidor, antes de fazer upload novo
cd /home/usuario
cp -r fileflow fileflow-backup-$(date +%Y%m%d)
```

### 2. Restaurar backup

```bash
# Parar apps
pm2 stop all

# Restaurar
cd /home/usuario
rm -rf fileflow
cp -r fileflow-backup-YYYYMMDD fileflow

# Reiniciar
cd fileflow
pm2 restart all
```

### 3. Rollback do banco de dados

Se você rodou migrações que querem reverter, crie arquivos de migração reversa ou restaure backup do banco.

---

## 🌐 Configuração de Domínio (Opcional)

Para usar domínio personalizado, configure Nginx como proxy reverso:

```nginx
# /etc/nginx/sites-available/fileflow
server {
    listen 80;
    server_name seudominio.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

server {
    listen 80;
    server_name api.seudominio.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Ative e recarregue:
```bash
sudo ln -s /etc/nginx/sites-available/fileflow /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 📊 Monitoramento

### PM2 Monitor

```bash
# Dashboard interativo
pm2 monit

# Métricas
pm2 describe fileflow-api
```

### Logs em tempo real

```bash
pm2 logs --lines 100
```

### Reiniciar automaticamente em caso de crash

PM2 já faz isso automaticamente! Configure limites:

```bash
# Reiniciar se memória > 1GB
pm2 start ecosystem.config.js --max-memory-restart 1G
```

---

## 📞 Suporte

Se encontrar problemas:

1. ✅ Verifique logs: `pm2 logs`
2. ✅ Consulte este guia de troubleshooting
3. ✅ Verifique issues no GitHub do projeto
4. ✅ Contate suporte do HostGator para problemas de infraestrutura

---

**Documentação criada em:** 2026-02-14  
**Versão:** 1.0.0


