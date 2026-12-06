# Vehicle Inventory

Full-stack monorepo with a TypeScript GraphQL backend and a React frontend.

## Projects

- [Backend](./vehicle-inventory-backend/README.md) — GraphQL API and NHTSA ingestion.
- [Frontend](./vehicle-inventory-frontend/README.md) — car inventory challenge UI and NHTSA makes directory.

## Run locally

Requires Node.js 20 or newer.

Start the backend in one terminal:

```powershell
cd vehicle-inventory-backend
npm ci
npm run dev
```

Start the frontend in another:

```powershell
cd vehicle-inventory-frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. The car-inventory page uses a local MSW mock and
does not require the backend. The NHTSA directory is available at `/makes` and
uses the backend at `http://localhost:4000/graphql`.

To populate the backend's NHTSA dataset, run `npm run ingest` from
`vehicle-inventory-backend`. After ingestion completes, restart the backend so
it reloads the database snapshot.

## Checks

```powershell
cd vehicle-inventory-backend
npm test
npm run typecheck

cd ..\vehicle-inventory-frontend
npm test
npm run typecheck
npm run build
```
