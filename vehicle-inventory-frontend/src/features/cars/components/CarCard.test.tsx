import { render, screen } from "@testing-library/react";
import { CarCard } from "./CarCard";
import type { Car } from "../types/car";

const car: Car = {
  id: "1",
  make: "Audi",
  model: "Q5",
  year: 2023,
  color: "Glacier White",
  mobile: "/images/car-mobile.svg",
  tablet: "/images/car-tablet.svg",
  desktop: "/images/car-desktop.svg",
};

describe("CarCard", () => {
  it("uses responsive image sources and accessible alt text", () => {
    const { container } = render(<CarCard car={car} />);

    expect(screen.getByRole("img", { name: "Audi Q5" })).toHaveAttribute("src", car.mobile);
    expect(container.querySelector('source[media="(min-width: 640px)"]'))
      .toHaveAttribute("srcset", car.tablet);
    expect(container.querySelector('source[media="(min-width: 1024px)"]'))
      .toHaveAttribute("srcset", car.desktop);
  });
});
