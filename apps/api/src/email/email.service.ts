import { Injectable, Logger } from '@nestjs/common';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EmailService {
    private readonly logger = new Logger(EmailService.name);
    private readonly ses: SESClient;
    private readonly fromAddress: string;

    constructor(private prisma: PrismaService) {
        this.fromAddress = process.env.EMAIL_FROM || '';

        if (!this.fromAddress) {
            throw new Error('EMAIL_FROM is required to send emails');
        }

        const region = process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1';
        const accessKeyId = process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY;

        this.ses = new SESClient({
            region,
            endpoint: process.env.AWS_ENDPOINT || undefined,
            ...(accessKeyId && secretAccessKey
                ? {
                    credentials: {
                        accessKeyId,
                        secretAccessKey,
                    },
                }
                : {}),
        });
    }

    private async getRecipients(teamId: string, preferredEmail?: string): Promise<string[]> {
        const recipients = new Set<string>();

        if (preferredEmail) {
            recipients.add(preferredEmail.trim().toLowerCase());
        }

        const team = await this.prisma.team.findUnique({
            where: { id: teamId },
            include: {
                owner: { select: { email: true } },
                members: {
                    include: {
                        user: { select: { email: true } },
                    },
                },
            },
        });

        if (!team) {
            throw new Error(`Team not found: ${teamId}`);
        }

        recipients.add(team.owner.email.toLowerCase());
        for (const member of team.members) {
            if (member.user?.email) {
                recipients.add(member.user.email.toLowerCase());
            }
        }

        return Array.from(recipients).filter(Boolean);
    }

    private async sendEmail(
        teamId: string,
        subject: string,
        text: string,
        html: string,
        preferredEmail?: string,
    ): Promise<void> {
        const toAddresses = await this.getRecipients(teamId, preferredEmail);

        if (toAddresses.length === 0) {
            throw new Error(`No recipients found for team ${teamId}`);
        }

        await this.ses.send(new SendEmailCommand({
            Destination: { ToAddresses: toAddresses },
            Message: {
                Subject: { Data: subject, Charset: 'UTF-8' },
                Body: {
                    Text: { Data: text, Charset: 'UTF-8' },
                    Html: { Data: html, Charset: 'UTF-8' },
                },
            },
            Source: this.fromAddress,
        }));

        this.logger.log(`Email sent: subject="${subject}" recipients=${toAddresses.length} team=${teamId}`);
    }

    async sendAccountSuspendedEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Conta suspensa',
            'Sua conta foi suspensa. Entre em contato com o suporte para regularizar.',
            '<p>Sua conta foi suspensa. Entre em contato com o suporte para regularizar.</p>',
        );
    }

    async sendPaymentReminderEmail(
        teamId: string,
        daysOverdue: number,
        daysRemaining: number,
        amount: number,
    ): Promise<void> {
        return this.sendEmail(
            teamId,
            'Lembrete de pagamento pendente',
            `Pagamento pendente: valor ${amount}. Atraso: ${daysOverdue} dias. Prazo restante: ${daysRemaining} dias.`,
            `<p>Pagamento pendente: <strong>${amount}</strong>.</p><p>Atraso: ${daysOverdue} dias. Prazo restante: ${daysRemaining} dias.</p>`,
        );
    }

    async sendFilesExpiringEmail(teamId: string, count: string, days: number, preferredEmail?: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Arquivos expirando em breve',
            `${count} arquivo(s) expiram em ${days} dia(s). Faça o download antes da expiração.`,
            `<p><strong>${count}</strong> arquivo(s) expiram em <strong>${days}</strong> dia(s).</p><p>Faça o download antes da expiração.</p>`,
            preferredEmail,
        );
    }

    async sendAccountReactivatedEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Conta reativada',
            'Sua conta foi reativada com sucesso.',
            '<p>Sua conta foi reativada com sucesso.</p>',
        );
    }

    async sendTrialEndingEmail(teamId: string, daysRemaining: number): Promise<void> {
        return this.sendEmail(
            teamId,
            'Trial terminando',
            `Seu trial termina em ${daysRemaining} dia(s).`,
            `<p>Seu trial termina em <strong>${daysRemaining}</strong> dia(s).</p>`,
        );
    }

    async sendTrialEndedEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Trial encerrado',
            'Seu período de trial foi encerrado.',
            '<p>Seu período de trial foi encerrado.</p>',
        );
    }

    async sendTrialWelcomeEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Bem-vindo ao trial',
            'Seu trial foi ativado. Aproveite os recursos disponíveis.',
            '<p>Seu trial foi ativado. Aproveite os recursos disponíveis.</p>',
        );
    }

    async sendTrialConvertedEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Trial convertido',
            'Seu trial foi convertido para um plano pago.',
            '<p>Seu trial foi convertido para um plano pago.</p>',
        );
    }

    async sendTrialExpiringEmail(teamId: string, daysRemaining: number): Promise<void> {
        return this.sendEmail(
            teamId,
            'Trial expirando',
            `Seu trial expira em ${daysRemaining} dia(s).`,
            `<p>Seu trial expira em <strong>${daysRemaining}</strong> dia(s).</p>`,
        );
    }

    async sendPaymentConfirmedEmail(teamId: string, amount: number): Promise<void> {
        return this.sendEmail(
            teamId,
            'Pagamento confirmado',
            `Pagamento confirmado no valor de ${amount}.`,
            `<p>Pagamento confirmado no valor de <strong>${amount}</strong>.</p>`,
        );
    }

    async sendPaymentFailedEmail(teamId: string): Promise<void> {
        return this.sendEmail(
            teamId,
            'Falha no pagamento',
            'Houve uma falha no pagamento. Atualize seu metodo de pagamento.',
            '<p>Houve uma falha no pagamento. Atualize seu metodo de pagamento.</p>',
        );
    }

    async sendCreditsAddedEmail(teamId: string, credits: number): Promise<void> {
        return this.sendEmail(
            teamId,
            'Creditos adicionados',
            `${credits} creditos foram adicionados a sua conta.`,
            `<p><strong>${credits}</strong> creditos foram adicionados a sua conta.</p>`,
        );
    }
}
