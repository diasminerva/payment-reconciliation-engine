import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { WebhookEvent } from './entities/webhook-event.entity.js';
import { LedgerEntry } from '../reconciliation/entities/ledger-entry.entity.js';
import { ReconciliationRecord } from '../reconciliation/entities/reconciliation-record.entity.js';

export interface IncomingWebhookDto {
  eventId: string;
  provider: string;
  eventType: string;
  data: {
    amount?: number;
    expectedAmount?: number;
    currency?: string;
    [key: string]: unknown;
  };
}

@Injectable()
export class WebhooksService {
  constructor(
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(WebhookEvent)
    private readonly eventsRepo: Repository<WebhookEvent>,
    @InjectRepository(ReconciliationRecord)
    private readonly reconciliationRepo: Repository<ReconciliationRecord>,
  ) {}

  verifySignature(rawBody: string, signatureHeader?: string): void {
    const secret = this.configService.get<string>('WEBHOOK_SIGNING_SECRET');
    if (!secret || !signatureHeader) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const normalizedHeader = signatureHeader.replace(/^sha256=/, '');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const receivedBuf = Buffer.from(normalizedHeader, 'utf8');

    if (
      expectedBuf.length !== receivedBuf.length ||
      !timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
  }

  async handleEvent(rawBody: string, dto: IncomingWebhookDto, signature?: string) {
    this.verifySignature(rawBody, signature);

    const existing = await this.eventsRepo.findOne({
      where: { eventId: dto.eventId },
    });

    if (existing) {
      throw new ConflictException({
        message: 'Event already processed (idempotent replay)',
        eventId: dto.eventId,
      });
    }

    const amount = Number(dto.data?.amount ?? 0);
    const expectedAmount =
      dto.data?.expectedAmount !== undefined
        ? Number(dto.data.expectedAmount)
        : amount;
    const currency = String(dto.data?.currency ?? 'usd').toLowerCase();

    const reconciliationStatus: 'matched' | 'discrepancy' =
      amount === expectedAmount ? 'matched' : 'discrepancy';
    const reason =
      reconciliationStatus === 'matched'
        ? null
        : `Amount ${amount} != expected ${expectedAmount}`;

    const saved = await this.dataSource.transaction(async (manager) => {
      const eventRecord = manager.create(WebhookEvent, {
        eventId: dto.eventId,
        provider: dto.provider,
        eventType: dto.eventType,
        payload: dto.data,
        status: 'processed',
      });
      const persistedEvent = await manager.save(eventRecord);

      const ledgerEntry = manager.create(LedgerEntry, {
        eventId: dto.eventId,
        direction: dto.eventType.includes('refund') ? 'debit' : 'credit',
        amountCents: String(Math.round(amount)),
        currency,
      });
      await manager.save(ledgerEntry);

      const reconciliation = manager.create(ReconciliationRecord, {
        eventId: dto.eventId,
        status: reconciliationStatus,
        reason,
      });
      await manager.save(reconciliation);

      return persistedEvent;
    });

    return {
      status: 'accepted',
      id: saved.id,
      eventId: saved.eventId,
      reconciliation: reconciliationStatus,
    };
  }

  async listReconciliations(status?: 'matched' | 'discrepancy') {
    return this.reconciliationRepo.find({
      where: status ? { status } : {},
      order: { createdAt: 'DESC' },
    });
  }
}
