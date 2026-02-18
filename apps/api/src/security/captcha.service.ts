import {
    Injectable,
    CanActivate,
    ExecutionContext,
    BadRequestException,
    UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import axios from 'axios';

@Injectable()
export class CaptchaService {
    private secretKey: string;
    private threshold = 0.5; // Score mÃ­nimo para passar
    private enabled: boolean;

    constructor() {
        this.secretKey = process.env.RECAPTCHA_SECRET_KEY || '';
        this.enabled = !!process.env.RECAPTCHA_SECRET_KEY;

        if (!this.enabled) {
            console.warn('âš ï¸  reCAPTCHA disabled (RECAPTCHA_SECRET_KEY nÃ£o configurado)');
        } else {
            console.log('ðŸ¤– reCAPTCHA service initialized (v3)');
        }
    }

    /**
     * Verificar token reCAPTCHA
     */
    async verify(
        token: string,
        action: string,
        remoteIp?: string,
    ): Promise<{
        success: boolean;
        score: number;
        action: string;
        challengeTs?: string;
        hostname?: string;
        errors?: string[];
    }> {
        if (!this.enabled) {
            // Se desabilitado, sempre passa
            return {
                success: true,
                score: 1.0,
                action,
            };
        }

        try {
            const response = await axios.post(
                'https://www.google.com/recaptcha/api/siteverify',
                null,
                {
                    params: {
                        secret: this.secretKey,
                        response: token,
                        remoteip: remoteIp,
                    },
                },
            );

            const {
                success,
                score,
                action: returnedAction,
                challenge_ts,
                hostname,
                'error-codes': errorCodes,
            } = response.data;

            // Verificar se aÃ§Ã£o corresponde
            if (success && returnedAction !== action) {
                return {
                    success: false,
                    score: 0,
                    action: returnedAction,
                    errors: ['Action mismatch'],
                };
            }

            // Verificar score
            if (success && score < this.threshold) {
                return {
                    success: false,
                    score,
                    action: returnedAction,
                    errors: [`Score too low: ${score} (threshold: ${this.threshold})`],
                };
            }

            return {
                success,
                score: score || 0,
                action: returnedAction,
                challengeTs: challenge_ts,
                hostname,
                errors: errorCodes,
            };
        } catch (error) {
            console.error('reCAPTCHA verification error:', error);
            return {
                success: false,
                score: 0,
                action,
                errors: ['Verification failed: ' + error.message],
            };
        }
    }

    /**
     * Verificar se captcha estÃ¡ habilitado
     */
    isEnabled(): boolean {
        return this.enabled;
    }

    /**
     * Atualizar threshold de score
     */
    setThreshold(threshold: number) {
        if (threshold < 0 || threshold > 1) {
            throw new Error('Threshold must be between 0 and 1');
        }
        this.threshold = threshold;
    }
}

/**
 * Guard para verificar captcha (apenas plano FREE)
 */
@Injectable()
export class CaptchaGuard implements CanActivate {
    constructor(
        private captchaService: CaptchaService,
        private readonly prisma: PrismaService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const teamId = request.tenant?.id;

        if (!teamId) {
            throw new UnauthorizedException('No team context');
        }

        // Verificar plano
        const subscription = await this.prisma.subscription.findUnique({
            where: { teamId },
            include: { plan: true },
        });

        if (!subscription) {
            throw new UnauthorizedException('No active subscription');
        }

        // Apenas FREE precisa de captcha
        if (subscription.plan.slug !== 'free') {
            return true; // PRO e BUSINESS passam direto
        }

        // Se captcha estiver desabilitado globalmente, permitir
        if (!this.captchaService.isEnabled()) {
            return true;
        }

        // Verificar token
        const captchaToken = request.headers['x-captcha-token'] || request.body?.captchaToken;

        if (!captchaToken) {
            throw new BadRequestException({
                message: 'Captcha token obrigatÃ³rio para plano FREE',
                code: 'CAPTCHA_REQUIRED',
            });
        }

        // Verificar captcha
        const result = await this.captchaService.verify(
            captchaToken,
            request.body?.captchaAction || 'upload',
            request.ip,
        );

        if (!result.success) {
            throw new BadRequestException({
                message: 'Falha na verificaÃ§Ã£o do captcha',
                code: 'CAPTCHA_FAILED',
                errors: result.errors,
                score: result.score,
            });
        }

        // Anexar score ao request para logging
        request.captchaScore = result.score;

        return true;
    }
}

