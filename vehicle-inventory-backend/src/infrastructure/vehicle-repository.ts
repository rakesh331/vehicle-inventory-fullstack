import initSqlJs from "sql.js";
import type { Database as SqlDatabase, SqlJsStatic } from "sql.js";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { VehicleMake, VehicleType } from "../domain/vehicle";

const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 500;

function isVehicleType(value: unknown): value is VehicleType {
  return Boolean(
    value
    && typeof value === "object"
    && !Array.isArray(value)
    && "typeId" in value
    && typeof value.typeId === "string"
    && "typeName" in value
    && typeof value.typeName === "string",
  );
}

export class VehicleRepository {
  private constructor(
    private database: SqlDatabase,
    private readonly sqlite: SqlJsStatic,
    private readonly databasePath: string,
  ) {}

  static async open(databasePath: string): Promise<VehicleRepository> {
    const resolvedPath = resolve(databasePath);
    mkdirSync(dirname(resolvedPath), { recursive: true });
    const sqlite = await initSqlJs({
      locateFile: (file) => resolve(dirname(require.resolve("sql.js")), file),
    });
    const database = existsSync(resolvedPath)
      ? new sqlite.Database(new Uint8Array(readFileSync(resolvedPath)))
      : new sqlite.Database();
    const repository = new VehicleRepository(database, sqlite, resolvedPath);
    repository.database.run("PRAGMA foreign_keys = ON");
    repository.database.exec(`
      CREATE TABLE IF NOT EXISTS makes (
        make_id TEXT PRIMARY KEY,
        make_name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vehicle_types (
        make_id TEXT NOT NULL REFERENCES makes(make_id) ON DELETE CASCADE,
        type_id TEXT NOT NULL,
        type_name TEXT NOT NULL,
        PRIMARY KEY (make_id, type_id, type_name)
      );
      CREATE TABLE IF NOT EXISTS ingestion_checkpoint (
        make_id TEXT PRIMARY KEY,
        vehicle_types_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_makes_name_id ON makes(make_name, make_id);
      DROP INDEX IF EXISTS idx_makes_name;
    `);
    if (!existsSync(resolvedPath)) repository.persist();
    return repository;
  }

  replaceAll(makes: VehicleMake[]): void {
    this.withPersistedTransaction(() => {
      this.database.run("DELETE FROM makes");
      this.database.run("DELETE FROM ingestion_checkpoint");
      const insertMake = this.database.prepare(
        "INSERT INTO makes (make_id, make_name) VALUES (?, ?)",
      );
      const insertType = this.database.prepare(
        "INSERT INTO vehicle_types (make_id, type_id, type_name) VALUES (?, ?, ?)",
      );
      try {
        for (const make of makes) {
          insertMake.run([make.makeId, make.makeName]);
          for (const type of make.vehicleTypes) {
            insertType.run([make.makeId, type.typeId, type.typeName]);
          }
        }
      } finally {
        insertMake.free();
        insertType.free();
      }
    });
  }

  loadIngestionCheckpoint(): Map<string, VehicleType[]> {
    const statement = this.database.prepare(
      "SELECT make_id, vehicle_types_json FROM ingestion_checkpoint",
    );
    const checkpoint = new Map<string, VehicleType[]>();
    try {
      while (statement.step()) {
        const row = statement.getAsObject() as { make_id: string; vehicle_types_json: string };
        const parsed: unknown = JSON.parse(row.vehicle_types_json);
        if (!Array.isArray(parsed) || !parsed.every(isVehicleType)) {
          throw new Error(`Invalid vehicle type checkpoint for make ${row.make_id}`);
        }
        checkpoint.set(row.make_id, parsed);
      }
    } finally {
      statement.free();
    }
    return checkpoint;
  }

  saveIngestionCheckpoint(entries: Array<{ makeId: string; vehicleTypes: VehicleType[] }>): void {
    this.withPersistedTransaction(() => {
      const upsert = this.database.prepare(`
        INSERT INTO ingestion_checkpoint (make_id, vehicle_types_json)
        VALUES (?, ?)
        ON CONFLICT(make_id) DO UPDATE SET vehicle_types_json = excluded.vehicle_types_json
      `);
      try {
        for (const entry of entries) {
          upsert.run([entry.makeId, JSON.stringify(entry.vehicleTypes)]);
        }
      } finally {
        upsert.free();
      }
    });
  }

