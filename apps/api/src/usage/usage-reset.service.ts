import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsageResetService {
    constructor(
        private prisma: PrismaService,
    ) { }

    /**
     * Reset diário de quotas - executa à meia-noite
     */
    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async resetDailyQuotas() {
        console.log('🔄 Resetando quotas diárias...');

        // Nota: Com a abordagem atual (query baseada em data),
        // não é necessário limpar nada - as queries filtram por data automaticamente

        // Falta implementar Redis se necessário
        // await this.redis.del('quota:*');

        console.log('✅ Quotas diárias resetadas com sucesso');
    }

    /**
     * Limpeza de eventos antigos - executa todo domingo às 3h
     */
    @Cron('0 3 * * 0')
    async cleanupOldEvents() {
        console.log('🧹 Limpando eventos antigos (>90 dias)...');

        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

        const result = await this.prisma.usageEvent.deleteMany({
            where: {
                timestamp: {
                    lt: ninetyDaysAgo,
                },
            },
        });

        console.log(`✅ ${result.count} eventos antigos deletados`);
    }
}
