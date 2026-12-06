import { describe, expect, it, vi } from "vitest";
import { IngestionService } from "../src/services/ingestion-service";
import type { VehicleMake } from "../src/domain/vehicle";

const logger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
  trace: vi.fn(),
  fatal: vi.fn(),
  silent: vi.fn(),
  level: "silent",
} as never;

describe("IngestionService", () => {
  it("fetches every make's types and persists the combined records", async () => {
    const getMakes = vi.fn().mockResolvedValue([
      { makeId: "1", makeName: "A" },
      { makeId: "2", makeName: "B" },
    ]);
    const getVehicleTypes = vi.fn(async (makeId: string) => [
      { typeId: makeId, typeName: `Type ${makeId}` },
    ]);
    const replaceAll = vi.fn();
    const saveIngestionCheckpoint = vi.fn();
    const service = new IngestionService(
      { getMakes, getVehicleTypes },
      {
        replaceAll,
        loadIngestionCheckpoint: () => new Map(),
        saveIngestionCheckpoint,
      },
      2,
      logger,
    );

    await expect(service.ingest()).resolves.toBe(2);
    expect(replaceAll).toHaveBeenCalledWith([
      { makeId: "1", makeName: "A", vehicleTypes: [{ typeId: "1", typeName: "Type 1" }] },
      { makeId: "2", makeName: "B", vehicleTypes: [{ typeId: "2", typeName: "Type 2" }] },
    ] satisfies VehicleMake[]);
    expect(saveIngestionCheckpoint).toHaveBeenCalledWith([
      { makeId: "1", vehicleTypes: [{ typeId: "1", typeName: "Type 1" }] },
      { makeId: "2", vehicleTypes: [{ typeId: "2", typeName: "Type 2" }] },
    ]);
  });

  it("does not persist any data when an upstream lookup fails", async () => {
    const replaceAll = vi.fn();
    const service = new IngestionService(
      {
        getMakes: async () => [{ makeId: "1", makeName: "A" }],
        getVehicleTypes: async () => { throw new Error("upstream unavailable"); },
      },
      {
        replaceAll,
        loadIngestionCheckpoint: () => new Map(),
        saveIngestionCheckpoint: vi.fn(),
      },
      1,
      logger,
    );

    await expect(service.ingest()).rejects.toThrow("upstream unavailable");
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it("stops scheduling makes after the first concurrent lookup failure", async () => {
    let releaseFirst: (() => void) | undefined;
    let reportFailure: (() => void) | undefined;
    const failureReported = new Promise<void>((resolve) => {
      reportFailure = resolve;
    });
    const getVehicleTypes = vi.fn((makeId: string) => {
      if (makeId === "1") {
        return new Promise<Array<{ typeId: string; typeName: string }>>((resolve) => {
          releaseFirst = () => resolve([]);
        });
      }
      if (makeId === "2") {
        reportFailure?.();
        return Promise.reject(new Error("upstream unavailable"));
      }
      return Promise.resolve([]);
    });
    const service = new IngestionService(
      {
        getMakes: async () => ["1", "2", "3"].map((makeId) => ({ makeId, makeName: makeId })),
        getVehicleTypes,
      },
      {
        replaceAll: vi.fn(),
        loadIngestionCheckpoint: () => new Map(),
        saveIngestionCheckpoint: vi.fn(),
      },
      2,
      logger,
    );

    const ingestion = service.ingest();
    await failureReported;
    releaseFirst?.();
    await expect(ingestion).rejects.toThrow("upstream unavailable");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(getVehicleTypes.mock.calls.map(([makeId]) => makeId)).toEqual(["1", "2"]);
  });

  it("resumes cached make types instead of requesting them again", async () => {
    const getVehicleTypes = vi.fn(async (makeId: string) => [
      { typeId: makeId, typeName: `Type ${makeId}` },
    ]);
    const replaceAll = vi.fn();
    const service = new IngestionService(
      {
        getMakes: async () => [
          { makeId: "1", makeName: "A" },
          { makeId: "2", makeName: "B" },
        ],
        getVehicleTypes,
      },
      {
        replaceAll,
        loadIngestionCheckpoint: () => new Map([
          ["1", [{ typeId: "cached", typeName: "Cached type" }]],
        ]),
        saveIngestionCheckpoint: vi.fn(),
      },
      2,
      logger,
    );

    await expect(service.ingest()).resolves.toBe(2);
    expect(getVehicleTypes).toHaveBeenCalledTimes(1);
    expect(getVehicleTypes).toHaveBeenCalledWith("2");
    expect(replaceAll).toHaveBeenCalledWith([
      { makeId: "1", makeName: "A", vehicleTypes: [{ typeId: "cached", typeName: "Cached type" }] },
      { makeId: "2", makeName: "B", vehicleTypes: [{ typeId: "2", typeName: "Type 2" }] },
    ]);
  });
});
