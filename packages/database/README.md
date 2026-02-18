# Database Package

PostgreSQL database schema and migrations for FileFlow using Prisma ORM.

## Setup

1. **Install dependencies:**
```bash
npm install
```

2. **Set environment variable:**
```bash
# .env
DATABASE_URL="postgresql://user:password@localhost:5432/fileflow?schema=public"
```

3. **Generate Prisma Client:**
```bash
npm run db:generate
```

4. **Run migrations:**
```bash
npm run db:migrate
```

5. **Seed database (optional):**
```bash
npm run db:seed
```

## Available Scripts

- `npm run db:generate` - Generate Prisma Client
- `npm run db:push` - Push schema to database (no migration)
- `npm run db:migrate` - Create and apply migration
- `npm run db:migrate:baseline` - Mark baseline migration as applied (for existing DBs)
- `npm run db:migrate:status` - Check migration status/sync
- `npm run db:migrate:deploy` - Safe deploy guard (production)
- `npm run db:migrate:deploy:force` - Direct `prisma migrate deploy` (use only after validation)
- `npm run db:migrate:reset` - Reset database
- `npm run db:studio` - Open Prisma Studio
- `npm run db:seed` - Seed database with initial data

## Schema Overview

### Core Tables

**Users & Teams:**
- `users` - User accounts
- `teams` - Organizations/teams
- `team_members` - Team membership

**Plans & Billing:**
- `plans` - Subscription plans
- `subscriptions` - Team subscriptions
- `payments` - Payment records

**Files & Jobs:**
- `files` - Uploaded files
- `jobs` - Processing jobs
- `job_steps` - Job execution steps

**Usage & Credits:**
- `usage_events` - Usage tracking
- `credit_wallets` - Credit balances
- `credit_transactions` - Credit history

**API Integration:**
- `api_keys` - API authentication keys
- `api_logs` - API request logs
- `webhooks` - Webhook configurations
- `webhook_deliveries` - Webhook delivery logs

**Audit:**
- `audit_logs` - System audit trail

## Database Migrations

Prisma migrations must be stored in `prisma/migrations/`.

Legacy SQL scripts were archived under `scripts/legacy-sql/` and are not part of the active deploy path.

> ⚠️ If `packages/database/migrations/` (legacy SQL folder) exists without `prisma/migrations/`, production deploy is blocked by guard script to prevent schema drift and accidental reset risk.

Migrations are automatically generated when you run:

```bash
npm run db:migrate
```

This will:
1. Generate a new migration file
2. Apply the migration to the database
3. Update Prisma Client

## Production Deployment

1. Set `DATABASE_URL` environment variable
2. Validate status:
```bash
npm run db:migrate:status
```
3. Run safe deploy:
```bash
npm run db:migrate:deploy
```
4. Generate client:
```bash
npm run db:generate
```

### Safe Production Rules

- Never run `db:migrate:reset` in production.
- Never rely on `db:push` in production.
- Keep a single source of truth for Prisma migrations: `prisma/migrations/`.
- If migration directories are inconsistent, reconcile/baseline first, then run `db:migrate:deploy:force` only when explicitly validated.

## Using in Applications

```typescript
import { PrismaClient } from '@fileflow/database';

const prisma = new PrismaClient();

// Example: Create a user
const user = await prisma.user.create({
  data: {
    email: 'user@example.com',
    name: 'John Doe',
    password: 'hashed_password',
  },
});

// Example: Query with relations
const team = await prisma.team.findUnique({
  where: { id: 'team-id' },
  include: {
    members: true,
    subscription: {
      include: {
        plan: true,
      },
    },
  },
});
```

## Key Features

- **Type Safety:** Full TypeScript support
- **Relations:** Automatic foreign key management
- **Migrations:** Version-controlled schema changes
- **Seeding:** Initial data setup
- **Studio:** Visual database browser
- **Indexes:** Optimized for performance
- **Enums:** Type-safe status fields
- **Cascades:** Automatic cleanup on delete

## Plan Limits

| Feature | FREE | PRO | BUSINESS |
|---------|------|-----|----------|
| Files/Day | 10 | Unlimited | Unlimited |
| Max File Size | 15MB | 200MB | 500MB |
| OCR | ❌ | ✅ | ✅ |
| Templates | ❌ | ✅ | ✅ |
| Retention | 1 day | 7 days | 30 days |
| API Calls/Day | 100 | 5,000 | Unlimited |
