import { IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateRateLimitsDto {
    @ApiProperty({ description: 'Novo limite por minuto', example: 120 })
    @IsNumber()
    @Min(1)
    rateLimitPerMinute: number;

    @ApiProperty({ description: 'Novo limite por dia', example: 5000 })
    @IsNumber()
    @Min(1)
    rateLimitPerDay: number;
}
