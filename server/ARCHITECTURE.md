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
    ├────────── Payment provider adapter (demo first; Daraja later)
    ├────────── Router adapter (mock first; RouterOS later)
    ├────────── Notification adapter (mock first)
    └────────── Neon PostgreSQL via Prisma + Neon adapter
                    │
                 Redis/BullMQ (later: expiry and notification jobs)
```

Payment callbacks must be verified server-side and processed idempotently before a subscription or router access is activated. Payment, router, and notification integrations stay behind replaceable adapters. Secrets and router credentials stay on the server. Customer and subscription persistence, background jobs, real Daraja, and live RouterOS access are future phases.

## Phase 1 initialization

- Keep the existing Vite/React/TypeScript client in `client/`.
- Initialize the API independently in `server/`, with its own scripts, strict TypeScript configuration, and health endpoint.
- Use an API prefix (`/api`) from the beginning.
- Keep the client design handoff in `client/DESIGN-HANDOFF.md` and API architecture here.
- Prisma connects to Neon using `DATABASE_URL` at runtime and `DIRECT_URL` for migrations.
- The database currently stores the seeded internet package catalog. Payment and router operations remain unimplemented.
- Keep database credentials in local ignored `.env` files or the Render environment; never commit them.

## Local development

Copy `server/.env.example` to `server/.env` and add a rotated pooled `DATABASE_URL` plus an unpooled `DIRECT_URL` from Neon. Then, from `server/`, run `npm install`, `npm run db:migrate:dev`, `npm run db:seed`, and `npm run dev`.

The API health endpoints are `http://localhost:4000/api/health` and `http://localhost:4000/api/health/db`; active packages are available from `/api/packages`. Run the client from `client/` using `npm run dev`. Each application has independent dependencies and build commands.
