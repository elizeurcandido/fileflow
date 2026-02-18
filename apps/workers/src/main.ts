import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { AppModule } from './app.module';

function validateWorkerEnv(): void {
    const logger = new Logger('WorkersEnvValidation');
    const isProduction = process.env.NODE_ENV === 'production';
    const errors: string[] = [];

    if (isProduction && !process.env.SECRETS_PROVIDER) {
        errors.push('SECRETS_PROVIDER is required in production (example: aws-secrets-manager, hashicorp-vault)');
    }

    if (isProduction && process.env.SECRETS_PROVIDER === 'dotenv') {
        errors.push('SECRETS_PROVIDER=dotenv is not allowed in production');
    }

    const rootEnvPath = resolve(process.cwd(), '.env');
    const workersEnvPath = resolve(process.cwd(), 'apps/workers/.env');
    const allowDotenvInProd = process.env.ALLOW_DOTENV_IN_PRODUCTION === 'true';
    if (isProduction && !allowDotenvInProd && (existsSync(rootEnvPath) || existsSync(workersEnvPath))) {
        errors.push('Detected local .env file in production path. Use a managed secret provider instead.');
    }

    if (errors.length > 0) {
        errors.forEach((error) => logger.error(`  - ${error}`));
        throw new Error('Worker environment validation failed. Cannot start workers.');
    }

    logger.log('Worker environment validation passed');
}

async function bootstrap() {
    validateWorkerEnv();
    const app = await NestFactory.create(AppModule);

    await app.init();

    console.log('FileFlow Workers started successfully');
    console.log('Processing queues:');
    console.log('   - pdf-processing (PDF operations)');
    console.log('   - document-conversion (Document conversions)');
    console.log('   - pdf-ocr (OCR processing)');
    console.log('   - cleanup (File cleanup)');
    console.log('Workers are ready to process jobs');
}

bootstrap().catch((error) => {
    console.error('Failed to start workers:', error);
    process.exit(1);
});