  listMakes(limit = DEFAULT_PAGE_SIZE, offset = 0): VehicleMake[] {
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
      throw new RangeError(`limit must be an integer between 1 and ${MAX_PAGE_SIZE}`);
    }
    if (!Number.isInteger(offset) || offset < 0) {
      throw new RangeError("offset must be a non-negative integer");
    }

    const makeIds = this.queryMakeIds(limit, offset);
    if (makeIds.length === 0) return [];
    const placeholders = makeIds.map(() => "?").join(", ");
    const rows = this.queryRows(`
      SELECT m.make_id AS makeId, m.make_name AS makeName,
        t.type_id AS typeId, t.type_name AS typeName
      FROM makes m
      LEFT JOIN vehicle_types t ON t.make_id = m.make_id
      WHERE m.make_id IN (${placeholders})
      ORDER BY m.make_name, m.make_id, t.type_name
    `, makeIds);
    return this.groupRows(rows);
  }

  getMake(makeId: string): VehicleMake | null {
    const rows = this.queryRows(`
      SELECT m.make_id AS makeId, m.make_name AS makeName,
        t.type_id AS typeId, t.type_name AS typeName
      FROM makes m
      LEFT JOIN vehicle_types t ON t.make_id = m.make_id
      WHERE m.make_id = ?
      ORDER BY t.type_name
    `, [makeId]);
    return this.groupRows(rows)[0] ?? null;
  }

  close(): void {
    this.database.close();
  }

  private withPersistedTransaction(operation: () => void): void {
    const previousData = this.database.export();
    try {
      this.database.run("BEGIN TRANSACTION");
      operation();
      this.database.run("COMMIT");
      this.persist();
    } catch (err) {
      try {
        this.database.run("ROLLBACK");
      } catch {
        this.database.close();
        this.database = new this.sqlite.Database(previousData);
        this.database.run("PRAGMA foreign_keys = ON");
      }
      throw err;
    }
  }

  private persist(): void {
    const temporaryPath = `${this.databasePath}.${process.pid}.tmp`;
    try {
      writeFileSync(temporaryPath, Buffer.from(this.database.export()));
      renameSync(temporaryPath, this.databasePath);
    } catch (err) {
      rmSync(temporaryPath, { force: true });
      throw err;
    }
  }

  private queryRows(sql: string, parameters: string[] = []): Array<{
    makeId: string;
    makeName: string;
    typeId: string | null;
    typeName: string | null;
  }> {
    const statement = this.database.prepare(sql);
    try {
      statement.bind(parameters);
      const rows: Array<{
        makeId: string;
        makeName: string;
        typeId: string | null;
        typeName: string | null;
      }> = [];
      while (statement.step()) {
        rows.push(statement.getAsObject() as {
          makeId: string;
          makeName: string;
          typeId: string | null;
          typeName: string | null;
        });
      }
      return rows;
    } finally {
      statement.free();
    }
  }

  private queryMakeIds(limit: number, offset: number): string[] {
    const statement = this.database.prepare(`
      SELECT make_id
      FROM makes
      ORDER BY make_name, make_id
      LIMIT ? OFFSET ?
    `);
    try {
      statement.bind([limit, offset]);
      const makeIds: string[] = [];
      while (statement.step()) {
        const row = statement.getAsObject() as { make_id: string };
        makeIds.push(row.make_id);
      }
      return makeIds;
    } finally {
      statement.free();
    }
  }

  private groupRows(rows: Array<{
    makeId: string;
    makeName: string;
    typeId: string | null;
    typeName: string | null;
  }>): VehicleMake[] {
    const grouped = new Map<string, VehicleMake>();
    for (const row of rows) {
      let make = grouped.get(row.makeId);
      if (!make) {
        make = { makeId: row.makeId, makeName: row.makeName, vehicleTypes: [] };
        grouped.set(row.makeId, make);
      }
      if (row.typeId !== null && row.typeName !== null) {
        make.vehicleTypes.push({ typeId: row.typeId, typeName: row.typeName });
      }
    }
    return [...grouped.values()];
  }
}
