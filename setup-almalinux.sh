#!/bin/bash

# Script de Configuração Automática para FileFlow no AlmaLinux 9
# Execute como root ou com sudo

echo "🚀 Iniciando configuração do servidor AlmaLinux 9..."

# 1. Atualizar sistema
echo "📦 Atualizando sistema..."
dnf update -y

# 2. Instalar Utilitários Básicos
echo "🛠️ Instalando utilitários básicos (git, curl, nano, tar)..."
dnf install -y git curl nano tar

# 3. Instalar Node.js 18
echo "🟢 Instalando Node.js 18..."
dnf module reset nodejs -y 2>/dev/null
dnf module enable nodejs:18 -y
dnf install -y nodejs npm
echo "Node.js versão:"
node -v
echo "NPM versão:"
npm -v

# 4. Instalar PM2 e Yarn
echo "📈 Instalando PM2 e Yarn..."
npm install -g pm2 yarn

# 5. Instalar Redis
echo "🔴 Instalando Redis..."
dnf install -y epel-release
dnf install -y redis
systemctl enable --now redis
redis-cli ping || echo "❌ Falha ao iniciar Redis"

# 6. Instalar PostgreSQL
echo "🐘 Instalando PostgreSQL..."
dnf install -y postgresql-server postgresql-contrib
# Verificar se já foi inicializado antes
if [ ! -d "/var/lib/pgsql/data/base" ]; then
    echo "Inicializando banco de dados..."
    postgresql-setup --initdb
else
    echo "Banco de dados já inicializado."
fi
systemctl start postgresql
systemctl enable postgresql

# Configurar autenticação MD5 para local (para permitir conexão com senha)
echo "🔐 Configurando autenticação do PostgreSQL..."
PG_HBA="/var/lib/pgsql/data/pg_hba.conf"
if [ -f "$PG_HBA" ]; then
    cp "$PG_HBA" "$PG_HBA.bak"
    # Substitui 'ident' por 'md5' em conexões locais IPv4/IPv6
    sed -i '/host/s/ident/md5/g' "$PG_HBA"
    sed -i '/host/s/scram-sha-256/md5/g' "$PG_HBA" # Caso venha scram por padrão
    systemctl restart postgresql
    echo "Autenticação ajustada."
else
    echo "⚠️ Arquivo pg_hba.conf não encontrado em $PG_HBA. Verifique manualmente."
fi

# 7. Configurar Firewall
echo "🔥 Configurando Firewall..."
# Portas da Aplicação
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --permanent --add-port=3001/tcp
# Portas Web Padrão
firewall-cmd --permanent --add-service=http
firewall-cmd --permanent --add-service=https
firewall-cmd --reload

echo "✅ Configuração concluída!"
echo "---------------------------------------------------"
echo "Próximo passo: Configurar Banco de Dados"
echo "Execute:"
echo "   sudo -u postgres psql"
echo "   CREATE DATABASE fileflow_prod;"
echo "   CREATE USER fileflow WITH ENCRYPTED PASSWORD 'senha_segura';"
echo "   GRANT ALL PRIVILEGES ON DATABASE fileflow_prod TO fileflow;"
echo "   \\q"
echo "---------------------------------------------------"
