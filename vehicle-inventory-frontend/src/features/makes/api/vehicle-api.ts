import { requestGraphQL } from "../../../lib/graphql-client";
import type { Make } from "../types";

export const PAGE_SIZE = 100;
const VEHICLE_MAKES_QUERY = `query VehicleMakes($limit: Int!, $offset: Int!) {
  makes(limit: $limit, offset: $offset) {
    makeId
    makeName
    vehicleTypes { typeId typeName }
  }
}`;

export function fetchMakes(offset: number, signal: AbortSignal): Promise<Make[]> {
  return requestGraphQL<{ makes: Make[] }, { limit: number; offset: number }>(
    VEHICLE_MAKES_QUERY,
    { limit: PAGE_SIZE, offset },
    signal,
  ).then((data) => data.makes);
}
