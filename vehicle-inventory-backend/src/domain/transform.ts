import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { VehicleMake, VehicleType } from "./vehicle";

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true,
});

type XmlRecord = Record<string, unknown>;

function parseXml(xml: string, label: string): XmlRecord {
  const validation = XMLValidator.validate(xml);
  if (validation !== true) {
    throw new Error(`Invalid ${label} XML: ${validation.err.msg}`);
  }

  const parsed: unknown = parser.parse(xml);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Unexpected ${label} XML document`);
  }
  return parsed as XmlRecord;
}

function getResults(document: XmlRecord, label: string): XmlRecord {
  const response = document.Response;
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    throw new Error(`Missing Response element in ${label} XML`);
  }
  const results = (response as XmlRecord).Results;
  if (results === "") return {};
  if (!results || typeof results !== "object" || Array.isArray(results)) {
    throw new Error(`Missing Results element in ${label} XML`);
  }
  return results as XmlRecord;
}

function recordsAt<T>(value: unknown, key: string, label: string): T[] {
  if (value === undefined || value === null) return [];
  const entries = Array.isArray(value) ? value : [value];
  return entries.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`Unexpected ${label} XML result`);
    }
    return entry as T;
  });
}

function requiredString(record: XmlRecord, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing or invalid ${key} in ${label} XML`);
  }
  return value;
}

export function parseMakesXml(xml: string): Array<{ makeId: string; makeName: string }> {
  const document = parseXml(xml, "makes");
  const results = getResults(document, "makes");
  const makeRecords = results.AllVehicleMakes ?? results.AllMakes;
  if (makeRecords === undefined) {
    throw new Error("Missing AllVehicleMakes element in makes XML");
  }
  const makes = recordsAt<XmlRecord>(makeRecords, "AllVehicleMakes", "makes");
  return makes.map((make) => ({
    makeId: requiredString(make, "Make_ID", "makes"),
    makeName: requiredString(make, "Make_Name", "makes"),
  }));
}

export function parseVehicleTypesXml(xml: string): VehicleType[] {
  const document = parseXml(xml, "vehicle types");
  const results = getResults(document, "vehicle types");
  const types = recordsAt<XmlRecord>(
    results?.VehicleTypesForMakeIds,
    "VehicleTypesForMakeIds",
    "vehicle types",
  );
  return types.map((type) => ({
    typeId: requiredString(type, "VehicleTypeId", "vehicle types"),
    typeName: requiredString(type, "VehicleTypeName", "vehicle types"),
  }));
}

export function combineVehicleData(
  makesXml: string,
  vehicleTypesXmlByMakeId: ReadonlyMap<string, string>,
): VehicleMake[] {
  return parseMakesXml(makesXml).map((make) => {
    const xml = vehicleTypesXmlByMakeId.get(make.makeId);
    if (xml === undefined) {
      throw new Error(`Missing vehicle types response for make ${make.makeId}`);
    }
    return {
      ...make,
      vehicleTypes: parseVehicleTypesXml(xml),
    };
  });
}
