import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/shared/hooks/useAuth";
import {
  psGetRules,
  psListGames,
  psAvailability,
  psMyEligibility,
  psMyReservations,
  psCreateReservation,
  psCancelMyReservation,
  psCreateReport,
  psMyReports,
  psMySanctions,
} from "@/shared/api/generated/play-station/play-station";
import type {
  CreateReservationDto,
  CancelReservationDto,
  CreateReportDto,
  PsMyReservationsParams,
  PsMyReportsParams,
} from "@/shared/api/generated/models";
import type {
  PsRulesData,
  PsGame,
  PsAvailabilityData,
  PsEligibilityData,
  PsReservation,
  PsReport,
  PsSanction,
} from "../types/playstation.types";

export function usePlaystationRules() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psRules"],
    queryFn: async ({ signal }) => {
      const res = (await psGetRules(undefined, signal)) as unknown as {
        success: boolean;
        data: PsRulesData;
      };
      return res?.data;
    },
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });
}

export function usePlaystationGames() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psGames"],
    queryFn: async ({ signal }) => {
      const res = (await psListGames(undefined, signal)) as unknown as {
        success: boolean;
        data: PsGame[];
      };
      return res?.data ?? [];
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePlaystationAvailability(date: string) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psAvailability", date],
    queryFn: async ({ signal }) => {
      const res = (await psAvailability({ date }, undefined, signal)) as unknown as {
        success: boolean;
        data: PsAvailabilityData;
      };
      return res?.data;
    },
    enabled: isAuthenticated && !!date,
    refetchInterval: 30 * 1000,
  });
}

export function usePlaystationEligibility(refresh = false) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psEligibility", refresh ? "refresh" : "cache"],
    queryFn: async ({ signal }) => {
      const res = (await psMyEligibility(
        { refresh: refresh ? "true" : "false" },
        undefined,
        signal,
      )) as unknown as { success: boolean; data: PsEligibilityData };
      return res?.data;
    },
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
  });
}

export function usePlaystationReservations(params?: PsMyReservationsParams) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psReservations", params],
    queryFn: async ({ signal }) => {
      const res = (await psMyReservations(params, undefined, signal)) as unknown as {
        success: boolean;
        data: PsReservation[];
        pagination: {
          page: number;
          perPage: number;
          total: number;
          totalPages: number;
          hasNext: boolean;
          hasPrev: boolean;
        };
      };
      return {
        reservations: res?.data ?? [],
        pagination: res?.pagination,
      };
    },
    enabled: isAuthenticated,
  });
}

export function usePlaystationReports(params?: PsMyReportsParams) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psReports", params],
    queryFn: async ({ signal }) => {
      const res = (await psMyReports(params, undefined, signal)) as unknown as {
        success: boolean;
        data: PsReport[];
        pagination?: { total: number };
      };
      return res?.data ?? [];
    },
    enabled: isAuthenticated,
  });
}

export function usePlaystationSanctions() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["psSanctions"],
    queryFn: async ({ signal }) => {
      const res = (await psMySanctions(undefined, signal)) as unknown as {
        success: boolean;
        data: PsSanction[];
      };
      return res?.data ?? [];
    },
    enabled: isAuthenticated,
  });
}

export function usePlaystationActions() {
  const queryClient = useQueryClient();

  const createReservationMutation = useMutation({
    mutationFn: (dto: CreateReservationDto) => psCreateReservation(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["psReservations"] });
      queryClient.invalidateQueries({ queryKey: ["psAvailability"] });
      queryClient.invalidateQueries({ queryKey: ["psEligibility"] });
    },
  });

  const cancelReservationMutation = useMutation({
    mutationFn: ({
      reservationId,
      dto,
    }: {
      reservationId: string;
      dto: CancelReservationDto;
    }) => psCancelMyReservation(reservationId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["psReservations"] });
      queryClient.invalidateQueries({ queryKey: ["psAvailability"] });
    },
  });

  const createReportMutation = useMutation({
    mutationFn: (dto: CreateReportDto) => psCreateReport(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["psReports"] });
    },
  });

  return {
    createReservation: createReservationMutation.mutateAsync,
    isCreatingReservation: createReservationMutation.isPending,
    createReservationError: createReservationMutation.error,

    cancelReservation: cancelReservationMutation.mutateAsync,
    isCancellingReservation: cancelReservationMutation.isPending,
    cancelReservationError: cancelReservationMutation.error,

    createReport: createReportMutation.mutateAsync,
    isCreatingReport: createReportMutation.isPending,
    createReportError: createReportMutation.error,
  };
}
