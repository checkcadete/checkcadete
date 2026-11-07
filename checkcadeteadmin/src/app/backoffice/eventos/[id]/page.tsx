"use client";

import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { EventDescription } from "@/components/events/EventDescription";
import {
  QrScannerScreen,
  type QrScanFeedback,
  type QrScanPerson,
} from "@/components/ui/QrScannerScreen";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table } from "@/components/ui/Table";
import {
  checkInParticipant,
  checkOutParticipant,
  fetchAllEventParticipants,
  fetchEvent,
  fetchEventComments,
  fetchEventRating,
  type AttendanceResult,
  type AttendanceTarget,
} from "@/lib/events/client";
import type { Event, EventComment, EventParticipant, EventRatingTotal } from "@/lib/events/types";
import { can } from "@/lib/auth/permissions";
import { ApiError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/lib/http/pagination";
import { useNavigationReady } from "@/lib/navigation-context";
import {
  ATTENDANCE_MODES,
  STUDENT_WITHOUT_ACCOUNT_MESSAGE,
  attendanceConflictFeedback,
  attendanceDetails,
  unexpectedScanFeedback,
  type AttendanceMode,
} from "@/lib/scanner/feedback";
import {
  drawPdfHeader,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
  drawPdfTable,
  loadPdfBrand,
  savePdf,
  PDF_TABLE_WIDTH,
} from "@/lib/pdf-report";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

/** Linhas por página na tabela "Todos" (a paginação é local: a lista vem inteira). */
const PARTICIPANTS_PER_PAGE = 100;
const COMMENTS_PER_PAGE = 20;

const EVENT_KIND_LABELS: Record<string, string> = {
  event: "Evento",
  workshop: "Workshop",
  competition: "Competição",
  meeting: "Reunião",
  exam: "Exame",
  conference: "Conferência",
  rush: "Rush",
  association: "Associação",
  other: "Outro",
};

function getKindLabel(kind: string): string {
  return EVENT_KIND_LABELS[kind] || kind;
}

// Datas da API vêm em UTC; mostram-se sempre na hora de Luanda.
const TIME_ZONE = "Africa/Luanda";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
};

function formatDateTime(beginAt: string, endAt: string): { date: string; time: string } {
  const begin = new Date(beginAt);
  const end = new Date(endAt);
  return {
    date: begin.toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: TIME_ZONE,
    }),
    time: `${begin.toLocaleTimeString("pt-PT", TIME_OPTIONS)} - ${end.toLocaleTimeString("pt-PT", TIME_OPTIONS)}`,
  };
}

function formatCheckTime(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("pt-PT", TIME_OPTIONS);
}

function formatCommentDate(value: string): string {
  return new Date(value).toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...TIME_OPTIONS,
  });
}

const EVENT_NOT_FOUND_MESSAGE = "Evento não encontrado nos eventos da Intra deste campus.";

