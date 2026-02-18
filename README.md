# FileFlow 🚀

A complete multi-tenant SaaS platform for PDF manipulation and document automation.

## 📋 Features

- **Multi-tenant Architecture** - Complete workspace isolation
- **Freemium Model** - Free, Pro, and Business plans
- **PDF Processing** - Merge, split, compress, convert, watermark
- **Document Automation** - Batch processing with job queues
- **API Access** - RESTful API with key management
- **Team Collaboration** - Invite members and share workspaces
- **Usage Tracking** - Detailed logs and analytics
- **Admin Panel** - Full system management

## 🏗️ Architecture

### Monorepo Structure

```
fileflow/
├── apps/
│   ├── web/          # Next.js frontend (Port 3000)
│   ├── api/          # NestJS backend API (Port 3001)
│   └── workers/      # NestJS worker service
├── packages/
│   ├── types/        # Shared TypeScript types
│   ├── config/       # Shared configuration
│   └── database/     # Database schemas & migrations
```

### Tech Stack

- **Frontend**: Next.js 14+ with App Router, TypeScript, TailwindCSS
- **Backend**: NestJS, TypeScript, Prisma/TypeORM
- **Database**: PostgreSQL 15+
- **Cache/Queue**: Redis + BullMQ
- **Storage**: S3-compatible (MinIO for local dev)
- **Monorepo**: Turborepo

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- npm 9+

### Installation

1. **Clone and install dependencies**

```bash
npm install
```

2. **Set up environment variables**

```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Start infrastructure services**

```bash
npm run docker:up
```

This starts:
- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`
- MinIO on `localhost:9000` (API) and `localhost:9001` (Console)

4. **Run database migrations**

```bash
npm run db:migrate
npm run db:seed
```

5. **Start development servers**

```bash
# Start all services
npm run dev

# Or run individually
npm run dev:web      # Frontend
npm run dev:api      # Backend API
npm run dev:workers  # Worker service
```

6. **Access the application**

- **Web App**: http://localhost:3000
- **API**: http://localhost:3001
- **API Docs**: http://localhost:3001/api/docs
- **MinIO Console**: http://localhost:9001 (minioadmin/minioadmin)

## Local Scripts (Windows PowerShell)

To simplify local startup and troubleshooting, use the helper scripts in the project root:

```powershell
# Start Docker deps + API + Web (with fallback if web dev has EPERM)
.\start-local.ps1

# Check ports, health endpoints, node processes, and tail logs
.\status-local.ps1

# Stop local API/Web processes
.\stop-local.ps1
```

Optional flags:

```powershell
.\start-local.ps1 -SkipDocker
.\start-local.ps1 -SkipInstall
```

## Troubleshooting (Local)

### ERR_CONNECTION_REFUSED (localhost:3000 ou localhost:3001)

1. Execute:
```powershell
.\status-local.ps1
```
2. Se portas `3000/3001` estiverem fechadas:
```powershell
.\start-local.ps1
```

### API cai com `ECONNREFUSED 127.0.0.1:9000`

Causa: MinIO nao esta rodando.

```powershell
docker compose up -d
```

Depois suba novamente:
```powershell
.\start-local.ps1 -SkipInstall
```

### `spawn EPERM` no `dev:web`

O script `start-local.ps1` ja tenta fallback automatico:
- detecta `spawn EPERM`
- roda `build` do web
- sobe `start` do web

### Encerrar tudo e reiniciar limpo

```powershell
.\stop-local.ps1
.\start-local.ps1
```

## 📦 Workspace Commands

```bash
# Development
npm run dev              # Run all apps in dev mode
npm run dev:web         # Run only frontend
npm run dev:api         # Run only API
npm run dev:workers     # Run only workers

# Build
npm run build           # Build all apps
npm run test            # Run tests
npm run lint            # Run linters

# Database
npm run db:migrate      # Run database migrations
npm run db:seed         # Seed database with sample data

# Docker
npm run docker:up       # Start infrastructure
npm run docker:down     # Stop infrastructure

# Clean
npm run clean           # Remove all build artifacts and node_modules
```

## 🗃️ Database Schema

Key tables:
- `tenants` - Multi-tenant workspaces
- `users` - User accounts
- `teams` - Team management
- `subscriptions` - Plan assignments
- `credits` - Usage credits
- `files` - File metadata
- `jobs` - Processing queue
- `api_keys` - API authentication
- `usage_logs` - Activity tracking
- `audit_logs` - Admin audit trail

## 🔐 Authentication

- JWT-based authentication
- OAuth providers (Google, GitHub)
- Email/password registration
- Password reset flow
- Role-based access control (Owner, Admin, Member)

## 💳 Subscription Plans

| Feature | Free | Pro | Business |
|---------|------|-----|----------|
| Files/month | 10 | 500 | Unlimited |
| File size | 5MB | 50MB | 100MB |
| API access | ❌ | ✅ | ✅ |
| Team members | 1 | 5 | Unlimited |
| Priority support | ❌ | ❌ | ✅ |

## 🛠️ Development

### Adding a New Feature

1. Update shared types in `packages/types`
2. Add database migrations in `packages/database`
3. Implement backend API in `apps/api`
4. Add worker processing in `apps/workers`
5. Build frontend UI in `apps/web`

### Testing

```bash
# Run all tests
npm run test

# Run specific workspace tests
npm run test --filter=web
npm run test --filter=api
```

## 🐳 Docker Production Build

```bash
# Build images
docker build -f docker/Dockerfile.api -t fileflow-api .
docker build -f docker/Dockerfile.workers -t fileflow-workers .
docker build -f docker/Dockerfile.web -t fileflow-web .

# Run in production
docker-compose -f docker-compose.prod.yml up -d
```

`docker/Dockerfile.workers` already installs runtime binaries required by advanced PDF jobs:
- `qpdf` (PDF password protection/encryption)
- `ghostscript` (stronger PDF compression)

## 📄 License

MIT License - see LICENSE file for details

## 🤝 Contributing

Contributions are welcome! Please read CONTRIBUTING.md for guidelines.

## 📞 Support

- Documentation: [docs.fileflow.com](https://docs.fileflow.com)
- Issues: [GitHub Issues](https://github.com/yourusername/fileflow/issues)
- Email: support@fileflow.com


## Como o Codex deve trabalhar neste repo

- Regras obrigatorias: `AGENTS.md`
- Memoria de correcoes e decisoes: `ops/`
- Antes de qualquer alteracao de codigo, consultar `ops/known-issues.md`, `ops/decisions.md` e `ops/reverts.md`
