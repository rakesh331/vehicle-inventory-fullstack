export const GRAPHQL_URL = import.meta.env.VITE_GRAPHQL_URL ?? "http://localhost:4000/graphql";

type GraphQLResponse<TData> = {
  data?: TData;
  errors?: Array<{ message: string }>;
};

export async function requestGraphQL<TData, TVariables>(
  query: string,
  variables: TVariables,
  signal: AbortSignal,
): Promise<TData> {
  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal,
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`The vehicle service returned HTTP ${response.status}.`);
  }

  const result = (await response.json()) as GraphQLResponse<TData>;
  if (result.errors?.length) throw new Error(result.errors[0].message);
  if (!result.data) throw new Error("The vehicle service returned an unexpected response.");
  return result.data;
}
