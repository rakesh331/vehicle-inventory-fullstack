import type { Logger } from "pino";
import type { VehicleMake } from "../domain/vehicle";
import type { VehicleType } from "../domain/vehicle";
import type { MakesResponse, NhtsaClient } from "../infrastructure/nhtsa-client";
import type { VehicleRepository } from "../infrastructure/vehicle-repository";

const CHECKPOINT_BATCH_SIZE = 50;

export class IngestionService {
  constructor(
    private readonly client: Pick<NhtsaClient, "getMakes" | "getVehicleTypes">,
    private readonly repository: Pick<
      VehicleRepository,
      "replaceAll" | "loadIngestionCheckpoint" | "saveIngestionCheckpoint"
    >,
    private readonly concurrency: number,
    private readonly logger: Logger,
  ) {}

  async ingest(): Promise<number> {
    this.logger.info("Starting NHTSA data ingestion");
    const makes = await this.client.getMakes();
    const makeIds = new Set(makes.map((make) => make.makeId));
    const typesByMake = new Map<string, VehicleType[]>();
    for (const [makeId, vehicleTypes] of this.repository.loadIngestionCheckpoint()) {
      if (makeIds.has(makeId)) typesByMake.set(makeId, vehicleTypes);
    }
    this.logger.info({ resumedMakes: typesByMake.size, totalMakes: makes.length }, "Loaded ingestion checkpoint");

    const pendingCheckpoint = new Map<string, VehicleType[]>();
    const persistCheckpoint = () => {
      if (pendingCheckpoint.size === 0) return;
      const entries = [...pendingCheckpoint].map(([makeId, vehicleTypes]) => ({ makeId, vehicleTypes }));
      this.repository.saveIngestionCheckpoint(entries);
      pendingCheckpoint.clear();
      this.logger.info({ checkpointedMakes: entries.length }, "Saved ingestion checkpoint");
    };

    let nextIndex = 0;
    let failed = false;
    let failure: unknown;
    const workers = Array.from(
      { length: Math.min(this.concurrency, makes.length) },
      async () => {
        while (true) {
          if (failed) return;
          const index = nextIndex++;
          if (index >= makes.length) return;
          const make = makes[index] as MakesResponse;
          if (typesByMake.has(make.makeId)) continue;
          try {
            const types = await this.client.getVehicleTypes(make.makeId);
            typesByMake.set(make.makeId, types);
            pendingCheckpoint.set(make.makeId, types);
            if (pendingCheckpoint.size >= CHECKPOINT_BATCH_SIZE) persistCheckpoint();
          } catch (err) {
            failed = true;
            failure = err;
            return;
          }
        }
      },
    );
    await Promise.all(workers);
    persistCheckpoint();
    if (failed) throw failure;

    const data: VehicleMake[] = makes.map((make) => {
      const vehicleTypes = typesByMake.get(make.makeId);
      if (!vehicleTypes) throw new Error(`No vehicle types received for make ${make.makeId}`);
      return { ...make, vehicleTypes };
    });

    this.repository.replaceAll(data);
    this.logger.info({ makes: data.length }, "NHTSA data ingestion completed");
    return data.length;
  }
}
