import { createServer } from "node:http";
import { createYoga } from "graphql-yoga";
import { loadConfig } from "./config";
import { createGraphqlSchema } from "./graphql/schema";
import { createLogger } from "./logger";
import { VehicleRepository } from "./infrastructure/vehicle-repository";

async function start(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const repository = await VehicleRepository.open(config.DATABASE_PATH);
  const yoga = createYoga({
    schema: createGraphqlSchema(repository),
    graphqlEndpoint: "/graphql",
    graphiql: config.NODE_ENV !== "production",
    maskedErrors: config.NODE_ENV === "production",
  });

  const server = createServer((request, response) => {
    const startedAt = Date.now();
    response.on("finish", () => {
      const details = {
        method: request.method,
        path: request.url,
        statusCode: response.statusCode,
        durationMs: Date.now() - startedAt,
      };
      if (response.statusCode >= 500) logger.error(details, "API request failed");
      else if (response.statusCode >= 400) logger.warn(details, "API request failed");
      else logger.info(details, "API request completed");
    });
    yoga(request, response);
  });

  server.listen(config.PORT, () => {
    logger.info({ port: config.PORT, endpoint: "/graphql" }, "Service started");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Service shutting down");
    server.close((error) => {
      repository.close();
      if (error) {
        logger.error({ err: error }, "HTTP server shutdown failed");
        process.exitCode = 1;
      }
    });
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err: unknown) => {
  console.error(JSON.stringify({
    level: "fatal",
    message: "Service startup failed",
    err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : String(err),
  }));
  process.exitCode = 1;
});
