> 🇺🇸 [Read the English version](README.md)

# Payment Reconciliation Engine

Motor de recebimento e conciliação de webhooks de pagamento feito com **NestJS, TypeScript, MySQL 8.4, Docker e Vitest**.

## O que este projeto resolve (em resumo)
Em sistemas de pagamento, não basta receber um aviso de "pago". Se um aviso for falsificado, chegar repetido ou vier com valor diferente do esperado, o caixa fica errado. Este serviço atua como um **conferente automático** que valida cada evento antes de registrar no banco.

## Principais decisões e segurança
- **Autenticidade (HMAC-SHA256):** cada webhook é validado com uma assinatura criptográfica usando comparação em tempo constante (`timingSafeEqual`) sobre o corpo bruto da requisição. Se a assinatura for inválida ou estiver ausente, a API retorna `401 Unauthorized`.
- **Idempotência (sem duplicidade):** o `event_id` tem índice único no banco. Se o mesmo evento chegar duas vezes por oscilação de rede, ele é bloqueado com `409 Conflict` em vez de duplicar o lançamento.
- **Consistência transacional (ACID):** o registro do evento, o lançamento no ledger (`credit`/`debit`) e a conciliação (`matched` ou `discrepancy`) acontecem dentro de uma única transação no MySQL (`DataSource.transaction`). Ou grava tudo, ou não grava nada.
- **Detecção de divergência:** compara o valor recebido (`amount`) com o esperado (`expectedAmount`) e registra automaticamente o motivo quando há diferença.
- **Segredos fora do código:** chaves e credenciais ficam em variáveis de ambiente (`.env`, ignorado pelo Git), com apenas um `.env.example` versionado.
- **Consulta do histórico:** `GET /webhooks/reconciliation?status=discrepancy` para listar os registros de conciliação filtrando por status.
- **Testes e CI:** suíte unitária com **Vitest** cobrindo assinatura inválida, bloqueio de duplicidade e divergência de valor, rodando automaticamente via **GitHub Actions** a cada push.

## Como rodar localmente
1. Suba o MySQL 8.4 com Docker:
   ```bash
   cp .env.example .env
   docker compose up -d

   ```
2. Instale as dependências e inicie em modo de desenvolvimento:
   ```bash
   npm install
   npm run start:dev
   ```
3. Rode os testes e o build:
   ```bash
   npx vitest run
   npm run build
   ```
