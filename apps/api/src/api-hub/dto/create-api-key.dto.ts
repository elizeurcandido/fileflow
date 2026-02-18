import { IsString, IsOptional, IsNumber, Min, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApiKeyDto {
    @ApiProperty({ description: 'Nome da API key', example: 'Production API Key' })
    @IsString()
    name: string;

    @ApiPropertyOptional({ description: 'Limite de requisições por minuto', example: 60 })
    @IsOptional()
    @IsNumber()
    @Min(1)
    rateLimitPerMinute?: number;

    @ApiPropertyOptional({ description: 'Limite de requisições por dia', example: 1000 })
    @IsOptional()
    @IsNumber()
    @Min(1)
    rateLimitPerDay?: number;

    @ApiPropertyOptional({ description: 'Se é uma key de teste', default: false })
    @IsOptional()
    @IsBoolean()
    isTest?: boolean;
}
