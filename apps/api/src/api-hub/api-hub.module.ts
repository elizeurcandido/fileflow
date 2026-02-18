import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ApiKeysService } from './api-keys.service';
import { ApiLoggingService } from './api-logging.service';
import { WebhooksService } from './webhooks.service';
import { ApiHubController } from './api-hub.controller';
import { PublicApiController } from './public-api.controller';
import { FilesModule } from '../files/files.module';
import { JobsModule } from '../jobs/jobs.module';

@Module({
    imports: [
        ScheduleModule.forRoot(),
        FilesModule,
        JobsModule,
    ],
    controllers: [ApiHubController, PublicApiController],
    providers: [ApiKeysService, ApiLoggingService, WebhooksService],
    exports: [ApiKeysService, ApiLoggingService, WebhooksService],
})
export class ApiHubModule { }
