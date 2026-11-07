"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/common/Icon";
import {
  listEvents,
  rateEvent,
  commentEvent,
  getMyEventRating,
  getMyEventComment,
  getEventRating,
  listEventComments,
  listEventUsers,
} from "@/shared/api/generated/eventos/eventos";
import type {
  CreateEventCommentDto,
  CreateEventRatingDto,
  EventCommentListResponseDto,
  EventCommentResponseDto,
  EventResponseDto,
  EventUserPresenceListResponseDto,
  PaginationResponseDto,
} from "@/shared/api/generated/models";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE, type Locale } from "@/shared/i18n/config";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/common/Skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { Markdown } from "@/components/common/Markdown";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

const COMMENTS_PER_PAGE = 8;
const USERS_PER_PAGE = 10;

const emptyPagination = (page: number, perPage: number) => ({
  page,
  perPage,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
});

const formatDate = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Date(value).toLocaleDateString(INTL_LOCALE[locale], {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "TBD";

const formatTime = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Date(value).toLocaleTimeString(INTL_LOCALE[locale], {
      hour: "2-digit",
      minute: "2-digit",
    })
    : "--:--";

const formatTimeRange = (beginAt: string | null | undefined, endAt: string | null | undefined, locale: Locale) =>
  `${formatTime(beginAt, locale)}${endAt ? ` - ${formatTime(endAt, locale)}` : ""}`;

type ApiError = {
  status?: number;
  message?: string;
  response?: { status?: number; data?: { message?: string } };
};

// Versão em texto simples do markdown, para pré-visualizações truncadas nos cards
const stripMarkdown = (value?: string | null) =>
  (value ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/(\*\*|__|\*|_|~~|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();

const getErrorStatus = (error: unknown) =>
  (error as ApiError)?.response?.status ?? (error as ApiError)?.status;

export default function CadetEventsPage() {
  const queryClient = useQueryClient();
  const { t, locale } = useI18n();

  const { data: eventsData, isLoading } = useQuery({
    queryKey: ["listEvents"],
    queryFn: ({ signal }) => listEvents(undefined, undefined, signal),
  });

  const events: EventResponseDto[] = eventsData?.data ?? [];

  const [selectedEvent, setSelectedEvent] = useState<EventResponseDto | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [commentsPage, setCommentsPage] = useState(1);
  const [studentsPage, setStudentsPage] = useState(1);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const selectedEventId = selectedEvent?.id ?? null;

  const loadMyEventFeedback = async (eventId: number) => {
    const [ratingResult, commentResult] = await Promise.allSettled([
      getMyEventRating(eventId),
      getMyEventComment(eventId),
    ]);

    const unwrap = <T,>(result: PromiseSettledResult<T | null>): T | null => {
      if (result.status === "fulfilled") return result.value ?? null;

      const status = getErrorStatus(result.reason);
      if (status === 404 || status === 400) return null;
      throw result.reason;
    };

    return {
      rating: unwrap(ratingResult),
      comment: unwrap(commentResult),
    };
  };

  const myEventFeedbackQuery = useQuery({
    queryKey: ["myEventFeedback", selectedEventId],
    enabled: !!selectedEventId,
    queryFn: () => loadMyEventFeedback(selectedEventId!),
  });

  const myRating = myEventFeedbackQuery.data?.rating ?? null;
  const myComment = myEventFeedbackQuery.data?.comment ?? null;

  const eventRatingQuery = useQuery({
    queryKey: ["eventRating", selectedEventId],
    enabled: !!selectedEventId,
    queryFn: async ({ signal }) => {
      try {
        return await getEventRating(selectedEventId!, undefined, signal);
      } catch (error) {
        if (getErrorStatus(error) === 404) {
          return { average: 0, total: 0, distribution: {} };
        }
        throw error;
      }
    },
  });

  const commentsQuery = useQuery({
    queryKey: ["eventComments", selectedEventId, commentsPage],
    enabled: !!selectedEventId,
    queryFn: async ({ signal }): Promise<EventCommentListResponseDto> => {
      const response = await listEventComments(
        selectedEventId!,
        { page: commentsPage, perPage: COMMENTS_PER_PAGE },
        undefined,
        signal,
      );
      return response ?? { data: [], pagination: emptyPagination(commentsPage, COMMENTS_PER_PAGE) };
    },
  });

  const eventUsersQuery = useQuery({
    queryKey: ["eventUsers", selectedEventId, studentsPage],
    enabled: !!selectedEventId,
    queryFn: async ({ signal }): Promise<EventUserPresenceListResponseDto> => {
      const response = await listEventUsers(
        selectedEventId!,
        { page: studentsPage, perPage: USERS_PER_PAGE },
        undefined,
        signal,
      );
      return response ?? { data: [], pagination: emptyPagination(studentsPage, USERS_PER_PAGE) };
    },
  });

  const closeModal = () => {
    setSelectedEvent(null);
    setFeedbackError(null);
  };

  // Bloqueia o scroll da página e permite fechar com ESC enquanto o modal está aberto
  useEffect(() => {
    if (!selectedEvent) return;

    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedEvent]);

  const openModal = (event: EventResponseDto) => {
    setSelectedEvent(event);
    setRating(0);
    setComment("");
    setIsAnonymous(true);
    setCommentsPage(1);
    setStudentsPage(1);
    setFeedbackSuccess(false);
    setFeedbackError(null);
  };

  const rateMutation = useMutation({
    mutationFn: ({ eventId, data }: { eventId: number; data: CreateEventRatingDto }) =>
      rateEvent(eventId, data),
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["myEventFeedback", variables.eventId] });
      await queryClient.invalidateQueries({ queryKey: ["eventRating", variables.eventId] });
    },
  });

  const commentMutation = useMutation({
    mutationFn: ({ eventId, data }: { eventId: number; data: CreateEventCommentDto }) =>
      commentEvent(eventId, data),
    onSuccess: async (createdComment, variables) => {
      const newComment: EventCommentResponseDto = createdComment ?? {
        id: `local-${Date.now()}`,
        content: variables.data.content,
        isAnonymous: variables.data.isAnonymous ?? true,
        author: null,
        createdAt: new Date().toISOString(),
      };

      // Mostra o novo comentário imediatamente (a listagem no backend está em cache)
      queryClient.setQueriesData<EventCommentListResponseDto>(
        { queryKey: ["eventComments", variables.eventId] },
        (old) => {
          const pagination = old?.pagination ?? emptyPagination(1, COMMENTS_PER_PAGE);
          if (pagination.page !== 1) return old;

          const total = pagination.total + 1;
          return {
            data: [newComment, ...(old?.data ?? [])].slice(0, COMMENTS_PER_PAGE),
            pagination: {
              ...pagination,
              total,
              totalPages: Math.max(1, Math.ceil(total / pagination.perPage)),
              hasNextPage: total > pagination.perPage,
            },
          };
        },
      );

      await queryClient.invalidateQueries({ queryKey: ["myEventFeedback", variables.eventId] });
    },
  });

  const isSubmitting = rateMutation.isPending || commentMutation.isPending;
  const canRate = !myRating;
  const canComment = !myComment;
  const hasSubmittedAll = !canRate && !canComment;

  // O que já foi enviado é apresentado em modo de leitura; o resto vem do formulário
  const displayedRating = canRate ? rating : myRating.rating;
  const displayedComment = canComment ? comment : myComment.content;

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const shouldRate = canRate && rating > 0;
    const shouldComment = canComment && !!comment.trim();

    if (!shouldRate && !shouldComment) {
      setFeedbackError(
        t("Selecione pelo menos uma estrela de avaliação ou escreva um comentário."),
      );
      return;
    }

    setFeedbackError(null);

    try {
      if (shouldRate) {
        await rateMutation.mutateAsync({
          eventId: selectedEvent.id,
          data: { rating },
        });
      }

      if (shouldComment) {
        await commentMutation.mutateAsync({
          eventId: selectedEvent.id,
          data: { content: comment.trim(), isAnonymous },
        });
      }

      setFeedbackSuccess(true);
      setTimeout(() => {
        setFeedbackSuccess(false);
        closeModal();
      }, 1500);
    } catch (error) {
      const err = error as ApiError;
      const status = getErrorStatus(err);

      if (status === 401) {
        setFeedbackError(t("Utilizador não autenticado."));
        return;
      }

      if (status === 409) {
        await queryClient.invalidateQueries({ queryKey: ["myEventFeedback", selectedEvent.id] });
        setFeedbackError(t("Já enviou feedback para este evento."));
        return;
      }

      setFeedbackError(
        err?.response?.data?.message || err?.message || t("Erro ao enviar avaliação."),
      );
    }
  };

  const ratingSummary = eventRatingQuery.data;
  const comments = commentsQuery.data?.data ?? [];
  const commentsPagination = commentsQuery.data?.pagination;
  const eventUsers = eventUsersQuery.data?.data ?? [];
  const usersPagination = eventUsersQuery.data?.pagination;

  const paginationControls = (
    pagination: PaginationResponseDto | undefined,
    setPage: React.Dispatch<React.SetStateAction<number>>,
  ) => (
    <div className="flex items-center justify-between gap-4">
      <button
        type="button"
        disabled={!pagination?.hasPreviousPage}
        onClick={() => setPage((page) => Math.max(1, page - 1))}
        className="text-xs font-bold uppercase text-purple disabled:opacity-40"
      >
        {t("Anterior")}
      </button>
      <span className="text-[10px] font-mono text-gray">
        {t("Página")} {pagination?.page ?? 1}/{pagination?.totalPages ?? 1}
      </span>
      <button
        type="button"
        disabled={!pagination?.hasNextPage}
        onClick={() => setPage((page) => page + 1)}
        className="text-xs font-bold uppercase text-purple disabled:opacity-40"
      >
        {t("Seguinte")}
      </button>
    </div>
  );

  const modal = selectedEvent && (
    <div
      className="fixed inset-0 z-[100] bg-purple-deep/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <form
        onSubmit={submitFeedback}
        className="bg-surface w-full h-full flex flex-col shadow-2xl animate-fade-in sm:rounded-sm overflow-hidden relative"
      >
        <div className="bg-42-stripe h-1.5 w-full shrink-0" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />

        <header className="shrink-0 flex items-start justify-between gap-4 border-b border-lavender/30 px-4 sm:px-6 py-4">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-purple bg-lavender/20 inline-block px-2.5 py-1 rounded-sm">
              {selectedEvent.kind || t("Evento")}
            </span>
            <h3
              id="event-modal-title"
              className="font-heading font-black text-xl sm:text-2xl text-ink uppercase mt-2 break-words"
            >
              {selectedEvent.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label={t("Fechar")}
            className="text-gray hover:text-purple p-1 transition-colors shrink-0"
          >
            <Icon name="X" size="md" />
          </button>
        </header>

        {/* Em ecrãs grandes cada secção tem o seu próprio scroll; em ecrãs pequenos empilham */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-lavender/30">
          {/* Secção 1: detalhes do evento e feedback */}
          <section className="flex flex-col lg:min-h-0" aria-label={t("Detalhes do evento")}>
            <div className="flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono text-gray-dark border-b border-lavender/20 pb-4">
                <div className="flex items-center gap-2">
                  <Icon name="MapPin" size="sm" className="text-purple/70 shrink-0" />
                  <span className="truncate">{selectedEvent.location || t("Campus 42")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Calendar" size="sm" className="text-purple/70 shrink-0" />
                  <span>{formatDate(selectedEvent.beginAt, locale)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Clock" size="sm" className="text-purple/70 shrink-0" />
                  <span>{formatTimeRange(selectedEvent.beginAt, selectedEvent.endAt, locale)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Users" size="sm" className="text-purple/70 shrink-0" />
                  <span>
                    {t("{n} / {max} inscritos", { n: selectedEvent.subscribers ?? 0, max: selectedEvent.maxPeople || "∞" })}
                  </span>
                </div>
              </div>

              {selectedEvent.description && <Markdown>{selectedEvent.description}</Markdown>}

              <div className="flex items-center justify-between rounded-sm border border-lavender/30 bg-lavender/5 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Icon name="Star" size="sm" className="text-turquoise" />
                  <span className="text-[11px] font-bold uppercase tracking-widest text-purple">
                    {t("Avaliação média")}
                  </span>
                </div>
                <span className="text-sm font-mono font-bold text-ink">
                  {eventRatingQuery.isLoading
                    ? "..."
                    : `${(ratingSummary?.average ?? 0).toFixed(1)}/5`}
                  <span className="ml-2 text-[10px] font-normal text-gray">
                    ({t("{n} avaliações", { n: ratingSummary?.total ?? 0 })})
                  </span>
                </span>
              </div>

              {feedbackError && (
                <div className="rounded-sm border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {feedbackError}
                </div>
              )}

              {feedbackSuccess ? (
                <div className="py-6 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-turquoise/20 text-turquoise flex items-center justify-center mx-auto">
                    <Icon name="Check" size="md" />
                  </div>
                  <p className="font-bold text-sm text-ink uppercase">
                    {t("Avaliação enviada com sucesso!")}
                  </p>
                </div>
              ) : (
                <div className="rounded-sm border border-lavender/30 bg-lavender/5 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-[11px] font-bold uppercase tracking-widest text-purple">
                      {t("O teu feedback")}
                    </h4>
                    {hasSubmittedAll && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-turquoise">
                        {t("Enviado")}
                      </span>
                    )}
                  </div>

                  {myEventFeedbackQuery.isLoading ? (
                    <div className="space-y-2">
                      <div className="h-8 rounded-sm bg-lavender/10 animate-pulse" />
                      <div className="h-20 rounded-sm bg-lavender/10 animate-pulse" />
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2 justify-center py-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            disabled={!canRate}
                            onClick={() => setRating(star)}
                            aria-label={star > 1 ? t("{n} estrelas", { n: star }) : t("1 estrela")}
                            className={`transition-colors disabled:cursor-default ${star <= displayedRating ? "text-turquoise" : "text-gray"
                              }`}
                          >
                            <Icon
                              name="Star"
                              size="lg"
                              fill={star <= displayedRating ? "currentColor" : "none"}
                            />
                          </button>
                        ))}
                      </div>
                      {!canRate && (
                        <p className="text-center text-[10px] font-mono text-gray">
                          Já avaliaste este evento com {myRating.rating}/5.
                        </p>
                      )}

                      <div className="space-y-2 mt-3">
                        <label
                          htmlFor="event-comment"
                          className="text-[11px] font-bold text-purple/80 uppercase tracking-widest block"
                        >
                          {t("Comentário adicional")}
                        </label>
                        <textarea
                          id="event-comment"
                          value={displayedComment}
                          onChange={(e) => setComment(e.target.value)}
                          readOnly={!canComment}
                          maxLength={1000}
                          placeholder={t("O que achou deste evento?")}
                          rows={4}
                          className="w-full px-3 py-2 border border-lavender/50 rounded-sm text-sm focus:outline-none focus:border-turquoise focus:ring-1 focus:ring-turquoise read-only:bg-lavender/10 read-only:text-gray-dark"
                        />
                      </div>

                      {canComment && (
                        <label className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-purple uppercase tracking-wide">
                          <input
                            type="checkbox"
                            checked={isAnonymous}
                            onChange={(e) => setIsAnonymous(e.target.checked)}
                            className="h-4 w-4 rounded border-lavender/60 text-purple focus:ring-purple"
                          />
                          {t("Publicar anonimamente")}
                        </label>
                      )}

                      <div className="flex gap-3 pt-4">
                        <button
                          type="button"
                          onClick={closeModal}
                          className="flex-1 border border-lavender text-xs font-bold uppercase py-3 text-purple rounded-sm hover:bg-lavender/10 transition-colors"
                        >
                          {hasSubmittedAll ? t("Fechar") : t("Cancelar")}
                        </button>
                        {!hasSubmittedAll && (
                          <button
                            disabled={isSubmitting}
                            type="submit"
                            className="flex-1 bg-purple text-white text-xs font-bold uppercase py-3 rounded-sm hover:bg-purple-dark transition-colors shadow-sm disabled:opacity-50"
                          >
                            {isSubmitting ? t("A enviar...") : t("Enviar feedback")}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Secção 2: comentários */}
          <section className="flex flex-col lg:min-h-0" aria-labelledby="event-comments-title">
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-6 pb-3">
              <h4
                id="event-comments-title"
                className="text-[11px] font-bold uppercase tracking-widest text-purple"
              >
                {t("Comentários do evento")}
              </h4>
              <span className="text-[10px] font-mono text-gray">
                {t("{n} total", { n: commentsPagination?.total ?? 0 })}
              </span>
            </div>

            <div className="flex-1 lg:overflow-y-auto px-4 sm:px-6 pb-4">
              {commentsQuery.isLoading ? (
                <div className="space-y-2">
                  <div className="h-16 rounded-sm bg-lavender/10 animate-pulse" />
                  <div className="h-16 rounded-sm bg-lavender/10 animate-pulse" />
                </div>
              ) : comments.length ? (
                <div className="space-y-3">
                  {comments.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-sm border border-lavender/20 bg-lavender/5 p-3"
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-gray mb-2">
                        {entry.isAnonymous ?
                          <span className="truncate">
                            {t("Anónimo")}
                          </span>
                          :
                          <Link href={entry.author?.login ? `https://profile.intra.42.fr/users/${entry.author.login}` : "#"} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
                            <span className="truncate">
                              {entry.author?.displayName || t("Utilizador")} ({entry.author?.login || t("desconhecido")})
                            </span>
                          </Link>
                        }
                        <span className="shrink-0">{formatDate(entry.createdAt, locale)}</span>
                      </div>
                      <p className="text-sm text-ink leading-relaxed whitespace-pre-line break-words">
                        {entry.content}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray">{t("Ainda não há comentários neste evento.")}</p>
              )}
            </div>

            {(commentsPagination?.totalPages ?? 0) > 1 && (
              <div className="shrink-0 border-t border-lavender/30 px-4 sm:px-6 py-3">
                {paginationControls(commentsPagination, setCommentsPage)}
              </div>
            )}
          </section>

          {/* Secção 3: participantes */}
          <section className="flex flex-col lg:min-h-0 bg-lavender/5" aria-labelledby="event-users-title">
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-6 pb-3">
              <h4
                id="event-users-title"
                className="text-[11px] font-bold uppercase tracking-widest text-purple"
              >
                {t("Participantes")}
              </h4>
              <span className="text-[10px] font-mono text-gray">
                {usersPagination?.total ?? 0}
              </span>
            </div>

            <div className="flex-1 lg:overflow-y-auto px-4 sm:px-6 pb-4">
              {eventUsersQuery.isLoading ? (
                <div className="space-y-2">
                  <div className="h-12 rounded-sm bg-lavender/10 animate-pulse" />
                  <div className="h-12 rounded-sm bg-lavender/10 animate-pulse" />
                </div>
              ) : eventUsers.length ? (
                <div className="space-y-2">
                  {eventUsers.map((user) => (
                    <div
                      key={user.intraId}
                      className="flex items-center justify-between gap-3 rounded-sm border border-lavender/20 bg-surface px-3 py-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {typeof user.imageUrl === "string" && user.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveAvatarUrl(user.imageUrl)!}
                            alt={user.displayName}
                            className="h-8 w-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-lavender/30 text-purple flex items-center justify-center shrink-0">
                            <Icon name="User" size="sm" />
                          </div>
                        )}
                        <Link href={`https://profile.intra.42.fr/users/${user.login}`} className="hover:underline truncate flex items-center gap-3 min-w-0" target="_blank" rel="noopener noreferrer">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-ink truncate">
                              {user.displayName}
                            </div>
                            <div className="text-[10px] font-mono text-gray">{user.login}</div>
                          </div>
                        </Link>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-1 rounded-sm shrink-0 ${user.checkedOut
                          ? "bg-purple/10 text-purple"
                          : user.checkedIn
                            ? "bg-turquoise/20 text-turquoise"
                            : "bg-gray/10 text-gray"
                          }`}
                      >
                        {user.checkedOut ? t("Check-out") : user.checkedIn ? t("Check-in") : t("Sem check-in")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray">{t("Nenhum participante registado.")}</p>
              )}
            </div>

            {(usersPagination?.totalPages ?? 0) > 1 && (
              <div className="shrink-0 border-t border-lavender/30 px-4 sm:px-6 py-3">
                {paginationControls(usersPagination, setStudentsPage)}
              </div>
            )}
          </section>
        </div>
      </form>
    </div>
  );

  return (
    <div className="animate-fade-in space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <h1 className="font-heading font-black text-2xl text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Eventos")}
          </h1>
          <p className="text-xs text-gray mt-1">
            {t("Agenda oficial de atividades e workshops do Campus 42 Luanda")}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono bg-purple/5 border border-purple/10 px-3 py-1.5 rounded-sm text-purple font-bold self-start sm:self-auto">
          <Icon name="Calendar" size="sm" className="text-purple" />
          <span>{t("{n} Eventos", { n: eventsData?.pagination?.total ?? events.length })}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading &&
          Array.from({ length: 6 }).map((_, index) => <CardSkeleton key={index} />)}

        {!isLoading && events.length === 0 && (
          <EmptyState
            icon="CalendarOff"
            title={t("Nenhum evento disponível")}
            description={t("Não existem eventos agendados para este momento no campus.")}
          />
        )}

        {!isLoading &&
          events.map((event) => (
            <div
              key={event.id}
              className="bg-surface border border-lavender/30 shadow-sm hover:shadow-md transition-all flex flex-col rounded-sm overflow-hidden group"
            >
              <div className="p-4 sm:p-6 space-y-4 flex flex-col h-full">
                <div>
                  <span className="text-[10px] font-bold uppercase px-2.5 py-1 bg-lavender/20 text-purple tracking-widest rounded-sm mb-3 inline-block">
                    {event.kind || t("Evento Comum")}
                  </span>
                  <h3 className="font-heading font-black text-xl leading-tight text-ink break-words">
                    {event.name}
                  </h3>
                  <p className="text-sm text-gray mt-2 line-clamp-2">{stripMarkdown(event.description)}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs font-mono text-gray-dark border-t border-b border-lavender/20 py-4">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon name="MapPin" size="sm" className="text-purple/70 shrink-0" />
                    <span className="truncate">{event.location || t("Campus 42")}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon name="Calendar" size="sm" className="text-purple/70 shrink-0" />
                    <span>{formatDate(event.beginAt, locale)}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon name="Clock" size="sm" className="text-purple/70 shrink-0" />
                    <span>{formatTimeRange(event.beginAt, event.endAt, locale)}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon name="Users" size="sm" className="text-purple/70 shrink-0" />
                    <span>
                      {event.subscribers ?? 0} / {event.maxPeople || "∞"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openModal(event)}
                  className="mt-auto self-start inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm border border-purple/20 bg-purple/5 text-[10px] font-bold uppercase tracking-wide text-purple transition-all hover:bg-purple hover:text-white"
                >
                  <Icon name="Star" size="sm" />
                  {t("Deixar Feedback")}
                </button>
              </div>
            </div>
          ))}
      </div>

      {/* Portal para o body: o .animate-fade-in do contentor aplica transform,
          o que faria o "fixed" do modal ficar relativo à página e não ao ecrã */}
      {modal && createPortal(modal, document.body)}
    </div>
  );
}
