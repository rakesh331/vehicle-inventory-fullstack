import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VehicleRepository } from "../src/infrastructure/vehicle-repository";

describe("VehicleRepository", () => {
  it("persists and reads the transformed data across repository instances", async () => {
    const directory = mkdtempSync(join(tmpdir(), "vehicle-repository-"));
    const databasePath = join(directory, "vehicles.db");
    const first = await VehicleRepository.open(databasePath);
    try {
      first.replaceAll([{
        makeId: "440",
        makeName: "Acura",
        vehicleTypes: [{ typeId: "2", typeName: "Passenger Car" }],
      }]);
    } finally {
      first.close();
    }

    const reopened = await VehicleRepository.open(databasePath);
    try {
      expect(reopened.listMakes()).toEqual([{
        makeId: "440",
        makeName: "Acura",
        vehicleTypes: [{ typeId: "2", typeName: "Passenger Car" }],
      }]);
      expect(reopened.getMake("missing")).toBeNull();
    } finally {
      reopened.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("rolls back a failed snapshot replacement", async () => {
    const directory = mkdtempSync(join(tmpdir(), "vehicle-repository-"));
    const repository = await VehicleRepository.open(join(directory, "vehicles.db"));
    try {
      repository.replaceAll([{ makeId: "1", makeName: "Existing", vehicleTypes: [] }]);
      expect(() => repository.replaceAll([
        { makeId: "2", makeName: "Duplicate", vehicleTypes: [] },
        { makeId: "2", makeName: "Duplicate", vehicleTypes: [] },
      ])).toThrow();
      expect(repository.listMakes()).toEqual([
        { makeId: "1", makeName: "Existing", vehicleTypes: [] },
      ]);
    } finally {
      repository.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("persists checkpoints across runs and clears them after a successful refresh", async () => {
    const directory = mkdtempSync(join(tmpdir(), "vehicle-repository-"));
    const databasePath = join(directory, "vehicles.db");
    const first = await VehicleRepository.open(databasePath);
    first.saveIngestionCheckpoint([
      { makeId: "440", vehicleTypes: [{ typeId: "2", typeName: "Passenger Car" }] },
    ]);
    first.close();

    const reopened = await VehicleRepository.open(databasePath);
    try {
      expect(reopened.loadIngestionCheckpoint()).toEqual(new Map([
        ["440", [{ typeId: "2", typeName: "Passenger Car" }]],
      ]));
      reopened.replaceAll([{
        makeId: "440",
        makeName: "Acura",
        vehicleTypes: [{ typeId: "2", typeName: "Passenger Car" }],
      }]);
      expect(reopened.loadIngestionCheckpoint()).toEqual(new Map());
    } finally {
      reopened.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("returns bounded, stable pages of makes with their types", async () => {
    const directory = mkdtempSync(join(tmpdir(), "vehicle-repository-"));
    const repository = await VehicleRepository.open(join(directory, "vehicles.db"));
    try {
      repository.replaceAll([
        { makeId: "3", makeName: "Beta", vehicleTypes: [] },
        { makeId: "2", makeName: "Alpha", vehicleTypes: [{ typeId: "1", typeName: "Car" }] },
        { makeId: "1", makeName: "Alpha", vehicleTypes: [] },
      ]);

      expect(repository.listMakes(2, 1)).toEqual([
        { makeId: "2", makeName: "Alpha", vehicleTypes: [{ typeId: "1", typeName: "Car" }] },
        { makeId: "3", makeName: "Beta", vehicleTypes: [] },
      ]);
      expect(repository.listMakes()).toHaveLength(3);
      expect(repository.listMakes(2, 3)).toEqual([]);
      expect(() => repository.listMakes(501, 0)).toThrow(/limit must be an integer/);
      expect(() => repository.listMakes(1, -1)).toThrow(/offset must be a non-negative integer/);
    } finally {
      repository.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
