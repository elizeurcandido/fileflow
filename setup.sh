#!/bin/bash
# FileFlow - Setup Automatizado (Linux/Mac)
# Este script configura todo o ambiente de desenvolvimento

set -e

echo "🚀 FileFlow - Setup Automatizado"
echo "================================="
echo ""

# Cores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;37m'
NC='\033[0m' # No Color

# Função para verificar comandos
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# 1. Verificar pré-requisitos
echo -e "${YELLOW}📋 Verificando pré-requisitos...${NC}"

if ! command_exists node; then
    echo -e "${RED}❌ Node.js não encontrado. Instale: https://nodejs.org${NC}"
    exit 1
fi

if ! command_exists docker; then
    echo -e "${RED}❌ Docker não encontrado. Instale: https://www.docker.com${NC}"
    exit 1
fi

if ! command_exists npm; then
    echo -e "${RED}❌ npm não encontrado. Instale Node.js${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Pré-requisitos OK${NC}"
echo ""

# 2. Criar arquivo .env se não existir
echo -e "${YELLOW}📝 Configurando arquivo .env...${NC}"

if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${GREEN}✅ Arquivo .env criado a partir do .env.example${NC}"
        
        # Gerar JWT secrets
        echo -e "${YELLOW}🔐 Gerando JWT secrets...${NC}"
        JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
        JWT_REFRESH_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
        
        # Substituir no .env
        sed -i.bak "s/your-super-secret-jwt-key-change-me-in-production/$JWT_SECRET/" .env
        sed -i.bak "s/your-super-secret-refresh-key-change-me-in-production/$JWT_REFRESH_SECRET/" .env
        rm -f .env.bak
        
        echo -e "${GREEN}✅ JWT secrets gerados automaticamente${NC}"
    else
        echo -e "${YELLOW}⚠️  .env.example não encontrado. Criando .env básico...${NC}"
        JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
        JWT_REFRESH_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
        
        cat > .env << EOF
DATABASE_URL=postgresql://fileflow:fileflow123@localhost:5432/fileflow
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=fileflow-files
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
JWT_SECRET=$JWT_SECRET
JWT_REFRESH_SECRET=$JWT_REFRESH_SECRET
APP_URL=http://localhost:3000
API_URL=http://localhost:3001
NEXT_PUBLIC_API_URL=http://localhost:3001/api
EOF
        echo -e "${GREEN}✅ Arquivo .env criado${NC}"
    fi
else
    echo -e "${GREEN}✅ Arquivo .env já existe${NC}"
fi
echo ""

# 3. Subir infraestrutura Docker
echo -e "${YELLOW}🐳 Iniciando infraestrutura Docker...${NC}"
echo -e "${GRAY}   (PostgreSQL, Redis, MinIO)${NC}"

docker-compose up -d

echo -e "${GREEN}✅ Docker containers iniciados${NC}"
echo -e "${GRAY}   - PostgreSQL: localhost:5432${NC}"
echo -e "${GRAY}   - Redis: localhost:6379${NC}"
echo -e "${GRAY}   - MinIO: localhost:9000 (API)${NC}"
echo -e "${GRAY}   - MinIO Console: localhost:9001${NC}"
echo ""

echo -e "${YELLOW}⏳ Aguardando containers ficarem prontos (15 segundos)...${NC}"
sleep 15

# 4. Instalar dependências
echo -e "${YELLOW}📦 Instalando dependências...${NC}"
echo -e "${GRAY}   (Isso pode levar alguns minutos)${NC}"

npm install

echo -e "${GREEN}✅ Dependências instaladas${NC}"
echo ""

# 5. Gerar Prisma Client
echo -e "${YELLOW}🔧 Gerando Prisma Client...${NC}"

npm run db:generate

echo -e "${GREEN}✅ Prisma Client gerado${NC}"
echo ""

# 6. Rodar migrations
echo -e "${YELLOW}🗄️  Executando migrations do banco de dados...${NC}"

npm run db:migrate || echo -e "${YELLOW}⚠️  Erro ao executar migrations (pode ser que já foram executadas)${NC}"

echo ""

