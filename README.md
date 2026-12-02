# NetControl WiFi

## Phase status

**Phase 1 — Architecture and project initialization.** The workspace contains an existing React/Vite client and an initialized Express/TypeScript API with a health check. The design handoff is in `client/DESIGN-HANDOFF.md`; API architecture and boundaries are in `server/ARCHITECTURE.md`.

The customer portal and admin interfaces are intentionally not implemented yet. They belong to later approved phases.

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

The client remains the original Vite starter until the UI phase is approved.
