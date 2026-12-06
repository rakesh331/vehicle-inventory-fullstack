import { createSchema } from "graphql-yoga";
import type { VehicleRepository } from "../infrastructure/vehicle-repository";

const typeDefs = /* GraphQL */ `
  type VehicleType {
    "NHTSA vehicle type identifier."
    typeId: String!
    "Human-readable vehicle type name."
    typeName: String!
  }

  type Make {
    "NHTSA make identifier."
    makeId: String!
    "Vehicle manufacturer name."
    makeName: String!
    "Vehicle types reported for this make."
    vehicleTypes: [VehicleType!]!
  }

  type Query {
    "Return a page of persisted makes. limit defaults to 100 and cannot exceed 500."
    makes(limit: Int = 100, offset: Int = 0): [Make!]!
    "Return one make by its NHTSA identifier, or null when it does not exist."
    make(makeId: String!): Make
  }
`;

export function createGraphqlSchema(repository: Pick<VehicleRepository, "listMakes" | "getMake">) {
  return createSchema({
    typeDefs,
    resolvers: {
      Query: {
        makes: (_parent: unknown, args: { limit: number; offset: number }) =>
          repository.listMakes(args.limit, args.offset),
        make: (_parent: unknown, args: { makeId: string }) => repository.getMake(args.makeId),
      },
    },
  });
}
