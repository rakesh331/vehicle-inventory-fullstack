# Notes

## What I completed

- Added the car inventory page with model search, make/model/year sorting, responsive images, and create-car validation.
- Added Apollo hooks for querying and creating cars, with the new car added to the active query cache.
- Added an MSW GraphQL mock with a small seeded dataset and Jest tests for the directory, form, list, images, and create flow.
- Kept the NHTSA directory available at `/makes`.

## What I left out, and why

- The mock data is in memory; created cars reset on page reload, matching the frontend-only scope.
- Did not add a detail route or year filter; these were optional extensions.
- Did not change the separate Demo starter or its mock API.

## Decisions and trade-offs

- The root route uses the challenge's car schema and a local MSW endpoint because the existing backend exposes NHTSA makes, not car queries or mutations.
- Added custom responsive SVG placeholders so each car has mobile, tablet, and desktop image URLs without relying on external image services.

## If I had another day

- Add a car detail route, year filtering, and focused accessibility checks.
- Replace shared placeholders with per-car image assets and split the larger vendor bundle.

## Anything you should know to run it

- Run `npm install`, then `npm run dev`; the car inventory uses MSW and does not require the backend.
- Run `npm test`, `npm run typecheck`, and `npm run build` for validation.
- The `/makes` route requires the separate NHTSA backend at `http://localhost:4000/graphql`.
- This is a local adaptation; it has not been pushed as a GitHub fork.
