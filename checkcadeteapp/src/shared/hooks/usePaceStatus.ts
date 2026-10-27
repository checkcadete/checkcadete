import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/shared/hooks/useAuth";
import { customInstance } from "@/shared/api/custom-instance";

/*
 * GET /pace-compliance/me ainda não está no cliente gerado pelo Orval;
 * quando se correr `npm run api:generate` pode trocar-se por `getMyPaceStatus`.
 */

export type MyPaceSituation = "SUSPENDED" | "AT_RISK" | "COMPLIANT" | "NOT_EVALUATED";

export interface MyPaceStatus {
  tracked: boolean;
  situation: MyPaceSituation;
  // Os campos abaixo só existem quando tracked === true.
  notEvaluatedReason?: string | null;
  pace?: number | null;
  milestone?: number | null;
  milestoneDeadline?: string | null;
  isFrozen?: boolean;
  suspendedAt?: string | null;
  suspendedReason?: string | null;
  dataUpdatedAt?: string | null;
  rule?: { name: string; maxPace: number; enforceFrom: string } | null;
}

export interface MyPaceView extends MyPaceStatus {
  /** O prazo da regra ainda não passou (calculado ao receber a resposta). */
  deadlinePending: boolean;
}

export const getMyPaceStatus = () =>
  customInstance<{ success: boolean; data: MyPaceStatus }>({
    url: "/api/v1/pace-compliance/me",
    method: "GET",
  });

/**
 * Situação de pace do próprio estudante. Lida ao abrir a app e ao voltar ao
 * ecrã inicial (refetch on mount); sem polling. Um erro não é mostrado: o
 * aviso é informativo e não pode impedir o uso da app.
 */
export function usePaceStatus() {
  const { isAuthenticated } = useAuth();

  const query = useQuery({
    queryKey: ["pace-compliance", "me"],
    queryFn: async (): Promise<MyPaceView> => {
      const { data } = await getMyPaceStatus();
      return {
        ...data,
        deadlinePending: data.rule ? new Date(data.rule.enforceFrom).getTime() > Date.now() : false,
      };
    },
    enabled: isAuthenticated,
    refetchOnMount: "always",
    retry: false,
  });

  return {
    paceStatus: query.isError ? undefined : query.data,
    isLoadingPace: query.isLoading,
  };
}
