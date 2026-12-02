# NetControl WiFi

## Phase status

**Phase 1 — Architecture and project initialization.** The workspace contains an existing React/Vite client and an initialized Express/TypeScript API with a health check. Design handoff material is in `docs/design/phase-1-visual-spec.md`; architecture and boundaries are in `docs/architecture/phase-1.md`.

The customer portal and admin interfaces are intentionally not implemented yet. They belong to later approved phases.

## Workspace layout

```text
client/                      React + TypeScript + Vite
server/                      Node.js + Express + TypeScript API
docs/architecture/           Architecture decisions
docs/design/                 Brand and screen wireframes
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
