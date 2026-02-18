import { Module, Global } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { UploadValidatorService } from './upload-validator.service';
import { MalwareScannerService } from './malware-scanner.service';
import { EncryptionService } from './encryption.service';
import { SignedUrlService } from './signed-url.service';
import { AutoDeletionService } from './auto-deletion.service';
import { CaptchaService, CaptchaGuard } from './captcha.service';

@Global()
@Module({
    imports: [
        // Rate limiting configuração
        ThrottlerModule.forRoot([
            {
                name: 'short',
                ttl: 1000, // 1 segundo
                limit: 10, // 10 requests
            },
            {
                name: 'medium',
                ttl: 60000, // 1 minuto
                limit: 100, // 100 requests
            },
            {
                name: 'long',
                ttl: 3600000, // 1 hora
                limit: 1000, // 1000 requests
            },
        ]),
        // Cron jobs
        ScheduleModule.forRoot(),
    ],
    providers: [
        UploadValidatorService,
        MalwareScannerService,
        EncryptionService,
        SignedUrlService,
        AutoDeletionService,
        CaptchaService,
        CaptchaGuard,
    ],
    exports: [
        UploadValidatorService,
        MalwareScannerService,
        EncryptionService,
        SignedUrlService,
        AutoDeletionService,
        CaptchaService,
        CaptchaGuard,
        ThrottlerModule,
    ],
})
export class SecurityModule { }
