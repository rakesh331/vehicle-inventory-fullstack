import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../src/config";
import { NhtsaClient } from "../src/infrastructure/nhtsa-client";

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

describe("NhtsaClient", () => {
  it("requests and parses both configured XML endpoints", async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(
        "<Response><Results><AllMakes><Make_ID>440</Make_ID><Make_Name>Acura</Make_Name></AllMakes></Results></Response>",
      ))
      .mockResolvedValueOnce(new Response(
        "<Response><Results><VehicleTypesForMakeIds><VehicleTypeId>2</VehicleTypeId><VehicleTypeName>Car</VehicleTypeName></VehicleTypesForMakeIds></Results></Response>",
      ));
    const client = new NhtsaClient(loadConfig(), logger, request);

    await expect(client.getMakes()).resolves.toEqual([{ makeId: "440", makeName: "Acura" }]);
    await expect(client.getVehicleTypes("440")).resolves.toEqual([{ typeId: "2", typeName: "Car" }]);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      "https://vpic.nhtsa.dot.gov/api/vehicles/getallmakes?format=XML",
      "https://vpic.nhtsa.dot.gov/api/vehicles/GetVehicleTypesForMakeId/440?format=xml",
    ]);
  });

  it("surfaces and logs network failures", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    const client = new NhtsaClient(
      loadConfig({ NHTSA_RETRY_ATTEMPTS: "1" }),
      logger,
      request,
    );

    await expect(client.getMakes()).rejects.toThrow("NHTSA all makes request failed");
    expect(logger.error).toHaveBeenCalled();
  });

  it("retries transient server responses and honors retry configuration", async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("", {
        status: 503,
        headers: { "retry-after": "0" },
      }))
      .mockResolvedValueOnce(new Response(
        "<Response><Results><AllVehicleMakes><Make_ID>440</Make_ID><Make_Name>Acura</Make_Name></AllVehicleMakes></Results></Response>",
      ));
    const client = new NhtsaClient(
      loadConfig({
        NHTSA_RETRY_ATTEMPTS: "2",
        NHTSA_RETRY_BASE_DELAY_MS: "0",
      }),
      logger,
      request,
    );

    await expect(client.getMakes()).resolves.toEqual([{ makeId: "440", makeName: "Acura" }]);
    expect(request).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalled();
  });

  it("retries transient connection failures", async () => {
    const request = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("fetch failed: other side closed"))
      .mockResolvedValueOnce(new Response(
        "<Response><Results><AllVehicleMakes><Make_ID>440</Make_ID><Make_Name>Acura</Make_Name></AllVehicleMakes></Results></Response>",
      ));
    const client = new NhtsaClient(
      loadConfig({
        NHTSA_RETRY_ATTEMPTS: "2",
        NHTSA_RETRY_BASE_DELAY_MS: "0",
      }),
      logger,
      request,
    );

    await expect(client.getMakes()).resolves.toEqual([{ makeId: "440", makeName: "Acura" }]);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
