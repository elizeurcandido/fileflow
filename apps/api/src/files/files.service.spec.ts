jest.mock('file-type', () => ({
    fileTypeFromBuffer: jest.fn(),
}), { virtual: true });

import { FilesService } from './files.service';

describe('FilesService', () => {
    const prisma = {
        file: {
            create: jest.fn(),
        },
        $executeRaw: jest.fn(),
    } as any;

    const pdfQueue = { add: jest.fn() } as any;
    const ocrQueue = { add: jest.fn() } as any;

    const s3Service = {
        uploadFile: jest.fn(),
    } as any;

    const configService = {
        get: jest.fn(),
    } as any;

    const uploadValidator = {
        validateFile: jest.fn(),
        checkDuplicate: jest.fn(),
    } as any;

    const malwareScanner = {
        scanBuffer: jest.fn(),
    } as any;

    let service: FilesService;

    beforeEach(() => {
        jest.clearAllMocks();
        service = new FilesService(
            prisma,
            pdfQueue,
            ocrQueue,
            s3Service,
            configService,
            uploadValidator,
            malwareScanner,
        );
    });

    it('uploadFile usa plano FREE quando subscription nao existe', async () => {
        const file = {
            originalname: 'doc.pdf',
            mimetype: 'application/pdf',
            size: 1024,
            buffer: Buffer.from('test'),
        } as Express.Multer.File;

        uploadValidator.validateFile.mockResolvedValue({ valid: true, hash: null });
        malwareScanner.scanBuffer.mockResolvedValue({
            isInfected: false,
            viruses: [],
            scanTime: 10,
        });
        s3Service.uploadFile.mockResolvedValue({ key: 'k1', url: 'https://example.test/k1' });
        configService.get.mockReturnValue('fileflow-files');
        prisma.file.create.mockResolvedValue({
            id: 'f1',
            originalName: 'doc.pdf',
            mimeType: 'application/pdf',
            size: 1024,
        });

        await service.uploadFile(file, 'team-1', 'user-1');

        expect(uploadValidator.validateFile).toHaveBeenCalledWith(file, 'free');
        expect(malwareScanner.scanBuffer).toHaveBeenCalledWith(file.buffer, file.originalname);
        expect(prisma.file.create).toHaveBeenCalledTimes(1);
    });

    it('uploadFile bloqueia arquivo infectado', async () => {
        const file = {
            originalname: 'doc.pdf',
            mimetype: 'application/pdf',
            size: 1024,
            buffer: Buffer.from('test'),
        } as Express.Multer.File;

        uploadValidator.validateFile.mockResolvedValue({ valid: true, hash: null });
        malwareScanner.scanBuffer.mockResolvedValue({
            isInfected: true,
            viruses: ['Eicar-Test-Signature'],
            scanTime: 10,
        });

        await expect(service.uploadFile(file, 'team-1', 'user-1')).rejects.toThrow(
            'Malware detected in uploaded file',
        );
        expect(s3Service.uploadFile).not.toHaveBeenCalled();
        expect(prisma.file.create).not.toHaveBeenCalled();
    });

    it('uploadFile bloqueia quando scanner esta indisponivel', async () => {
        const file = {
            originalname: 'doc.pdf',
            mimetype: 'application/pdf',
            size: 1024,
            buffer: Buffer.from('test'),
        } as Express.Multer.File;

        uploadValidator.validateFile.mockResolvedValue({ valid: true, hash: null });
        malwareScanner.scanBuffer.mockRejectedValue(new Error('scanner down'));

        await expect(service.uploadFile(file, 'team-1', 'user-1')).rejects.toThrow(
            'Malware scan unavailable, upload blocked for security',
        );
        expect(s3Service.uploadFile).not.toHaveBeenCalled();
        expect(prisma.file.create).not.toHaveBeenCalled();
    });
});
