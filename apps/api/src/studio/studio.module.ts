import { Module } from '@nestjs/common';
import { StudioController } from './studio.controller';
import { StudioService } from './studio.service';
import { TemplatesService } from './templates.service';
import { FilesModule } from '../files/files.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
    imports: [
        PrismaModule,
        FilesModule,
    ],
    controllers: [StudioController],
    providers: [StudioService, TemplatesService],
    exports: [StudioService, TemplatesService],
})
export class StudioModule { }
