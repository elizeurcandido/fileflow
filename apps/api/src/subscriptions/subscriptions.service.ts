import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SubscriptionsService {
    constructor(private readonly prisma: PrismaService) { }

    async getCurrentSubscription(teamId: string) {
        return this.prisma.subscription.findUnique({
            where: { teamId },
            include: { plan: true },
        });
    }

    async listActivePlans() {
        return this.prisma.plan.findMany({
            where: { isActive: true },
            orderBy: { price: 'asc' },
        });
    }
}
