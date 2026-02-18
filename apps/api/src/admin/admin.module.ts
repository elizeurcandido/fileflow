import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminAnalyticsService } from './admin-analytics.service';

@Module({
    controllers: [AdminController],
    providers: [AdminAnalyticsService],
    exports: [AdminAnalyticsService],
})
export class AdminModule { }
