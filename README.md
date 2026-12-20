# Webhook & Payment Reconciliation Engine

NestJS + TypeScript + MySQL 8.4 + Docker service for ingesting signed payment webhooks, enforcing idempotency, recording double-entry-style ledger entries, and detecting amount discrepancies inside a single database transaction.

## Features
- **HMAC-SHA256 verification** using constant-time comparison (`timingSafeEqual`) against `rawBody` (`401 Unauthorized` on invalid/missing signature).
- **Idempotency** backed by a unique index on `webhook_events.event_id` (`409 Conflict` on replay).
- **Transactional reconciliation** (`DataSource.transaction`) persisting `webhook_events`, `ledger_entries`, and `reconciliation_records` (`matched` vs `discrepancy`).
- **Query endpoint** (`GET /webhooks/reconciliation?status=discrepancy`).

## Quick Start
1. Start MySQL 8.4:
   ```bash
   cp .env.example .env
   docker compose up -d
