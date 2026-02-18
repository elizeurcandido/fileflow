import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private client: Redis;
    private subscriber: Redis;

    constructor(private configService: ConfigService) { }

    async onModuleInit() {
        const redisConfig = {
            host: this.configService.get('REDIS_HOST', 'localhost'),
            port: parseInt(this.configService.get('REDIS_PORT', '6379')),
            password: this.configService.get('REDIS_PASSWORD'),
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
        };

        this.client = new Redis(redisConfig);
        this.subscriber = new Redis(redisConfig);

        this.client.on('connect', () => {
            console.log('✅ Redis client connected');
        });

        this.client.on('error', (error) => {
            console.error('❌ Redis client error:', error);
        });
    }

    async onModuleDestroy() {
        await this.client.quit();
        await this.subscriber.quit();
    }

    /**
     * Get the Redis client
     */
    getClient(): Redis {
        return this.client;
    }

    /**
     * Get the Redis subscriber client
     */
    getSubscriber(): Redis {
        return this.subscriber;
    }

    /**
     * Set a key-value pair with optional TTL
     */
    async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds) {
            await this.client.setex(key, ttlSeconds, value);
        } else {
            await this.client.set(key, value);
        }
    }

    /**
     * Get a value by key
     */
    async get(key: string): Promise<string | null> {
        return this.client.get(key);
    }

    /**
     * Delete a key
     */
    async del(key: string): Promise<void> {
        await this.client.del(key);
    }

    /**
     * Check if key exists
     */
    async exists(key: string): Promise<boolean> {
        const result = await this.client.exists(key);
        return result === 1;
    }

    /**
     * Set expiration on a key
     */
    async expire(key: string, seconds: number): Promise<void> {
        await this.client.expire(key, seconds);
    }

    /**
     * Increment a counter
     */
    async incr(key: string): Promise<number> {
        return this.client.incr(key);
    }

    /**
     * Decrement a counter
     */
    async decr(key: string): Promise<number> {
        return this.client.decr(key);
    }

    /**
     * Get all keys matching a pattern
     */
    async keys(pattern: string): Promise<string[]> {
        const keys: string[] = [];
        let cursor = '0';

        do {
            const [nextCursor, batch] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
            cursor = nextCursor;
            keys.push(...batch);
        } while (cursor !== '0');

        return keys;
    }

    /**
     * Hash operations
     */
    async hset(key: string, field: string, value: string): Promise<void> {
        await this.client.hset(key, field, value);
    }

    async hget(key: string, field: string): Promise<string | null> {
        return this.client.hget(key, field);
    }

    async hgetall(key: string): Promise<Record<string, string>> {
        return this.client.hgetall(key);
    }

    async hdel(key: string, field: string): Promise<void> {
        await this.client.hdel(key, field);
    }

    /**
     * Pub/Sub operations
     */
    async publish(channel: string, message: string): Promise<void> {
        await this.client.publish(channel, message);
    }

    async subscribe(channel: string, callback: (message: string) => void): Promise<void> {
        await this.subscriber.subscribe(channel);
        this.subscriber.on('message', (ch, msg) => {
            if (ch === channel) {
                callback(msg);
            }
        });
    }

    /**
     * Cache helper with JSON serialization
     */
    async cacheSet(key: string, data: any, ttlSeconds?: number): Promise<void> {
        const value = JSON.stringify(data);
        await this.set(key, value, ttlSeconds);
    }

    async cacheGet<T>(key: string): Promise<T | null> {
        const value = await this.get(key);
        return value ? JSON.parse(value) : null;
    }

    /**
     * Rate limiting helper
     */
    async checkRateLimit(
        key: string,
        limit: number,
        windowSeconds: number,
    ): Promise<{ allowed: boolean; remaining: number }> {
        const current = await this.incr(key);

        if (current === 1) {
            await this.expire(key, windowSeconds);
        }

        const allowed = current <= limit;
        const remaining = Math.max(0, limit - current);

        return { allowed, remaining };
    }
}
