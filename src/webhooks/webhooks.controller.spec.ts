import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';

describe('WebhooksController', () => {
  it('should be defined', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WebhooksController],
      providers: [
        {
          provide: WebhooksService,
          useValue: {
            handleEvent: vi.fn(),
            listReconciliations: vi.fn(),
          },
        },
      ],
    }).compile();

    const controller = moduleRef.get(WebhooksController);
    expect(controller).toBeDefined();
  });
});
