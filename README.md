# NetControl WiFi

## Phase status

**Phase 2 — Customer captive portal.** The React/Vite client now presents the NetControl WiFi portal with all nine packages, Kenyan phone validation, and an explicitly simulated M-Pesa checkout. The Express/TypeScript API remains an initialization scaffold with a health check. Design handoff: `client/DESIGN-HANDOFF.md`; API architecture: `server/ARCHITECTURE.md`.

The checkout is a UI prototype only: it does not contact Safaricom, verify payments, activate access, or create subscriptions. Admin pages and real payment/network integrations are later phases.

## Workspace layout

```text
client/                      React + TypeScript + Vite and design handoff
server/                      Node.js + Express + TypeScript API and architecture
```

## Run locally

In `server/`:

```sh
npm install
npm run dev
```

The API health check is `http://localhost:4000/api/health`.

In `client/`:

```sh
npm install
npm run dev
```

The client runs the customer captive portal.