/** GET /events/:id; `null` quando o id não é válido ou a API responde 404. */
async function loadEvent(id: string): Promise<Event | null> {
  if (!/^\d+$/.test(id)) return null;
  try {
    return await fetchEvent(Number(id));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

function participantStatus(participant: EventParticipant): {
  label: string;
  variant: "success" | "warning" | "outline";
} {
  if (participant.checkedOut) return { label: "Presente", variant: "success" };
  if (participant.checkedIn) return { label: "Em campus", variant: "warning" };
  return { label: "Ausente", variant: "outline" };
}

/**
 * Cartão do scanner. A resposta do check-in/check-out só traz o intraId e o
 * nome; login e foto vêm da lista de inscritos da Intra que a página já tem.
 */
function toScanPerson(
  user: AttendanceResult["user"],
  participants: { intraId: number; login: string; displayName: string; imageUrl: string | null }[],
): QrScanPerson {
  const fromList = participants.find((p) => p.intraId === user.intraId);
  return {
    name: user.displayName || fromList?.displayName || `Intra #${user.intraId}`,
    subtitle: fromList?.login ? `@${fromList.login}` : `Intra #${user.intraId}`,
    imageUrl: fromList?.imageUrl ?? null,
  };
}

/** Cores da mensagem do registo manual (fora do scanner). */
const MANUAL_FEEDBACK_STYLE: Record<QrScanFeedback["tone"], { box: string; icon: string }> = {
  success: {
    box: "border-emerald-400/40 bg-emerald-400/10 text-emerald-500",
    icon: "CheckCircle2",
  },
  warning: { box: "border-amber-500/40 bg-amber-500/10 text-amber-500", icon: "AlertTriangle" },
  error: { box: "border-red-500/40 bg-red-500/10 text-red-500", icon: "XCircle" },
  pace: { box: "border-orange-500/40 bg-orange-500/10 text-orange-500", icon: "Gauge" },
  freeze: { box: "border-sky-500/40 bg-sky-500/10 text-sky-500", icon: "Clock" },
};

function normalizeLogin(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}

export default function EventoDetalhePage() {
  const params = useParams<{ id: string }>();
  const { ready } = useNavigationReady();
  // Check-in/check-out exigem EVENTS:MANAGE na API; com VIEW só se consulta.
  const canManageAttendance = useAuthStore((s) => can(s.user, "EVENTS", "MANAGE"));
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadEvent(params.id)
      .then((found) => {
        if (cancelled) return;
        setEvent(found);
        if (!found) setError(EVENT_NOT_FOUND_MESSAGE);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoading(false);
        ready();
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, ready]);

  // ---------------------------------------------------------------------
  // Participantes reais (GET /events/:id/users) — presença vem do Postgres,
  // identidade vem do Intra. Carrega-se a lista inteira (todas as páginas):
  // contagens, pesquisas, presentes/ausentes e PDFs cobrem o evento todo, e
  // a tabela "Todos" pagina localmente.
  // ---------------------------------------------------------------------
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [participantsPage, setParticipantsPage] = useState(1);
  const [isLoadingParticipants, setIsLoadingParticipants] = useState(true);
  const [participantsError, setParticipantsError] = useState<string | null>(null);

  /**
   * Recarrega todos os inscritos. Com `silent`, a tabela actual fica visível
   * durante o pedido (usado depois de um registo no scanner).
   */
  const loadParticipants = useCallback(
    async (options: { silent?: boolean; isCancelled?: () => boolean } = {}) => {
      if (!event) return;
      const isCancelled = options.isCancelled ?? (() => false);
      if (!options.silent) setIsLoadingParticipants(true);
      setParticipantsError(null);

      try {
        const result = await fetchAllEventParticipants(event.id);
        if (!isCancelled()) setParticipants(result);
      } catch (err) {
        if (!isCancelled()) {
          setParticipantsError(
            err instanceof Error ? err.message : "Não foi possível carregar os participantes.",
          );
        }
      } finally {
        if (!isCancelled()) setIsLoadingParticipants(false);
      }
    },
    [event],
  );

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (!event || cancelled) return;
      void loadParticipants({ isCancelled: () => cancelled });
    });

    return () => {
      cancelled = true;
    };
  }, [event, loadParticipants]);

  // ---------------------------------------------------------------------
  // Avaliação agregada (GET /events/:id/rating) + comentários paginados
  // (GET /events/:id/comments).
  // ---------------------------------------------------------------------
  const [rating, setRating] = useState<EventRatingTotal | null>(null);
  const [isLoadingRating, setIsLoadingRating] = useState(true);
  const [ratingError, setRatingError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (!event || cancelled) return;
      setIsLoadingRating(true);
      setRatingError(null);

      try {
        const result = await fetchEventRating(event.id);
        if (!cancelled) setRating(result);
      } catch (err) {
        if (!cancelled) {
          setRating(null);
          setRatingError(
            err instanceof Error ? err.message : "Não foi possível carregar a avaliação.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingRating(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [event]);

  const [commentsResult, setCommentsResult] = useState<PaginatedResponse<EventComment> | null>(
    null,
  );
  const [commentsPage, setCommentsPage] = useState(1);
  const [isLoadingComments, setIsLoadingComments] = useState(true);
  const [commentsError, setCommentsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (!event || cancelled) return;
      setIsLoadingComments(true);
      setCommentsError(null);

      try {
        const result = await fetchEventComments(event.id, {
          page: commentsPage,
          perPage: COMMENTS_PER_PAGE,
        });
        if (!cancelled) setCommentsResult(result);
      } catch (err) {
        if (!cancelled) {
          setCommentsError(
            err instanceof Error ? err.message : "Não foi possível carregar os comentários.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingComments(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [event, commentsPage]);

  const comments = useMemo(() => commentsResult?.data ?? [], [commentsResult]);
  const commentsPagination = commentsResult?.pagination;

  const [activeSection, setActiveSection] = useState<
    "todos" | "avaliacoes" | "presentes" | "ausentes"
  >("todos");
  const [allSearch, setAllSearch] = useState("");
  const [commentSearch, setCommentSearch] = useState("");
  const [presentSearch, setPresentSearch] = useState("");
  const [absentSearch, setAbsentSearch] = useState("");

  const filteredParticipants = useMemo(() => {
    const term = allSearch.trim().toLowerCase();
    if (!term) return participants;
    return participants.filter(
      (participant) =>
        participant.displayName.toLowerCase().includes(term) ||
        participant.login.toLowerCase().includes(term),
    );
  }, [participants, allSearch]);

  const participantsTotalPages = Math.max(
    1,
    Math.ceil(filteredParticipants.length / PARTICIPANTS_PER_PAGE),
  );
  // Uma pesquisa ou um recarregamento podem encolher a lista: nunca se fica
  // numa página que já não existe.
  const currentParticipantsPage = Math.min(participantsPage, participantsTotalPages);
  const pagedParticipants = useMemo(
    () =>
      filteredParticipants.slice(
        (currentParticipantsPage - 1) * PARTICIPANTS_PER_PAGE,
        currentParticipantsPage * PARTICIPANTS_PER_PAGE,
      ),
    [filteredParticipants, currentParticipantsPage],
  );

  const filteredComments = useMemo(() => {
    const term = commentSearch.trim().toLowerCase();
    if (!term) return comments;
    return comments.filter(
      (comment) =>
        comment.content.toLowerCase().includes(term) ||
        (comment.author?.displayName ?? "").toLowerCase().includes(term),
    );
  }, [comments, commentSearch]);

  const presentParticipants = useMemo(() => {
    const term = presentSearch.trim().toLowerCase();
    const rows = participants.filter((participant) => participant.checkedIn);
    if (!term) return rows;
    return rows.filter((participant) => participant.displayName.toLowerCase().includes(term));
  }, [participants, presentSearch]);

  const absentParticipants = useMemo(() => {
    const term = absentSearch.trim().toLowerCase();
    const rows = participants.filter((participant) => !participant.checkedIn);
    if (!term) return rows;
    return rows.filter((participant) => participant.displayName.toLowerCase().includes(term));
  }, [participants, absentSearch]);

  const checkinCount = participants.filter((participant) => participant.checkedIn).length;
  const checkoutCount = participants.filter((participant) => participant.checkedOut).length;

  // ---------------------------------------------------------------------
  // Scanner de presença + entrada manual. O staff escolhe Entrada ou Saída e
  // só esse endpoint é chamado: um 409 ("já fez check-in", "ainda não fez
  // check-in", "já fez checkout") é mostrado como recusa, nunca convertido
  // no registo contrário — ler o QR duas vezes não pode dar saída a ninguém.
  // ---------------------------------------------------------------------
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<QrScanFeedback | null>(null);
  const [attendanceMode, setAttendanceMode] = useState<AttendanceMode>("checkin");
  const [manualLogin, setManualLogin] = useState("");
  const [isLoginSuggestionsOpen, setIsLoginSuggestionsOpen] = useState(false);
  const [isRegisteringAttendance, setIsRegisteringAttendance] = useState(false);

  const matchingParticipants = useMemo(() => {
    const search = normalizeLogin(manualLogin);
    if (!search) return participants.slice(0, 8);

    return participants
      .filter(
        (participant) =>
          normalizeLogin(participant.login).includes(search) ||
          participant.displayName.toLowerCase().includes(search),
      )
      .slice(0, 8);
  }, [manualLogin, participants]);

  const registerAttendance = useCallback(
    async (target: AttendanceTarget, mode: AttendanceMode) => {
      if (!event) return;
      if ("qrCode" in target && !target.qrCode) {
        setScanFeedback({
          tone: "error",
          title: "QR Code inválido",
          message: "Este código não é a credencial CheckCadete de um estudante.",
        });
        return;
      }

      // Para o cartão de recusa: foto e horas que a lista já conhece (só no registo
      // manual — o QR é decifrado no servidor, por isso o estudante só se sabe na resposta).
      const listed =
        "intraId" in target
          ? participants.find((participant) => participant.intraId === target.intraId)
          : undefined;
      const person: QrScanPerson | undefined = listed
        ? { name: listed.displayName, subtitle: `@${listed.login}`, imageUrl: listed.imageUrl }
        : undefined;

      setIsRegisteringAttendance(true);

      try {
        const result =
          mode === "checkin"
            ? await checkInParticipant(event.id, target)
            : await checkOutParticipant(event.id, target);
        setScanFeedback({
          tone: "success",
          title: mode === "checkin" ? "Entrada registada" : "Saída registada",
          message: result.message,
          person: toScanPerson(result.user, participants),
          details: attendanceDetails(result.attendance.checkedInAt, result.attendance.checkedOutAt),
        });
        // A resposta já traz as horas gravadas: actualiza-se só esta linha, sem
        // voltar a pedir todas as páginas à Intra a cada leitura do scanner.
        setParticipants((current) =>
          current.map((participant) =>
            participant.intraId === result.user.intraId
              ? {
                  ...participant,
                  checkedIn: !!result.attendance.checkedInAt,
                  checkedOut: !!result.attendance.checkedOutAt,
                  checkedInAt: result.attendance.checkedInAt,
                  checkedOutAt: result.attendance.checkedOutAt,
                }
              : participant,
          ),
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          setScanFeedback(
            attendanceConflictFeedback(
              error,
              person,
              listed ? attendanceDetails(listed.checkedInAt, listed.checkedOutAt) : undefined,
            ),
          );
          // Pode ter sido registado noutro telemóvel: a lista passa a mostrá-lo.
          void loadParticipants({ silent: true });
        } else if (error instanceof ApiError && error.status === 400 && "qrCode" in target) {
          setScanFeedback({
            tone: "error",
            title: "QR Code inválido",
            message: error.message,
          });
        } else if (error instanceof ApiError && error.status === 404) {
          setScanFeedback({
            tone: "error",
            title: "Estudante sem conta",
            message: STUDENT_WITHOUT_ACCOUNT_MESSAGE,
            person,
          });
        } else {
          setScanFeedback(unexpectedScanFeedback(error, person));
        }
      } finally {
        setIsRegisteringAttendance(false);
      }
    },
    [event, participants, loadParticipants],
  );

  const handleScan = (rawValue: string) =>
    registerAttendance({ qrCode: rawValue.trim() }, attendanceMode);

  const openScanner = () => {
    setScanFeedback(null);
    setIsScannerOpen(true);
  };

  const submitManual = (mode: AttendanceMode) => {
    const login = normalizeLogin(manualLogin);
    if (!login) return;

    const participant = participants.find((item) => normalizeLogin(item.login) === login);
    if (!participant) {
      setScanFeedback({
        tone: "error",
        title: "Não encontrado",
        message: "Utilizador não encontrado entre os inscritos deste evento.",
      });
      return;
    }

    void registerAttendance({ intraId: participant.intraId }, mode);
    setManualLogin("");
    setIsLoginSuggestionsOpen(false);
  };

  // Enter no campo regista no modo escolhido por último.
  const handleManualSubmit = (formEvent: FormEvent) => {
    formEvent.preventDefault();
    submitManual(attendanceMode);
  };

  // ---------------------------------------------------------------------
  // Exportação de PDFs: cabeçalho com logo da 42 Luanda, estatísticas do
  // evento e a tabela correspondente à sub-aba activa (helpers partilhados
  // em src/lib/pdf-report.ts).
  // ---------------------------------------------------------------------
  const [isExportingTodos, setIsExportingTodos] = useState(false);
  const [isExportingAvaliacoes, setIsExportingAvaliacoes] = useState(false);
  const [isExportingPresentes, setIsExportingPresentes] = useState(false);
  const [isExportingAusentes, setIsExportingAusentes] = useState(false);

  const exportParticipantsPdf = async (
    title: string,
    slug: string,
    rows: EventParticipant[],
    setLoading: (value: boolean) => void,
  ) => {
    if (!event) return;
    setLoading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const brand = await loadPdfBrand();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () => drawPdfHeader(pdf, brand, title, event.name);

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "NESTA LISTA", value: String(rows.length) },
        { label: "FIZERAM CHECK-IN", value: String(checkinCount) },
        { label: "FIZERAM CHECK-OUT", value: String(checkoutCount) },
      ]);
      y = drawPdfSectionTitle(pdf, y, title);

      const headers = ["NOME", "USER", "ENTRADA", "SAÍDA", "ESTADO"];
      const colWidths = [55, 35, 25, 25, PDF_TABLE_WIDTH - (55 + 35 + 25 + 25)];

      drawPdfTable(
        pdf,
        y,
        headers,
        colWidths,
        rows.map((participant) => [
          participant.displayName,
          `@${participant.login}`,
          formatCheckTime(participant.checkedInAt),
          formatCheckTime(participant.checkedOutAt),
          participantStatus(participant).label,
        ]),
        redrawHeader,
      );

      savePdf(pdf, brand, `${slug}-${event.id}.pdf`);
    } finally {
      setLoading(false);
    }
  };

  const exportCommentsPdf = async () => {
    if (!event) return;
    setIsExportingAvaliacoes(true);
    try {
      const { jsPDF } = await import("jspdf");
      const brand = await loadPdfBrand();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () => drawPdfHeader(pdf, brand, "Avaliações e Comentários", event.name);

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "MÉDIA", value: rating && rating.total > 0 ? rating.average.toFixed(1) : "—" },
        { label: "TOTAL DE AVALIAÇÕES", value: String(rating?.total ?? 0) },
        { label: "COMENTÁRIOS NESTA LISTA", value: String(filteredComments.length) },
      ]);

      if (rating) {
        y = drawPdfSectionTitle(pdf, y, "Distribuição das avaliações");
        y = drawPdfTable(
          pdf,
          y,
          ["ESTRELAS", "AVALIAÇÕES"],
          [40, PDF_TABLE_WIDTH - 40],
          [5, 4, 3, 2, 1].map((star) => [
            star === 1 ? "1 estrela" : `${star} estrelas`,
            String(rating.distribution[star] ?? 0),
          ]),
          redrawHeader,
        );
      }

      y = drawPdfSectionTitle(pdf, y, "Comentários");
      drawPdfTable(
        pdf,
        y,
        ["AUTOR", "COMENTÁRIO", "DATA"],
        [45, PDF_TABLE_WIDTH - (45 + 35), 35],
        filteredComments.map((comment) => [
          comment.isAnonymous || !comment.author ? "Anónimo" : comment.author.displayName,
          comment.content,
          formatCommentDate(comment.createdAt),
        ]),
        redrawHeader,
      );
      savePdf(pdf, brand, `avaliacoes-${event.id}.pdf`);
    } finally {
      setIsExportingAvaliacoes(false);
    }
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8 pb-24 sm:pb-0">
      <Link
        href="/backoffice/eventos"
        className="text-text-secondary hover:text-text-primary inline-flex items-center gap-2 text-xs font-black tracking-wider uppercase"
      >
        <Icon name="ArrowLeft" size="xs" />
        Voltar aos eventos
      </Link>

      {isLoading && (
        <div className="space-y-4">
          <Skeleton height={120} />
          <Skeleton height={200} />
        </div>
      )}

      {!isLoading && error && !event && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <Icon name="AlertTriangle" size="xl" className="text-[#B91C1C]" />
            <p className="text-text-primary font-bold">{error}</p>
            <Link href="/backoffice/eventos">
              <Button variant="outline" size="sm">
                Voltar à lista de eventos
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {!isLoading && event && (
        <>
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
            <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div className="min-w-0">
                <Badge variant="brand" icon="Calendar">
                  {getKindLabel(event.kind)}
                </Badge>
                <h1 className="mt-2 text-xl font-black tracking-tight wrap-break-word text-white uppercase sm:text-2xl">
                  {event.name}
                </h1>
              </div>
              {/* No telemóvel o scanner está na barra fixa do fundo. */}
              {canManageAttendance && (
                <Button
                  variant="brand"
                  size="md"
                  iconLeft="ScanLine"
                  onClick={openScanner}
                  className="hidden shrink-0 sm:inline-flex"
                >
                  Scanner de Presença
                </Button>
              )}
            </div>
          </div>

          {canManageAttendance && (
            <>
              {/* Barra fixa no telemóvel: o scanner é o uso principal deste ecrã. */}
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
                  Scanner de Presença
                </Button>
              </div>

              {/* Entrada manual pelo user, para quando não há QR Code ou a câmara falha */}
              <form
                onSubmit={handleManualSubmit}
                className="border-brand-purple-vibrant/20 flex flex-col gap-3 border p-4 sm:flex-row sm:items-end"
              >
                <div className="relative flex-1">
                  <label
                    htmlFor="manual-login"
                    className="text-text-muted mb-1 block text-xs font-black tracking-widest uppercase"
                  >
                    Registar presença manualmente (user do cadete)
                  </label>
                  <Input
                    id="manual-login"
                    type="text"
                    value={manualLogin}
                    onChange={(e) => {
                      setManualLogin(e.target.value);
                      setIsLoginSuggestionsOpen(true);
                    }}
                    onFocus={() => setIsLoginSuggestionsOpen(true)}
                    onBlur={() => setIsLoginSuggestionsOpen(false)}
                    placeholder="Ex.: jdoe ou @jdoe"
                    autoComplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={isLoginSuggestionsOpen}
                    aria-controls="event-participant-logins"
                  />
                  {isLoginSuggestionsOpen && (
                    <div
                      id="event-participant-logins"
                      role="listbox"
                      className="border-border bg-surface animate-slide-down absolute z-(--z-dropdown) mt-1 max-h-64 w-full overflow-y-auto border shadow-xl"
                    >
                      {matchingParticipants.length > 0 ? (
                        matchingParticipants.map((participant) => (
                          <button
                            key={participant.intraId}
                            type="button"
                            role="option"
                            aria-selected={
                              normalizeLogin(participant.login) === normalizeLogin(manualLogin)
                            }
                            className="group border-brand-turquoise/10 hover:bg-brand-turquoise/10 focus:bg-brand-turquoise/10 flex w-full items-center gap-3 border-b px-3 py-2.5 text-left last:border-b-0 focus:outline-none"
                            onMouseDown={(mouseEvent) => mouseEvent.preventDefault()}
                            onClick={() => {
                              setManualLogin(participant.login);
                              setIsLoginSuggestionsOpen(false);
                            }}
                          >
                            <Avatar
                              src={participant.imageUrl ?? undefined}
                              alt={participant.displayName}
                              fallback={participant.displayName}
                              size="sm"
                            />
                            <span className="min-w-0">
                              <span className="text-text-primary block truncate text-sm font-bold">
                                {participant.login}
                              </span>
                              <span className="text-text-muted block truncate text-xs">
                                {participant.displayName}
                              </span>
                            </span>
                            <Icon
                              name="UserCheck"
                              size="sm"
                              className="text-brand-turquoise ml-auto opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100"
                            />
                          </button>
                        ))
                      ) : (
                        <p className="text-text-muted px-3 py-3 text-sm">
                          Nenhum utilizador encontrado.
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    type="button"
                    variant="outline"
                    iconLeft="LogIn"
                    disabled={isRegisteringAttendance || !manualLogin.trim()}
                    onClick={() => {
                      setAttendanceMode("checkin");
                      submitManual("checkin");
                    }}
                  >
                    Entrada
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    iconLeft="LogOut"
                    disabled={isRegisteringAttendance || !manualLogin.trim()}
                    onClick={() => {
                      setAttendanceMode("checkout");
                      submitManual("checkout");
                    }}
                  >
                    Saída
                  </Button>
                </div>
              </form>
            </>
          )}

          {/* Resultado do registo manual (com o scanner aberto, aparece no cartão dele). */}
          {scanFeedback && !isScannerOpen && (
            <div
              role="status"
              className={`flex items-start gap-3 border px-4 py-3 ${MANUAL_FEEDBACK_STYLE[scanFeedback.tone].box}`}
            >
              <Icon
                name={MANUAL_FEEDBACK_STYLE[scanFeedback.tone].icon}
                size="sm"
                className="mt-0.5 shrink-0"
              />
              <div className="min-w-0 text-sm">
                <p className="font-black uppercase">
                  {scanFeedback.title}
                  {scanFeedback.person && ` · ${scanFeedback.person.name}`}
                </p>
                {scanFeedback.message && (
                  <p className="text-text-secondary mt-0.5">{scanFeedback.message}</p>
                )}
              </div>
            </div>
          )}

          {/* Presença */}
          <div className="grid gap-3 sm:grid-cols-2">
            <EventDetailCard icon="LogIn" label="Fizeram Check-in">
              <p className="text-brand-purple-vibrant dark:text-brand-turquoise text-3xl font-black">
                {checkinCount}
                <span className="text-text-secondary text-base font-normal">
                  {" "}
                  / {participants.length}
                </span>
              </p>
            </EventDetailCard>
            <EventDetailCard icon="LogOut" label="Fizeram Check-out">
              <p className="text-brand-purple-vibrant dark:text-brand-turquoise text-3xl font-black">
                {checkoutCount}
                <span className="text-text-secondary text-base font-normal">
                  {" "}
                  / {participants.length}
                </span>
              </p>
            </EventDetailCard>
          </div>

          {/* Informações do evento */}
          <div className="grid gap-3 md:grid-cols-2">
            <EventDetailCard icon="Calendar" label="Data e hora">
              {(() => {
                const { date, time } = formatDateTime(event.beginAt, event.endAt);
                return (
                  <>
                    <p className="text-text-primary font-black">{date}</p>
                    <p className="text-text-secondary text-sm">{time}</p>
                  </>
                );
              })()}
            </EventDetailCard>
            <EventDetailCard icon="MapPin" label="Local">
              <p className="text-text-primary font-black">{event.location}</p>
            </EventDetailCard>
            <EventDetailCard icon="Tag" label="Tipo">
              <Badge variant="brand" size="sm">
                {getKindLabel(event.kind)}
              </Badge>
            </EventDetailCard>
            <EventDetailCard icon="Users" label="Participação">
              <p className="text-text-primary font-black">
                {event.subscribers ?? 0}{" "}
                {event.maxPeople ? (
                  <span className="text-text-secondary">/ {event.maxPeople}</span>
                ) : (
                  <span className="text-text-secondary">(sem limite)</span>
                )}
              </p>
              {event.maxPeople ? (
                <div className="bg-brand-purple-vibrant/15 mt-3 h-1.5 overflow-hidden">
                  <div
                    className="bg-brand-turquoise h-full"
                    style={{
                      width: `${Math.min(((event.subscribers ?? 0) / event.maxPeople) * 100, 100)}%`,
                    }}
                  />
                </div>
              ) : null}
            </EventDetailCard>
          </div>

          <section className="border-brand-purple-vibrant/20 border p-5">
            <p className="text-xs font-black tracking-widest text-[#C4B5FD] uppercase">Descrição</p>
            <EventDescription text={event.description} />
          </section>

          {/* Sub-abas: Todos / Avaliações / Presentes / Ausentes */}
          <div className="flex items-center gap-2 overflow-x-auto border-b border-[#3E1C7E] pb-px">
            <button
              onClick={() => setActiveSection("todos")}
              className={`shrink-0 px-4 py-2 text-sm font-black tracking-wider whitespace-nowrap uppercase transition-colors ${
                activeSection === "todos"
                  ? "text-brand-on-surface border-brand-turquoise border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setActiveSection("avaliacoes")}
              className={`shrink-0 px-4 py-2 text-sm font-black tracking-wider whitespace-nowrap uppercase transition-colors ${
                activeSection === "avaliacoes"
                  ? "text-brand-on-surface border-brand-turquoise border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Avaliações e Comentários
            </button>
            <button
              onClick={() => setActiveSection("presentes")}
              className={`shrink-0 px-4 py-2 text-sm font-black tracking-wider whitespace-nowrap uppercase transition-colors ${
                activeSection === "presentes"
                  ? "text-brand-on-surface border-brand-turquoise border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Presentes
            </button>
            <button
              onClick={() => setActiveSection("ausentes")}
              className={`shrink-0 px-4 py-2 text-sm font-black tracking-wider whitespace-nowrap uppercase transition-colors ${
                activeSection === "ausentes"
                  ? "text-brand-on-surface border-brand-turquoise border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Ausentes
            </button>
          </div>

          {activeSection === "todos" && (
            <Card elevation="md" radius="lg" cutCorner>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>TODOS OS PARTICIPANTES</CardTitle>
                  <CardDescription>
                    {!isLoadingParticipants && !participantsError
                      ? `${participants.length} inscritos no Intra para este evento.`
                      : "Lista geral de inscritos, com check-in e check-out no evento."}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Icon
                      name="Search"
                      size="sm"
                      className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                    />
                    <Input
                      value={allSearch}
                      onChange={(e) => {
                        setAllSearch(e.target.value);
                        setParticipantsPage(1);
                      }}
                      placeholder="Pesquisar por nome ou user..."
                      className="w-full pl-10"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft="Printer"
                    isLoading={isExportingTodos}
                    onClick={() =>
                      exportParticipantsPdf(
                        "Todos os Participantes",
                        "participantes",
                        filteredParticipants,
                        setIsExportingTodos,
                      )
                    }
                  >
                    Imprimir
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {participantsError && (
                  <div className="mb-4 flex flex-wrap items-start gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                    <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1 wrap-break-word">{participantsError}</div>
                    <Button variant="outline" size="sm" onClick={() => void loadParticipants()}>
                      Tentar novamente
                    </Button>
                  </div>
                )}

                {isLoadingParticipants && (
                  <div className="space-y-3 p-4">
                    {Array.from({ length: 6 }).map((_, index) => (
                      <Skeleton key={index} height={44} />
                    ))}
                  </div>
                )}

                {!isLoadingParticipants && !participantsError && (
                  <>
                    <Table
                      data={pagedParticipants}
                      keyExtractor={(participant) => String(participant.intraId)}
                      columns={[
                        {
                          key: "displayName",
                          header: "Cadete",
                          render: (participant) => (
                            <div className="flex items-center gap-3">
                              <Avatar
                                src={participant.imageUrl ?? undefined}
                                fallback={participant.displayName}
                                size="sm"
                              />
                              <span className="text-text-primary font-bold">
                                {participant.displayName}
                              </span>
                            </div>
                          ),
                        },
                        {
                          key: "login",
                          header: "User",
                          render: (participant) => (
                            <span className="text-text-secondary font-mono text-xs">
                              @{participant.login}
                            </span>
                          ),
                        },
                        {
                          key: "checkedInAt",
                          header: "Entrada",
                          render: (participant) => (
                            <span>{formatCheckTime(participant.checkedInAt)}</span>
                          ),
                        },
                        {
                          key: "checkedOutAt",
                          header: "Saída",
                          render: (participant) => (
                            <span>{formatCheckTime(participant.checkedOutAt)}</span>
                          ),
                        },
                        {
                          key: "checkedIn",
                          header: "Estado",
                          render: (participant) => {
                            const status = participantStatus(participant);
                            return (
                              <Badge variant={status.variant} size="sm">
                                {status.label}
                              </Badge>
                            );
                          },
                        },
                      ]}
                    />
                    {filteredParticipants.length === 0 && (
                      <p className="text-text-muted p-8 text-center text-sm">
                        Nenhum participante encontrado.
                      </p>
                    )}
                    {participantsTotalPages > 1 && (
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          iconLeft="ChevronLeft"
                          onClick={() =>
                            setParticipantsPage(Math.max(1, currentParticipantsPage - 1))
                          }
                          disabled={currentParticipantsPage === 1}
                        >
                          Anterior
                        </Button>
                        <span className="text-text-secondary text-center text-xs font-bold sm:text-sm">
                          Página {currentParticipantsPage} de {participantsTotalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          iconRight="ChevronRight"
                          onClick={() =>
                            setParticipantsPage(
                              Math.min(participantsTotalPages, currentParticipantsPage + 1),
                            )
                          }
                          disabled={currentParticipantsPage >= participantsTotalPages}
                        >
                          Próximo
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {activeSection === "avaliacoes" && (
            <div className="space-y-6">
              <Card elevation="md" radius="lg" cutCorner>
                <CardHeader>
                  <CardTitle>AVALIAÇÃO GERAL</CardTitle>
                  <CardDescription>Média das avaliações de 1 a 5 estrelas.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoadingRating && <Skeleton height={80} />}
                  {!isLoadingRating && rating && rating.total > 0 && (
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="flex items-center gap-4">
                        <p className="text-brand-purple-vibrant dark:text-brand-turquoise text-3xl font-black sm:text-4xl">
                          {rating.average.toFixed(1)}
                        </p>
                        <div>
                          <div className="text-brand-turquoise flex">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Icon
                                key={star}
                                name="Star"
                                size="sm"
                                className={
                                  star <= Math.round(rating.average)
                                    ? "fill-current"
                                    : "text-brand-purple-vibrant/30"
                                }
                              />
                            ))}
                          </div>
                          <p className="text-text-secondary mt-1 text-sm">
                            {rating.total} avaliações
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = rating.distribution[star] ?? 0;
                          const percent = rating.total > 0 ? (count / rating.total) * 100 : 0;
                          return (
                            <div key={star} className="flex items-center gap-2 text-xs">
                              <span className="text-text-secondary w-8 shrink-0 font-bold">
                                {star} ★
                              </span>
                              <div className="bg-brand-purple-vibrant/15 h-2 flex-1 overflow-hidden">
                                <div
                                  className="bg-brand-turquoise h-full"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="text-text-muted w-6 shrink-0 text-right">
                                {count}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {!isLoadingRating && ratingError && (
                    <p className="text-sm font-semibold text-[#B91C1C]">{ratingError}</p>
                  )}
                  {!isLoadingRating && !ratingError && (!rating || rating.total === 0) && (
                    <p className="text-text-secondary text-sm">
                      Ainda não há avaliações para este evento.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card elevation="md" radius="lg" cutCorner>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>COMENTÁRIOS</CardTitle>
                    <CardDescription>
                      {commentsPagination
                        ? `${commentsPagination.total} comentário(s) no total.`
                        : "Comentários deixados pelos participantes."}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Icon
                        name="Search"
                        size="sm"
                        className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                      />
                      <Input
                        value={commentSearch}
                        onChange={(e) => setCommentSearch(e.target.value)}
                        placeholder="Pesquisar por nome ou comentário..."
                        className="w-full pl-10"
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      iconLeft="Printer"
                      isLoading={isExportingAvaliacoes}
                      onClick={exportCommentsPdf}
                    >
                      Imprimir
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="divide-border/50 divide-y p-0">
                  {commentsError && (
                    <div className="m-4 flex flex-wrap items-start gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                      <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1 wrap-break-word">{commentsError}</div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsLoadingComments(true);
                          setCommentsError(null);
                          fetchEventComments(event.id, {
                            page: commentsPage,
                            perPage: COMMENTS_PER_PAGE,
                          })
                            .then(setCommentsResult)
                            .catch((err) => {
                              setCommentsError(
                                err instanceof Error
                                  ? err.message
                                  : "Não foi possível carregar os comentários.",
                              );
                            })
                            .finally(() => setIsLoadingComments(false));
                        }}
                      >
                        Tentar novamente
                      </Button>
                    </div>
                  )}
                  {isLoadingComments && (
                    <div className="space-y-3 p-4">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} height={60} />
                      ))}
                    </div>
                  )}
                  {!isLoadingComments && !commentsError && filteredComments.length === 0 && (
                    <p className="text-text-muted px-4 py-8 text-center text-sm">
                      Nenhum comentário encontrado.
                    </p>
                  )}
                  {!isLoadingComments &&
                    !commentsError &&
                    filteredComments.map((comment) => (
                      <div key={comment.id} className="p-5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar
                              fallback={
                                comment.isAnonymous || !comment.author
                                  ? "Anónimo"
                                  : comment.author.displayName
                              }
                              size="sm"
                            />
                            <div>
                              <p className="text-text-primary text-sm font-bold">
                                {comment.isAnonymous || !comment.author
                                  ? "Anónimo"
                                  : comment.author.displayName}
                              </p>
                              <p className="text-text-muted text-xs">
                                {formatCommentDate(comment.createdAt)}
                              </p>
                            </div>
                          </div>
                          {comment.isAnonymous && (
                            <Badge variant="outline" size="sm">
                              Anónimo
                            </Badge>
                          )}
                        </div>
                        <p className="text-text-secondary mt-3 text-sm wrap-break-word">
                          {comment.content}
                        </p>
                      </div>
                    ))}
                  {!isLoadingComments &&
                    commentsPagination &&
                    commentsPagination.totalPages > 1 && (
                      <div className="flex items-center justify-between gap-2 p-4">
                        <Button
                          variant="outline"
                          size="sm"
                          iconLeft="ChevronLeft"
                          onClick={() => setCommentsPage((p) => Math.max(1, p - 1))}
                          disabled={commentsPage === 1}
                        >
                          Anterior
                        </Button>
                        <span className="text-text-secondary text-center text-xs font-bold sm:text-sm">
                          Página {commentsPagination.page} de {commentsPagination.totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          iconRight="ChevronRight"
                          onClick={() =>
                            setCommentsPage((p) => Math.min(commentsPagination.totalPages, p + 1))
                          }
                          disabled={commentsPage >= commentsPagination.totalPages}
                        >
                          Próximo
                        </Button>
                      </div>
                    )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeSection === "presentes" && (
            <Card elevation="md" radius="lg" cutCorner>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>PRESENTES</CardTitle>
                  <CardDescription>
                    Participantes com check-in registado (nesta página de resultados).
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Icon
                      name="Search"
                      size="sm"
                      className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                    />
                    <Input
                      value={presentSearch}
                      onChange={(e) => setPresentSearch(e.target.value)}
                      placeholder="Pesquisar por nome..."
                      className="w-full pl-10"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft="Printer"
                    isLoading={isExportingPresentes}
                    onClick={() =>
                      exportParticipantsPdf(
                        "Presentes",
                        "presentes",
                        presentParticipants,
                        setIsExportingPresentes,
                      )
                    }
                  >
                    Imprimir
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Table
                  data={presentParticipants}
                  keyExtractor={(participant) => String(participant.intraId)}
                  columns={[
                    {
                      key: "displayName",
                      header: "Cadete",
                      render: (participant) => (
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={participant.imageUrl ?? undefined}
                            fallback={participant.displayName}
                            size="sm"
                          />
                          <span className="text-text-primary font-bold">
                            {participant.displayName}
                          </span>
                        </div>
                      ),
                    },
                    {
                      key: "login",
                      header: "User",
                      render: (participant) => (
                        <span className="text-text-secondary font-mono text-xs">
                          @{participant.login}
                        </span>
                      ),
                    },
                    {
                      key: "checkedInAt",
                      header: "Check-in",
                      render: (participant) => (
                        <span>{formatCheckTime(participant.checkedInAt)}</span>
                      ),
                    },
                    {
                      key: "checkedOutAt",
                      header: "Check-out",
                      render: (participant) => (
                        <span>{formatCheckTime(participant.checkedOutAt)}</span>
                      ),
                    },
                    {
                      key: "checkedIn",
                      header: "Estado",
                      render: (participant) => {
                        const status = participantStatus(participant);
                        return (
                          <Badge variant={status.variant} size="sm">
                            {status.label}
                          </Badge>
                        );
                      },
                    },
                  ]}
                />
                {presentParticipants.length === 0 && (
                  <p className="text-text-muted p-8 text-center text-sm">
                    Nenhum participante encontrado.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {activeSection === "ausentes" && (
            <Card elevation="md" radius="lg" cutCorner>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>AUSENTES</CardTitle>
                  <CardDescription>
                    Inscritos sem check-in registado (nesta página de resultados).
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Icon
                      name="Search"
                      size="sm"
                      className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                    />
                    <Input
                      value={absentSearch}
                      onChange={(e) => setAbsentSearch(e.target.value)}
                      placeholder="Pesquisar por nome..."
                      className="w-full pl-10"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft="Printer"
                    isLoading={isExportingAusentes}
                    onClick={() =>
                      exportParticipantsPdf(
                        "Ausentes",
                        "ausentes",
                        absentParticipants,
                        setIsExportingAusentes,
                      )
                    }
                  >
                    Imprimir
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Table
                  data={absentParticipants}
                  keyExtractor={(participant) => String(participant.intraId)}
                  columns={[
                    {
                      key: "displayName",
                      header: "Cadete",
                      render: (participant) => (
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={participant.imageUrl ?? undefined}
                            fallback={participant.displayName}
                            size="sm"
                          />
                          <span className="text-text-primary font-bold">
                            {participant.displayName}
                          </span>
                        </div>
                      ),
                    },
                    {
                      key: "login",
                      header: "User",
                      render: (participant) => (
                        <span className="text-text-secondary font-mono text-xs">
                          @{participant.login}
                        </span>
                      ),
                    },
                    {
                      key: "checkedIn",
                      header: "Estado",
                      render: () => (
                        <Badge variant="outline" size="sm">
                          Ausente
                        </Badge>
                      ),
                    },
                  ]}
                />
                {absentParticipants.length === 0 && (
                  <p className="text-text-muted p-8 text-center text-sm">
                    Nenhum participante encontrado.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <QrScannerScreen
        isOpen={isScannerOpen && canManageAttendance}
        onClose={() => {
          setIsScannerOpen(false);
          setScanFeedback(null);
        }}
        title={event?.name ?? "Presenças"}
        subtitle="Presenças do evento"
        status={`${checkinCount} entradas · ${checkoutCount} saídas`}
        modes={ATTENDANCE_MODES}
        mode={attendanceMode}
        onModeChange={(value) => setAttendanceMode(value as AttendanceMode)}
        onScan={handleScan}
        feedback={scanFeedback}
      />
    </div>
  );
}

function EventDetailCard({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface border-brand-purple-vibrant/20 border p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <Icon name={icon} size="sm" className="text-brand-turquoise" />
        <p className="text-xs font-black tracking-widest text-[#C4B5FD] uppercase">{label}</p>
      </div>
      {children}
    </section>
  );
}
