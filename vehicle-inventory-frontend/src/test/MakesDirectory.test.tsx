import { render, screen } from "@testing-library/react";
import MakesDirectory from "../features/makes/MakesDirectory";
import { fetchMakes } from "../features/makes/api/vehicle-api";
import type { Make } from "../features/makes/types";

jest.mock("../features/makes/api/vehicle-api", () => ({
  PAGE_SIZE: 100,
  fetchMakes: jest.fn(),
}));

jest.mock("../lib/graphql-client", () => ({
  GRAPHQL_URL: "http://localhost:4000/graphql",
}));

const make: Make = {
  makeId: "440",
  makeName: "ACURA",
  vehicleTypes: [{ typeId: "2", typeName: "Passenger Car" }],
};

const mockedFetchMakes = jest.mocked(fetchMakes);

beforeEach(() => {
  window.localStorage.clear();
  mockedFetchMakes.mockReset();
});

describe("MakesDirectory", () => {
  it("renders makes returned by the vehicle API", async () => {
    mockedFetchMakes.mockResolvedValue([make]);

    render(<MakesDirectory />);

    expect(await screen.findByRole("heading", { name: "Acura" })).toBeInTheDocument();
    expect(mockedFetchMakes).toHaveBeenCalledWith(0, expect.any(AbortSignal));
  });

  it("shows an empty state when no makes are returned", async () => {
    mockedFetchMakes.mockResolvedValue([]);

    render(<MakesDirectory />);

    expect(await screen.findByText("No makes found")).toBeInTheDocument();
  });

  it("shows an error when the vehicle API request fails", async () => {
    mockedFetchMakes.mockRejectedValue(new Error("Service unavailable"));

    render(<MakesDirectory />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
  });
});
