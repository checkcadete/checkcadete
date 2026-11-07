"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Icon } from "@/components/common/Icon";
import { useMeals } from "@/shared/hooks/useMeals";
import { useAuth } from "@/shared/hooks/useAuth";
import {
  createMealReview,
  getMyMealReview,
  listMealReviews,
} from "@/shared/api/generated/refeições-avaliações/refeições-avaliações";
import { listMealReceptions } from "@/shared/api/generated/refeições-recepção/refeições-recepção";
import { MealType } from "@/shared/api/generated/models";
import type {
  CreateMealReviewDto,
  MealResponseDto,
  PaginationResponseDto,
} from "@/shared/api/generated/models";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE, type Locale } from "@/shared/i18n/config";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

const MEALS_PER_PAGE = 12;
const REVIEWS_PER_PAGE = 5;
const RECEPTIONS_PER_PAGE = 10;
// Imagem da refeição ou, quando não existe, um marcador com as cores da marca
function MealImage({ meal, className }: { meal: MealResponseDto; className: string }) {
  if (meal.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={meal.imageUrl} alt={meal.name} className={className} />;
  }

  return (
    <div
      role="img"
      aria-label={meal.name}
      className={`${className} flex items-center justify-center bg-purple-mid text-turquoise/70`}
    >
      <Icon name="UtensilsCrossed" size={48} strokeWidth={1.5} />
    </div>
  );
}

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: "Pequeno-almoço",
  MORNING_SNACK: "Lanche da manhã",
  LUNCH: "Almoço",
  AFTERNOON_SNACK: "Lanche da tarde",
  DINNER: "Jantar",
};

type MealFilter = "ALL" | MealType;
const FILTERS: MealFilter[] = [
  "ALL",
  MealType.BREAKFAST,
  MealType.MORNING_SNACK,
  MealType.LUNCH,
  MealType.AFTERNOON_SNACK,
  MealType.DINNER,
];

type ApiError = {
  status?: number;
  message?: string;
  response?: { status?: number; data?: { message?: string | string[] } };
};

const getErrorStatus = (error: unknown) =>
  (error as ApiError)?.response?.status ?? (error as ApiError)?.status;

const getErrorMessage = (error: unknown, fallback: string) => {
  const message = (error as ApiError)?.response?.data?.message;
  if (Array.isArray(message)) return message.join(" ");
  return message || (error as ApiError)?.message || fallback;
};

