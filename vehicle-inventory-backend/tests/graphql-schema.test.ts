import { describe, expect, it, vi } from "vitest";
import { createYoga } from "graphql-yoga";
import { createGraphqlSchema } from "../src/graphql/schema";

describe("GraphQL make pagination", () => {
  it("uses the documented default page and forwards explicit pagination arguments", async () => {
    const listMakes = vi.fn((limit = 100, offset = 0) => [
      { makeId: `${offset}`, makeName: `Page size ${limit}`, vehicleTypes: [] },
    ]);
    const yoga = createYoga({
      schema: createGraphqlSchema({ listMakes, getMake: () => null }),
      graphqlEndpoint: "/graphql",
    });

    const defaultPageResponse = await yoga.fetch("http://localhost/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ makes { makeId makeName } }" }),
    });
    const defaultPage = await defaultPageResponse.json();
    expect(defaultPage.errors).toBeUndefined();
    expect(listMakes).toHaveBeenLastCalledWith(100, 0);

    const requestedPageResponse = await yoga.fetch("http://localhost/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ makes(limit: 25, offset: 50) { makeId makeName } }" }),
    });
    const requestedPage = await requestedPageResponse.json();
    expect(requestedPage.errors).toBeUndefined();
    expect(requestedPage.data).toEqual({
      makes: [{ makeId: "50", makeName: "Page size 25" }],
    });
    expect(listMakes).toHaveBeenLastCalledWith(25, 50);
  });
});
