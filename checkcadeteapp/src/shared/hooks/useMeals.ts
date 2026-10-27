import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/shared/hooks/useAuth";
import { listMeals } from "@/shared/api/generated/refeições/refeições";
import type { ListMealsParams } from "@/shared/api/generated/models";

/**
 * Hook customizado para gerir Refeições.
 */
export function useMeals(params?: ListMealsParams) {
  const { isAuthenticated } = useAuth();

  // Consulta lista de refeições (paginada)
  const mealsQuery = useQuery({
    queryKey: ["meals", params],
    queryFn: ({ signal }) => listMeals(params, undefined, signal),
    enabled: isAuthenticated,
  });

  return {
    meals: mealsQuery.data?.data ?? [],
    pagination: mealsQuery.data?.pagination,
    isLoadingMeals: mealsQuery.isLoading,
    isErrorMeals: mealsQuery.isError,
    refetchMeals: mealsQuery.refetch,
  };
}
