# Vehicle XML Processing Service

A TypeScript service that downloads vehicle makes and vehicle types from the NHTSA vPIC API, converts the XML payloads into a unified JSON model, persists the result in SQLite, and serves the stored records through a single GraphQL endpoint.

## Requirements

- Node.js 20+ and npm, or Docker with Docker Compose
- Network access to `vpic.nhtsa.dot.gov` when running ingestion

## Run locally

```sh
npm ci
Copy-Item .env.example .env
npm run build
npm run ingest
npm start
```

The service listens on `http://localhost:4000/graphql`. GraphiQL is enabled in development and test modes. Configure values in `.env`; all values are validated before the server or ingestion command starts.

For iterative development, use `npm run dev`. The SQLite database is created automatically at `DATABASE_PATH`; its parent directory is also created automatically.

## Docker

```sh
docker compose up --build -d
docker compose exec api node dist/ingest.js
docker compose restart api
```

The database is retained in the named `vehicle-data` volume. GraphQL is available at `http://localhost:4000/graphql`. Set optional overrides in a `.env` file next to `compose.yaml`. Docker Compose only starts the API; run the ingestion command explicitly to choose when its potentially long upstream crawl occurs.

## Run the API in Postman

1. Start the service using the local or Docker instructions above.
2. In Postman, choose **Import** and import [`postman/vehicle-xml-process.postman_collection.json`](./postman/vehicle-xml-process.postman_collection.json).
3. Open the **Vehicle XML Processing API** collection. The requests target `http://localhost:4000/graphql`; edit the request URL if your service uses another port.
4. Run **Get first page** or **Get make by ID (440)**. Both send JSON GraphQL requests. Edit the make ID in the second request body to query another make.

The collection only exercises the GraphQL API. Ingestion is a separate command, not an HTTP API. Run `docker compose exec api node dist/ingest.js` to fetch data; after a successful ingestion, run `docker compose restart api` so the running service reloads the updated SQLite snapshot. The full ingestion makes one vehicle-type request for every make and can take time or fail if NHTSA is unavailable.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production`; GraphiQL is disabled in production. |
| `PORT` | `4000` | HTTP port (1–65535). |
| `LOG_LEVEL` | `info` | Pino level: `fatal`, `error`, `warn`, `info`, `debug`, `trace`, or `silent`. |
| `DATABASE_PATH` | `./data/vehicles.db` | SQLite file path; parent folders are created as needed. |
| `NHTSA_ALL_MAKES_URL` | NHTSA GetAllMakes XML URL | URL providing the makes XML document. |
| `NHTSA_VEHICLE_TYPES_URL_TEMPLATE` | NHTSA vehicle-types URL | URL template; `{makeId}` is replaced for each make. |
| `NHTSA_REQUEST_TIMEOUT_MS` | `15000` | Timeout per external API request, in milliseconds. |
| `NHTSA_CONCURRENCY` | `16` | Maximum concurrent vehicle-type API requests (1–64). Lower this if NHTSA begins throttling requests. |
| `NHTSA_RETRY_ATTEMPTS` | `5` | Maximum attempts for transient network errors, HTTP 408/429/5xx, and response-body read errors. |
| `NHTSA_RETRY_BASE_DELAY_MS` | `500` | Base delay for exponential backoff with jitter between retries. |

## Data model

The persisted API model matches the requested gist shape:

```json
[
  {
    "makeId": "440",
    "makeName": "ASTON MARTIN",
    "vehicleTypes": [
      { "typeId": "7", "typeName": "Multipurpose Passenger Vehicle (MPV)" },
      { "typeId": "2", "typeName": "Passenger Car" }
    ]
  }
]
```

SQLite stores makes in `makes(make_id, make_name)` and their types in `vehicle_types(make_id, type_id, type_name)`, with a foreign key and a composite index supporting stable make-name pagination. Each successful ingestion replaces the full snapshot within a transaction.

## GraphQL schema and examples

The only application API is `POST /graphql`:

```graphql
type VehicleType {
  typeId: String!
  typeName: String!
}

type Make {
  makeId: String!
  makeName: String!
  vehicleTypes: [VehicleType!]!
}

type Query {
  makes(limit: Int = 100, offset: Int = 0): [Make!]!
  make(makeId: String!): Make
}
```

Get the first page of makes and vehicle types:

```graphql
query {
  makes(limit: 100, offset: 0) {
    makeId
    makeName
    vehicleTypes {
      typeId
      typeName
    }
  }
}
```

`makes` returns at most 100 records by default; `limit` must be between 1 and 500, and `offset` must be non-negative. Results are ordered by make name and ID. To read further pages, increase `offset` by the number of records returned, stopping when a page contains fewer records than requested.

Get one make:

```graphql
query {
  make(makeId: "440") {
    makeName
    vehicleTypes {
      typeId
      typeName
    }
  }
}
```

An unknown make returns `null`. An empty database returns an empty `makes` list until ingestion has successfully completed.

## Build and tests

```sh
npm run typecheck
npm test
npm run build
```

Unit tests cover XML parsing, transformation, malformed and empty results, retry behavior, persistent ingestion checkpoints, and all-or-nothing snapshot replacement. External HTTP calls are mocked in tests.
