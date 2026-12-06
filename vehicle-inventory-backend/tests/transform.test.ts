import { describe, expect, it } from "vitest";
import { combineVehicleData, parseMakesXml, parseVehicleTypesXml } from "../src/domain/transform";

const makesXml = `<Response><Results>
  <AllVehicleMakes><Make_ID>440</Make_ID><Make_Name>Acura</Make_Name></AllVehicleMakes>
  <AllVehicleMakes><Make_ID>441</Make_ID><Make_Name>Other Motor</Make_Name></AllVehicleMakes>
</Results></Response>`;

const typesXml = `<Response><Results>
  <VehicleTypesForMakeIds><VehicleTypeId>2</VehicleTypeId><VehicleTypeName>Passenger Car</VehicleTypeName></VehicleTypesForMakeIds>
  <VehicleTypesForMakeIds><VehicleTypeId>7</VehicleTypeId><VehicleTypeName>MPV</VehicleTypeName></VehicleTypesForMakeIds>
</Results></Response>`;

describe("NHTSA XML transformation", () => {
  it("parses repeated makes and returns XML scalar values as strings", () => {
    expect(parseMakesXml(makesXml)).toEqual([
      { makeId: "440", makeName: "Acura" },
      { makeId: "441", makeName: "Other Motor" },
    ]);
  });

  it("handles one vehicle type as well as an empty result", () => {
    expect(parseVehicleTypesXml(typesXml)).toEqual([
      { typeId: "2", typeName: "Passenger Car" },
      { typeId: "7", typeName: "MPV" },
    ]);
    expect(parseVehicleTypesXml("<Response><Results/></Response>")).toEqual([]);
  });

  it("combines the two XML payloads into the specified shape", () => {
    expect(combineVehicleData(makesXml, new Map([
      ["440", typesXml],
      ["441", "<Response><Results/></Response>"],
    ]))).toEqual([
      {
        makeId: "440",
        makeName: "Acura",
        vehicleTypes: [
          { typeId: "2", typeName: "Passenger Car" },
          { typeId: "7", typeName: "MPV" },
        ],
      },
      { makeId: "441", makeName: "Other Motor", vehicleTypes: [] },
    ]);
  });

  it("rejects malformed or incomplete XML rather than returning partial data", () => {
    expect(() => parseMakesXml("<Response><Results>")).toThrow(/Invalid makes XML/);
    expect(() => parseMakesXml("<Unexpected><Results/></Unexpected>")).toThrow(/Response element/);
    expect(() => parseMakesXml("<Response><Results><AllMakes><Make_ID>1</Make_ID></AllMakes></Results></Response>"))
      .toThrow(/Make_Name/);
    expect(() => parseMakesXml("<Response><Results/></Response>")).toThrow(/AllVehicleMakes/);
    expect(() => combineVehicleData(makesXml, new Map())).toThrow(/Missing vehicle types response/);
  });
});
