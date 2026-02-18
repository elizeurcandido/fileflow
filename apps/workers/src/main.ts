import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    await app.init();

    console.log('🔨 FileFlow Workers started successfully!');
    console.log('📦 Processing queues:');
    console.log('   - pdf-processing (PDF operations)');
    console.log('   - document-conversion (Document conversions)');
    console.log('   - pdf-ocr (OCR processing)');
    console.log('   - cleanup (File cleanup)');
    console.log('✅ Workers are ready to process jobs');
}

bootstrap().catch((error) => {
    console.error('❌ Failed to start workers:', error);
    process.exit(1);
});
