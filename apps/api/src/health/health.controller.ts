import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RedisService } from '../common/services/redis.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
    constructor(private readonly redisService: RedisService) { }

    @Get()
    @ApiOperation({ summary: 'Health check da API' })
    getHealth() {
        return {
            status: 'ok',
            service: 'api',
            timestamp: new Date().toISOString(),
        };
    }

    @Get('workers-capabilities')
    @ApiOperation({ summary: 'Capabilities dos workers (qpdf/ghostscript) publicadas via Redis' })
    async getWorkersCapabilities() {
        const keys = await this.redisService.keys('workers:capabilities:*');
        const instances: any[] = [];

        for (const key of keys) {
            const raw = await this.redisService.get(key);
            if (!raw) continue;

            try {
                instances.push(JSON.parse(raw));
            } catch {
                // Ignore payloads inválidos.
            }
        }

        const totalInstances = instances.length;
        const qpdfAvailable = instances.filter((instance) =>
            instance?.capabilities?.some((cap) => cap?.name === 'qpdf' && cap?.available === true),
        ).length;
        const ghostscriptAvailable = instances.filter((instance) =>
            instance?.capabilities?.some((cap) => cap?.name === 'ghostscript' && cap?.available === true),
        ).length;

        return {
            status: 'ok',
            workers: {
                instances: totalInstances,
                qpdfAvailableInstances: qpdfAvailable,
                ghostscriptAvailableInstances: ghostscriptAvailable,
            },
            details: instances,
            timestamp: new Date().toISOString(),
        };
    }
}

