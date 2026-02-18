# 🚀 FileFlow - Quick Start

Sistema SaaS multi-tenant para manipulação de PDFs e automação de documentos.

---

## ⚡ **Setup Rápido (5 minutos)**

### **Windows:**
```powershell
.\setup.ps1
```

### **Linux/Mac:**
```bash
chmod +x setup.sh
./setup.sh
```

### **Manual:**
```bash
# 1. Criar .env
cp .env.example .env

# 2. Subir Docker
npm run docker:up

# 3. Instalar e configurar
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run build

# 4. Iniciar
npm run dev
```

---

## 🎯 **O Que o Script Faz**

- ✅ Cria arquivo `.env` com JWT secrets
- ✅ Inicia Docker (PostgreSQL, Redis, MinIO)
- ✅ Instala dependências
- ✅ Gera Prisma Client
- ✅ Roda migrations do banco
- ✅ Popula dados iniciais (planos, admin)
- ✅ Faz build dos packages

---

## 🌐 **Acessar o Sistema**

Após o setup:

**API:**
- URL: http://localhost:3001/api
- Docs: http://localhost:3001/api/docs

**Credenciais de Teste:**
- Email: `admin@fileflow.com`
- Senha: `admin123`

**MinIO Console:**
- URL: http://localhost:9001
- Login: `minioadmin` / `minioadmin`

---

## 📚 **Documentação Completa**

- **WHAT_IS_MISSING.md** - O que está faltando e como configurar
- **FIXES_APPLIED.md** - Todas as correções aplicadas
- **TYPEORM_TO_PRISMA_MIGRATION.md** - Migração TypeORM→Prisma
- **MIGRATION_SUMMARY.md** - Resumo da migração
- **DEPLOYMENT.md** - Guia de deploy

---

## 🐛 **Problemas Comuns**

### **Erro: Cannot connect to database**
```bash
npm run docker:up
```

### **Erro: Cannot find module '@prisma/client'**
```bash
npm run db:generate
```

### **Erro: JWT secret not set**
```bash
# Gerar novo:
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Adicionar no .env:
JWT_SECRET=<valor_gerado>
```

### **Reset Completo**
```bash
npm run docker:down
docker volume prune -f
rm -rf node_modules package-lock.json
npm install
npm run docker:up
npm run db:generate
npm run db:migrate
npm run db:seed
npm run build
```

---

## 📊 **Status do Projeto**

| Componente | Status |
|------------|--------|
| API Backend | ✅ 95% |
| Workers | ✅ 90% |
| Database | ✅ 100% |
| TypeORM→Prisma | ✅ 86% |
| Frontend | ⚠️ 30% |

**Pronto para uso:** ✅ SIM (API e Workers funcionais)

---

## 🤝 **Suporte**

Dúvidas? Veja `WHAT_IS_MISSING.md` para troubleshooting completo.
