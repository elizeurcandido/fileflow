import { IsString, IsArray, IsOptional, IsUrl, ArrayMinSize } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWebhookDto {
    @ApiProperty({ description: 'URL do webhook', example: 'https://example.com/webhook' })
    @IsUrl()
    url: string;

    @ApiProperty({
        description: 'Eventos a serem notificados',
        example: ['file.processed', 'job.completed'],
        type: [String],
    })
    @IsArray()
    @ArrayMinSize(1)
    @IsString({ each: true })
    events: string[];

    @ApiPropertyOptional({ description: 'Descrição do webhook', example: 'Integração com sistema X' })
    @IsOptional()
    @IsString()
    description?: string;
}
