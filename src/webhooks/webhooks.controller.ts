import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { WebhooksService, type IncomingWebhookDto } from './webhooks.service.js';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('payments')
  @HttpCode(202)
  async receivePaymentWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Body() body: IncomingWebhookDto,
    @Headers('x-signature-256') signature?: string,
  ) {
    const rawBody = req.rawBody?.toString('utf8') ?? JSON.stringify(body);
    return this.webhooksService.handleEvent(rawBody, body, signature);
  }

  @Get('reconciliation')
  async getReconciliations(
    @Query('status') status?: 'matched' | 'discrepancy',
  ) {
    return this.webhooksService.listReconciliations(status);
  }
}
