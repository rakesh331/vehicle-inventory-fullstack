# Car Inventory Frontend

React and TypeScript frontend for the Bimm car-inventory challenge. The main
inventory uses Apollo Client and a browser-side MSW GraphQL mock, so no backend
service is needed to run the challenge UI.

## Run locally

```sh
npm install
npm run dev
```

Open `http://localhost:3000`.

The MSW service worker is checked in under `public/` and intercepts the car
inventory GraphQL operations in development. The mock dataset resets on page
reload.

## Routes

- `/` — car inventory: model search, sorting, responsive images, and create-car
  form.
- `/makes` — NHTSA vehicle-make directory. This separate page uses the sibling
  backend at `http://localhost:4000/graphql`.

Set `VITE_CARS_GRAPHQL_URL` to use another car GraphQL endpoint instead of the
default `/graphql`. Set `VITE_GRAPHQL_URL` to change the NHTSA endpoint.

## Validation

```sh
npm test
npm run test:watch
npm run typecheck
npm run build
```
