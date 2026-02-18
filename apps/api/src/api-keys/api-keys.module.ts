import { Module } from '@nestjs/common';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { ApiHubModule } from '../api-hub/api-hub.module';

@Module({
    imports: [ApiHubModule],
    controllers: [ApiKeysController],
    providers: [ApiKeysService],
})
export class ApiKeysModule { }
