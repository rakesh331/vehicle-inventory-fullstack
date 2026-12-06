# Operational and API Notes

## Ingestion pipeline

Run `npm run ingest` (or `docker compose exec api node dist/ingest.js`) to refresh the snapshot:

1. Fetch the configured GetAllMakes XML document.
2. Validate and parse every make identifier and name.
3. Fetch each make's vehicle types with a bounded worker pool.
4. Validate and parse the vehicle type records, preserving identifiers as strings.
5. After every upstream response succeeds, atomically replace the SQLite snapshot in a transaction.

The expected upstream traffic is one make-list request plus one request per make. The concurrency setting limits in-flight calls; its default is intentionally conservative to reduce upstream connection pressure. Each request has a timeout and transient network errors, HTTP 408/429/5xx responses, and response-body read errors receive a bounded retry with exponential backoff and jitter. A valid `Retry-After` header is honored for throttled or unavailable responses.

Successfully fetched vehicle types are saved to an ingestion checkpoint in batches. If a later request still fails after retries, the public snapshot remains unchanged, but completed make lookups remain checkpointed. Running ingestion again skips those make IDs and resumes the remaining work. A malformed XML document, missing required field, or persistent non-retryable HTTP error aborts the refresh with an error; it does not silently save incomplete public data. A successful full refresh replaces the public SQLite snapshot in a transaction and clears the checkpoint.

## API and errors

GraphQL is exposed at `/graphql`; queries are resolved from persisted SQLite data and do not call NHTSA synchronously. The `makes` field is paginated (default 100, maximum 500) and ordered by make name and ID, avoiding an unbounded response. GraphQL validation and resolver failures are returned in the GraphQL response's `errors` field. Production responses mask internal exception detail. Missing IDs return `null`; no loaded data returns an empty array.

Ingestion failures are logged and cause the command to exit non-zero. The SQLite checkpoint enables retrying the command without repeating completed lookups, while transactional snapshot replacement prevents partial data from becoming visible. Startup configuration errors are rejected by Zod before the service starts.

## Logging

Pino emits structured JSON logs to stdout. Logs include service/environment metadata, HTTP method/path/status/duration, ingestion start/completion and record counts, upstream request failures, transformation errors, and startup/shutdown events. HTTP 4xx responses are warnings; 5xx responses are errors. Set `LOG_LEVEL` to control verbosity.

## Configuration and deployment

All settings are read from environment variables and validated centrally by `src/config.ts`. Defaults target a local development setup. Production should set `NODE_ENV=production`, use an appropriate log level and persistent `DATABASE_PATH`, and restrict network access to the GraphQL endpoint as appropriate. Docker Compose stores SQLite data in a named volume.

Ingestion is deliberately a separate command rather than automatic on API startup: the all-makes dataset requires a large number of upstream calls, and keeping it operationally explicit avoids delaying service availability or unexpectedly crawling the upstream API after every restart.

## Postman

Import `postman/vehicle-xml-process.postman_collection.json` into Postman. The collection provides requests for the first page of `makes` and make ID `440`, targeting `http://localhost:4000/graphql`. Edit a request URL if using a different port, or change the ID in the second request body.

The collection does not trigger ingestion; ingestion is a CLI operation. After a successful ingestion, restart the API process to load the updated SQLite file because the current sql.js repository keeps its database in process memory.
