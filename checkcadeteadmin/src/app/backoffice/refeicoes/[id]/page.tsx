"use client";

import { Col, Grid } from "@/components/layout/Grid";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { QrScannerScreen, type QrScanFeedback } from "@/components/ui/QrScannerScreen";
import { Table } from "@/components/ui/Table";
import { Toast } from "@/components/ui/Toast";
import { MealFormModal } from "@/components/meals/MealFormModal";
import { MealImageViewer } from "@/components/meals/MealImageViewer";
import { can } from "@/lib/auth/permissions";
import { ApiError } from "@/lib/http/errors";
import { mealImageUrl } from "@/lib/meals/image";
import {
  mealScanErrorFeedback,
  personFromRejection,
  readReceptionRejection,
} from "@/lib/meals/scan-feedback";
import { downloadCsv, toCsv } from "@/lib/reports/csv";
import { formatScanTime } from "@/lib/scanner/feedback";
import {
  fetchMealRoster,
  filterRoster,
  markReceived,
  type MealRosterFilter,
  type MealRosterRow,
} from "@/lib/meals/roster";
import {
  deleteMeal,
  fetchAllMealReviews,
  fetchMeal,
  fetchMealReviews,
  registerMealReception,
} from "@/lib/meals/client";
import {
  MEAL_TYPE_LABELS,
  type Meal,
  type MealReview,
  type MealReviewsSummary,
} from "@/lib/meals/types";
import { useNavigationReady } from "@/lib/navigation-context";
import {
  drawPdfHeader,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
  drawPdfTable,
  loadPdfBrand,
  savePdf,
  PDF_TABLE_WIDTH,
} from "@/lib/pdf-report";
import { useAuthStore } from "@/store/auth-store";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const REVIEWS_PER_PAGE = 20;

// Tempo que um cadete acabado de levantar continua visível na fila,
// com marca de confirmação, antes de sair da lista "Por levantar".
const JUST_RECEIVED_MS = 6000;

