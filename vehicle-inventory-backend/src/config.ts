import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_PATH: z.string().min(1).default("./data/vehicles.db"),
  NHTSA_ALL_MAKES_URL: z.string().url().default(
    "https://vpic.nhtsa.dot.gov/api/vehicles/getallmakes?format=XML",
  ),
  NHTSA_VEHICLE_TYPES_URL_TEMPLATE: z.string().min(1).default(
    "https://vpic.nhtsa.dot.gov/api/vehicles/GetVehicleTypesForMakeId/{makeId}?format=xml",
  ).refine((value) => value.includes("{makeId}"), "Must contain the {makeId} placeholder"),
  NHTSA_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(100).default(15000),
  NHTSA_CONCURRENCY: z.coerce.number().int().min(1).max(64).default(16),
  NHTSA_RETRY_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  NHTSA_RETRY_BASE_DELAY_MS: z.coerce.number().int().min(0).max(30000).default(500),
});

export type AppConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return schema.parse(env);
}
