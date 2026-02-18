import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { HistoryService } from './history.service';
import { HistoryController } from './history.controller';
import { HistoryCleanupService } from './history-cleanup.service';
import { FilesModule } from '../files/files.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../email/email.module';

@Module({
    imports: [
        PrismaModule,
        ScheduleModule.forRoot(),
        FilesModule,
        EmailModule,
    ],
    controllers: [HistoryController],
    providers: [HistoryService, HistoryCleanupService],
    exports: [HistoryService],
})
export class HistoryModule { }