function formatMealDate(date: string): string {
  return new Date(date).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatReceivedAt(date: string): string {
  return new Date(date).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RefeicaoDetalhePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { ready } = useNavigationReady();
  // Editar, apagar e registar recepções (scanner) exigem MEALS:MANAGE na API.
  const canManage = useAuthStore((s) => can(s.user, "MEALS", "MANAGE"));

  const [meal, setMeal] = useState<Meal | null>(null);
  const [isLoadingMeal, setIsLoadingMeal] = useState(true);
  const [mealError, setMealError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setIsLoadingMeal(true);
      setMealError(null);
      void fetchMeal(params.id)
        .then((result) => {
          if (!cancelled) setMeal(result ?? null);
        })
        .catch((err) => {
          if (!cancelled) {
            setMeal(null);
            setMealError(
              err instanceof Error ? err.message : "Não foi possível carregar a refeição.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoadingMeal(false);
            ready();
          }
        });
    });
    return () => {
      cancelled = true;
    };
  }, [params.id, ready]);

  // ---------------------------------------------------------------------
  // Lista da refeição: TODOS os estudantes do curso, marcados com quem já
  // levantou. Junta GET /users/courses/:cursusId/students com as recepções.
  // ---------------------------------------------------------------------
  const [roster, setRoster] = useState<MealRosterRow[]>([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  // Arranca em "Por levantar": durante o serviço é a fila que interessa —
  // quem já levantou sai da lista à medida que é lido.
  const [rosterFilter, setRosterFilter] = useState<MealRosterFilter>("pending");
  /**
   * Cadetes lidos há segundos. Continuam visíveis no filtro "Por levantar"
   * com marca de confirmação durante uns instantes, em vez de desaparecerem
   * sem deixar rasto — assim o staff vê a transição acontecer.
   */
  const [justReceived, setJustReceived] = useState<Set<number>>(new Set());

  /** Estudantes já recebidos do Intra enquanto a lista ainda está a chegar. */
  const [rosterProgress, setRosterProgress] = useState<{
    loaded: number;
    total: number | null;
  } | null>(null);

  const loadRoster = useCallback(
    async (
      mealId: string,
      cursusId: number,
      {
        isCancelled = () => false,
        // Depois de um scan a lista actualiza-se por baixo, sem a trocar pelo
        // texto "A carregar" a cada leitura, e só pede as recepções.
        silent = false,
        // "Tentar novamente": volta a pedir os estudantes ao Intra.
        refreshStudents = false,
      }: { isCancelled?: () => boolean; silent?: boolean; refreshStudents?: boolean } = {},
    ) => {
      if (!silent) setIsLoadingRoster(true);
      setRosterError(null);
      try {
        const rows = await fetchMealRoster(mealId, cursusId, {
          refreshStudents,
          // A lista aparece logo com a primeira página; as seguintes juntam-se.
          onProgress: silent
            ? undefined
            : (partial, loaded, total) => {
                if (isCancelled()) return;
                setRoster(partial);
                setRosterProgress({ loaded, total });
                setIsLoadingRoster(false);
              },
        });
        if (!isCancelled()) setRoster(rows ?? []);
      } catch (err) {
        if (!isCancelled()) {
          // Uma actualização silenciosa que falhe não apaga a lista que já está no ecrã.
          if (!silent) setRoster([]);
          setRosterError(
            err instanceof Error
              ? err.message
              : "Não foi possível carregar os cadetes deste curso.",
          );
        }
      } finally {
        if (!isCancelled()) {
          setIsLoadingRoster(false);
          if (!silent) setRosterProgress(null);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!meal) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadRoster(meal.id, meal.cursusId, { isCancelled: () => cancelled });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [meal, loadRoster]);

  // ---------------------------------------------------------------------
  // Avaliações reais (GET /meals/:id/reviews) — nota, comentário e resumo.
  // ---------------------------------------------------------------------
  const [reviews, setReviews] = useState<MealReview[]>([]);
  const [reviewsSummary, setReviewsSummary] = useState<MealReviewsSummary | null>(null);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsTotalPages, setReviewsTotalPages] = useState(1);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const loadReviews = useCallback(
    async (mealId: string, page: number, isCancelled: () => boolean = () => false) => {
      setIsLoadingReviews(true);
      setReviewsError(null);
      try {
        const result = await fetchMealReviews(mealId, { page, perPage: REVIEWS_PER_PAGE });
        if (!isCancelled()) {
          setReviews(result.data);
          setReviewsSummary(result.summary);
          setReviewsTotalPages(result.pagination.totalPages || 1);
        }
      } catch (err) {
        if (!isCancelled()) {
          setReviewsError(
            err instanceof Error ? err.message : "Não foi possível carregar as avaliações.",
          );
        }
      } finally {
        if (!isCancelled()) setIsLoadingReviews(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!meal) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadReviews(meal.id, reviewsPage, () => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [meal, reviewsPage, loadReviews]);

  const [activeSection, setActiveSection] = useState<"receberam" | "avaliacoes">("receberam");
  const [receivedSearch, setReceivedSearch] = useState("");
  const [reviewSearch, setReviewSearch] = useState("");

  /** Mantém o cadete visível na fila durante alguns segundos após o scan. */
  const justReceivedTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const markJustReceived = useCallback((intraId: number) => {
    setJustReceived((previous) => new Set(previous).add(intraId));

    const timers = justReceivedTimers.current;
    clearTimeout(timers.get(intraId));
    timers.set(
      intraId,
      setTimeout(() => {
        timers.delete(intraId);
        setJustReceived((previous) => {
          const next = new Set(previous);
          next.delete(intraId);
          return next;
        });
      }, JUST_RECEIVED_MS),
    );
  }, []);

  useEffect(() => {
    const timers = justReceivedTimers.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const filteredRoster = useMemo(() => {
    const base = filterRoster(roster, rosterFilter, receivedSearch);
    if (rosterFilter !== "pending" || justReceived.size === 0) return base;

    // Reintroduz quem acabou de levantar, para a linha não sumir de repente.
    const listed = new Set(base.map((row) => row.intraId));
    const recentes = filterRoster(roster, "received", receivedSearch).filter(
      (row) => justReceived.has(row.intraId) && !listed.has(row.intraId),
    );
    return [...recentes, ...base];
  }, [roster, rosterFilter, receivedSearch, justReceived]);

  const rosterStats = useMemo(() => {
    const received = roster.filter((row) => row.receivedAt !== null).length;
    return {
      total: roster.length,
      received,
      pending: roster.length - received,
      blocked: roster.filter((row) => row.isBlocked).length,
      withoutAccount: roster.filter((row) => !row.id && !row.receivedAt).length,
    };
  }, [roster]);

  const filteredReviews = useMemo(() => {
    const term = reviewSearch.trim().toLowerCase();
    if (!term) return reviews;
    return reviews.filter(
      (review) =>
        (review.user?.displayName ?? "").toLowerCase().includes(term) ||
        (review.user?.login ?? "").toLowerCase().includes(term) ||
        (review.comment ?? "").toLowerCase().includes(term),
    );
  }, [reviews, reviewSearch]);

  // ---------------------------------------------------------------------
  // Scanner de QR Code do estudante — regista a recepção da refeição.
  // ---------------------------------------------------------------------
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<QrScanFeedback | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error";
  } | null>(null);

  // Só o 201 dá a refeição como entregue. Qualquer erro — incluindo falhas de
  // rede — mostra a recusa e nunca marca o cadete como tendo levantado.
  // O texto lido vai tal como está: é o servidor que decifra o QR Code e
  // valida campus, curso, bloqueios e repetições.
  const handleQrScan = async (rawValue: string) => {
    if (!meal) return;

    const qrCode = rawValue.trim();
    if (!qrCode) {
      setScanFeedback({
        tone: "error",
        title: "QR Code inválido",
        message: "Este código não é a credencial CheckCadete de um estudante.",
      });
      return;
    }

    try {
      const result = await registerMealReception(meal.id, qrCode);
      const { student, receivedAt } = result.data;
      // Foto que a lista do curso já conhece (a da base de dados pode faltar).
      const rosterRow = roster.find((row) => row.intraId === student.intraId);

      setScanFeedback({
        tone: "success",
        title: "Refeição entregue",
        message: result.message,
        person: {
          name: student.displayName,
          subtitle: `@${student.login}`,
          imageUrl: student.imageUrl ?? rosterRow?.imageUrl ?? null,
        },
        details: [
          { label: "Refeição", value: meal.name },
          { label: "Hora", value: formatScanTime(receivedAt) },
        ],
      });

      // Transição imediata na lista, sem esperar pelo refetch.
      setRoster((rows) => markReceived(rows, student.intraId, receivedAt));
      markJustReceived(student.intraId);
      void loadRoster(meal.id, meal.cursusId, { silent: true });
    } catch (error) {
      // Quem foi lido vem na recusa (o admin já não decifra o QR Code).
      const rejection = readReceptionRejection(error);
      const rosterRow = rejection?.student
        ? roster.find((row) => row.intraId === rejection.student?.intraId)
        : undefined;
      const person = personFromRejection(rejection, rosterRow?.imageUrl);
      setScanFeedback(mealScanErrorFeedback(error, person, rosterRow?.receivedAt ?? null));
      // Pode ter sido registado noutro telemóvel: a lista passa a mostrá-lo.
      if (error instanceof ApiError && error.status === 409) {
        void loadRoster(meal.id, meal.cursusId, { silent: true });
      }
    }
  };

  const openScanner = () => {
    setScanFeedback(null);
    setIsScannerOpen(true);
  };

  const closeScanner = () => {
    setIsScannerOpen(false);
    setScanFeedback(null);
  };

  // ---------------------------------------------------------------------
  // Editar / apagar a refeição (PATCH e DELETE /meals/:id).
  // ---------------------------------------------------------------------
  const [isMealFormOpen, setIsMealFormOpen] = useState(false);
  const [isDeleteMealOpen, setIsDeleteMealOpen] = useState(false);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const closeImageViewer = useCallback(() => setIsImageViewerOpen(false), []);
  const [isDeletingMeal, setIsDeletingMeal] = useState(false);

  const handleMealSaved = (savedMeal: Meal) => {
    setMeal(savedMeal);
    setIsMealFormOpen(false);
    setToastMessage({ title: "Refeição atualizada com sucesso.", variant: "success" });
  };

  const confirmDeleteMeal = async () => {
    if (!meal) return;
    setIsDeletingMeal(true);
    try {
      await deleteMeal(meal.id);
      router.push(`/backoffice/refeicoes?curso=${meal.cursusId}`);
    } catch (error) {
      setToastMessage({
        title: error instanceof Error ? error.message : "Não foi possível remover a refeição.",
        variant: "error",
      });
      setIsDeletingMeal(false);
    }
  };

  // ---------------------------------------------------------------------
  // Exportação de PDFs: cabeçalho com logo da 42 Luanda, estatísticas da
  // refeição e a tabela correspondente à sub-aba activa (helpers
  // partilhados em src/lib/pdf-report.ts). Busca todas as páginas antes de
  // exportar para que o PDF inclua a lista completa, não apenas a página
  // carregada no ecrã.
  // ---------------------------------------------------------------------
  const [isExportingReceberam, setIsExportingReceberam] = useState(false);
  const [isExportingAvaliacoes, setIsExportingAvaliacoes] = useState(false);

  const exportReceptionsPdf = async () => {
    if (!meal) return;
    setIsExportingReceberam(true);
    try {
      // Exporta a lista visível (respeita o filtro e a pesquisa activos).
      const rows = filteredRoster;
      const { jsPDF } = await import("jspdf");
      const brand = await loadPdfBrand();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () => drawPdfHeader(pdf, brand, "Lista do curso", meal.name);

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "CADETES", value: String(rosterStats.total) },
        { label: "LEVANTARAM", value: String(rosterStats.received) },
        { label: "POR LEVANTAR", value: String(rosterStats.pending) },
        { label: "BLOQUEADOS", value: String(rosterStats.blocked) },
      ]);
      y = drawPdfSectionTitle(pdf, y, "Lista do curso");

      drawPdfTable(
        pdf,
        y,
        ["NOME", "USER", "ESTADO", "DATA E HORA"],
        [60, 40, 35, PDF_TABLE_WIDTH - (60 + 40 + 35)],
        rows.map((row) => [
          row.displayName,
          `@${row.login}`,
          row.isBlocked ? "Bloqueado" : row.receivedAt ? "Levantou" : "Por levantar",
          row.receivedAt ? formatReceivedAt(row.receivedAt) : "—",
        ]),
        redrawHeader,
      );

      savePdf(pdf, brand, `lista-curso-${meal.id}.pdf`);
    } catch (error) {
      setToastMessage({
        title: error instanceof Error ? error.message : "Não foi possível gerar o PDF.",
        variant: "error",
      });
    } finally {
      setIsExportingReceberam(false);
    }
  };

  // Mesma lista do PDF (filtro e pesquisa activos), em CSV para o Excel
  const exportReceptionsCsv = () => {
    if (!meal) return;
    const csv = toCsv(
      ["Nome", "User", "Estado", "Recebeu em", "Motivo do bloqueio"],
      filteredRoster.map((row) => [
        row.displayName,
        `@${row.login}`,
        row.isBlocked
          ? row.blockedUntil
            ? `Bloqueado até ${new Date(row.blockedUntil).toLocaleDateString("pt-BR")}`
            : "Bloqueado (permanente)"
          : row.receivedAt
            ? "Já levantou"
            : row.id
              ? "Por levantar"
              : "Sem conta CheckCadete",
        row.receivedAt ? formatReceivedAt(row.receivedAt) : "",
        row.isBlocked ? (row.blockedReason ?? "") : "",
      ]),
    );
    downloadCsv(`lista-curso-${meal.id}.csv`, csv);
  };

  const exportReviewsPdf = async () => {
    if (!meal) return;
    setIsExportingAvaliacoes(true);
    try {
      const allReviews = await fetchAllMealReviews(meal.id);
      const { jsPDF } = await import("jspdf");
      const brand = await loadPdfBrand();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () => drawPdfHeader(pdf, brand, "Avaliações e Comentários", meal.name);

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "AVALIAÇÕES", value: String(reviewsSummary?.total ?? allReviews.length) },
        {
          label: "MÉDIA",
          value:
            reviewsSummary && reviewsSummary.average > 0 ? reviewsSummary.average.toFixed(1) : "—",
        },
      ]);
      y = drawPdfSectionTitle(pdf, y, "Comentários");
      drawPdfTable(
        pdf,
        y,
        ["NOME", "DATA", "NOTA", "COMENTÁRIO"],
        [40, 32, 15, PDF_TABLE_WIDTH - (40 + 32 + 15)],
        allReviews.map((review) => [
          review.user?.displayName ?? "Anónimo",
          formatReceivedAt(review.createdAt),
          `${review.rating}/5`,
          review.comment ?? "",
        ]),
        redrawHeader,
      );
      savePdf(pdf, brand, `avaliacoes-${meal.id}.pdf`);
    } catch (error) {
      setToastMessage({
        title: error instanceof Error ? error.message : "Não foi possível gerar o PDF.",
        variant: "error",
      });
    } finally {
      setIsExportingAvaliacoes(false);
    }
  };

  if (isLoadingMeal) {
    return (
      <div className="animate-fade-in relative z-10 space-y-8">
        <p className="text-text-muted p-8 text-center text-sm">A carregar refeição...</p>
      </div>
    );
  }

  if (!meal) {
    return (
      <div className="animate-fade-in relative z-10 space-y-8">
        <Link
          href="/backoffice/refeicoes"
          className="text-text-secondary hover:text-text-primary inline-flex items-center gap-2 text-xs font-black tracking-wider uppercase"
        >
          <Icon name="ArrowLeft" size="xs" />
          Voltar às refeições
        </Link>
        <Card elevation="md" radius="lg" cutCorner>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <Icon name="AlertTriangle" size="xl" className="text-[#B91C1C]" />
            <p className="text-text-primary font-bold">{mealError ?? "Refeição não encontrada."}</p>
            <Link href="/backoffice/refeicoes">
              <Button variant="outline" size="sm">
                Voltar à lista de refeições
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const avgRating = reviewsSummary?.average ?? 0;

  return (
    <div className="animate-fade-in relative z-10 space-y-8 pb-24 sm:pb-0">
      <Link
        href={`/backoffice/refeicoes?curso=${meal.cursusId}`}
        className="text-text-secondary hover:text-text-primary inline-flex items-center gap-2 text-xs font-black tracking-wider uppercase"
      >
        <Icon name="ArrowLeft" size="xs" />
        Voltar às refeições
      </Link>

      {/* Hero Banner 42 Luanda */}
      <div
        className="bg-brand-purple relative overflow-hidden border border-[#3E1C7E] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-brand-turquoise absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />
        <div className="relative z-10 flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <Badge variant="brand" icon="Coffee">
              {MEAL_TYPE_LABELS[meal.type] ?? meal.type}
            </Badge>
            <h1 className="mt-2 text-xl font-black tracking-tight wrap-break-word text-white uppercase sm:text-2xl">
              {meal.name}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              {formatMealDate(meal.createdAt)}
            </p>
          </div>
          {/* Em ecrãs pequenos os botões ocupam 2 por linha e o que sobra
              estica-se; a partir de xl ficam numa linha ao lado do título. */}
          <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:justify-end">
            {mealImageUrl(meal) && (
              <Button
                variant="outline"
                iconLeft="Camera"
                size="md"
                className="min-w-36 flex-1 xl:flex-none"
                onClick={() => setIsImageViewerOpen(true)}
              >
                Ver foto
              </Button>
            )}
            {canManage && (
              <>
                <Button
                  variant="outline"
                  iconLeft="Pencil"
                  size="md"
                  className="min-w-36 flex-1 xl:flex-none"
                  onClick={() => setIsMealFormOpen(true)}
                >
                  Editar
                </Button>
                <Button
                  variant="outline"
                  iconLeft="Trash2"
                  size="md"
                  className="min-w-36 flex-1 text-red-400 hover:text-red-300 xl:flex-none"
                  onClick={() => setIsDeleteMealOpen(true)}
                >
                  Apagar
                </Button>
                {/* No telemóvel o scanner está na barra fixa do fundo. */}
                <Button
                  variant="brand"
                  iconLeft="ScanLine"
                  size="md"
                  className="hidden min-w-36 flex-1 sm:inline-flex xl:flex-none"
                  onClick={openScanner}
                >
                  Escanear QR Code
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Barra fixa no telemóvel: o scanner é o uso principal deste ecrã. */}
      {canManage && (
        <div
          className="bg-brand-purple/95 fixed inset-x-0 bottom-0 z-30 border-t border-[#3E1C7E] px-4 pt-3 backdrop-blur-sm sm:hidden"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
        >
          <Button
            variant="brand"
            iconLeft="ScanLine"
            size="lg"
            className="h-14! w-full text-sm!"
            onClick={openScanner}
          >
            Escanear QR Code
          </Button>
        </div>
      )}

      {/* Estatísticas */}
      <Grid cols={12} gap="lg">
        <Col span={6} lgSpan={3}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Porções
              </CardTitle>
              <Icon name="Database" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {meal.quantity}
              </div>
            </CardContent>
          </Card>
        </Col>
        <Col span={6} lgSpan={3}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Receberam
              </CardTitle>
              <Icon name="CheckCircle2" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {rosterStats.received}
              </div>
            </CardContent>
          </Card>
        </Col>
        <Col span={6} lgSpan={3}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Avaliação Média
              </CardTitle>
              <Icon name="Star" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {avgRating > 0 ? avgRating.toFixed(1) : "—"}
              </div>
            </CardContent>
          </Card>
        </Col>
        <Col span={6} lgSpan={3}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Total de Avaliações
              </CardTitle>
              <Icon name="MessageSquare" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {reviewsSummary?.total ?? 0}
              </div>
            </CardContent>
          </Card>
        </Col>
      </Grid>

      {/* Sub-abas: Receberam / Avaliações e Comentários */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[#3E1C7E] pb-px">
        <button
          onClick={() => setActiveSection("receberam")}
          className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
            activeSection === "receberam"
              ? "text-brand-on-surface border-brand-turquoise border-b-2"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Receberam
        </button>
        <button
          onClick={() => setActiveSection("avaliacoes")}
          className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
            activeSection === "avaliacoes"
              ? "text-brand-on-surface border-brand-turquoise border-b-2"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Avaliações e Comentários
        </button>
      </div>

      {activeSection === "receberam" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>LISTA DO CURSO</CardTitle>
              <CardDescription>
                Todos os cadetes do curso desta refeição. {rosterStats.received} de{" "}
                {rosterStats.total} já levantaram.
              </CardDescription>
            </div>
            <div className="flex w-full items-center gap-2 lg:w-auto">
              <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
                <Icon
                  name="Search"
                  size="sm"
                  className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
                <Input
                  value={receivedSearch}
                  onChange={(e) => setReceivedSearch(e.target.value)}
                  placeholder="Pesquisar por nome ou user..."
                  className="w-full pl-10"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                iconLeft="Printer"
                isLoading={isExportingReceberam}
                // Com a lista a meio de chegar, o PDF sairia incompleto.
                disabled={rosterProgress !== null || isLoadingRoster}
                onClick={exportReceptionsPdf}
              >
                Imprimir
              </Button>
              <Button
                variant="outline"
                size="sm"
                iconLeft="FileSpreadsheet"
                disabled={roster.length === 0 || rosterProgress !== null || isLoadingRoster}
                onClick={exportReceptionsCsv}
              >
                CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Filtros de estado */}
            <div className="border-border/50 mb-4 flex flex-wrap items-center gap-2 border-b pb-3">
              {(
                [
                  { value: "pending", label: `Por levantar (${rosterStats.pending})` },
                  { value: "received", label: `Já levantaram (${rosterStats.received})` },
                  { value: "all", label: `Todos (${rosterStats.total})` },
                ] as { value: MealRosterFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setRosterFilter(tab.value)}
                  className={`px-2 py-1.5 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-3 ${
                    rosterFilter === tab.value
                      ? "text-brand-on-surface border-brand-turquoise border-b-2"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                {rosterStats.withoutAccount > 0 && (
                  <Badge
                    variant="outline"
                    size="sm"
                    className="border-yellow-500/50 text-yellow-500"
                    title="Cadetes que ainda nunca entraram no CheckCadete — o scan do QR vai falhar para estes."
                  >
                    {rosterStats.withoutAccount} sem conta
                  </Badge>
                )}
                {rosterStats.blocked > 0 && (
                  <Badge
                    variant="destructive"
                    size="sm"
                    className="border-red-500/50 bg-red-500/20 text-red-400"
                  >
                    {rosterStats.blocked} bloqueado(s)
                  </Badge>
                )}
              </div>
            </div>

            {rosterError && (
              <div className="mb-4 flex flex-col items-center gap-3 border border-red-500/40 bg-red-500/10 p-4 text-center">
                <p className="text-sm font-bold text-red-400">{rosterError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="RefreshCw"
                  onClick={() =>
                    meal && void loadRoster(meal.id, meal.cursusId, { refreshStudents: true })
                  }
                >
                  Tentar novamente
                </Button>
              </div>
            )}
            {rosterProgress && (
              <div className="text-text-secondary mb-3 flex items-center gap-2 text-xs font-bold">
                <Icon name="Loader2" size="xs" className="animate-spin" />A carregar mais cadetes do
                Intra... {rosterProgress.loaded}
                {rosterProgress.total ? ` de ${rosterProgress.total}` : ""}
              </div>
            )}
            {isLoadingRoster ? (
              <p className="text-text-muted p-8 text-center text-sm">
                A carregar os cadetes do curso...
              </p>
            ) : (
              <>
                <Table
                  data={filteredRoster}
                  keyExtractor={(row) => String(row.intraId)}
                  columns={[
                    {
                      key: "name",
                      header: "Aluno",
                      render: (row) => (
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={row.imageUrl ?? undefined}
                            alt={row.displayName}
                            fallback={row.displayName}
                            size="sm"
                          />
                          <span className="text-text-primary font-bold">{row.displayName}</span>
                        </div>
                      ),
                    },
                    {
                      key: "login",
                      header: "User",
                      render: (row) => (
                        <span className="text-text-secondary font-mono text-xs">@{row.login}</span>
                      ),
                    },
                    {
                      key: "status",
                      header: "Estado",
                      render: (row) => {
                        if (row.isBlocked) {
                          return (
                            <Badge
                              variant="destructive"
                              size="sm"
                              className="border-red-500/50 bg-red-500/20 text-red-400"
                              title={row.blockedReason ?? undefined}
                            >
                              {row.blockedUntil
                                ? `Bloqueado até ${new Date(row.blockedUntil).toLocaleDateString("pt-BR")}`
                                : "Bloqueado (permanente)"}
                            </Badge>
                          );
                        }
                        if (row.receivedAt) {
                          // Confirmação visível durante uns segundos antes de
                          // a linha sair do filtro "Por levantar".
                          if (justReceived.has(row.intraId)) {
                            return (
                              <Badge
                                variant="brand"
                                size="sm"
                                icon="CheckCircle2"
                                className="border-brand-turquoise bg-brand-turquoise/25 animate-pulse"
                              >
                                Acabou de levantar
                              </Badge>
                            );
                          }
                          return (
                            <Badge variant="brand" size="sm" icon="CheckCircle2">
                              Já levantou
                            </Badge>
                          );
                        }
                        // O backend só regista recepções de estudantes que já
                        // existem localmente; sem `id` o scan devolveria 404.
                        if (!row.id) {
                          return (
                            <Badge
                              variant="outline"
                              size="sm"
                              className="border-yellow-500/50 text-yellow-500"
                              title="Este cadete ainda nunca entrou no CheckCadete, por isso o scan do QR vai falhar."
                            >
                              Sem conta CheckCadete
                            </Badge>
                          );
                        }
                        return (
                          <Badge variant="outline" size="sm">
                            Por levantar
                          </Badge>
                        );
                      },
                    },
                    {
                      key: "receivedAt",
                      header: "Recebeu em",
                      render: (row) => (
                        <span className="text-sm">
                          {row.receivedAt ? (
                            formatReceivedAt(row.receivedAt)
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </span>
                      ),
                    },
                  ]}
                />
                {filteredRoster.length === 0 && (
                  <p className="text-text-muted p-8 text-center text-sm">
                    Nenhum aluno encontrado.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {activeSection === "avaliacoes" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>AVALIAÇÕES E COMENTÁRIOS</CardTitle>
              <CardDescription>
                {reviewsSummary && reviewsSummary.total > 0
                  ? `Média de ${avgRating.toFixed(1)} / 5 em ${reviewsSummary.total} avaliações.`
                  : "Ainda não há avaliações para esta refeição."}
              </CardDescription>
            </div>
            <div className="flex w-full items-center gap-2 lg:w-auto">
              <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
                <Icon
                  name="Search"
                  size="sm"
                  className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
                <Input
                  value={reviewSearch}
                  onChange={(e) => setReviewSearch(e.target.value)}
                  placeholder="Pesquisar por nome ou comentário..."
                  className="w-full pl-10"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                iconLeft="Printer"
                isLoading={isExportingAvaliacoes}
                onClick={exportReviewsPdf}
              >
                Imprimir
              </Button>
            </div>
          </CardHeader>
          <CardContent className="divide-border/50 divide-y p-0">
            {reviewsError && <p className="p-4 text-center text-sm text-red-500">{reviewsError}</p>}
            {isLoadingReviews ? (
              <p className="text-text-muted px-4 py-8 text-center text-sm">
                A carregar avaliações...
              </p>
            ) : filteredReviews.length === 0 ? (
              <p className="text-text-muted px-4 py-8 text-center text-sm">
                Nenhuma avaliação encontrada.
              </p>
            ) : (
              filteredReviews.map((review) => (
                <div key={review.id} className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        src={review.user?.imageUrl ?? undefined}
                        alt={review.user?.displayName ?? "Anónimo"}
                        fallback={review.user?.displayName ?? "Anónimo"}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-text-primary truncate text-sm font-bold">
                          {review.user?.displayName ?? "Anónimo"}
                        </p>
                        <p className="text-text-muted truncate text-xs">
                          {review.user ? `@${review.user.login} · ` : ""}
                          {formatReceivedAt(review.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-brand-turquoise flex shrink-0">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Icon
                          key={star}
                          name="Star"
                          size="xs"
                          className={
                            star <= review.rating ? "fill-current" : "text-brand-purple-vibrant/30"
                          }
                        />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-text-secondary mt-3 text-sm wrap-break-word">
                      {review.comment}
                    </p>
                  )}
                </div>
              ))
            )}
            {reviewsTotalPages > 1 && (
              <div className="flex items-center justify-between gap-2 p-4">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="ChevronLeft"
                  onClick={() => setReviewsPage((p) => Math.max(1, p - 1))}
                  disabled={reviewsPage === 1}
                >
                  Anterior
                </Button>
                <span className="text-text-secondary text-center text-xs font-bold sm:text-sm">
                  Página {reviewsPage} de {reviewsTotalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  iconRight="ChevronRight"
                  onClick={() => setReviewsPage((p) => Math.min(reviewsTotalPages, p + 1))}
                  disabled={reviewsPage === reviewsTotalPages}
                >
                  Próximo
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <QrScannerScreen
        isOpen={isScannerOpen}
        onClose={closeScanner}
        title={meal.name}
        subtitle={`Entrega de refeição · ${MEAL_TYPE_LABELS[meal.type] ?? meal.type}`}
        status={
          rosterStats.total > 0
            ? `${rosterStats.received} / ${rosterStats.total} levantaram`
            : `${rosterStats.received} levantaram`
        }
        onScan={handleQrScan}
        feedback={scanFeedback}
      />

      <MealImageViewer
        imageUrl={isImageViewerOpen ? mealImageUrl(meal) : null}
        title={meal.name}
        onClose={closeImageViewer}
      />

      <MealFormModal
        isOpen={isMealFormOpen}
        onClose={() => setIsMealFormOpen(false)}
        meal={meal}
        cursusId={meal.cursusId}
        onSaved={handleMealSaved}
      />

      <Modal
        isOpen={isDeleteMealOpen}
        onClose={() => setIsDeleteMealOpen(false)}
        title="Apagar Refeição"
        description={`Tem a certeza que deseja apagar "${meal.name}"? Esta ação não pode ser revertida.`}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setIsDeleteMealOpen(false)}
              disabled={isDeletingMeal}
            >
              Cancelar
            </Button>
            <Button variant="destructive" isLoading={isDeletingMeal} onClick={confirmDeleteMeal}>
              Apagar Definitivamente
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-md border border-red-500/30 bg-red-500/5 p-4">
          <Icon name="AlertTriangle" size="md" className="shrink-0 text-red-400" />
          <p className="text-text-secondary text-sm">
            Os registos de recepção e avaliações associados a esta refeição também serão removidos.
          </p>
        </div>
      </Modal>

      {toastMessage && (
        <Toast
          variant={toastMessage.variant}
          title={toastMessage.title}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
