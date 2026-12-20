> 🇧🇷 [Leia a versão em Português](README.pt-BR.md)

# Payment Reconciliation Engine

A NestJS + TypeScript + MySQL 8.4 + Docker service built to ingest signed payment webhooks, enforce idempotency, record ledger entries, and detect amount discrepancies inside a single database transaction.

## What this project solves
In payment systems, simply receiving a "payment approved" message is not enough. If a notification is forged, arrives twice due to network retries, or reports a different amount than expected, your financial records break. This service acts as an **automated verifier** that validates every incoming webhook before persisting anything to the database.

## Key security & engineering decisions
- **Authenticity (HMAC-SHA256):** Every webhook signature is verified using constant-time comparison (`timingSafeEqual`) against the raw request body (`rawBody`). Missing or invalid signatures are rejected with `401 Unauthorized` to prevent spoofed payment notifications.
- **Idempotency (no duplicate charges):** `webhook_events.event_id` has a unique index in MySQL. If the same event is delivered more than once, the duplicate is blocked with `409 Conflict` instead of double-recording the payment.
- **Transactional consistency (ACID):** Persisting the webhook event, recording double-entry-style ledger entries (`credit`/`debit`), and creating the reconciliation record (`matched` vs `discrepancy`) all run inside a single MySQL transaction (`DataSource.transaction`). Either everything commits, or nothing does.
- **Discrepancy detection:** Compares the received `amount` against `expectedAmount` and flags mismatches automatically with the reason for auditing.
- **Secrets management:** Sensitive keys and database credentials are loaded via environment variables (`.env`, excluded from Git). Only `.env.example` is committed.
- **Audit query endpoint:** `GET /webhooks/reconciliation?status=discrepancy` lets you filter reconciliation records by status.
- **Automated tests & CI:** Unit test suite with **Vitest** covering invalid signatures, duplicate blocking, and discrepancy detection, automatically executed with build verification via **GitHub Actions** on every push to `main`.

## Quick Start
1. Start MySQL 8.4 with Docker:
   ```bash
   cp .env.example .env
   docker compose up -d
