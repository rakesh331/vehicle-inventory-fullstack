import { MockedProvider } from "@apollo/client/testing";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CREATE_CAR } from "../api/createCar";
import { GET_CARS } from "../api/getCars";
import type { Car, CreateCarInput } from "../types/car";
import { CarsPage } from "./CarsPage";

const originalCar: Car = {
  id: "1",
  make: "Audi",
  model: "Q5",
  year: 2023,
  color: "Glacier White",
  mobile: "/images/car-mobile.svg",
  tablet: "/images/car-tablet.svg",
  desktop: "/images/car-desktop.svg",
};

const newCar: Car = {
  id: "2",
  make: "Honda",
  model: "Civic",
  year: 2024,
  color: "Blue",
  mobile: "/images/car-mobile.svg",
  tablet: "/images/car-tablet.svg",
  desktop: "/images/car-desktop.svg",
};

describe("CarsPage", () => {
  it("adds a car and updates the visible query cache", async () => {
    const input: CreateCarInput = {
      make: "Honda",
      model: "Civic",
      year: 2024,
      color: "Blue",
    };
    const mocks = [
      {
        request: { query: GET_CARS, variables: { model: undefined } },
        result: { data: { cars: [originalCar] } },
      },
      {
        request: { query: CREATE_CAR, variables: { input } },
        result: { data: { createCar: newCar } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <MemoryRouter>
          <CarsPage />
        </MemoryRouter>
      </MockedProvider>,
    );

    expect(await screen.findByText("Audi Q5")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Make"), { target: { value: input.make } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: input.model } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: String(input.year) } });
    fireEvent.change(screen.getByLabelText("Color"), { target: { value: input.color } });
    fireEvent.click(screen.getByRole("button", { name: "Add car" }));

    expect(await screen.findByText("Honda Civic")).toBeInTheDocument();
  });
});
