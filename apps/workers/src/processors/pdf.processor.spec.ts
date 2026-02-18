import { Test, TestingModule } from '@nestjs/testing';
import { PdfProcessor } from './pdf.processor';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';

describe('PdfProcessor', () => {
    let processor: PdfProcessor;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PdfProcessor,
                {
                    provide: S3Service,
                    useValue: {
                        downloadFile: jest.fn(),
                        uploadFile: jest.fn(),
                    },
                },
                {
                    provide: PrismaService,
                    useValue: {
                        file: {
                            findMany: jest.fn(),
                            findUnique: jest.fn(),
                            create: jest.fn(),
                        },
                        job: {
                            update: jest.fn(),
                        },
                    },
                },
            ],
        }).compile();

        processor = module.get<PdfProcessor>(PdfProcessor);
    });

    it('should be defined', () => {
        expect(processor).toBeDefined();
    });
});
