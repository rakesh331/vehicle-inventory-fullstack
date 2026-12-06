import pino from "pino";
import type { AppConfig } from "./config";

export function createLogger(config: AppConfig) {
  return pino({
    level: config.LOG_LEVEL,
    base: { service: "backend-service-xml-process", environment: config.NODE_ENV },
    serializers: { err: pino.stdSerializers.err },
  });
}
