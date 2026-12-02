# NetControl WiFi — Phase 1 Architecture

## Application shape

The project is a small monorepo with a separately built browser client and HTTP API:

```text
wifi-billing/
├── client/                 React + TypeScript + Vite
├── server/                 Node.js + Express + TypeScript
├── docs/
│   ├── architecture/       Architecture and phase notes
│   └── design/             Brand board, sitemap, and wireframes
└── README.md               Workspace-level setup and phase status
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
    └────────── PostgreSQL via Prisma
                    │
                 Redis/BullMQ (later: expiry and notification jobs)
```

Payment callbacks must be verified server-side and processed idempotently before a subscription or router access is activated. Payment, router, and notification integrations stay behind replaceable adapters. Secrets and router credentials stay on the server. Production persistence, background jobs, real Daraja, and live RouterOS access are future phases, not enabled by this scaffold.

## Phase 1 initialization

- Keep the existing Vite/React/TypeScript client in `client/`.
- Initialize the API independently in `server/`, with its own scripts, strict TypeScript configuration, and health endpoint.
- Use an API prefix (`/api`) from the beginning.
- Keep phase-specific architecture and design handoffs in `docs/`.
- Do not add business APIs, database models, payment logic, router commands, or production secrets in this phase.

## Local development

Run the API from `server/` using `npm run dev`. The default health endpoint is `http://localhost:4000/api/health`. Run the existing client from `client/` using `npm run dev`. Each application has independent dependencies and build commands.
