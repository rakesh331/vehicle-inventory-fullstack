import { ApolloError } from "@apollo/client";
import { render, screen } from "@testing-library/react";
import { CarList } from "./CarList";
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

describe("CarList", () => {
  it("shows loading placeholders", () => {
    const { container } = render(<CarList cars={[]} loading />);
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
  });

  it("shows query errors", () => {
    render(
      <CarList
        cars={[]}
        loading={false}
        error={new ApolloError({ errorMessage: "Service unavailable" })}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Service unavailable");
  });

  it("renders cars or a useful empty state", () => {
    const { rerender } = render(<CarList cars={[]} loading={false} />);
    expect(screen.getByText("No cars found")).toBeInTheDocument();

    rerender(<CarList cars={[car]} loading={false} />);
    expect(screen.getByText("Audi Q5")).toBeInTheDocument();
  });
});
