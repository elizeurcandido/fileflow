import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding database...');
    const adminPasswordHash = await bcrypt.hash('admin123', 10);

    // Upsert default plans (idempotent)
    const freePlan = await prisma.plan.upsert({
        where: { slug: 'free' },
        update: {
            name: 'FREE',
            description: 'Plano gratuito com funcionalidades basicas',
            price: 0,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 10,
            maxFileSize: 15 * 1024 * 1024,
            maxBatchFiles: 1,
            hasOcr: false,
            hasPriority: false,
            retentionDays: 1,
            hasTemplates: false,
            apiRateLimitPerDay: 100,
            isActive: true,
        },
        create: {
            name: 'FREE',
            slug: 'free',
            description: 'Plano gratuito com funcionalidades basicas',
            price: 0,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 10,
            maxFileSize: 15 * 1024 * 1024,
            maxBatchFiles: 1,
            hasOcr: false,
            hasPriority: false,
            retentionDays: 1,
            hasTemplates: false,
            apiRateLimitPerDay: 100,
            isActive: true,
        },
    });

    const proPlan = await prisma.plan.upsert({
        where: { slug: 'pro' },
        update: {
            name: 'PRO',
            description: 'Plano profissional com recursos avancados',
            price: 29.99,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 999999,
            maxFileSize: 200 * 1024 * 1024,
            maxBatchFiles: 10,
            hasOcr: true,
            hasPriority: true,
            retentionDays: 7,
            hasTemplates: true,
            apiRateLimitPerDay: 5000,
            isActive: true,
        },
        create: {
            name: 'PRO',
            slug: 'pro',
            description: 'Plano profissional com recursos avancados',
            price: 29.99,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 999999,
            maxFileSize: 200 * 1024 * 1024,
            maxBatchFiles: 10,
            hasOcr: true,
            hasPriority: true,
            retentionDays: 7,
            hasTemplates: true,
            apiRateLimitPerDay: 5000,
            isActive: true,
        },
    });

    const businessPlan = await prisma.plan.upsert({
        where: { slug: 'business' },
        update: {
            name: 'BUSINESS',
            description: 'Plano empresarial com recursos ilimitados',
            price: 99.99,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 999999,
            maxFileSize: 500 * 1024 * 1024,
            maxBatchFiles: 50,
            hasOcr: true,
            hasPriority: true,
            retentionDays: 30,
            hasTemplates: true,
            apiRateLimitPerDay: 999999,
            isActive: true,
        },
        create: {
            name: 'BUSINESS',
            slug: 'business',
            description: 'Plano empresarial com recursos ilimitados',
            price: 99.99,
            billingPeriod: 'MONTHLY',
            maxFilesPerDay: 999999,
            maxFileSize: 500 * 1024 * 1024,
            maxBatchFiles: 50,
            hasOcr: true,
            hasPriority: true,
            retentionDays: 30,
            hasTemplates: true,
            apiRateLimitPerDay: 999999,
            isActive: true,
        },
    });

    console.log('Plans upserted:', { freePlan, proPlan, businessPlan });

    // Upsert demo admin user (idempotent)
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@fileflow.com' },
        update: {
            name: 'Admin User',
            role: 'SUPER_ADMIN',
            isActive: true,
            password: adminPasswordHash,
        },
        create: {
            email: 'admin@fileflow.com',
            name: 'Admin User',
            password: adminPasswordHash,
            role: 'SUPER_ADMIN',
        },
    });

    console.log('Admin user upserted:', adminUser);

    // Upsert demo team (idempotent)
    const demoTeam = await prisma.team.upsert({
        where: { slug: 'demo-team' },
        update: {
            name: 'Demo Team',
            ownerId: adminUser.id,
            description: 'Equipe de demonstracao',
            isActive: true,
        },
        create: {
            name: 'Demo Team',
            slug: 'demo-team',
            ownerId: adminUser.id,
            description: 'Equipe de demonstracao',
            isActive: true,
        },
    });

    console.log('Demo team upserted:', demoTeam);

    await prisma.teamMember.upsert({
        where: {
            teamId_userId: {
                teamId: demoTeam.id,
                userId: adminUser.id,
            },
        },
        update: {
            role: 'OWNER',
        },
        create: {
            teamId: demoTeam.id,
            userId: adminUser.id,
            role: 'OWNER',
        },
    });

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const subscription = await prisma.subscription.upsert({
        where: { teamId: demoTeam.id },
        update: {
            planId: proPlan.id,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
        },
        create: {
            teamId: demoTeam.id,
            planId: proPlan.id,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
        },
    });

    console.log('Subscription upserted:', subscription);

    const wallet = await prisma.creditWallet.upsert({
        where: { teamId: demoTeam.id },
        update: {
            userId: adminUser.id,
            balance: 1000,
        },
        create: {
            teamId: demoTeam.id,
            userId: adminUser.id,
            balance: 1000,
        },
    });

    console.log('Credit wallet upserted:', wallet);
    console.log('Seeding completed.');
}

main()
    .catch((e) => {
        console.error('Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

