# NetControl WiFi

## Phase status

**Phase 2 — Customer captive portal.** The React/Vite client presents all nine packages with Kenyan phone validation and an explicitly simulated M-Pesa checkout. The Express API uses Prisma with Neon for the package catalog. Design handoff: `client/DESIGN-HANDOFF.md`; API architecture: `server/ARCHITECTURE.md`.

M-Pesa STK Push is configured for Daraja sandbox by default. A payment remains pending until its callback is checked through STK Query; only then is a subscription created. Router access activation is not included. Admin and customer-support pages require the server-side environment variables documented in `server/.env.example`.

Verified payments can be printed as customer receipts. Admins can export the currently filtered payment ledger as CSV for reconciliation.

## Progressive web app

The client can be installed as a PWA over HTTPS or localhost; the interface offers installation when supported and reports offline status. Its app shell and fonts are cached for offline loading, while package, payment, and support API requests still require a network connection and are not cached.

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

## Deployment

- **Vercel:** set the project root to `client`, build with `npm ci && npm run build`, publish `dist`, and set `VITE_API_URL` to the public Render API origin (not the Vercel frontend URL).
- **Render:** set the service root to `server`, build with `npm ci && npm run build`, start with `npm start`, and use `/api/health` as the health check.
- Configure `DATABASE_URL` (pooled), `DIRECT_URL` (unpooled), `CLIENT_ORIGIN`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET`, and `ADMIN_TOTP_SECRET` on Render. The JWT secret must be at least 32 characters; the TOTP secret must be a unique Base32 value encoding at least 20 random bytes. Add that same secret to an authenticator app using manual key entry (time-based, SHA-1, 6 digits, 30 seconds; account label `NetControl WiFi Admin`). Keep `MPESA_ENV=sandbox` and `MPESA_LIVE_ENABLED=false` while testing; live mode requires explicitly setting `MPESA_LIVE_ENABLED=true` after approval and end-to-end verification. Configure the `MPESA_*` values from Daraja; point `MPESA_CALLBACK_URL` to `https://<render-host>/api/payments/mpesa/callback`.
- After the Render variables are set, apply the schema and starter packages once from the server environment with `npm run db:migrate` and `npm run db:seed`. Admin login throttling uses the migrated PostgreSQL table and stores only keyed hashes of client IPs; run migrations before deploying the new API code.

Never commit database, Daraja, or admin credentials. Rotate any credentials previously pasted into chat. Production Daraja transactions require Safaricom approval and production credentials.
