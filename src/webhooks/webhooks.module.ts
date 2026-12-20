import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebhookEvent } from './entities/webhook-event.entity.js';
import { ReconciliationRecord } from '../reconciliation/entities/reconciliation-record.entity.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([WebhookEvent, ReconciliationRecord])],
  controllers: [WebhooksController],
  providers: [WebhooksService],
})
export class WebhooksModule {}
