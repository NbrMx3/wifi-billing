# NetControl WiFi — Phase 1 Architecture

## Application shape

The project is a small monorepo with a separately built browser client and HTTP API:

```text
wifi-billing/
├── client/                 React + TypeScript + Vite and design handoff
├── server/                 Node.js + Express + TypeScript API
├── .gitignore
└── README.md               Workspace layout and phase status
```

The client owns presentation, accessible forms, and customer/admin navigation. The API will own authentication, validation, persistence, payment verification, subscription validity, and integration orchestration. The browser must never be treated as proof of payment or source of subscription validity.

## Planned backend boundaries

```text
Browser client
    │ HTTPS / JSON
    ▼
Express API ── Authentication / authorization
    ├────────── Customer, package, and subscription services
    ├────────── Daraja STK Push adapter (sandbox by default)
    ├────────── Router adapter (mock first; RouterOS later)
    ├────────── Notification adapter (mock first)
    └────────── Neon PostgreSQL via Prisma + Neon adapter
                    │
                 Redis/BullMQ (later: expiry and notification jobs)
```

Daraja callbacks are matched to the stored checkout, amount, and phone, then verified with the STK Query API before a subscription is created. Payment and subscription writes are idempotent. Secrets and router credentials stay on the server. Router activation is not yet integrated, so a paid subscription does not configure a MikroTik router.

## Phase 1 initialization

- Keep the existing Vite/React/TypeScript client in `client/`.
- Initialize the API independently in `server/`, with its own scripts, strict TypeScript configuration, and health endpoint.
- Use an API prefix (`/api`) from the beginning.
- Keep the client design handoff in `client/DESIGN-HANDOFF.md` and API architecture here.
- Prisma connects to Neon using `DATABASE_URL` at runtime and `DIRECT_URL` for migrations.
- The database stores packages, payment attempts, subscriptions, support conversations, and system events.
- Keep database credentials in local ignored `.env` files or the Render environment; never commit them.

## Local development

Copy `server/.env.example` to `server/.env`, rotate any credentials previously shared in chat, and configure the pooled `DATABASE_URL`, direct `DIRECT_URL`, Daraja sandbox credentials, admin credentials, and allowed `CLIENT_ORIGIN`. Then, from `server/`, run `npm install`, `npm run db:migrate:dev`, `npm run db:seed`, and `npm run dev`.

The API health endpoints are `http://localhost:4000/api/health` and `http://localhost:4000/api/health/db`; active packages are available from `/api/packages`. Set `VITE_API_URL` in the Vercel project to the deployed Render API origin. The public Daraja callback URL must be configured as `MPESA_CALLBACK_URL`. Run the client from `client/` using `npm run dev`. Each application has independent dependencies and build commands.
