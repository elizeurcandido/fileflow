import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Post,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiKeysService } from './api-keys.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TeamId } from '../common/decorators/team.decorator';
import { CurrentUserId } from '../common/decorators/current-user.decorator';
import { CreateApiKeyDto } from '../api-hub/dto/create-api-key.dto';

@ApiTags('API Keys')
@Controller('api-keys')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ApiKeysController {
    constructor(private apiKeysService: ApiKeysService) { }

    @Get()
    @ApiOperation({ summary: 'Listar API keys do time' })
    async listApiKeys(@TeamId() teamId: string) {
        const keys = await this.apiKeysService.listApiKeys(teamId);
        return { success: true, data: keys };
    }

    @Post()
    @ApiOperation({ summary: 'Criar API key' })
    async createApiKey(
        @TeamId() teamId: string,
        @CurrentUserId() userId: string,
        @Body() dto: CreateApiKeyDto,
    ) {
        const result = await this.apiKeysService.createApiKey(teamId, userId, dto);
        return {
            success: true,
            data: {
                apiKey: result.apiKey,
                temporaryFullKey: result.keyString,
            },
        };
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Revogar API key' })
    async revokeApiKey(
        @TeamId() teamId: string,
        @Param('id') apiKeyId: string,
    ) {
        await this.apiKeysService.revokeApiKey(apiKeyId, teamId);
        return { success: true };
    }

    @Get(':id/rate-limit')
    @ApiOperation({ summary: 'Status do rate limit da API key' })
    async getRateLimitStatus(@Param('id') apiKeyId: string) {
        const status = await this.apiKeysService.getRateLimitStatus(apiKeyId);
        return { success: true, data: status };
    }
}