const formatDate = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Date(value).toLocaleDateString(INTL_LOCALE[locale], {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "--";

const formatDateTime = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Date(value).toLocaleString(INTL_LOCALE[locale], {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
    : "--";

function PaginationControls({
  pagination,
  onChange,
  dark = false,
}: {
  pagination?: PaginationResponseDto;
  onChange: (page: number) => void;
  dark?: boolean;
}) {
  const { t } = useI18n();
  if (!pagination || pagination.totalPages <= 1) return null;

  const buttonClass = `text-xs font-bold uppercase disabled:opacity-40 ${dark ? "text-turquoise" : "text-purple"
    }`;

  return (
    <div className="flex items-center justify-between gap-4">
      <button
        type="button"
        disabled={!pagination.hasPreviousPage}
        onClick={() => onChange(pagination.page - 1)}
        className={buttonClass}
      >
        {t("Anterior")}
      </button>
      <span className={`text-[10px] font-mono ${dark ? "text-lavender" : "text-gray"}`}>
        {t("Página")} {pagination.page}/{pagination.totalPages}
      </span>
      <button
        type="button"
        disabled={!pagination.hasNextPage}
        onClick={() => onChange(pagination.page + 1)}
        className={buttonClass}
      >
        {t("Seguinte")}
      </button>
    </div>
  );
}

// Regras da copa mostradas no aviso da página de refeições.
const COPA_RULES = [
  {
    icon: "Refrigerator",
    title: "Marmitas no Frigorífico",
    text: "Obrigatoriamente armazenadas dentro do frigorífico com NOME e DATA. Marmitas deixadas fora do frigorífico serão descartadas imediatamente para evitar riscos biológicos.",
  },
  {
    icon: "Tag",
    title: "Lancheiras Identificadas",
    text: "Devem estar obrigatoriamente identificadas com o NOME do(a) cadete. Lancheiras sem identificação serão descartadas pelo staff.",
  },
  {
    icon: "UtensilsCrossed",
    title: "Uso Exclusivo da Copa",
    text: "Espaço estritamente para refeições. É proibido usar a copa para jogos ou computadores pessoais (utilizar a zona de descompressão ou biblioteca).",
  },
  {
    icon: "SprayCan",
    title: "Regra 'Usou, Limpou!'",
    text: "Lavar copos, pratos, talheres e bases após o uso e manter a bancada limpa. Convivência ordeira e sem ruído excessivo no refeitório.",
  },
];

export default function CadetMealsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { t, locale } = useI18n();

  const [filterType, setFilterType] = useState<MealFilter>("ALL");
  const [mealsPage, setMealsPage] = useState(1);

  const { meals, pagination: mealsPagination, isLoadingMeals, isErrorMeals } = useMeals({
    ...(user?.cursusId ? { cursusId: user.cursusId } : {}),
    ...(filterType !== "ALL" ? { type: filterType } : {}),
    page: mealsPage,
    perPage: MEALS_PER_PAGE,
  });

  const [selectedMeal, setSelectedMeal] = useState<MealResponseDto | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [receptionsPage, setReceptionsPage] = useState(1);
  const [reviewFeedback, setReviewFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);
  const [showRulesNotice, setShowRulesNotice] = useState(true);

  const selectedMealId = selectedMeal?.id ?? null;

  const myReviewQuery = useQuery({
    queryKey: ["myMealReview", selectedMealId],
    enabled: !!selectedMealId,
    queryFn: ({ signal }) => getMyMealReview(selectedMealId!, undefined, signal),
  });

  const reviewsQuery = useQuery({
    queryKey: ["mealReviews", selectedMealId, reviewsPage],
    enabled: !!selectedMealId,
    queryFn: ({ signal }) =>
      listMealReviews(
        selectedMealId!,
        { page: reviewsPage, perPage: REVIEWS_PER_PAGE },
        undefined,
        signal,
      ),
  });

  const receptionsQuery = useQuery({
    queryKey: ["mealReceptions", selectedMealId, receptionsPage],
    enabled: !!selectedMealId,
    queryFn: ({ signal }) =>
      listMealReceptions(
        selectedMealId!,
        { page: receptionsPage, perPage: RECEPTIONS_PER_PAGE },
        undefined,
        signal,
      ),
  });

  const myReview = myReviewQuery.data?.data ?? null;
  const hasReviewed = !!myReview;
  const displayedRating = myReview ? myReview.rating : rating;
  const displayedComment = myReview ? (myReview.comment ?? "") : comment;

  const reviews = reviewsQuery.data?.data ?? [];
  const reviewsSummary = reviewsQuery.data?.summary;
  const receptions = receptionsQuery.data?.data ?? [];

  const openModal = (meal: MealResponseDto) => {
    setSelectedMeal(meal);
    setRating(0);
    setComment("");
    setIsAnonymous(false);
    setReviewsPage(1);
    setReceptionsPage(1);
    setReviewFeedback(null);
  };

  const closeModal = () => setSelectedMeal(null);

  // Bloqueia o scroll da página e permite fechar com ESC enquanto o modal está aberto
  useEffect(() => {
    if (!selectedMeal) return;

    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedMeal(null);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedMeal]);

  const createReviewMutation = useMutation({
    mutationFn: ({ mealId, data }: { mealId: string; data: CreateMealReviewDto }) =>
      createMealReview(mealId, data),
    onSuccess: async (_, { mealId }) => {
      setReviewFeedback({ type: "success", message: t("Avaliação submetida com sucesso!") });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["myMealReview", mealId] }),
        queryClient.invalidateQueries({ queryKey: ["mealReviews", mealId] }),
      ]);
    },
    onError: async (error, { mealId }) => {
      if (getErrorStatus(error) === 409) {
        await queryClient.invalidateQueries({ queryKey: ["myMealReview", mealId] });
        setReviewFeedback({ type: "error", message: t("Já avaliaste esta refeição.") });
        return;
      }
      setReviewFeedback({
        type: "error",
        message: getErrorMessage(error, t("Erro ao submeter avaliação.")),
      });
    },
  });

  const submitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeal || hasReviewed) return;

    if (rating === 0) {
      setReviewFeedback({ type: "error", message: t("Selecione pelo menos uma estrela.") });
      return;
    }

    setReviewFeedback(null);
    createReviewMutation.mutate({
      mealId: selectedMeal.id,
      data: {
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        isAnonymous,
      },
    });
  };

  const changeFilter = (filter: MealFilter) => {
    setFilterType(filter);
    setMealsPage(1);
  };

  const feedbackBox = (feedback: { type: "success" | "error"; message: string } | null) =>
    feedback && (
      <div
        className={`rounded-sm border px-3 py-2 text-xs font-bold ${feedback.type === "success"
          ? "border-turquoise/40 bg-turquoise/10 text-purple"
          : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
      >
        {feedback.message}
      </div>
    );

  const modal = selectedMeal && (
    <div
      className="fixed inset-0 z-[100] bg-purple-deep/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meal-modal-title"
    >
      <div className="bg-surface w-full h-full flex flex-col shadow-2xl animate-fade-in sm:rounded-sm overflow-hidden relative">
        <div className="bg-42-stripe h-1.5 w-full shrink-0" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />

        <header className="shrink-0 flex items-start justify-between gap-4 border-b border-lavender/30 px-4 sm:px-6 py-4">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-purple bg-lavender/20 inline-block px-2.5 py-1 rounded-sm">
              {t(MEAL_TYPE_LABELS[selectedMeal.type])}
            </span>
            <h3
              id="meal-modal-title"
              className="font-heading font-black text-xl sm:text-2xl text-ink uppercase mt-2 break-words"
            >
              {selectedMeal.name}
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

        <div
          className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-lavender/30"
        >
          {/* Secção 1: detalhes e a minha avaliação */}
          <section className="flex flex-col lg:min-h-0" aria-label={t("Detalhes da refeição")}>
            <form onSubmit={submitReview} className="flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-5">
              <MealImage
                meal={selectedMeal}
                className="w-full aspect-[16/9] object-cover rounded-sm"
              />

              <div className="grid grid-cols-2 gap-3 text-xs font-mono text-gray-dark border-b border-lavender/20 pb-4">
                <div className="flex items-center gap-2">
                  <Icon name="Calendar" size="sm" className="text-purple/70 shrink-0" />
                  <span>{formatDate(selectedMeal.createdAt, locale)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Utensils" size="sm" className="text-purple/70 shrink-0" />
                  <span>{t("{n} doses", { n: selectedMeal.quantity })}</span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-sm border border-lavender/30 bg-lavender/5 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Icon name="Star" size="sm" className="text-turquoise" />
                  <span className="text-[11px] font-bold uppercase tracking-widest text-purple">
                    {t("Avaliação média")}
                  </span>
                </div>
                <span className="text-sm font-mono font-bold text-ink">
                  {reviewsQuery.isLoading
                    ? "..."
                    : `${(reviewsSummary?.average ?? 0).toFixed(1)}/5`}
                  <span className="ml-2 text-[10px] font-normal text-gray">
                    ({t("{n} avaliações", { n: reviewsSummary?.total ?? 0 })})
                  </span>
                </span>
              </div>

              {reviewsSummary && reviewsSummary.total > 0 && (
                <div className="space-y-1.5">
                  {["5", "4", "3", "2", "1"].map((star) => {
                    const count = Number(reviewsSummary.distribution?.[star] ?? 0);
                    const percent = (count / reviewsSummary.total) * 100;
                    return (
                      <div key={star} className="flex items-center gap-2 text-[10px] font-mono text-gray">
                        <span className="w-3 text-right">{star}</span>
                        <Icon name="Star" size={10} className="text-turquoise" />
                        <div className="flex-1 h-1.5 bg-lavender/20 rounded-full overflow-hidden">
                          <div className="h-full bg-turquoise" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="w-6 text-right">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {feedbackBox(reviewFeedback)}

              <div className="rounded-sm border border-lavender/30 bg-lavender/5 p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-purple">
                    {t("A tua avaliação")}
                  </h4>
                  {hasReviewed && (
                    <span className="text-[10px] font-bold uppercase tracking-widest text-turquoise">
                      {t("Enviada")}
                    </span>
                  )}
                </div>

                {myReviewQuery.isLoading ? (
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
                          disabled={hasReviewed}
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

                    <div className="space-y-2 mt-3">
                      <label
                        htmlFor="meal-comment"
                        className="text-[11px] font-bold text-purple/80 uppercase tracking-widest block"
                      >
                        {t("Comentário (opcional)")}
                      </label>
                      <textarea
                        id="meal-comment"
                        value={displayedComment}
                        onChange={(e) => setComment(e.target.value)}
                        readOnly={hasReviewed}
                        placeholder={hasReviewed ? t("Sem comentário.") : t("Como estava a comida?")}
                        rows={3}
                        className="w-full px-3 py-2 border border-lavender/50 rounded-sm text-sm focus:outline-none focus:border-turquoise focus:ring-1 focus:ring-turquoise read-only:bg-lavender/10 read-only:text-gray-dark"
                      />
                    </div>

                    {!hasReviewed && (
                      <label className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-purple uppercase tracking-wide">
                        <input
                          type="checkbox"
                          checked={isAnonymous}
                          onChange={(e) => setIsAnonymous(e.target.checked)}
                          className="h-4 w-4 rounded border-lavender/60 text-purple focus:ring-purple"
                        />
                        {t("Avaliar anonimamente")}
                      </label>
                    )}

                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={closeModal}
                        className="flex-1 border border-lavender text-xs font-bold uppercase py-3 text-purple rounded-sm hover:bg-lavender/10 transition-colors"
                      >
                        {hasReviewed ? t("Fechar") : t("Cancelar")}
                      </button>
                      {!hasReviewed && (
                        <button
                          disabled={rating === 0 || createReviewMutation.isPending}
                          type="submit"
                          className="flex-1 bg-purple text-white text-xs font-bold uppercase py-3 rounded-sm hover:bg-purple-dark transition-colors shadow-sm disabled:opacity-50"
                        >
                          {createReviewMutation.isPending ? t("A submeter...") : t("Enviar avaliação")}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </form>
          </section>

          {/* Secção 2: avaliações da comunidade */}
          <section className="flex flex-col lg:min-h-0" aria-labelledby="meal-reviews-title">
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-6 pb-3">
              <h4
                id="meal-reviews-title"
                className="text-[11px] font-bold uppercase tracking-widest text-purple"
              >
                {t("Avaliações")}
              </h4>
              <span className="text-[10px] font-mono text-gray">
                {t("{n} total", { n: reviewsQuery.data?.pagination.total ?? 0 })}
              </span>
            </div>

            <div className="flex-1 lg:overflow-y-auto px-4 sm:px-6 pb-4">
              {reviewsQuery.isLoading ? (
                <div className="space-y-2">
                  <div className="h-16 rounded-sm bg-lavender/10 animate-pulse" />
                  <div className="h-16 rounded-sm bg-lavender/10 animate-pulse" />
                </div>
              ) : reviews.length ? (
                <div className="space-y-3">
                  {reviews.map((review) => (
                    <div
                      key={review.id}
                      className="rounded-sm border border-lavender/20 bg-lavender/5 p-3"
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-gray mb-2">
                        {review.isAnonymous || !review.user ? (
                          <span className="truncate">{t("Anónimo")}</span>
                        ) : (
                          <a
                            href={`https://profile.intra.42.fr/users/${review.user.login}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate hover:underline"
                          >
                            {review.user.displayName || t("Utilizador")} ({review.user.login || t("desconhecido")})
                          </a>
                        )}
                        <span className="shrink-0">{formatDate(review.createdAt, locale)}</span>
                      </div>
                      <div className="flex gap-0.5 text-turquoise mb-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Icon
                            key={star}
                            name="Star"
                            size={12}
                            className={star <= review.rating ? "" : "text-gray/40"}
                            fill={star <= review.rating ? "currentColor" : "none"}
                          />
                        ))}
                      </div>
                      {review.comment && (
                        <p className="text-sm text-ink leading-relaxed whitespace-pre-line break-words">
                          {review.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray">{t("Ainda não há avaliações para esta refeição.")}</p>
              )}
            </div>

            {(reviewsQuery.data?.pagination.totalPages ?? 0) > 1 && (
              <div className="shrink-0 border-t border-lavender/30 px-4 sm:px-6 py-3">
                <PaginationControls
                  pagination={reviewsQuery.data?.pagination}
                  onChange={setReviewsPage}
                />
              </div>
            )}
          </section>

          {/* Secção 3: estudantes que já receberam a refeição */}
          <section className="flex flex-col lg:min-h-0 bg-lavender/5" aria-labelledby="meal-receptions-title">
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-6 pb-3">
              <h4
                id="meal-receptions-title"
                className="text-[11px] font-bold uppercase tracking-widest text-purple"
              >
                {t("Recepções")}
              </h4>
              <span className="text-[10px] font-mono text-gray">
                {t("{received} / {total} doses", { received: receptionsQuery.data?.pagination.total ?? 0, total: selectedMeal.quantity })}
              </span>
            </div>

            <div className="flex-1 lg:overflow-y-auto px-4 sm:px-6 pb-4">
              {receptionsQuery.isLoading ? (
                <div className="space-y-2">
                  <div className="h-12 rounded-sm bg-lavender/10 animate-pulse" />
                  <div className="h-12 rounded-sm bg-lavender/10 animate-pulse" />
                </div>
              ) : receptionsQuery.isError ? (
                <p className="text-sm text-rose-700">
                  {getErrorMessage(receptionsQuery.error, t("Erro ao carregar as recepções."))}
                </p>
              ) : receptions.length ? (
                <div className="space-y-2">
                  {receptions.map((reception) => (
                    <div
                      key={reception.id}
                      className="flex items-center justify-between gap-3 rounded-sm border border-lavender/20 bg-surface px-3 py-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {reception.student.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveAvatarUrl(reception.student.imageUrl)!}
                            alt={reception.student.displayName}
                            className="h-8 w-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-lavender/30 text-purple flex items-center justify-center shrink-0">
                            <Icon name="User" size="sm" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <a href={`https://profile.intra.42.fr/users/${reception.student.login}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline">
                            <div className="text-sm font-bold text-ink truncate">
                              {reception.student.displayName || t("Utilizador")}
                            </div>
                            <div className="text-[10px] font-mono text-gray">
                              {reception.student.login || t("desconhecido")}
                            </div>
                          </a>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-gray shrink-0">
                        {formatDateTime(reception.receivedAt, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray">{t("Nenhum estudante recebeu esta refeição ainda.")}</p>
              )}
            </div>

            {(receptionsQuery.data?.pagination.totalPages ?? 0) > 1 && (
              <div className="shrink-0 border-t border-lavender/30 px-4 sm:px-6 py-3">
                <PaginationControls
                  pagination={receptionsQuery.data?.pagination}
                  onChange={setReceptionsPage}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );

  return (
    <div className="animate-fade-in space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <h1 className="font-heading font-black text-2xl text-ink uppercase flex items-center gap-2">
          <span className="text-turquoise">_</span>{t("Refeições")}
        </h1>
        <div className="flex flex-wrap gap-1 border border-lavender/30 bg-lavender/10 p-1 rounded-sm self-start">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => changeFilter(filter)}
              className={`px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-all rounded-sm ${filterType === filter
                ? "bg-purple text-white shadow-sm"
                : "text-purple/70 hover:text-purple"
                }`}
            >
              {filter === "ALL" ? t("Todas") : t(MEAL_TYPE_LABELS[filter])}
            </button>
          ))}
        </div>
      </div>

      {/* Aviso oficial: regras da copa e do refeitório */}
      <section
        aria-labelledby="copa-rules-title"
        className="relative overflow-hidden rounded-sm border border-lavender/40 bg-surface shadow-sm"
      >
        <div className="absolute top-0 bottom-0 left-0 w-1 bg-amber-500" />

        <div className="flex flex-col gap-3 p-4 pl-5 sm:flex-row sm:items-center sm:justify-between sm:p-5 sm:pl-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-amber-200 bg-amber-50 text-amber-600">
              <Icon name="AlertTriangle" size="sm" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-widest text-amber-700 uppercase">
                {t("AVISO IMPORTANTE • 42 LUANDA")}
              </p>
              <h2
                id="copa-rules-title"
                className="font-heading text-sm font-black tracking-tight text-ink uppercase break-words"
              >
                {t("Regras da Copa, Refeitório & Armazenamento de Alimentos")}
              </h2>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 sm:pl-0">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-lavender/40 bg-lavender/10 px-2.5 py-1 font-mono text-[11px] font-bold text-purple-deep">
              <Icon name="Clock" size="xs" className="text-purple" />
              7h30 — 18h00
            </span>
            <button
              type="button"
              onClick={() => setShowRulesNotice((prev) => !prev)}
              aria-expanded={showRulesNotice}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-purple/30 px-2.5 py-1 text-[11px] font-bold text-purple transition-colors hover:bg-purple hover:text-white"
            >
              {showRulesNotice ? t("Recolher") : t("Ver Regras")}
              <Icon
                name="ChevronDown"
                size="xs"
                className={`transition-transform ${showRulesNotice ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {showRulesNotice && (
          <div className="space-y-3 border-t border-lavender/30 p-4 pl-5 text-xs leading-relaxed sm:p-5 sm:pl-6">
            <div className="flex gap-3 rounded-sm border border-lavender/30 bg-lavender/10 p-3">
              <Icon name="Info" size="sm" className="mt-0.5 text-purple" />
              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold text-ink">
                  {t("5 Tipos de Refeição (7h30 às 18h00) & Responsabilidade do Cadete:")}
                </p>
                <p className="text-[11px] text-gray-600">
                  {t(
                    "O campus disponibiliza 5 tipos de refeições diárias: Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar (período: 7h30 às 18h00). ATENÇÃO: A partir do momento em que as refeições entram na copa ou são recolhidas, a sua guarda, acondicionamento e conservação são da inteira responsabilidade do cadete.",
                  )}
                </p>
              </div>
            </div>

            <ul className="grid grid-cols-1 gap-2 text-[11px] md:grid-cols-2">
              {COPA_RULES.map((rule) => (
                <li
                  key={rule.title}
                  className="flex gap-3 rounded-sm border border-lavender/30 bg-surface p-3"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-purple/10 text-purple">
                    <Icon name={rule.icon} size="sm" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-black tracking-wide text-purple-deep uppercase">
                      {t(rule.title)}
                    </p>
                    <p className="text-gray-600">{t(rule.text)}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-col justify-between gap-2 border-t border-lavender/30 pt-3 text-[11px] sm:flex-row sm:items-center">
              <span className="flex items-start gap-1.5 font-semibold text-rose-700">
                <Icon name="ShieldAlert" size="xs" className="mt-0.5" />
                {t(
                  "Incumprimento sujeita a TIGs, suspensões e dedução de pontos na avaliação coletiva de todos.",
                )}
              </span>
              <Link
                href="/cadet/como-usar"
                className="inline-flex shrink-0 items-center gap-1 font-bold tracking-wider text-purple uppercase hover:underline"
              >
                {t("Ver Guia Completo")}
                <Icon name="ArrowRight" size="xs" />
              </Link>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoadingMeals && (
          <div className="col-span-full py-20 flex justify-center items-center">
            <div className="w-8 h-8 rounded-full border-2 border-lavender border-t-purple animate-spin" />
          </div>
        )}

        {!isLoadingMeals && isErrorMeals && (
          <div className="col-span-full py-20 text-center text-rose-700 font-bold text-sm">
            {t("Não foi possível carregar as refeições.")}
          </div>
        )}

        {!isLoadingMeals && !isErrorMeals && !meals.length && (
          <div className="col-span-full py-20 text-center text-gray flex flex-col items-center gap-4">
            <Icon name="Utensils" size="xl" className="text-lavender" />
            <p className="font-bold text-sm tracking-wide">{t("Nenhuma refeição encontrada.")}</p>
          </div>
        )}

        {!isLoadingMeals &&
          meals.map((meal) => (
            <div
              key={meal.id}
              className="relative bg-purple-deep border border-lavender/10 shadow-md hover:shadow-2xl hover:border-turquoise/50 transition-all duration-300 flex flex-col rounded-sm overflow-hidden group clip-42-corner-sm hover:-translate-y-1"
            >
              <div className="absolute top-0 bottom-0 left-0 w-1 bg-lavender/30 group-hover:bg-turquoise transition-colors duration-300 z-20" />

              <div className="relative h-44 w-full bg-purple-mid overflow-hidden">
                <MealImage
                  meal={meal}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-purple-deep via-purple-deep/40 to-transparent" />
                <div className="absolute top-3 left-3 flex gap-2 z-30">
                  <span className="text-[10px] font-bold uppercase px-2.5 py-1 bg-turquoise text-purple-dark tracking-widest rounded-sm">
                    {t(MEAL_TYPE_LABELS[meal.type])}
                  </span>
                </div>
                <div className="absolute bottom-3 left-5 right-4 text-white z-30">
                  <span className="font-mono text-[10px] text-turquoise font-bold uppercase tracking-widest">
                    {formatDate(meal.createdAt, locale)}
                  </span>
                  <h3 className="font-heading font-black text-xl leading-tight mt-0.5 uppercase tracking-tight">
                    {meal.name}
                  </h3>
                </div>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between relative z-30 ml-2">
                <div className="grid grid-cols-1 gap-3 text-center font-mono text-xs">
                  <div className="bg-purple-mid/40 border border-lavender/10 rounded-sm p-2.5">
                    <span className="text-[10px] font-bold text-lavender block uppercase tracking-widest">
                      {t("Doses")}
                    </span>
                    <span className="font-black text-turquoise text-lg">{meal.quantity}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openModal(meal)}
                  className="w-full text-xs font-black uppercase py-3 rounded-sm transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(40,230,214,0.15)] bg-turquoise text-purple-deep hover:brightness-110"
                >
                  <Icon name="Star" size="sm" />
                  {t("Avaliações e recepções")}
                </button>
              </div>
            </div>
          ))}
      </div>

      <PaginationControls pagination={mealsPagination} onChange={setMealsPage} />

      {/* Portal para o body: o .animate-fade-in do contentor aplica transform,
          o que faria o "fixed" do modal ficar relativo à página e não ao ecrã */}
      {modal && createPortal(modal, document.body)}
    </div>
  );
}
