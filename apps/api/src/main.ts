import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { AppModule } from './app.module';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';

function isWeakSecret(value: string, minLength = 32): boolean {
    const normalized = value.trim().toLowerCase();
    const weakValues = [
        'changeme',
        'change-me',
        'change_me',
        'default',
        'secret',
        'password',
        '123456',
        'minioadmin',
        'fileflow123',
        'test',
    ];

    if (value.trim().length < minLength) {
        return true;
    }

    return weakValues.some((weak) => normalized.includes(weak));
}

function validateCriticalEnvVars() {
    const logger = new Logger('EnvValidation');
    const errors: string[] = [];
    const warnings: string[] = [];
    const isProduction = process.env.NODE_ENV === 'production';

    const encryptionKey = process.env.ENCRYPTION_KEY;
    if (!encryptionKey) {
        errors.push('ENCRYPTION_KEY is required but not defined');
    } else if (encryptionKey.length !== 64) {
        errors.push(`ENCRYPTION_KEY must be 64 characters (got ${encryptionKey.length})`);
    } else if (!/^[a-f0-9]{64}$/i.test(encryptionKey)) {
        errors.push('ENCRYPTION_KEY must be 64 hexadecimal characters');
    }

    if (!process.env.JWT_SECRET ||
        process.env.JWT_SECRET === 'your-super-secret-jwt-key-change-me-in-production') {
        errors.push('JWT_SECRET must be set to a secure value (not the default)');
    } else if (isWeakSecret(process.env.JWT_SECRET)) {
        errors.push('JWT_SECRET appears weak (minimum 32 chars and no placeholders/default fragments)');
    }

    if (!process.env.JWT_REFRESH_SECRET ||
        process.env.JWT_REFRESH_SECRET === 'your-super-secret-refresh-key-change-me-in-production') {
        errors.push('JWT_REFRESH_SECRET must be set to a secure value (not the default)');
    } else if (isWeakSecret(process.env.JWT_REFRESH_SECRET)) {
        errors.push('JWT_REFRESH_SECRET appears weak (minimum 32 chars and no placeholders/default fragments)');
    }

    if (!process.env.DATABASE_URL) {
        errors.push('DATABASE_URL is required but not defined');
    }

    if (isProduction && !process.env.SECRETS_PROVIDER) {
        errors.push('SECRETS_PROVIDER is required in production (example: aws-secrets-manager, hashicorp-vault)');
    } else if (!isProduction && !process.env.SECRETS_PROVIDER) {
        warnings.push('SECRETS_PROVIDER not set (development mode only).');
    }

    if (isProduction && process.env.SECRETS_PROVIDER === 'dotenv') {
        errors.push('SECRETS_PROVIDER=dotenv is not allowed in production');
    }

    const rootEnvPath = resolve(process.cwd(), '.env');
    const apiEnvPath = resolve(process.cwd(), 'apps/api/.env');
    const allowDotenvInProd = process.env.ALLOW_DOTENV_IN_PRODUCTION === 'true';
    if (isProduction && !allowDotenvInProd && (existsSync(rootEnvPath) || existsSync(apiEnvPath))) {
        errors.push('Detected local .env file in production path. Use a managed secret provider instead.');
    }

    if (process.env.REDIS_PASSWORD && isWeakSecret(process.env.REDIS_PASSWORD, 16)) {
        warnings.push('REDIS_PASSWORD appears weak; rotate for a strong random value.');
    }

    if (process.env.S3_SECRET_ACCESS_KEY && isWeakSecret(process.env.S3_SECRET_ACCESS_KEY, 20)) {
        warnings.push('S3_SECRET_ACCESS_KEY appears weak; rotate for a strong random value.');
    }

    if (!process.env.API_KEY_HASH_SECRET) {
        warnings.push('API_KEY_HASH_SECRET not set; API key hashing falls back to JWT secret.');
    }

    if (errors.length > 0) {
        logger.error('CRITICAL: Invalid security environment configuration:');
        errors.forEach(error => logger.error(`  - ${error}`));

        logger.error('To generate missing keys:');
        logger.error('  ENCRYPTION_KEY: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
        logger.error('  JWT_SECRET: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"');
        logger.error('  JWT_REFRESH_SECRET: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"');

        throw new Error('Environment validation failed. Cannot start application.');
    }

    warnings.forEach((warning) => logger.warn(`  - ${warning}`));
    logger.log('Environment validation passed');
}

function getAllowedCorsOrigins(): string[] {
    const fromEnv = (process.env.CORS_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    const fallbackOrigin = process.env.APP_URL || 'http://localhost:3000';
    const origins = fromEnv.length > 0 ? fromEnv : [fallbackOrigin];

    if (process.env.NODE_ENV !== 'production') {
        const localDevOrigins = ['http://localhost:3000', 'http://localhost:3002'];
        localDevOrigins.forEach((origin) => {
            if (!origins.includes(origin)) {
                origins.push(origin);
            }
        });
    }

    return Array.from(new Set(origins));
}

function enableBigIntJsonSerialization(): void {
    const bigintPrototype = BigInt.prototype as { toJSON?: () => number | string };

    if (typeof bigintPrototype.toJSON === 'function') {
        return;
    }

    Object.defineProperty(bigintPrototype, 'toJSON', {
        value: function toJSON(this: bigint) {
            return this <= BigInt(Number.MAX_SAFE_INTEGER)
                ? Number(this)
                : this.toString();
        },
        writable: true,
        configurable: true,
    });
}

async function bootstrap() {
    enableBigIntJsonSerialization();
    validateCriticalEnvVars();
    const isProduction = process.env.NODE_ENV === 'production';

    const app = await NestFactory.create(AppModule, { bufferLogs: true });
    const logger = new Logger('Bootstrap');

    app.setGlobalPrefix('api');

    const allowedOrigins = getAllowedCorsOrigins();
    app.enableCors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(new Error(`Origin not allowed by CORS: ${origin}`));
        },
        credentials: true,
    });

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    app.useGlobalInterceptors(new TransformResponseInterceptor());

    if (!isProduction) {
        const config = new DocumentBuilder()
            .setTitle('FileFlow API')
            .setDescription('Multi-tenant SaaS for PDF manipulation and automation')
            .setVersion('1.0')
            .addBearerAuth()
            .addApiKey({ type: 'apiKey', name: 'X-API-Key', in: 'header' }, 'api-key')
            .build();

        const document = SwaggerModule.createDocument(app, config);
        SwaggerModule.setup('api/docs', app, document);
    }

    const port = process.env.PORT || 3001;
    await app.listen(port);

    logger.log(`FileFlow API is running on: http://localhost:${port}/api`);
    if (!isProduction) {
        logger.log(`API documentation: http://localhost:${port}/api/docs`);
    }
    logger.log(`Allowed CORS origins: ${allowedOrigins.join(', ')}`);
}

bootstrap();
