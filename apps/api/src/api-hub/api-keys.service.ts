import { Injectable, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { ApiKey } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/services/redis.service';

interface CreateApiKeyDto {
    name: string;
    rateLimitPerMinute?: number;
    rateLimitPerDay?: number;
    expiresAt?: Date;
    isTest?: boolean;
}

type ApiKeyListItem = Omit<ApiKey, 'keyHash'> & {
    keyPreview: string;
};

@Injectable()
export class ApiKeysService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redisService: RedisService,
    ) { }

    private get redis() {
        return this.redisService.getClient();
    }

    private buildDeterministicKeyHash(keyString: string): string {
        const pepper = process.env.API_KEY_HASH_SECRET || process.env.JWT_SECRET || '';
        const digest = crypto
            .createHash('sha256')
            .update(`${pepper}:${keyString}`)
            .digest('hex');
        return `sha256:${digest}`;
    }

    private async clearApiKeyCache(): Promise<void> {
        let cursor = '0';
        do {
            const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', 'api_key:*', 'COUNT', 100);
            cursor = nextCursor;

            if (keys.length > 0) {
                await this.redis.del(...keys);
            }
        } while (cursor !== '0');
    }

    async createApiKey(
        teamId: string,
        userId: string,
        dto: CreateApiKeyDto,
    ): Promise<{ apiKey: ApiKey; keyString: string }> {
        const randomKey = crypto.randomBytes(32).toString('hex');
        const prefix = dto.isTest ? 'ffs_test_' : 'ffs_live_';
        const keyString = `${prefix}${randomKey}`;
        const keyHash = this.buildDeterministicKeyHash(keyString);

        const apiKey = await this.prisma.apiKey.create({
            data: {
                teamId,
                name: dto.name,
                keyPrefix: prefix,
                keyHash,
                isActive: true,
                rateLimitPerMinute: dto.rateLimitPerMinute || 60,
                rateLimitPerDay: dto.rateLimitPerDay || 1000,
                expiresAt: dto.expiresAt,
                createdBy: userId,
            },
        });

        return {
            apiKey,
            keyString,
        };
    }

    async validateApiKey(keyString: string): Promise<ApiKey | null> {
        if (!keyString.startsWith('ffs_live_') && !keyString.startsWith('ffs_test_')) {
            return null;
        }

        const cacheKey = `api_key:${keyString}`;
        const cached = await this.redis.get(cacheKey);

        if (cached) {
            return JSON.parse(cached);
        }

        const deterministicHash = this.buildDeterministicKeyHash(keyString);
        let key = await this.prisma.apiKey.findUnique({
            where: { keyHash: deterministicHash },
        });

        // Backward compatibility for legacy bcrypt-hashed API keys.
        if (!key) {
            const keyPrefix = keyString.startsWith('ffs_live_') ? 'ffs_live_' : 'ffs_test_';
            const legacyCandidates = await this.prisma.apiKey.findMany({
                where: {
                    isActive: true,
                    keyPrefix,
                },
            });

            for (const candidate of legacyCandidates) {
                const matches = await bcrypt.compare(keyString, candidate.keyHash);
                if (matches) {
                    key = candidate;
                    break;
                }
            }
        }

        if (!key || !key.isActive) {
            return null;
        }

        if (key.expiresAt && new Date(key.expiresAt) < new Date()) {
            return null;
        }

        this.prisma.apiKey.update({
            where: { id: key.id },
            data: { lastUsedAt: new Date() }
        }).catch(err => console.error('Erro ao atualizar lastUsedAt', err));

        await this.redis.setex(cacheKey, 300, JSON.stringify(key));
        return key;
    }

    async checkRateLimit(apiKeyId: string, rateLimitPerMinute: number, rateLimitPerDay: number): Promise<boolean> {
        const now = Date.now();
        const minuteKey = `rate_limit:minute:${apiKeyId}:${Math.floor(now / 60000)}`;
        const dayKey = `rate_limit:day:${apiKeyId}:${new Date().toISOString().split('T')[0]}`;

        const minuteCount = await this.redis.incr(minuteKey);
        const dayCount = await this.redis.incr(dayKey);

        if (minuteCount === 1) {
            await this.redis.expire(minuteKey, 60);
        }
        if (dayCount === 1) {
            await this.redis.expire(dayKey, 86400);
        }

        if (minuteCount > rateLimitPerMinute || dayCount > rateLimitPerDay) {
            return false;
        }

        return true;
    }

    async getRateLimitStatus(apiKeyId: string): Promise<{
        minuteRemaining: number;
        dayRemaining: number;
        minuteLimit: number;
        dayLimit: number;
        resetAt: Date;
    }> {
        const key = await this.prisma.apiKey.findUnique({ where: { id: apiKeyId } });
        if (!key) {
            throw new BadRequestException('API key nao encontrada');
        }

        const now = Date.now();
        const minuteKey = `rate_limit:minute:${apiKeyId}:${Math.floor(now / 60000)}`;
        const dayKey = `rate_limit:day:${apiKeyId}:${new Date().toISOString().split('T')[0]}`;

        const minuteCount = parseInt(await this.redis.get(minuteKey) || '0');
        const dayCount = parseInt(await this.redis.get(dayKey) || '0');

        const minuteRemaining = Math.max(0, key.rateLimitPerMinute - minuteCount);
        const dayRemaining = Math.max(0, key.rateLimitPerDay - dayCount);

        return {
            minuteRemaining,
            dayRemaining,
            minuteLimit: key.rateLimitPerMinute,
            dayLimit: key.rateLimitPerDay,
            resetAt: new Date(Math.floor(now / 60000 + 1) * 60000),
        };
    }

    async listApiKeys(teamId: string): Promise<ApiKeyListItem[]> {
        const keys = await this.prisma.apiKey.findMany({
            where: { teamId },
            orderBy: { createdAt: 'desc' },
        });

        return keys.map(({ keyHash: _keyHash, ...key }) => ({
            ...key,
            keyPreview: `${key.keyPrefix}${'*'.repeat(56)}${key.id.slice(-8)}`,
        }));
    }

    async revokeApiKey(apiKeyId: string, teamId: string): Promise<void> {
        const key = await this.prisma.apiKey.findUnique({
            where: { id: apiKeyId },
        });

        if (!key || key.teamId !== teamId) {
            throw new BadRequestException('API key nao encontrada');
        }

        await this.prisma.apiKey.update({
            where: { id: apiKeyId },
            data: { isActive: false }
        });

        await this.clearApiKeyCache();
    }

    async updateRateLimits(
        apiKeyId: string,
        teamId: string,
        rateLimitPerMinute: number,
        rateLimitPerDay: number,
    ): Promise<void> {
        const key = await this.prisma.apiKey.findUnique({
            where: { id: apiKeyId },
        });

        if (!key || key.teamId !== teamId) {
            throw new BadRequestException('API key nao encontrada');
        }

        await this.prisma.apiKey.update({
            where: { id: apiKeyId },
            data: {
                rateLimitPerMinute,
                rateLimitPerDay,
            },
        });

        await this.clearApiKeyCache();
    }
}
