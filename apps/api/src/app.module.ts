import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { resolve } from 'path';
import { PrismaModule } from './prisma/prisma.module';

// Modules
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TeamsModule } from './teams/teams.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { FilesModule } from './files/files.module';
import { JobsModule } from './jobs/jobs.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { AdminModule } from './admin/admin.module';
import { UsageModule } from './usage/usage.module';
import { HistoryModule } from './history/history.module';
import { ApiHubModule } from './api-hub/api-hub.module';
import { StudioModule } from './studio/studio.module';
import { BillingModule } from './billing/billing.module';
import { SecurityModule } from './security/security.module';
import { EmailModule } from './email/email.module';
import { AuditModule } from './audit/audit.module';
import { HealthModule } from './health/health.module';

@Module({
    imports: [
        // Configuration
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: [
                resolve(process.cwd(), 'apps/api/.env.local'),
                resolve(process.cwd(), 'apps/api/.env'),
                resolve(process.cwd(), '.env.local'),
                resolve(process.cwd(), '.env'),
            ],
        }),

        // Redis/Bull Queue
        BullModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                redis: {
                    host: config.get('REDIS_HOST', 'localhost'),
                    port: parseInt(config.get('REDIS_PORT', '6379')),
                    password: config.get('REDIS_PASSWORD'),
                },
            }),
        }),

        // Rate limiting
        ThrottlerModule.forRoot([
            {
                ttl: 60000, // 1 minute
                limit: 100, // 100 requests
            },
        ]),

        // Core infrastructure modules
        PrismaModule,
        CommonModule,
        EmailModule,
        AuditModule,
        HealthModule,
        SecurityModule,

        // Feature modules
        AuthModule,
        UsersModule,
        TeamsModule,
        SubscriptionsModule,
        FilesModule,
        JobsModule,
        ApiKeysModule,
        AdminModule,
        UsageModule,
        HistoryModule,
        StudioModule,
        ApiHubModule,
        BillingModule,
    ],
    providers: [
        {
            provide: APP_GUARD,
            useClass: ThrottlerGuard,
        },
    ],
})
export class AppModule { }
