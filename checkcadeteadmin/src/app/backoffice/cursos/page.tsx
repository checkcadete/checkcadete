"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Grid, Col } from "@/components/layout/Grid";
import { Table } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { ViewToggle, type ListView } from "@/components/ui/ViewToggle";
import { fetchCourses } from "@/lib/courses/client";
import type { Course } from "@/lib/courses/types";
import {
  blockPayloadFromStudent,
  blockStudent,
  fetchCourseStudents,
  fetchStudentQr,
  fetchStudentsQrPdf,
  findCourseStudentByLogin,
  studentRouteId,
  unblockStudent,
} from "@/lib/users/client";
import {
  buildRangeBegin,
  type Student,
  type StudentPagination,
  type StudentProfile,
  type StudentStatus,
} from "@/lib/users/types";
import {
  isBlockActive,
  todayInputValue,
  toBlockedUntilIso,
  validateBlockInput,
  type BlockKind,
} from "@/lib/users/block";
import { can } from "@/lib/auth/permissions";
import { useAuthStore } from "@/store/auth-store";
import { generateQrCodeDataUrl, useQrCodeImage } from "@/lib/qrcode";
import {
  drawPdfHeader,
  drawPdfQrCode,
  drawPdfSeal,
  loadPdfBrand,
  PDF_COLORS,
  savePdf,
} from "@/lib/reports/pdf-kit";
import { INTRA_REQUEST_DELAY_MS, mapSequential } from "@/lib/http/throttle";

const STUDENTS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 400;

const STUDENT_TABS: { value: StudentStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  // Lista local: estudantes que já entraram no CheckCadete e não têm bloqueio em vigor.
  { value: "active", label: "Com conta" },
  { value: "blocked", label: "Bloqueados" },
];

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

// O QR Code de credencial do cadete é cifrado pelo backend
// (GET /users/courses/:cursusId/students/:login/qr — a chave nunca vem para o
// browser). Aqui só se desenha a imagem, com o logótipo da 42 Luanda
// (src/lib/qrcode.ts).
type StudentQrProblem = "missing-identity" | "missing-cursus";

const STUDENT_QR_PROBLEM_LABELS: Record<StudentQrProblem, string> = {
  "missing-identity": "Faltam dados de identidade do estudante no Intra.",
  "missing-cursus": "O estudante não tem curso associado no Intra.",
};

