import { loadConfig } from "./config";
import { NhtsaClient } from "./infrastructure/nhtsa-client";
import { VehicleRepository } from "./infrastructure/vehicle-repository";
import { createLogger } from "./logger";
import { IngestionService } from "./services/ingestion-service";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const repository = await VehicleRepository.open(config.DATABASE_PATH);
  const client = new NhtsaClient(config, logger);
  try {
    const count = await new IngestionService(
      client,
      repository,
      config.NHTSA_CONCURRENCY,
      logger,
    ).ingest();
    logger.info({ count }, "Ingestion command succeeded");
  } finally {
    repository.close();
  }
}

main().catch((err: unknown) => {
  console.error(JSON.stringify({
    level: "error",
    message: "Ingestion command failed",
    err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : String(err),
  }));
  process.exitCode = 1;
});
