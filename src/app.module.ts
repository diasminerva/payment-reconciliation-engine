import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { WebhookEvent } from './webhooks/entities/webhook-event.entity.js';
import { LedgerEntry } from './reconciliation/entities/ledger-entry.entity.js';
import { ReconciliationRecord } from './reconciliation/entities/reconciliation-record.entity.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('DB_HOST', '127.0.0.1');
        const port = config.get<string>('DB_PORT', '3306');
        const db = config.get<string>('DB_NAME', 'reconciliation_db');
        const user = config.get<string>('DB_USER', 'app_user');
        const pass = config.get<string>('DB_PASSWORD', 'app_password');

        return {
          type: 'mysql',
          url: `mysql://${user}:${pass}@${host}:${port}/${db}?allowPublicKeyRetrieval=true`,
          entities: [WebhookEvent, LedgerEntry, ReconciliationRecord],
          synchronize: true,
        };
      },
    }),
    WebhooksModule,
  ],
})
export class AppModule {}