/** Explica porque é que um estudante não pode ter QR Code, ou null se puder. */
const describeStudentQrProblem = (student: Student): StudentQrProblem | null => {
  if (!Number.isSafeInteger(student.intraId) || student.intraId <= 0) return "missing-identity";
  if (!student.login?.trim() || !student.displayName?.trim()) return "missing-identity";
  if (!student.cursusId) return "missing-cursus";
  return null;
};

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function CursosPage() {
  // PATCH /users/:userId/block | /unblock exigem STUDENTS/MANAGE no backend;
  // com STUDENTS/VIEW só se consulta (lista e QR Codes).
  const canManageStudents = useAuthStore((state) => can(state.user, "STUDENTS", "MANAGE"));
  // ---------------------------------------------------------------------
  // Cursos reais (GET /courses)
  // ---------------------------------------------------------------------
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  /** Total de estudantes por curso (GET /users/courses/:id/students?perPage=1). */
  const [courseTotals, setCourseTotals] = useState<Record<number, number>>({});

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "-name">("name");

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error";
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadCourses = async () => {
      setIsLoadingCourses(true);
      setCoursesError(null);
      try {
        const result = await fetchCourses();
        if (cancelled) return;
        setCourses(result);

        // Contagem real de estudantes por curso — uma página de 1 item por
        // curso basta, o total vem na paginação. Em série e espaçado: estes
        // pedidos vão ao Intra, que recusa chamadas simultâneas com 429.
        const totals = await mapSequential(
          result,
          async (course) => {
            if (cancelled) return [course.id, 0] as const;
            try {
              const page = await fetchCourseStudents(course.id, { page: 1, perPage: 1 });
              return [course.id, page.pagination?.total ?? 0] as const;
            } catch {
              return [course.id, 0] as const;
            }
          },
          INTRA_REQUEST_DELAY_MS,
        );
        if (!cancelled) setCourseTotals(Object.fromEntries(totals));
      } catch (error) {
        if (!cancelled) {
          setCoursesError(errorMessage(error, "Não foi possível carregar os cursos."));
        }
      } finally {
        if (!cancelled) setIsLoadingCourses(false);
      }
    };

    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCourses = useMemo(() => {
    let visibleCourses = [...courses];

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      visibleCourses = visibleCourses.filter(
        (course) =>
          course.name.toLowerCase().includes(lowerQuery) ||
          course.slug.toLowerCase().includes(lowerQuery),
      );
    }

    visibleCourses.sort((a, b) => {
      const comparison = a.name.localeCompare(b.name, "pt");
      return sortBy === "name" ? comparison : -comparison;
    });

    return visibleCourses;
  }, [courses, searchQuery, sortBy]);

  const courseStats = useMemo(
    () => ({
      total: courses.length,
      totalCadets: Object.values(courseTotals).reduce((sum, value) => sum + value, 0),
      newest: courses.reduce<Course | null>((latest, course) => {
        if (!latest) return course;
        return new Date(course.created_at) > new Date(latest.created_at) ? course : latest;
      }, null),
    }),
    [courses, courseTotals],
  );

  // ---------------------------------------------------------------------
  // Estudantes do curso selecionado (GET /users/courses/:cursusId/students)
  // ---------------------------------------------------------------------
  const [students, setStudents] = useState<Student[]>([]);
  const [studentsPagination, setStudentsPagination] = useState<StudentPagination | null>(null);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [studentStatus, setStudentStatus] = useState<StudentStatus>("all");
  const [studentView, setStudentView] = useState<ListView>("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  // Intervalo de datas de início no cursus (filtro `range[begin_at]` do Intra).
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  /** Só aplicado quando ambas as pontas estão preenchidas. */
  const [appliedRange, setAppliedRange] = useState<string | undefined>(undefined);
  /**
   * Resultado de GET /users/courses/:id/students/find — a pesquisa por login em
   * todo o curso, não apenas na página carregada. Só se aplica ao separador
   * "Todos": em "Com conta"/"Bloqueados" a lista é local e o backend já filtra
   * por `search`.
   */
  const [foundStudent, setFoundStudent] = useState<StudentProfile | null>(null);
  const [isSearchingStudent, setIsSearchingStudent] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [blockedCount, setBlockedCount] = useState(0);
  /** Incrementado após bloquear/desbloquear para recarregar as listas. */
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(userSearchTerm.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [userSearchTerm]);

  /**
   * Cache das páginas já carregadas, por combinação de filtros. Sem isto,
   * voltar a um separador já visitado dispara outro pedido ao Intra — lento e
   * a gastar quota de chamadas sem necessidade.
   *
   * Numa ref, não em estado: escrever aqui não deve provocar render.
   */
  const studentsCacheRef = useRef(
    new Map<string, { data: Student[]; pagination: StudentPagination | null }>(),
  );

  /**
   * Pesquisas já resolvidas, por curso+login. `null` é um resultado válido
   * ("não existe") e fica em cache na mesma: repetir a mesma pesquisa falhada
   * não deve voltar a gastar uma chamada ao Intra.
   */
  const searchCacheRef = useRef(new Map<string, StudentProfile | null>());

  const studentsCacheKey = useMemo(
    () =>
      selectedCourse
        ? [selectedCourse.id, studentStatus, currentPage, debouncedSearch, appliedRange ?? ""].join(
            "|",
          )
        : null,
    [selectedCourse, studentStatus, currentPage, debouncedSearch, appliedRange],
  );

  // Bloquear/desbloquear torna as páginas e as pesquisas em cache obsoletas.
  useEffect(() => {
    studentsCacheRef.current.clear();
    searchCacheRef.current.clear();
  }, [refreshToken]);

  useEffect(() => {
    const course = selectedCourse;
    const cacheKey = studentsCacheKey;
    if (!course || !cacheKey) return;

    let cancelled = false;

    const loadStudents = async () => {
      const cached = studentsCacheRef.current.get(cacheKey);
      if (cached) {
        // Já carregado antes: mostra de imediato, sem pedido nem spinner.
        setStudents(cached.data);
        setStudentsPagination(cached.pagination);
        setStudentsError(null);
        setIsLoadingStudents(false);
        return;
      }

      setIsLoadingStudents(true);
      setStudentsError(null);
      try {
        const result = await fetchCourseStudents(course.id, {
          page: currentPage,
          perPage: STUDENTS_PER_PAGE,
          search: debouncedSearch || undefined,
          status: studentStatus,
          rangeBegin: appliedRange,
        });
        if (cancelled) return;
        const entry = {
          data: result.data ?? [],
          pagination: result.pagination ?? null,
        };
        studentsCacheRef.current.set(cacheKey, entry);
        setStudents(entry.data);
        setStudentsPagination(entry.pagination);
      } catch (error) {
        if (cancelled) return;
        setStudents([]);
        setStudentsPagination(null);
        setStudentsError(errorMessage(error, "Não foi possível carregar os estudantes."));
      } finally {
        if (!cancelled) setIsLoadingStudents(false);
      }
    };

    // Adiado para um microtask para não chamar setState de forma síncrona
    // dentro do efeito (react-hooks/set-state-in-effect).
    void Promise.resolve().then(() => {
      if (!cancelled) void loadStudents();
    });
    return () => {
      cancelled = true;
    };
  }, [selectedCourse, studentsCacheKey, currentPage, debouncedSearch, studentStatus, appliedRange]);

  /**
   * Pesquisa do cadete no curso inteiro (GET .../students/find?login=).
   *
   * A listagem do separador "Todos" vem do Intra sem filtro de texto, por isso
   * escrever na caixa só reordenava a página já carregada — um cadete na
   * página 30 era invisível. Este pedido resolve o login directamente no Intra.
   *
   * O endpoint aceita o login exacto, não um prefixo: sem resultado, a página
   * continua a mostrar as correspondências parciais da página carregada.
   */
  useEffect(() => {
    const course = selectedCourse;
    const controller = new AbortController();
    let cancelled = false;

    const clearSearch = () => {
      setFoundStudent(null);
      setSearchError(null);
      setIsSearchingStudent(false);
    };

    const search = async (cursusId: number, login: string) => {
      const cacheKey = `${cursusId}|${login.toLowerCase()}`;
      if (searchCacheRef.current.has(cacheKey)) {
        setFoundStudent(searchCacheRef.current.get(cacheKey) ?? null);
        setSearchError(null);
        setIsSearchingStudent(false);
        return;
      }

      setIsSearchingStudent(true);
      setSearchError(null);
      try {
        const student = await findCourseStudentByLogin(cursusId, login, controller.signal);
        if (cancelled) return;
        searchCacheRef.current.set(cacheKey, student);
        setFoundStudent(student);
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        setFoundStudent(null);
        setSearchError(errorMessage(error, "Não foi possível pesquisar o cadete."));
      } finally {
        if (!cancelled) setIsSearchingStudent(false);
      }
    };

    // Adiado para um microtask para não chamar setState de forma síncrona
    // dentro do efeito (react-hooks/set-state-in-effect), como nos restantes
    // efeitos desta página.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (!course || studentStatus !== "all" || !debouncedSearch) {
        clearSearch();
        return;
      }
      void search(course.id, debouncedSearch);
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedCourse, studentStatus, debouncedSearch, refreshToken]);

  // Total de bloqueados do curso — independente dos filtros da tabela.
  useEffect(() => {
    const course = selectedCourse;
    if (!course) return;

    let cancelled = false;

    void fetchCourseStudents(course.id, { page: 1, perPage: 1, status: "blocked" })
      .then((result) => {
        if (!cancelled) setBlockedCount(result.pagination?.total ?? 0);
      })
      .catch(() => {
        if (!cancelled) setBlockedCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCourse, refreshToken]);

  // A pesquisa por texto só é aplicada no servidor quando o estado é
  // "blocked"/"active" (origem: base de dados local). Em "all" os dados vêm do
  // Intra sem filtro de pesquisa: o login exacto é resolvido pelo endpoint
  // .../students/find e, sem correspondência lá, resta filtrar a página
  // recebida — é o que permite continuar a procurar por nome ou por parte do
  // login dentro do que já está carregado.
  const visibleStudents = useMemo(() => {
    if (studentStatus !== "all" || !debouncedSearch) return students;
    if (foundStudent) return [foundStudent];
    const term = debouncedSearch.toLowerCase();
    return students.filter(
      (student) =>
        student.login.toLowerCase().includes(term) ||
        student.displayName.toLowerCase().includes(term) ||
        (student.email ?? "").toLowerCase().includes(term),
    );
  }, [students, studentStatus, debouncedSearch, foundStudent]);

  /** A tabela mostra um resultado de pesquisa, não uma página da listagem. */
  const isShowingSearchResult = studentStatus === "all" && Boolean(debouncedSearch && foundStudent);

  const studentStats = useMemo(() => {
    const withLevel = students.filter(
      (student) => typeof student.level === "number" && Number.isFinite(student.level),
    );
    const averageLevel =
      withLevel.length > 0
        ? (
            withLevel.reduce((sum, student) => sum + (student.level ?? 0), 0) / withLevel.length
          ).toFixed(2)
        : "—";
    const cadets = students.filter((student) =>
      (student.grade ?? "").toLowerCase().includes("cadet"),
    ).length;

    return {
      total: studentsPagination?.total ?? 0,
      blocked: blockedCount,
      averageLevel,
      cadets,
    };
  }, [students, studentsPagination, blockedCount]);

  const totalStudentPages = studentsPagination?.totalPages ?? 1;

  // ---------------------------------------------------------------------
  // QR Code
  // ---------------------------------------------------------------------
  const [qrCadet, setQrCadet] = useState<Student | null>(null);
  const [qrExportFormat, setQrExportFormat] = useState<"png" | "pdf" | null>(null);
  const [isQrBatchExporting, setIsQrBatchExporting] = useState(false);

  // Valor cifrado devolvido pelo backend, guardado com o cadete a que pertence.
  const [qrValue, setQrValue] = useState<{ intraId: number; qrCode: string } | null>(null);
  const [qrFetchError, setQrFetchError] = useState<{ intraId: number; message: string } | null>(
    null,
  );
  const [isQrFetching, setIsQrFetching] = useState(false);

  useEffect(() => {
    if (!qrCadet || describeStudentQrProblem(qrCadet) !== null) return;
    let cancelled = false;
    // Adiado para um microtask (react-hooks/set-state-in-effect), como os outros carregamentos.
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setIsQrFetching(true);
      try {
        const qr = await fetchStudentQr(qrCadet.cursusId as number, qrCadet.login);
        if (!cancelled) setQrValue({ intraId: qrCadet.intraId, qrCode: qr.qrCode });
      } catch (error) {
        if (!cancelled) {
          setQrFetchError({
            intraId: qrCadet.intraId,
            message: errorMessage(error, "Não foi possível obter o QR Code do cadete."),
          });
        }
      } finally {
        if (!cancelled) setIsQrFetching(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [qrCadet]);

  const qrCadetCode = qrCadet && qrValue?.intraId === qrCadet.intraId ? qrValue.qrCode : null;

  const qrProblem: string | null = qrCadet
    ? (() => {
        const problem = describeStudentQrProblem(qrCadet);
        if (problem) return STUDENT_QR_PROBLEM_LABELS[problem];
        return qrFetchError?.intraId === qrCadet.intraId ? qrFetchError.message : null;
      })()
    : null;

  const { dataUrl: qrCadetImage, isLoading: isQrImageLoading } = useQrCodeImage(
    qrProblem ? null : qrCadetCode,
  );
  const isQrCadetLoading = isQrFetching || isQrImageLoading;

  const closeQrModal = () => {
    setQrCadet(null);
    setQrExportFormat(null);
    setQrValue(null);
    setQrFetchError(null);
  };

  const handleDownloadQrPng = async () => {
    if (!qrCadet) return;
    setQrExportFormat("png");
    try {
      const payload = qrCadetCode;
      if (!payload) return;
      const pngDataUrl = await generateQrCodeDataUrl(payload);
      const blob = await (await fetch(pngDataUrl)).blob();
      downloadBlob(blob, `qr-${qrCadet.login}.png`);
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível gerar o PNG do QR Code."),
        variant: "error",
      });
    } finally {
      setQrExportFormat(null);
    }
  };

  const handleDownloadQrPdf = async () => {
    if (!qrCadet) return;
    setQrExportFormat("pdf");
    try {
      const payload = qrCadetCode;
      if (!payload) return;
      const { jsPDF } = await import("jspdf");
      const [brand, pngDataUrl] = await Promise.all([
        loadPdfBrand(),
        generateQrCodeDataUrl(payload),
      ]);
      const pdf = new jsPDF({ format: "a5", orientation: "portrait", unit: "mm" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const centerX = pageWidth / 2;

      let y = drawPdfHeader(pdf, brand, "QR Code do cadete", selectedCourse?.name ?? "42 Luanda");

      // Nome e login
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.setTextColor(...PDF_COLORS.ink);
      const nameLines: string[] = pdf
        .splitTextToSize(qrCadet.displayName || qrCadet.login, pageWidth - 40)
        .slice(0, 2);
      pdf.text(nameLines, centerX, y + 8, { align: "center", lineHeightFactor: 1.15 });
      y += 8 + (nameLines.length - 1) * 7;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(...PDF_COLORS.muted);
      pdf.text(`@${qrCadet.login}`, centerX, y + 6.5, { align: "center" });

      // QR Code
      const qrSize = 78;
      const qrY = y + 16;
      drawPdfQrCode(pdf, pngDataUrl, centerX - qrSize / 2, qrY, qrSize);
      drawPdfSeal(pdf, "VÁLIDO PARA REFEIÇÕES E EVENTOS", centerX, qrY + qrSize + 11, qrSize + 16);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...PDF_COLORS.muted);
      pdf.text(
        "QR Code cifrado, pessoal e intransmissível. Não partilhe este documento.",
        centerX,
        qrY + qrSize + 18,
        { align: "center" },
      );

      savePdf(pdf, brand, `qr-${qrCadet.login}.pdf`);
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível gerar o PDF do QR Code."),
        variant: "error",
      });
    } finally {
      setQrExportFormat(null);
    }
  };

  /**
   * PDF dos QR Codes de todos os estudantes do curso.
   *
   * Passou a ser gerado pelo backend (GET .../students/qr-pdf), que percorre
   * as páginas do Intra e cifra cada payload com a chave dele. Aqui apenas se
   * pede o ficheiro, se pré-visualiza e depois se imprime ou descarrega.
   */
  const [qrPdfUrl, setQrPdfUrl] = useState<string | null>(null);
  const qrPdfFrameRef = useRef<HTMLIFrameElement>(null);

  // Escolha do intervalo no momento de gerar: imprimir credenciais é uma acção
  // com custo (papel, tempo) e raramente coincide com o filtro que está na
  // tabela — por isso confirma-se sempre o âmbito antes de pedir o PDF.
  const [isQrConfigOpen, setIsQrConfigOpen] = useState(false);
  const [qrRangeFrom, setQrRangeFrom] = useState("");
  const [qrRangeTo, setQrRangeTo] = useState("");
  const [qrRangeError, setQrRangeError] = useState<string | null>(null);
  /** Âmbito usado no PDF que está a ser pré-visualizado, para o cabeçalho. */
  const [qrPdfRange, setQrPdfRange] = useState<string | undefined>(undefined);

  const openQrConfig = () => {
    // Arranca com o filtro da tabela, se houver — é o âmbito que o utilizador
    // tem à frente e na maioria das vezes é o que quer imprimir.
    setQrRangeFrom(rangeFrom);
    setQrRangeTo(rangeTo);
    setQrRangeError(null);
    setIsQrConfigOpen(true);
  };

  const generateQrPdf = async (range: string | undefined) => {
    if (!selectedCourse) return;
    setIsQrBatchExporting(true);
    try {
      const blob = await fetchStudentsQrPdf(selectedCourse.name, selectedCourse.id, range);
      setQrPdfRange(range);
      setIsQrConfigOpen(false);
      // Revoga o anterior antes de trocar, senão o URL fica pendurado em memória.
      setQrPdfUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(blob);
      });
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível gerar o PDF dos QR Codes."),
        variant: "error",
      });
    } finally {
      setIsQrBatchExporting(false);
    }
  };

  const confirmQrGeneration = () => {
    if (!qrRangeFrom && !qrRangeTo) {
      void generateQrPdf(undefined);
      return;
    }
    const range = buildRangeBegin(qrRangeFrom, qrRangeTo);
    if (!range) {
      setQrRangeError(
        qrRangeFrom && qrRangeTo
          ? "A data final tem de ser igual ou posterior à inicial."
          : "Preencha as duas datas, ou deixe ambas vazias para incluir todos.",
      );
      return;
    }
    setQrRangeError(null);
    void generateQrPdf(range);
  };

  const closeQrPdfPreview = () => {
    setQrPdfUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
  };

  // Liberta o object URL se a página for desmontada com a pré-visualização aberta.
  useEffect(() => {
    return () => {
      if (qrPdfUrl) URL.revokeObjectURL(qrPdfUrl);
    };
  }, [qrPdfUrl]);

  const printQrPdf = () => {
    const frame = qrPdfFrameRef.current;
    if (!frame?.contentWindow) return;
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };

  const downloadQrPdf = () => {
    if (!qrPdfUrl || !selectedCourse) return;
    const link = document.createElement("a");
    link.href = qrPdfUrl;
    link.download = `qrcodes-${selectedCourse.slug}.pdf`;
    link.click();
  };

  // ---------------------------------------------------------------------
  // Bloquear / desbloquear (PATCH /users/:userId/block | /unblock)
  // ---------------------------------------------------------------------
  const [cadetToBlock, setCadetToBlock] = useState<Student | null>(null);
  const [blockKind, setBlockKind] = useState<BlockKind>("temporary");
  const [blockReason, setBlockReason] = useState("");
  const [blockUntil, setBlockUntil] = useState("");
  const [blockError, setBlockError] = useState<string | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);
  const [cadetToUnblock, setCadetToUnblock] = useState<Student | null>(null);
  const [isUnblocking, setIsUnblocking] = useState(false);

  const closeBlockModal = () => {
    setCadetToBlock(null);
    setBlockKind("temporary");
    setBlockReason("");
    setBlockUntil("");
    setBlockError(null);
  };

  const confirmBlock = async () => {
    if (!cadetToBlock) return;

    const validationError = validateBlockInput(blockKind, blockReason, blockUntil);
    if (validationError) {
      setBlockError(validationError);
      return;
    }

    setBlockError(null);
    setIsBlocking(true);
    try {
      // Bloqueio permanente = sem blockedUntil (é assim que o backend o interpreta).
      const until = blockKind === "permanent" ? undefined : toBlockedUntilIso(blockUntil);
      const result = await blockStudent(
        studentRouteId(cadetToBlock),
        blockPayloadFromStudent(cadetToBlock, blockReason, until),
      );
      closeBlockModal();
      setRefreshToken((token) => token + 1);
      setToastMessage({ title: result.message, variant: "success" });
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível bloquear o estudante."),
        variant: "error",
      });
    } finally {
      setIsBlocking(false);
    }
  };

  const confirmUnblock = async () => {
    if (!cadetToUnblock) return;
    setIsUnblocking(true);
    try {
      const result = await unblockStudent(studentRouteId(cadetToUnblock));
      setCadetToUnblock(null);
      setRefreshToken((token) => token + 1);
      setToastMessage({ title: result.message, variant: "success" });
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível desbloquear o estudante."),
        variant: "error",
      });
    } finally {
      setIsUnblocking(false);
    }
  };

  const handleCourseClick = useCallback((course: Course) => {
    setSelectedCourse(course);
    setUserSearchTerm("");
    setDebouncedSearch("");
    setStudentStatus("all");
    setCurrentPage(1);
  }, []);

  const handleBackToCourses = () => {
    studentsCacheRef.current.clear();
    setSelectedCourse(null);
    setStudents([]);
    setStudentsPagination(null);
    setBlockedCount(0);
    setCurrentPage(1);
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-[32rem] w-[32rem] opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner 42 Luanda */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-[#14E8C4]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="BookOpen">
                {selectedCourse ? selectedCourse.name : "Currículo"}
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-[#14E8C4] uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-[#14E8C4]">_</span>
              {selectedCourse ? "USUÁRIOS DO CURSO" : "CURSOS"}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              {selectedCourse
                ? `Gestão e visualização de todos os cadetes inscritos no curso ${selectedCourse.name}.`
                : "Gestão de currículos, piscinas e programas educacionais da 42 Luanda."}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {selectedCourse ? (
              <>
                <Button variant="brand" iconLeft="Download" size="sm" onClick={openQrConfig}>
                  QR Codes do Curso
                </Button>
                <Button
                  variant="outline"
                  iconLeft="ArrowLeft"
                  size="sm"
                  onClick={handleBackToCourses}
                >
                  Voltar
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {!selectedCourse ? (
        <>
          <Grid cols={12} gap="lg">
            <Col span={12} mdSpan={4}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Total de Cursos
                  </CardTitle>
                  <Icon name="Book" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {isLoadingCourses ? "—" : courseStats.total}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">Cursos disponíveis no Intra</p>
                </CardContent>
              </Card>
            </Col>

            <Col span={12} mdSpan={4}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Cadetes Matriculados
                  </CardTitle>
                  <Icon name="Users" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {isLoadingCourses ? "—" : courseStats.totalCadets}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">
                    Total de inscrições em todos cursos
                  </p>
                </CardContent>
              </Card>
            </Col>

            <Col span={12} mdSpan={4}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Curso Mais Recente
                  </CardTitle>
                  <Icon name="CalendarPlus" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="truncate text-2xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {courseStats.newest?.name ?? "—"}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">
                    {courseStats.newest
                      ? `Criado em ${new Date(courseStats.newest.created_at).toLocaleDateString("pt-BR")}`
                      : "Sem cursos carregados"}
                  </p>
                </CardContent>
              </Card>
            </Col>
          </Grid>

          <div className="flex flex-col items-start justify-between gap-4 border-b border-[#3E1C7E] pb-px sm:flex-row sm:items-end">
            <h2 className="text-text-primary px-1 py-2 text-sm font-black tracking-wider uppercase">
              Lista de Cursos
            </h2>

            <div className="flex w-full gap-2 sm:w-auto">
              <Input
                placeholder="Pesquisar cursos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64"
              />
              <Button
                variant="outline"
                onClick={() => setSortBy(sortBy === "name" ? "-name" : "name")}
                iconLeft="ArrowUpDown"
              >
                {sortBy === "name" ? "Z-A" : "A-Z"}
              </Button>
            </div>
          </div>

          {coursesError && (
            <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
              {coursesError}
            </div>
          )}

          <Grid cols={12} gap="lg">
            {filteredCourses.map((course) => (
              <Col span={12} mdSpan={6} lgSpan={4} key={course.id}>
                <Card
                  elevation="md"
                  radius="lg"
                  cutCorner
                  className="h-full cursor-pointer transition-colors hover:border-[#14E8C4]"
                  onClick={() => handleCourseClick(course)}
                >
                  <CardHeader className="border-border/50 border-b pb-3">
                    <div className="flex items-center gap-3">
                      <div className="bg-secondary/20 shrink-0 rounded p-2">
                        <Icon name="BookOpen" size="md" className="text-[#14E8C4]" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-text-primary text-lg font-black break-words uppercase">
                          {course.name}
                        </CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-4">
                    <p className="text-text-secondary font-mono text-sm break-all">{course.slug}</p>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-text-muted block font-bold uppercase">
                          ID do Cursus
                        </span>
                        <Badge variant="outline" size="sm" className="mt-1">
                          #{course.id}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-text-muted block font-bold uppercase">Criado em</span>
                        <div className="text-text-primary mt-1 font-medium">
                          {new Date(course.created_at).toLocaleDateString("pt-BR")}
                        </div>
                      </div>
                      <div className="col-span-2 mt-2">
                        <span className="text-text-muted block font-bold uppercase">Cadetes</span>
                        <div className="text-text-primary mt-1 flex items-center gap-2 font-medium">
                          <Icon name="Users" size="xs" className="text-[#5B21C4]" />
                          <span>
                            {courseTotals[course.id] !== undefined
                              ? `${courseTotals[course.id]} cadetes`
                              : "A carregar..."}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Col>
            ))}
            {!isLoadingCourses && filteredCourses.length === 0 && (
              <Col span={12}>
                <div className="py-12 text-center">
                  <Icon name="BookX" size="xl" className="text-text-muted mx-auto mb-2" />
                  <p className="text-text-secondary font-bold uppercase">Nenhum curso encontrado</p>
                </div>
              </Col>
            )}
            {isLoadingCourses && (
              <Col span={12}>
                <div className="text-text-secondary py-12 text-center text-sm font-bold uppercase">
                  A carregar cursos...
                </div>
              </Col>
            )}
          </Grid>
        </>
      ) : (
        <>
          <Grid cols={12} gap="lg">
            <Col span={12} smSpan={6} lgSpan={3}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Total de Usuários
                  </CardTitle>
                  <Icon name="Users" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {studentStats.total}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">Resultados do filtro atual</p>
                </CardContent>
              </Card>
            </Col>
            <Col span={12} smSpan={6} lgSpan={3}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Bloqueados
                  </CardTitle>
                  <Icon name="ShieldAlert" size="md" className="text-red-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-red-400">{studentStats.blocked}</div>
                  <p className="text-text-secondary mt-1 text-xs">
                    Bloqueios registados no curso (inclui temporários já expirados)
                  </p>
                </CardContent>
              </Card>
            </Col>
            <Col span={12} smSpan={6} lgSpan={3}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Level Médio
                  </CardTitle>
                  <Icon name="TrendingUp" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {studentStats.averageLevel}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">Média desta página</p>
                </CardContent>
              </Card>
            </Col>
            <Col span={12} smSpan={6} lgSpan={3}>
              <Card elevation="sm" radius="lg" className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-text-primary text-sm font-black uppercase">
                    Cadetes
                  </CardTitle>
                  <Icon name="GraduationCap" size="md" className="text-[#14E8C4]" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                    {studentStats.cadets}
                  </div>
                  <p className="text-text-secondary mt-1 text-xs">
                    Com grade &apos;Cadet&apos; nesta página
                  </p>
                </CardContent>
              </Card>
            </Col>
          </Grid>

          <div className="flex flex-col justify-between gap-4 border-b border-[#3E1C7E] pb-2 sm:flex-row sm:items-end">
            <div className="flex max-w-full items-center gap-2 overflow-x-auto">
              {STUDENT_TABS.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => {
                    setStudentStatus(tab.value);
                    setCurrentPage(1);
                  }}
                  className={`shrink-0 px-4 py-2 text-sm font-black tracking-wider whitespace-nowrap uppercase transition-colors ${
                    studentStatus === tab.value
                      ? "text-brand-on-surface border-b-2 border-[#14E8C4]"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Input
                placeholder="Pesquisar por login ou nome..."
                value={userSearchTerm}
                onChange={(e) => {
                  setUserSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full sm:w-72"
              />
              <ViewToggle value={studentView} onChange={setStudentView} />
            </div>
          </div>

          {/* Filtro por data de início no curso (range[begin_at] do Intra) */}
          <div className="border-border/50 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor="range-from" className="text-text-muted text-xs font-black uppercase">
                Entrou no curso de
              </label>
              <Input
                id="range-from"
                type="date"
                value={rangeFrom}
                max={rangeTo || undefined}
                onChange={(event) => {
                  setRangeFrom(event.target.value);
                  setRangeError(null);
                }}
                className="w-full sm:w-44"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="range-to" className="text-text-muted text-xs font-black uppercase">
                até
              </label>
              <Input
                id="range-to"
                type="date"
                value={rangeTo}
                min={rangeFrom || undefined}
                onChange={(event) => {
                  setRangeTo(event.target.value);
                  setRangeError(null);
                }}
                className="w-full sm:w-44"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              iconLeft="Filter"
              onClick={() => {
                if (!rangeFrom && !rangeTo) {
                  setAppliedRange(undefined);
                  setRangeError(null);
                  setCurrentPage(1);
                  return;
                }
                const range = buildRangeBegin(rangeFrom, rangeTo);
                if (!range) {
                  setRangeError(
                    rangeFrom && rangeTo
                      ? "A data final tem de ser igual ou posterior à inicial."
                      : "Preencha as duas datas — o Intra precisa do intervalo completo.",
                  );
                  return;
                }
                setRangeError(null);
                setAppliedRange(range);
                setCurrentPage(1);
              }}
            >
              Aplicar
            </Button>
            {appliedRange && (
              <Button
                variant="ghost"
                size="sm"
                iconLeft="X"
                onClick={() => {
                  setRangeFrom("");
                  setRangeTo("");
                  setAppliedRange(undefined);
                  setRangeError(null);
                  setCurrentPage(1);
                }}
              >
                Limpar
              </Button>
            )}
            <p className="text-text-muted pb-2 text-xs sm:ml-auto">
              {studentStatus === "all"
                ? "Filtra pela data em que o cadete entrou no curso."
                : "Este filtro só se aplica ao separador \u201cTodos\u201d."}
            </p>
          </div>

          {rangeError && (
            <p className="border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-400">
              {rangeError}
            </p>
          )}

          {studentsError && (
            <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
              {studentsError}
            </div>
          )}

          {searchError && (
            <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
              {searchError}
            </div>
          )}

          {isShowingSearchResult && (
            <div className="flex flex-wrap items-center gap-2 border border-[#14E8C4]/40 bg-[#14E8C4]/10 p-3 text-sm font-bold text-[#0F766E] dark:text-[#14E8C4]">
              <Icon name="Search" size="sm" className="shrink-0" />
              <span>
                Resultado da pesquisa por <span className="font-black">{debouncedSearch}</span> em
                todo o curso.
              </span>
              <Button
                variant="ghost"
                size="sm"
                iconLeft="X"
                className="ml-auto"
                onClick={() => setUserSearchTerm("")}
              >
                Limpar
              </Button>
            </div>
          )}

          <Card elevation="md" radius="lg" cutCorner>
            <CardContent className="p-0">
              {isLoadingStudents || isSearchingStudent ? (
                <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
                  {isSearchingStudent ? "A pesquisar cadete..." : "A carregar estudantes..."}
                </div>
              ) : visibleStudents.length === 0 ? (
                <div className="py-16 text-center">
                  <Icon name="Users" size="xl" className="text-text-muted mx-auto mb-2" />
                  <p className="text-text-secondary font-bold uppercase">
                    Nenhum estudante encontrado
                  </p>
                  {studentStatus === "all" && debouncedSearch && (
                    <p className="text-text-muted mx-auto mt-2 max-w-[32rem] text-xs">
                      Nenhum cadete com o login{" "}
                      <span className="font-black">{debouncedSearch}</span> neste curso, nem
                      correspondências na página carregada. A pesquisa em todo o curso usa o login
                      exacto.
                    </p>
                  )}
                </div>
              ) : studentView === "table" ? (
                <Table
                  data={visibleStudents}
                  keyExtractor={(student) => String(student.intraId)}
                  columns={[
                    {
                      key: "user",
                      header: "Usuário",
                      render: (student) => (
                        <div className="flex items-center gap-3">
                          <div className="bg-secondary/30 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#3E1C7E]">
                            {student.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveAvatarUrl(student.imageUrl)}
                                alt={student.login}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-bold text-[#14E8C4] uppercase">
                                {student.login.substring(0, 2)}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="text-text-primary font-black">{student.login}</div>
                            <div className="text-text-secondary text-xs">{student.displayName}</div>
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: "grade",
                      header: "Grade / Status",
                      render: (student) => (
                        <div className="flex flex-col items-start gap-1">
                          {/* As listas locais ("Com conta"/"Bloqueados") não trazem a grade. */}
                          {student.grade ? (
                            <Badge
                              variant={student.grade === "Cadet" ? "brand" : "outline"}
                              size="sm"
                            >
                              {student.grade}
                            </Badge>
                          ) : (
                            <span className="text-text-muted text-xs">—</span>
                          )}
                          {student.isBlocked &&
                            (isBlockActive(student) ? (
                              <Badge
                                variant="destructive"
                                size="sm"
                                className="border-red-500/50 bg-red-500/20 text-red-400"
                              >
                                Bloqueado
                              </Badge>
                            ) : (
                              <Badge variant="outline" size="sm">
                                Bloqueio expirado
                              </Badge>
                            ))}
                        </div>
                      ),
                    },
                    {
                      key: "level",
                      header: "Level",
                      render: (student) => (
                        <div className="text-lg font-black text-[#14E8C4]">
                          {typeof student.level === "number" ? student.level.toFixed(2) : "—"}
                        </div>
                      ),
                    },
                    {
                      key: "beginAt",
                      header: "Entrou em",
                      render: (student) => (
                        <span className="text-text-secondary text-xs">
                          {student.beginAt
                            ? new Date(student.beginAt).toLocaleDateString("pt-BR")
                            : "—"}
                        </span>
                      ),
                    },
                    {
                      key: "restriction",
                      header: "Restrição",
                      render: (student) =>
                        student.isBlocked ? (
                          <div className="text-text-secondary text-xs">
                            <div
                              className="max-w-[20rem] truncate"
                              title={student.blockedReason ?? ""}
                            >
                              <span className="text-text-muted font-bold">Motivo:</span>{" "}
                              {student.blockedReason || "—"}
                            </div>
                            <div>
                              <span className="text-text-muted font-bold">
                                {isBlockActive(student) ? "Até:" : "Expirou em:"}
                              </span>{" "}
                              {student.blockedUntil
                                ? new Date(student.blockedUntil).toLocaleDateString("pt-BR")
                                : "Permanente"}
                            </div>
                          </div>
                        ) : (
                          <span className="text-text-muted text-xs font-bold">Sem restrições</span>
                        ),
                    },
                    {
                      key: "actions",
                      header: "Ações",
                      render: (student) => (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft="QrCode"
                            className="h-8 border-[#14E8C4]/40 text-[#14E8C4] hover:bg-[#14E8C4]/10 disabled:opacity-40"
                            onClick={() => setQrCadet(student)}
                            disabled={describeStudentQrProblem(student) !== null}
                            title={(() => {
                              const problem = describeStudentQrProblem(student);
                              return problem ? STUDENT_QR_PROBLEM_LABELS[problem] : "Gerar QR Code";
                            })()}
                          >
                            QR
                          </Button>
                          {!canManageStudents ? null : student.isBlocked ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft="Unlock"
                              className="h-8 border-green-500/50 text-green-400 hover:bg-green-500/10"
                              onClick={() => setCadetToUnblock(student)}
                            >
                              Desbloq
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft="Ban"
                              className="h-8 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
                              onClick={() => setCadetToBlock(student)}
                            >
                              Bloq
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              ) : (
                /* Vista em cartões — a mesma página de dados, mais respirada
                   e sem corte horizontal em ecrãs estreitos. */
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleStudents.map((student) => {
                    const qrIssue = describeStudentQrProblem(student);
                    return (
                      <div
                        key={student.intraId}
                        className="border-border/60 bg-secondary/10 flex flex-col gap-3 border p-4 transition-colors hover:border-[#14E8C4]"
                        style={{
                          clipPath:
                            "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)",
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <div className="bg-secondary/30 flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#3E1C7E]">
                            {student.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveAvatarUrl(student.imageUrl)}
                                alt={student.login}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-bold text-[#14E8C4] uppercase">
                                {student.login.substring(0, 2)}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-text-primary truncate font-black">
                              {student.login}
                            </div>
                            <div
                              className="text-text-secondary truncate text-xs"
                              title={student.displayName}
                            >
                              {student.displayName}
                            </div>
                            {student.email && (
                              <div
                                className="text-text-muted truncate text-xs"
                                title={student.email}
                              >
                                {student.email}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-lg font-black text-[#14E8C4]">
                              {typeof student.level === "number" ? student.level.toFixed(2) : "—"}
                            </div>
                            <div className="text-text-muted text-[10px] font-bold uppercase">
                              Level
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {student.grade && (
                            <Badge
                              variant={student.grade === "Cadet" ? "brand" : "outline"}
                              size="sm"
                            >
                              {student.grade}
                            </Badge>
                          )}
                          {student.isBlocked && !isBlockActive(student) ? (
                            <Badge
                              variant="outline"
                              size="sm"
                              title={student.blockedReason ?? undefined}
                            >
                              {`Bloqueio expirou em ${new Date(student.blockedUntil ?? "").toLocaleDateString("pt-BR")}`}
                            </Badge>
                          ) : student.isBlocked ? (
                            <Badge
                              variant="destructive"
                              size="sm"
                              className="border-red-500/50 bg-red-500/20 text-red-400"
                              title={student.blockedReason ?? undefined}
                            >
                              {student.blockedUntil
                                ? `Bloqueado até ${new Date(student.blockedUntil).toLocaleDateString("pt-BR")}`
                                : "Bloqueado"}
                            </Badge>
                          ) : (
                            <Badge variant="outline" size="sm" className="border-[#14E8C4]/40">
                              Sem restrições
                            </Badge>
                          )}
                          {!student.id && (
                            <Badge
                              variant="outline"
                              size="sm"
                              className="border-yellow-500/50 text-yellow-500"
                              title="Este cadete ainda nunca entrou no CheckCadete."
                            >
                              Sem conta
                            </Badge>
                          )}
                        </div>

                        <dl className="border-border/50 grid grid-cols-2 gap-2 border-t pt-3 text-xs">
                          <div>
                            <dt className="text-text-muted font-bold uppercase">Entrou em</dt>
                            <dd className="text-text-primary mt-0.5">
                              {student.beginAt
                                ? new Date(student.beginAt).toLocaleDateString("pt-BR")
                                : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-text-muted font-bold uppercase">Intra ID</dt>
                            <dd className="text-text-primary mt-0.5 font-mono">
                              {student.intraId}
                            </dd>
                          </div>
                          {student.isBlocked && student.blockedReason && (
                            <div className="col-span-2">
                              <dt className="text-text-muted font-bold uppercase">Motivo</dt>
                              <dd className="text-text-secondary mt-0.5">
                                {student.blockedReason}
                              </dd>
                            </div>
                          )}
                        </dl>

                        <div className="border-border/50 flex items-center gap-2 border-t pt-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft="QrCode"
                            className="h-8 flex-1 border-[#14E8C4]/40 text-[#14E8C4] hover:bg-[#14E8C4]/10 disabled:opacity-40"
                            onClick={() => setQrCadet(student)}
                            disabled={qrIssue !== null}
                            title={qrIssue ? STUDENT_QR_PROBLEM_LABELS[qrIssue] : "Gerar QR Code"}
                          >
                            QR
                          </Button>
                          {!canManageStudents ? null : student.isBlocked ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft="Unlock"
                              className="h-8 flex-1 border-green-500/50 text-green-400 hover:bg-green-500/10"
                              onClick={() => setCadetToUnblock(student)}
                            >
                              Desbloquear
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft="Ban"
                              className="h-8 flex-1 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
                              onClick={() => setCadetToBlock(student)}
                            >
                              Bloquear
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* O resultado da pesquisa é um único cadete resolvido fora da
                  paginação — navegar entre páginas aqui não faria sentido. */}
              {!isShowingSearchResult && (
                <div className="border-border/50 flex items-center justify-between gap-2 border-t p-4">
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft="ChevronLeft"
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    disabled={currentPage === 1 || isLoadingStudents}
                  >
                    Anterior
                  </Button>
                  <span className="text-text-secondary text-center text-sm font-bold">
                    Página {currentPage} de {totalStudentPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    iconRight="ChevronRight"
                    onClick={() => setCurrentPage((page) => Math.min(totalStudentPages, page + 1))}
                    disabled={!studentsPagination?.hasNextPage || isLoadingStudents}
                  >
                    Próximo
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-start pt-2 pb-8">
            {/* Sem override de `text-`: a variante "outline" deste design system
                já é fundo turquesa com texto escuro. Forçar texto turquesa
                deixava o botão com contraste 1:1, ou seja, ilegível. */}
            <Button variant="outline" iconLeft="ArrowLeft" onClick={handleBackToCourses}>
              Voltar para selecionar um Curso
            </Button>
          </div>
        </>
      )}

      <Modal
        isOpen={qrCadet !== null}
        onClose={closeQrModal}
        title="QR Code"
        description={qrCadet ? `QR Code criptografado para o usuário ${qrCadet.login}` : undefined}
        footer={
          qrCadet &&
          !qrProblem &&
          qrCadetCode && (
            <>
              <Button
                variant="outline"
                size="sm"
                iconLeft="Download"
                onClick={handleDownloadQrPng}
                isLoading={qrExportFormat === "png"}
              >
                Baixar PNG
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconLeft="FileText"
                onClick={handleDownloadQrPdf}
                isLoading={qrExportFormat === "pdf"}
              >
                Baixar PDF
              </Button>
            </>
          )
        }
      >
        {qrCadet && (
          <div className="flex flex-col items-center">
            <div
              className="relative flex h-[264px] w-[264px] max-w-full items-center justify-center border border-[#3E1C7E] bg-white p-5 shadow-[0_0_30px_rgba(20,232,196,0.15)]"
              style={{
                clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)",
              }}
            >
              <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1" />
              {qrProblem ? (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <Icon name="ImageOff" size="lg" className="text-[#1B0B3F]/50" />
                  <span className="text-xs font-bold text-[#1B0B3F]/70">{qrProblem}</span>
                </div>
              ) : qrCadetImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrCadetImage}
                  alt={`QR Code de ${qrCadet.login}`}
                  className="h-56 w-56 object-contain"
                />
              ) : (
                <span className="text-xs font-bold text-[#1B0B3F]/60 uppercase">
                  {isQrCadetLoading ? "A gerar QR Code..." : "—"}
                </span>
              )}
            </div>
            <div className="mt-5 flex max-w-full items-center gap-2">
              <div className="bg-secondary/30 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#3E1C7E]">
                {qrCadet.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolveAvatarUrl(qrCadet.imageUrl)}
                    alt={qrCadet.login}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-bold text-[#14E8C4] uppercase">
                    {qrCadet.login.substring(0, 2)}
                  </span>
                )}
              </div>
              <div className="min-w-0 text-left">
                <div className="text-text-primary text-sm font-black break-all">
                  {qrCadet.login}
                </div>
                <div className="text-text-secondary text-xs">{qrCadet.displayName}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={cadetToBlock !== null}
        onClose={closeBlockModal}
        title="Bloquear utilizador"
        description={
          cadetToBlock
            ? `Ao bloquear o utilizador ${cadetToBlock.login}, ele deixa de conseguir entrar no CheckCadete e de levantar refeições.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeBlockModal} disabled={isBlocking}>
              Cancelar
            </Button>
            <Button variant="destructive" size="sm" onClick={confirmBlock} isLoading={isBlocking}>
              Confirmar bloqueio
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <span className="text-text-primary block text-sm font-black">Tipo de bloqueio</span>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setBlockKind("temporary");
                  setBlockError(null);
                }}
                className={`flex flex-col items-start gap-1 border p-3 text-left transition-colors ${
                  blockKind === "temporary"
                    ? "border-[#14E8C4] bg-[#14E8C4]/10"
                    : "border-[#5B21C4]/30 hover:border-[#5B21C4]/60"
                }`}
              >
                <span className="text-text-primary flex items-center gap-2 text-sm font-black uppercase">
                  <Icon name="CalendarClock" size="sm" className="text-[#14E8C4]" />
                  Temporário
                </span>
                <span className="text-text-secondary text-xs">
                  Desbloqueia sozinho na data escolhida.
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlockKind("permanent");
                  setBlockError(null);
                }}
                className={`flex flex-col items-start gap-1 border p-3 text-left transition-colors ${
                  blockKind === "permanent"
                    ? "border-red-500 bg-red-500/10"
                    : "border-[#5B21C4]/30 hover:border-[#5B21C4]/60"
                }`}
              >
                <span className="text-text-primary flex items-center gap-2 text-sm font-black uppercase">
                  <Icon name="ShieldBan" size="sm" className="text-red-400" />
                  Permanente
                </span>
                <span className="text-text-secondary text-xs">Só sai com desbloqueio manual.</span>
              </button>
            </div>
          </div>

          {blockKind === "temporary" && (
            <div>
              <label htmlFor="block-until" className="text-text-primary block text-sm font-black">
                Bloqueado até <span className="text-red-400">(obrigatório)</span>
              </label>
              <Input
                id="block-until"
                type="date"
                value={blockUntil}
                min={todayInputValue()}
                onChange={(event) => {
                  setBlockUntil(event.target.value);
                  setBlockError(null);
                }}
                className="mt-2 w-full"
              />
              <p className="text-text-muted mt-2 text-xs">
                Não é possível escolher uma data passada — o bloqueio expiraria de imediato.
              </p>
            </div>
          )}

          <div>
            <label htmlFor="block-reason" className="text-text-primary block text-sm font-black">
              Motivo <span className="text-red-400">(obrigatório)</span>
            </label>
            <textarea
              id="block-reason"
              value={blockReason}
              onChange={(event) => {
                setBlockReason(event.target.value);
                setBlockError(null);
              }}
              placeholder="Ex.: Faltou a 3 eventos..."
              className="text-text-primary placeholder:text-text-muted mt-2 min-h-32 w-full resize-y border border-[#5B21C4]/30 bg-[#5B21C4]/[0.04] p-4 text-sm outline-none focus:border-[#14E8C4] focus:ring-2 focus:ring-[#14E8C4]/20"
            />
          </div>

          <div className="flex items-start gap-3 border border-[#5B21C4]/30 bg-[#5B21C4]/[0.04] p-3">
            <Icon name="Info" size="sm" className="mt-0.5 shrink-0 text-[#14E8C4]" />
            <p className="text-text-secondary text-xs">
              Enquanto o bloqueio estiver activo, o cadete não consegue iniciar sessão no
              CheckCadete, levantar refeições, ser inscrito em eventos geridos nem usar o
              PlayStation.
            </p>
          </div>

          {blockError && (
            <p className="border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-400">
              {blockError}
            </p>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={cadetToUnblock !== null}
        onClose={() => setCadetToUnblock(null)}
        title="Desbloquear utilizador"
        description={
          cadetToUnblock
            ? `Tem a certeza que deseja desbloquear ${cadetToUnblock.displayName} (${cadetToUnblock.login})?`
            : undefined
        }
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCadetToUnblock(null)}
              disabled={isUnblocking}
            >
              Cancelar
            </Button>
            <Button variant="success" size="sm" onClick={confirmUnblock} isLoading={isUnblocking}>
              Confirmar Desbloqueio
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-md border border-[#14E8C4]/30 bg-[#14E8C4]/5 p-4">
          <Icon name="Unlock" size="md" className="shrink-0 text-[#14E8C4]" />
          <p className="text-text-secondary text-sm">
            Esta ação remove a restrição de acesso imediatamente. Pode ser revertida bloqueando o
            cadete novamente.
          </p>
        </div>
      </Modal>

      {/* Escolha do intervalo antes de gerar o PDF dos QR Codes */}
      <Modal
        isOpen={isQrConfigOpen}
        onClose={() => setIsQrConfigOpen(false)}
        title="Gerar QR Codes"
        description={
          selectedCourse
            ? `Escolha que cadetes de ${selectedCourse.name} entram no PDF.`
            : undefined
        }
        className="sm:max-w-[34rem]"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsQrConfigOpen(false)}
              disabled={isQrBatchExporting}
            >
              Cancelar
            </Button>
            <Button
              variant="brand"
              size="sm"
              iconLeft="FileText"
              onClick={confirmQrGeneration}
              isLoading={isQrBatchExporting}
            >
              Gerar e pré-visualizar
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="qr-range-from"
                className="text-text-muted text-xs font-black uppercase"
              >
                Entrou no curso de
              </label>
              <Input
                id="qr-range-from"
                type="date"
                value={qrRangeFrom}
                max={qrRangeTo || undefined}
                onChange={(event) => {
                  setQrRangeFrom(event.target.value);
                  setQrRangeError(null);
                }}
                className="w-full"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="qr-range-to" className="text-text-muted text-xs font-black uppercase">
                até
              </label>
              <Input
                id="qr-range-to"
                type="date"
                value={qrRangeTo}
                min={qrRangeFrom || undefined}
                onChange={(event) => {
                  setQrRangeTo(event.target.value);
                  setQrRangeError(null);
                }}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              iconLeft="Users"
              onClick={() => {
                setQrRangeFrom("");
                setQrRangeTo("");
                setQrRangeError(null);
              }}
              disabled={isQrBatchExporting}
            >
              Todos os cadetes
            </Button>
            {rangeFrom && rangeTo && (
              <Button
                variant="ghost"
                size="sm"
                iconLeft="Filter"
                onClick={() => {
                  setQrRangeFrom(rangeFrom);
                  setQrRangeTo(rangeTo);
                  setQrRangeError(null);
                }}
                disabled={isQrBatchExporting}
              >
                Usar o filtro da tabela
              </Button>
            )}
          </div>

          <div className="flex items-start gap-3 border border-[#5B21C4]/30 bg-[#5B21C4]/[0.04] p-3">
            <Icon name="Info" size="sm" className="mt-0.5 shrink-0 text-[#14E8C4]" />
            <p className="text-text-secondary text-xs">
              {qrRangeFrom && qrRangeTo
                ? "O PDF inclui apenas os cadetes que entraram no curso dentro deste intervalo."
                : "Sem intervalo, o PDF inclui TODOS os cadetes activos do curso — pode dar muitas páginas."}
            </p>
          </div>

          {qrRangeError && (
            <p className="border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-400">
              {qrRangeError}
            </p>
          )}
        </div>
      </Modal>

      {/* Pré-visualização do PDF dos QR Codes antes de imprimir */}
      <Modal
        isOpen={qrPdfUrl !== null}
        onClose={closeQrPdfPreview}
        title="QR Codes do curso"
        description={
          selectedCourse
            ? `${selectedCourse.name}${
                qrPdfRange
                  ? ` — entradas de ${new Date(qrPdfRange.split(",")[0]).toLocaleDateString("pt-BR")} a ${new Date(qrPdfRange.split(",")[1]).toLocaleDateString("pt-BR")}`
                  : " — todos os cadetes do curso"
              }`
            : undefined
        }
        className="sm:max-w-[56rem]"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeQrPdfPreview}>
              Fechar
            </Button>
            <Button variant="outline" size="sm" iconLeft="Download" onClick={downloadQrPdf}>
              Descarregar
            </Button>
            <Button variant="brand" size="sm" iconLeft="Printer" onClick={printQrPdf}>
              Imprimir
            </Button>
          </>
        }
      >
        {qrPdfUrl && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 border border-[#5B21C4]/30 bg-[#5B21C4]/[0.04] p-3">
              <Icon name="Info" size="sm" className="mt-0.5 shrink-0 text-[#14E8C4]" />
              <p className="text-text-secondary text-xs">
                Confira o documento antes de imprimir. O PDF inclui todos os cadetes que
                correspondem ao intervalo escolhido, não apenas os da página visível.
              </p>
            </div>
            <iframe
              ref={qrPdfFrameRef}
              src={qrPdfUrl}
              title="Pré-visualização dos QR Codes"
              className="border-border h-[65vh] w-full border bg-white"
            />
          </div>
        )}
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
