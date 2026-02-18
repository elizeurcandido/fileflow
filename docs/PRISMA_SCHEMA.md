# Prisma Database Schema - FileFlow

Complete PostgreSQL database schema using Prisma ORM.

## 📋 Schema Overview

### 15 Tables Total

1. **`users`** - User accounts and authentication
2. **`teams`** - Organizations/teams
3. **`team_members`** - Team membership and roles
4. **`plans`** - Subscription plans (FREE, PRO, BUSINESS)
5. **`subscriptions`** - Active subscriptions
6. **`payments`** - Payment transactions
7. **`files`** - Uploaded files (S3 references)
8. **`jobs`** - Processing jobs
9. **`job_steps`** - Job execution steps
10. **`usage_events`** - Usage tracking
11. **`credit_wallets`** - Credit balances
12. **`credit_transactions`** - Credit history
13. **`api_keys`** - API authentication
14. **`api_logs`** - API request logs
15. **`webhooks`** - Webhook configurations
16. **`webhook_deliveries`** - Webhook delivery logs
17. **`audit_logs`** - System audit trail

## 🔑 Key Features

- **Type Safety:** Full TypeScript support via Prisma Client
- **Relations:** Automatic foreign key management
- **Migrations:** Version-controlled schema changes
- **Enums:** Type-safe status/role fields
- **Indexes:** Optimized for performance
- **Cascades:** Automatic cleanup on delete
- **BigInt:** For file sizes
- **JSON:** Flexible metadata storage
- **Decimal:** Precise payment amounts

## 📦 Quick Start

```bash
# 1. Install dependencies
cd packages/database
npm install

# 2. Set DATABASE_URL
cp .env.example .env
# Edit .env with your PostgreSQL connection

# 3. Generate Prisma Client
npm run db:generate

# 4. Run migrations
npm run db:migrate

# 5. Seed initial data (optional)
npm run db:seed
```

## 🎯 Usage Example

```typescript
import { PrismaClient } from '@fileflow/database';

const prisma = new PrismaClient();

// Create user with team
const user = await prisma.user.create({
  data: {
    email: 'user@example.com',
    name: 'John Doe',
    password: 'hashed_password',
    ownedTeams: {
      create: {
        name: 'My Team',
        slug: 'my-team',
      },
    },
  },
  include: {
    ownedTeams: true,
  },
});

// Query with relations
const team = await prisma.team.findUnique({
  where: { id: 'team-id' },
  include: {
    subscription: {
      include: { plan: true },
    },
    members: {
      include: { user: true },
    },
  },
});
```

## 📊 Database Diagram

```
users ────┬──────── teams ──────── subscriptions ──── plans
          │            │
          │            ├────────── files
          │            │
          │            ├────────── jobs ──── job_steps
          │            │
          │            ├────────── api_keys ──── api_logs
          │            │
          │            ├────────── webhooks ──── webhook_deliveries
          │            │
          │            ├────────── credit_wallets ──── credit_transactions
          │            │
          │            ├────────── usage_events
          │            │
          │            └────────── audit_logs
          │
          └──────── team_members
```

## 🔐 Security Features

- Password hashing (bcrypt)
- API key hashing
- Webhook secrets
- Audit logging
- IP whitelist support
- Role-based access control

## 🚀 Migrations

Migrations are auto-generated and must be stored in `prisma/migrations/`.

```bash
# Create new migration
npm run db:migrate

# Check status before production deploy
npm run db:migrate:status

# Deploy to production (safe guard)
npm run db:migrate:deploy

# Reset database (dev only)
npm run db:migrate:reset
```

> ⚠️ Important: avoid using multiple migration directories (for example `packages/database/migrations` and `packages/database/prisma/migrations` at the same time). This can cause migration history divergence and production risk.

## 📈 Performance

- Indexed foreign keys
- Composite indexes on common queries
- Efficient cascades
- Optimized for read-heavy workloads
