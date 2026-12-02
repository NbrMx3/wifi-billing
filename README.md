# NetControl WiFi

## Phase status

**Phase 2 — Customer captive portal.** The React/Vite client presents all nine packages with Kenyan phone validation and an explicitly simulated M-Pesa checkout. The Express API uses Prisma with Neon for the package catalog. Design handoff: `client/DESIGN-HANDOFF.md`; API architecture: `server/ARCHITECTURE.md`.

The checkout is a UI prototype only: it does not contact Safaricom, verify payments, activate access, or create subscriptions. Admin pages and real payment/network integrations are later phases.

## Workspace layout

```text
client/                      React + TypeScript + Vite and design handoff
server/                      Node.js + Express + TypeScript API and architecture
```

## Run locally

In `server/`, copy `.env.example` to `.env` and set a rotated pooled `DATABASE_URL` plus a direct (unpooled) `DIRECT_URL` from Neon. Then:

```sh
npm install
npm run db:migrate:dev
npm run db:seed
npm run dev
```

The API health checks are `http://localhost:4000/api/health` and `http://localhost:4000/api/health/db`; active packages are returned by `/api/packages`.

In `client/`:

```sh
npm install
npm run dev
```

The client runs the customer captive portal.
