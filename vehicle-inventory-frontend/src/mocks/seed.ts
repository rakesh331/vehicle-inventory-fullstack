import type { Car } from "../features/cars/types/car";

const images = {
  mobile: "/images/car-mobile.svg",
  tablet: "/images/car-tablet.svg",
  desktop: "/images/car-desktop.svg",
};

export const seedCars: Car[] = [
  { id: "1", make: "Audi", model: "Q5", year: 2023, color: "Glacier White", ...images },
  { id: "2", make: "Volvo", model: "XC60", year: 2022, color: "Denim Blue", ...images },
  { id: "3", make: "Toyota", model: "Corolla", year: 2024, color: "Celestite", ...images },
  { id: "4", make: "Honda", model: "Civic", year: 2021, color: "Platinum White", ...images },
  { id: "5", make: "Audi", model: "A6", year: 2024, color: "Mythos Black", ...images },
  { id: "6", make: "BMW", model: "i4", year: 2023, color: "Brooklyn Grey", ...images },
];
