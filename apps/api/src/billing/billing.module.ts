import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BillingService } from './billing.service';
import { CreditsService } from './credits.service';
import { TrialService } from './trial.service';
import { SubscriptionGuardService } from './subscription-guard.service';
import { BillingController } from './billing.controller';
import { StripeWebhookController } from './stripe-webhook.controller';
import { BillingCheckoutController } from './billing-checkout.controller';
import { BillingInternalController } from './billing-internal.controller';
import { EmailModule } from '../email/email.module';
import { AuditModule } from '../audit/audit.module';

@Module({
    imports: [
        ScheduleModule.forRoot(),
        EmailModule,
        AuditModule,
    ],
    controllers: [BillingController, StripeWebhookController, BillingCheckoutController, BillingInternalController],
    providers: [
        BillingService,
        CreditsService,
        TrialService,
        SubscriptionGuardService,
    ],
    exports: [
        BillingService,
        CreditsService,
        TrialService,
        SubscriptionGuardService,
    ],
})
export class BillingModule { }
