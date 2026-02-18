import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import { PdfProcessor } from './processors/pdf.processor';
import { DocumentProcessor } from './processors/document.processor';
import { CleanupProcessor } from './processors/cleanup.processor';
import { OcrProcessor } from './processors/ocr.processor';
import { ConversionProcessor } from './processors/conversion.processor';
import { PrismaService } from './services/prisma.service';
import { S3Service } from './services/s3.service';
import { WorkerScheduleService } from './services/worker-schedule.service';
import { SystemBinaryCheckService } from './services/system-binary-check.service';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: ['.env.local', '.env'],
        }),
        ScheduleModule.forRoot(),
        BullModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                redis: {
                    host: config.get('REDIS_HOST', 'localhost'),
                    port: parseInt(config.get('REDIS_PORT', '6379')),
                    password: config.get('REDIS_PASSWORD'),
                },
                defaultJobOptions: {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 2000
                    },
                    removeOnComplete: true,
                    removeOnFail: false
                }
            }),
        }),
        BullModule.registerQueue(
            { name: 'pdf-processing' },
            { name: 'document-conversion' },
            { name: 'cleanup' },
            { name: 'pdf-ocr' },
        ),
    ],
    providers: [
        PrismaService,
        S3Service,
        WorkerScheduleService,
        SystemBinaryCheckService,
        PdfProcessor,
        DocumentProcessor,
        CleanupProcessor,
        OcrProcessor,
        ConversionProcessor,
    ],
})
export class AppModule { }
