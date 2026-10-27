import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/shared/hooks/useAuth";
import {
  listEvents,
  rateEvent,
  commentEvent,
  listEventComments,
} from "@/shared/api/generated/eventos/eventos";
import type {
  CreateEventCommentDto,
  CreateEventRatingDto,
  ListEventsParams,
  ListEventCommentsParams,
} from "@/shared/api/generated/models";

/**
 * Hook customizado para consumir e gerenciar todas as operações do módulo de Eventos.
 * Garante type-safety, reatividade e sincronização via TanStack Query.
 */
export function useEvents(params?: ListEventsParams) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  // Consulta lista de eventos (disparada apenas quando o cadete está autenticado)
  const eventsQuery = useQuery({
    queryKey: ["events", params],
    queryFn: () => listEvents(params),
    enabled: isAuthenticated,
  });

  // Mutation para avaliar um evento
  const rateEventMutation = useMutation({
    mutationFn: ({ eventId, dto }: { eventId: number; dto: CreateEventRatingDto }) =>
      rateEvent(eventId, dto),
    onSuccess: (_, { eventId }) => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["events", eventId, "rating"] });
    },
  });

  // Mutation para comentar em um evento
  const commentEventMutation = useMutation({
    mutationFn: ({ eventId, dto }: { eventId: number; dto: CreateEventCommentDto }) =>
      commentEvent(eventId, dto),
    onSuccess: (_, { eventId }) => {
      queryClient.invalidateQueries({ queryKey: ["events", eventId, "comments"] });
    },
  });

  return {
    eventsResponse: eventsQuery.data,
    isLoadingEvents: eventsQuery.isLoading,
    isErrorEvents: eventsQuery.isError,
    refetchEvents: eventsQuery.refetch,
    rateEvent: (eventId: number, dto: CreateEventRatingDto) =>
      rateEventMutation.mutateAsync({ eventId, dto }),
    commentEvent: (eventId: number, dto: CreateEventCommentDto) =>
      commentEventMutation.mutateAsync({ eventId, dto }),
    isRating: rateEventMutation.isPending,
    isCommenting: commentEventMutation.isPending,
  };
}

/**
 * Hook utilitário para listar comentários de um evento específico
 */
export function useEventComments(
  eventId: number,
  params?: ListEventCommentsParams
) {
  const { isAuthenticated } = useAuth();

  const commentsQuery = useQuery({
    queryKey: ["events", eventId, "comments", params],
    queryFn: () => listEventComments(eventId, params),
    enabled: !!eventId && isAuthenticated,
  });

  return {
    commentsResponse: commentsQuery.data,
    isLoading: commentsQuery.isLoading,
    isError: commentsQuery.isError,
    refetch: commentsQuery.refetch,
  };
}
