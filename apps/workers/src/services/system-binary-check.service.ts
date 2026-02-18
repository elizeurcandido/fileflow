import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawnSync } from 'child_process';
import Redis from 'ioredis';
import os from 'os';

interface BinaryCheckConfig {
    name: string;
    candidates: string[];
    requiredFor: string;
}

interface BinaryCheckResult {
    name: string;
    available: boolean;
    candidate?: string;
    version?: string;
    requiredFor: string;
}

@Injectable()
export class SystemBinaryCheckService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(SystemBinaryCheckService.name);
    private readonly instanceId = `${os.hostname()}-${process.pid}`;
    private readonly redisKey = `workers:capabilities:${this.instanceId}`;
    private redis: Redis | null = null;
    private heartbeatTimer: NodeJS.Timeout | null = null;

    constructor(private readonly configService: ConfigService) { }

    onModuleInit() {
        this.initRedis();

        const checks: BinaryCheckConfig[] = [
            {
                name: 'qpdf',
                candidates: ['qpdf'],
                requiredFor: 'PROTECT_PDF (protecao por senha)',
            },
            {
                name: 'ghostscript',
                candidates: ['gs', 'gswin64c', 'gswin32c'],
                requiredFor: 'PDF_COMPRESS forte (compressao com Ghostscript)',
            },
        ];

        const results: BinaryCheckResult[] = [];
        for (const check of checks) {
            results.push(this.checkBinary(check));
        }

        this.publishCapabilities(results);
        this.heartbeatTimer = setInterval(() => this.publishCapabilities(results), 30000);
    }

    async onModuleDestroy() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
        }

        if (this.redis) {
            await this.redis.quit().catch(() => undefined);
        }
    }

    private initRedis() {
        const redisConfig = {
            host: this.configService.get('REDIS_HOST', 'localhost'),
            port: parseInt(this.configService.get('REDIS_PORT', '6379'), 10),
            password: this.configService.get('REDIS_PASSWORD'),
            maxRetriesPerRequest: 2,
        };

        this.redis = new Redis(redisConfig);
        this.redis.on('error', (error) => {
            this.logger.warn(`Redis indisponivel para heartbeat de capabilities: ${error?.message || error}`);
        });
    }

    private checkBinary(config: BinaryCheckConfig): BinaryCheckResult {
        for (const candidate of config.candidates) {
            const result = spawnSync(candidate, ['--version'], {
                stdio: 'pipe',
                encoding: 'utf8',
            });

            if (result.status === 0) {
                const version = (result.stdout || '').trim().split('\n')[0] || 'version unknown';
                this.logger.log(`[OK] ${config.name} detectado (${candidate}) - ${version}`);
                return {
                    name: config.name,
                    available: true,
                    candidate,
                    version,
                    requiredFor: config.requiredFor,
                };
            }
        }

        this.logger.warn(
            `[MISSING] ${config.name} nao encontrado. Funcionalidade impactada: ${config.requiredFor}.` +
            ` Instale um dos comandos: ${config.candidates.join(', ')}.`,
        );

        return {
            name: config.name,
            available: false,
            requiredFor: config.requiredFor,
        };
    }

    private async publishCapabilities(results: BinaryCheckResult[]) {
        if (!this.redis) return;

        const payload = {
            instanceId: this.instanceId,
            hostname: os.hostname(),
            pid: process.pid,
            checkedAt: new Date().toISOString(),
            capabilities: results,
        };

        try {
            await this.redis.set(this.redisKey, JSON.stringify(payload), 'EX', 120);
        } catch (error: any) {
            this.logger.warn(`Falha ao publicar capabilities no Redis: ${error?.message || error}`);
        }
    }
}
