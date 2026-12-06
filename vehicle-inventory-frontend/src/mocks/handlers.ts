import { graphql, HttpResponse } from "msw";
import type { Car, CreateCarInput } from "../features/cars/types/car";
import { seedCars } from "./seed";

type GetCarsVariables = { model?: string };
type CreateCarVariables = { input: CreateCarInput };

const images = {
  mobile: "/images/car-mobile.svg",
  tablet: "/images/car-tablet.svg",
  desktop: "/images/car-desktop.svg",
};

let cars = [...seedCars];
let nextId = cars.length + 1;

export const handlers = [
  graphql.query<never, GetCarsVariables>("GetCars", ({ variables }) => {
    const model = variables.model?.trim().toLocaleLowerCase();
    const results = model
      ? cars.filter((car) => car.model.toLocaleLowerCase().includes(model))
      : cars;
    return HttpResponse.json({ data: { cars: results } });
  }),
  graphql.mutation<never, CreateCarVariables>("CreateCar", ({ variables }) => {
    const input = variables.input;
    if (!input.make.trim() || !input.model.trim()) {
      return HttpResponse.json({
        errors: [{ message: "Make and model are required." }],
      });
    }

    const car: Car = {
      ...input,
      id: String(nextId++),
      mobile: input.mobile ?? images.mobile,
      tablet: input.tablet ?? images.tablet,
      desktop: input.desktop ?? images.desktop,
    };
    cars = [...cars, car];
    return HttpResponse.json({ data: { createCar: car } });
  }),
];
