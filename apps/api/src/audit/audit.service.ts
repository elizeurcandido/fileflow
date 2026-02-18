import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
    constructor(private readonly prisma: PrismaService) {}

    async log(data: {
        teamId: string;
        userId: string | null;
        action: string;
        resource: string;
        resourceId: string;
        metadata?: any;
    }): Promise<void> {
        console.log(`ðŸ“ [AUDIT] ${data.action} on ${data.resource}:${data.resourceId} by user ${data.userId}`);
        // Implementar depois
    }
}

