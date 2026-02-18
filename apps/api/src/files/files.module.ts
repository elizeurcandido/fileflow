import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';

@Module({
    imports: [
        PrismaModule,
        CommonModule,
        BullModule.registerQueue(
            { name: 'pdf-processing' },
            { name: 'pdf-ocr' },
        ),
    ],
    controllers: [FilesController],
    providers: [FilesService],
    exports: [FilesService],
})
export class FilesModule { }
