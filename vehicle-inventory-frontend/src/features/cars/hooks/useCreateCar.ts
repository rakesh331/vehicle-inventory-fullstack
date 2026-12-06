import { useMutation } from "@apollo/client";
import { CREATE_CAR } from "../api/createCar";
import type { CreateCarData, CreateCarVars } from "../api/createCar";
import { GET_CARS } from "../api/getCars";
import type { GetCarsData, GetCarsVars } from "../api/getCars";
import type { CreateCarInput } from "../types/car";

export function useCreateCar(currentModel: string) {
  const [mutate, { loading, error }] = useMutation<CreateCarData, CreateCarVars>(
    CREATE_CAR,
    {
      update(cache, { data }) {
        const createdCar = data?.createCar;
        if (!createdCar) return;

        const variables: GetCarsVars = { model: currentModel.trim() || undefined };
        cache.updateQuery<GetCarsData, GetCarsVars>(
          { query: GET_CARS, variables },
          (existing) => {
            if (!existing) return existing;
            const matchesFilter = !variables.model
              || createdCar.model.toLocaleLowerCase().includes(variables.model.toLocaleLowerCase());
            if (!matchesFilter || existing.cars.some((car) => car.id === createdCar.id)) {
              return existing;
            }
            return { cars: [...existing.cars, createdCar] };
          },
        );
      },
    },
  );

  const createCar = async (input: CreateCarInput): Promise<void> => {
    await mutate({ variables: { input } });
  };

  return { createCar, loading, error };
}