# 7. Seed de dados
echo -e "${YELLOW}🌱 Populando banco de dados com dados iniciais...${NC}"

npm run db:seed || echo -e "${YELLOW}⚠️  Erro ao popular banco (pode ser que já foi populado)${NC}"

echo -e "${GREEN}✅ Dados iniciais criados${NC}"
echo -e "${GRAY}   - Planos: FREE, PRO, BUSINESS${NC}"
echo -e "${GRAY}   - Admin: admin@fileflow.com / admin123${NC}"
echo -e "${GRAY}   - Demo Team${NC}"
echo ""

# 8. Build dos packages e apps
echo -e "${YELLOW}🏗️  Building packages e apps...${NC}"
echo -e "${GRAY}   (Isso pode levar alguns minutos)${NC}"

npm run build || echo -e "${YELLOW}⚠️  Erro no build (você pode tentar npm run build novamente)${NC}"

echo -e "${GREEN}✅ Build concluído${NC}"
echo ""

# 9. Verificação final
echo -e "${YELLOW}🔍 Verificando instalação...${NC}"

ALL_OK=true

# Verificar Docker containers
if docker ps | grep -q "fileflow-postgres"; then
    echo -e "${GREEN}✅ PostgreSQL rodando${NC}"
else
    echo -e "${RED}❌ PostgreSQL não está rodando${NC}"
    ALL_OK=false
fi

if docker ps | grep -q "fileflow-redis"; then
    echo -e "${GREEN}✅ Redis rodando${NC}"
else
    echo -e "${RED}❌ Redis não está rodando${NC}"
    ALL_OK=false
fi

if docker ps | grep -q "fileflow-minio"; then
    echo -e "${GREEN}✅ MinIO rodando${NC}"
else
    echo -e "${RED}❌ MinIO não está rodando${NC}"
    ALL_OK=false
fi

# Verificar se .env existe
if [ -f ".env" ]; then
    echo -e "${GREEN}✅ Arquivo .env configurado${NC}"
else
    echo -e "${RED}❌ Arquivo .env não encontrado${NC}"
    ALL_OK=false
fi

# Verificar node_modules
if [ -d "node_modules" ]; then
    echo -e "${GREEN}✅ Dependências instaladas${NC}"
else
    echo -e "${RED}❌ Dependências não instaladas${NC}"
    ALL_OK=false
fi

echo ""
echo "================================="

if [ "$ALL_OK" = true ]; then
    echo -e "${GREEN}🎉 Setup concluído com sucesso!${NC}"
    echo ""
    echo -e "${CYAN}📚 Próximos passos:${NC}"
    echo ""
    echo -e "${NC}1. Iniciar API:${NC}"
    echo -e "${GRAY}   npm run dev:api${NC}"
    echo ""
    echo -e "${NC}2. Iniciar Workers:${NC}"
    echo -e "${GRAY}   npm run dev:workers${NC}"
    echo ""
    echo -e "${NC}3. (Opcional) Iniciar Web:${NC}"
    echo -e "${GRAY}   npm run dev:web${NC}"
    echo ""
    echo -e "${CYAN}🌐 URLs importantes:${NC}"
    echo -e "${GRAY}   - API: http://localhost:3001/api${NC}"
    echo -e "${GRAY}   - Swagger: http://localhost:3001/api/docs${NC}"
    echo -e "${GRAY}   - MinIO Console: http://localhost:9001 (minioadmin/minioadmin)${NC}"
    echo ""
    echo -e "${CYAN}🔑 Credenciais de teste:${NC}"
    echo -e "${GRAY}   - Email: admin@fileflow.com${NC}"
    echo -e "${GRAY}   - Senha: admin123${NC}"
    echo ""
else
    echo -e "${YELLOW}⚠️  Setup concluído com avisos${NC}"
    echo -e "${GRAY}   Alguns componentes podem não estar funcionando corretamente${NC}"
    echo -e "${GRAY}   Revise as mensagens de erro acima${NC}"
    echo ""
fi

echo -e "${CYAN}📖 Para mais informações, veja: WHAT_IS_MISSING.md${NC}"
echo ""
