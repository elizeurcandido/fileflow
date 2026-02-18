import { Injectable } from '@nestjs/common';
import { ApiKey } from '@prisma/client';
import { ApiKeysService as HubApiKeysService } from '../api-hub/api-keys.service';
import { CreateApiKeyDto } from '../api-hub/dto/create-api-key.dto';

@Injectable()
export class ApiKeysService {
    constructor(private readonly hubApiKeysService: HubApiKeysService) { }

    createApiKey(teamId: string, userId: string, dto: CreateApiKeyDto) {
        return this.hubApiKeysService.createApiKey(teamId, userId, dto);
    }

    listApiKeys(teamId: string) {
        return this.hubApiKeysService.listApiKeys(teamId);
    }

    revokeApiKey(apiKeyId: string, teamId: string): Promise<void> {
        return this.hubApiKeysService.revokeApiKey(apiKeyId, teamId);
    }

    getRateLimitStatus(apiKeyId: string): Promise<{
        minuteRemaining: number;
        dayRemaining: number;
        minuteLimit: number;
        dayLimit: number;
        resetAt: Date;
    }> {
        return this.hubApiKeysService.getRateLimitStatus(apiKeyId);
    }

    validateApiKey(keyString: string): Promise<ApiKey | null> {
        return this.hubApiKeysService.validateApiKey(keyString);
    }
}
