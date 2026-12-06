import type { AppConfig } from "../config";
import type { VehicleType } from "../domain/vehicle";
import { parseMakesXml, parseVehicleTypesXml } from "../domain/transform";
import type { Logger } from "pino";

export interface MakesResponse {
  makeId: string;
  makeName: string;
}

export class NhtsaClient {
  constructor(
    private readonly config: AppConfig,
    private readonly logger: Logger,
    private readonly request: typeof fetch = fetch,
  ) {}

  async getMakes(): Promise<MakesResponse[]> {
    const xml = await this.fetchXml(this.config.NHTSA_ALL_MAKES_URL, "all makes");
    try {
      return parseMakesXml(xml);
    } catch (err) {
      this.logger.error({ err }, "Failed to transform all-makes XML");
      throw err;
    }
  }

  async getVehicleTypes(makeId: string): Promise<VehicleType[]> {
    const url = this.config.NHTSA_VEHICLE_TYPES_URL_TEMPLATE.replace(
      "{makeId}",
      encodeURIComponent(makeId),
    );
    const xml = await this.fetchXml(url, "vehicle types", { makeId });
    try {
      return parseVehicleTypesXml(xml);
    } catch (err) {
      this.logger.error({ err, makeId }, "Failed to transform vehicle-types XML");
      throw err;
    }
  }

  private async fetchXml(url: string, operation: string, context: object = {}): Promise<string> {
    for (let attempt = 1; attempt <= this.config.NHTSA_RETRY_ATTEMPTS; attempt++) {
      let response: Response;
      try {
        response = await this.request(url, {
          signal: AbortSignal.timeout(this.config.NHTSA_REQUEST_TIMEOUT_MS),
          headers: { accept: "application/xml, text/xml" },
        });
      } catch (err) {
        const error = new Error(`NHTSA ${operation} request failed`, { cause: err });
        if (attempt === this.config.NHTSA_RETRY_ATTEMPTS) {
          this.logger.error({ err, ...context, operation, url, attempt }, "NHTSA request failed after retries");
          throw error;
        }
        await this.waitBeforeRetry(attempt, undefined, context, operation, url);
        continue;
      }

      if (!response.ok) {
        const error = new Error(`NHTSA returned HTTP ${response.status}`);
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        if (!retryable || attempt === this.config.NHTSA_RETRY_ATTEMPTS) {
          this.logger.error(
            { err: error, ...context, operation, url, status: response.status, attempt },
            "NHTSA request failed",
          );
          throw error;
        }
        await this.waitBeforeRetry(attempt, response.headers.get("retry-after"), context, operation, url, response.status);
        continue;
      }

      try {
        return await response.text();
      } catch (err) {
        const error = new Error(`Failed to read NHTSA ${operation} response`, { cause: err });
        if (attempt === this.config.NHTSA_RETRY_ATTEMPTS) {
          this.logger.error({ err, ...context, operation, url, attempt }, "Failed to read NHTSA response body");
          throw error;
        }
        await this.waitBeforeRetry(attempt, undefined, context, operation, url);
      }
    }
    throw new Error(`NHTSA ${operation} request exhausted retries`);
  }

  private async waitBeforeRetry(
    attempt: number,
    retryAfter: string | null | undefined,
    context: object,
    operation: string,
    url: string,
    status?: number,
  ): Promise<void> {
    const retryAfterMs = retryAfter === null || retryAfter === undefined
      ? undefined
      : this.parseRetryAfter(retryAfter);
    const exponentialDelay = Math.min(
      this.config.NHTSA_RETRY_BASE_DELAY_MS * (2 ** (attempt - 1)),
      30000,
    );
    const delayMs = Math.min(retryAfterMs ?? Math.floor(Math.random() * (exponentialDelay + 1)), 30000);
    this.logger.warn(
      { ...context, operation, url, status, attempt, nextAttempt: attempt + 1, delayMs },
      "Retrying NHTSA request",
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  private parseRetryAfter(value: string): number | undefined {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && value.trim() !== "") {
      return Math.max(0, seconds * 1000);
    }
    const date = Date.parse(value);
    return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
  }
}
