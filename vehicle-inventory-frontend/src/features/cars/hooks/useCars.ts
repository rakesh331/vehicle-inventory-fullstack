import { useQuery } from "@apollo/client";
import { useMemo } from "react";
import { GET_CARS } from "../api/getCars";
import type { GetCarsData, GetCarsVars } from "../api/getCars";
import type { Car, SortDirection, SortField } from "../types/car";

type UseCarsOptions = {
  model?: string;
  sortBy?: SortField;
  direction?: SortDirection;
};

function sortCars(cars: Car[], sortBy: SortField, direction: SortDirection): Car[] {
  const sorted = [...cars].sort((a, b) => {
    const left = a[sortBy];
    const right = b[sortBy];
    if (typeof left === "number" && typeof right === "number") {
      return left - right;
    }
    return String(left).localeCompare(String(right));
  });

  return direction === "desc" ? sorted.reverse() : sorted;
}

export function useCars({
  model,
  sortBy = "make",
  direction = "asc",
}: UseCarsOptions = {}) {
  const { data, loading, error, refetch } = useQuery<GetCarsData, GetCarsVars>(
    GET_CARS,
    { variables: { model: model?.trim() || undefined } },
  );

  const cars = useMemo(
    () => sortCars(data?.cars ?? [], sortBy, direction),
    [data, sortBy, direction],
  );

  return { cars, loading, error, refetch };
}
