import { createHmac } from 'node:crypto';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource, Repository } from 'typeorm';
import { WebhooksService, type IncomingWebhookDto } from './webhooks.service.js';
import type { WebhookEvent } from './entities/webhook-event.entity.js';
import type { ReconciliationRecord } from '../reconciliation/entities/reconciliation-record.entity.js';

describe('WebhooksService', () => {
  const secret = 'change_me_hmac_secret';
  let service: WebhooksService;
  let eventsRepo: { findOne: ReturnType<typeof vi.fn> };
  let reconciliationRepo: { find: ReturnType<typeof vi.fn> };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const configService = {
      get: vi.fn((key: string) =>
        key === 'WEBHOOK_SIGNING_SECRET' ? secret : undefined,
      ),
    } as unknown as ConfigService;

    eventsRepo = { findOne: vi.fn().mockResolvedValue(null) };
    reconciliationRepo = { find: vi.fn().mockResolvedValue([]) };

    const manager = {
      create: vi.fn((_entity, data) => data),
      save: vi.fn(async (data) => ({ id: 'uuid-1', ...data })),
    };

    dataSource = {
      transaction: vi.fn(async (cb) => cb(manager)),
    };

    service = new WebhooksService(
      configService,
      dataSource as unknown as DataSource,
      eventsRepo as unknown as Repository<WebhookEvent>,
      reconciliationRepo as unknown as Repository<ReconciliationRecord>,
    );
  });

  it('rejeita assinatura HMAC inválida com UnauthorizedException', async () => {
    const dto: IncomingWebhookDto = {
      eventId: 'evt_100',
      provider: 'stripe',
      eventType: 'payment_intent.succeeded',
      data: { amount: 5000, currency: 'usd' },
    };

    await expect(
      service.handleEvent(JSON.stringify(dto), dto, 'sha256=invalida'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('bloqueia evento duplicado com ConflictException', async () => {
    const rawBody = JSON.stringify({
      eventId: 'evt_001',
      provider: 'stripe',
      eventType: 'payment_intent.succeeded',
      data: { amount: 5000, currency: 'usd' },
    });
    const sig = createHmac('sha256', secret).update(rawBody).digest('hex');
    const dto = JSON.parse(rawBody) as IncomingWebhookDto;

    eventsRepo.findOne.mockResolvedValueOnce({ id: 'existing-id', eventId: 'evt_001' });

    await expect(
      service.handleEvent(rawBody, dto, `sha256=${sig}`),
    ).rejects.toThrow(ConflictException);
  });

  it('marca discrepância quando amount != expectedAmount', async () => {
    const rawBody = JSON.stringify({
      eventId: 'evt_002',
      provider: 'stripe',
      eventType: 'payment_intent.succeeded',
      data: { amount: 5000, expectedAmount: 4500, currency: 'usd' },
    });
    const sig = createHmac('sha256', secret).update(rawBody).digest('hex');
    const dto = JSON.parse(rawBody) as IncomingWebhookDto;

    const result = await service.handleEvent(rawBody, dto, `sha256=${sig}`);

    expect(result.reconciliation).toBe('discrepancy');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });
});
