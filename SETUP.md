# FileFlow - Guia de Setup Completo

## 📋 Pré-requisitos

- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- Docker (opcional, para ClamAV)

## 🚀 Setup Rápido

### 1. Clonar e Instalar

```bash
# Clonar repositório
git clone <repo-url>
cd Projeto\ PDF

# Instalar dependências
npm install

# Instalar dependências do database
cd packages/database
npm install
cd ../..
```

### 2. Configurar Banco de Dados

```bash
# Criar banco PostgreSQL
createdb fileflow

# Ou via psql
psql -U postgres
CREATE DATABASE fileflow;
\q
```

### 3. Configurar Variáveis de Ambiente

```bash
# Copiar exemplo
cp packages/database/.env.example packages/database/.env

# Editar .env com suas credenciais
# Mínimo necessário para desenvolvimento:
DATABASE_URL="postgresql://postgres:password@localhost:5432/fileflow?schema=public"
```

### 4. Executar Migrations e Seed

```bash
cd packages/database

# Gerar Prisma Client
npm run db:generate

# Criar e aplicar migrations
npm run db:migrate

# Popular com dados iniciais (planos, usuário admin)
npm run db:seed
```

### 5. Configurar Serviços Opcionais

#### ClamAV (Malware Scanner)

```bash
# Via Docker (recomendado)
docker run -d -p 3310:3310 clamav/clamav

# Ou instalar localmente (Linux)
sudo apt-get install clamav clamav-daemon
sudo freshclam
sudo systemctl start clamav-daemon
```

#### Redis

```bash
# Via Docker
docker run -d -p 6379:6379 redis:7-alpine

# Ou instalar localmente
# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis

# macOS
brew install redis
brew services start redis

# Windows
# Baixar de: https://github.com/microsoftarchive/redis/releases
```

### 6. Gerar Chaves de Criptografia

```bash
# Gerar ENCRYPTION_KEY (32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Gerar JWT_SECRET
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 7. Configurar Stripe (Opcional)

```bash
# 1. Criar conta em https://stripe.com
# 2. Obter chaves em: Dashboard > Developers > API Keys
# 3. Configurar webhook endpoint: /webhooks/stripe
# 4. Adicionar ao .env:
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```

### 8. Configurar reCAPTCHA (Opcional)

```bash
# 1. Criar site key em: https://www.google.com/recaptcha/admin
# 2. Selecionar reCAPTCHA v3
# 3. Adicionar ao .env:
RECAPTCHA_SECRET_KEY="6Lc..."
NEXT_PUBLIC_RECAPTCHA_SITE_KEY="6Lc..."
```

### 9. Iniciar Aplicação

```bash
# Backend (API)
cd apps/api
npm run dev

# Frontend (Web)
cd apps/web
npm run dev

# Workers (Processamento)
cd apps/workers
npm run dev
```

## 📊 Verificação

### Database

```bash
# Abrir Prisma Studio
cd packages/database
npm run db:studio

# Verificar planos criados
# Abrir: http://localhost:5555
```

### API

```bash
# Health check
curl http://localhost:3000/health

# Listar planos
curl http://localhost:3000/plans
```

### Serviços

```bash
# Verificar ClamAV
telnet localhost 3310

# Verificar Redis
redis-cli ping
# Expected: PONG

# Verificar PostgreSQL
psql -U postgres -d fileflow -c "SELECT COUNT(*) FROM plans;"
# Expected: 3
```

## 🔐 Credenciais Padrão (Desenvolvimento)

**Admin User:**
- Email: `admin@fileflow.com`
- Senha: `admin123`

**Database:**
- Host: `localhost`
- Port: `5432`
- Database: `fileflow`
- User: `postgres`
- Password: `password`

**⚠️ IMPORTANTE: Alterar para produção!**

## 📝 Estrutura de .env Completa

```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/fileflow?schema=public"

# AWS S3
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
S3_BUCKET="fileflow-uploads"

# Stripe
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# ClamAV
CLAMAV_HOST="localhost"
CLAMAV_PORT="3310"

# Encryption
ENCRYPTION_KEY="<64-char-hex>"

# reCAPTCHA
RECAPTCHA_SECRET_KEY="6Lc..."
NEXT_PUBLIC_RECAPTCHA_SITE_KEY="6Lc..."

# Redis
REDIS_HOST="localhost"
REDIS_PORT="6379"
REDIS_PASSWORD=""

# JWT
JWT_SECRET="<128-char-hex>"
JWT_EXPIRES_IN="7d"

# Email (opcional)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="noreply@fileflow.com"
SMTP_PASSWORD="..."
```

## 🐛 Troubleshooting

### Migration falha

```bash
# Resetar database
cd packages/database
npm run db:migrate:reset

# Recriar do zero
npm run db:migrate
npm run db:seed
```

### ClamAV não conecta

```bash
# Verificar se está rodando
docker ps | grep clamav

# Ver logs
docker logs <container-id>

# Restart
docker restart <container-id>
```

### Prisma Client desatualizado

```bash
cd packages/database
npm run db:generate
```

### Porta já em uso

```bash
# Verificar processo na porta 3000
lsof -i :3000  # Mac/Linux
netstat -ano | findstr :3000  # Windows

# Matar processo
kill -9 <PID>  # Mac/Linux
taskkill /PID <PID> /F  # Windows
```

## 📚 Próximos Passos

1. **Configurar S3:** AWS Console > S3 > Create bucket
2. **Configurar Stripe:** Criar produtos e preços
3. **Deploy:**
   - Backend: Railway, Render, AWS
   - Frontend: Vercel, Netlify
   - Database: Railway, Supabase, AWS RDS
4. **Monitoring:** Sentry, LogRocket
5. **Analytics:** Google Analytics, Mixpanel

## 🎯 Comandos Úteis

```bash
# Prisma
npm run db:generate     # Gerar client
npm run db:migrate      # Criar migration
npm run db:push         # Push schema (dev)
npm run db:studio       # UI visual
npm run db:seed         # Popular dados

# Build
npm run build           # Build produção

# Lint
npm run lint            # Verificar código
npm run lint:fix        # Corrigir automaticamente

# Test
npm run test            # Rodar testes
npm run test:watch      # Modo watch
npm run test:cov        # Com coverage
```

## 💡 Dicas

1. **Use Docker Compose** para rodar todos serviços:
   ```yaml
   version: '3.8'
   services:
     postgres:
       image: postgres:14
       ports: ['5432:5432']
     redis:
       image: redis:7-alpine
       ports: ['6379:6379']
     clamav:
       image: clamav/clamav
       ports: ['3310:3310']
   ```

2. **VSCode Extensions:**
   - Prisma
   - ESLint
   - Prettier
   - Thunder Client (API testing)

3. **Ambiente de produção:**
   - Usar variáveis de ambiente específicas
   - Habilitar SSL/TLS
   - Configurar CORS apropriadamente
   - Rate limiting mais restritivo
   - Monitoramento e alertas
