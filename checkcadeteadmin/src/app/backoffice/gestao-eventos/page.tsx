"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, BadgeVariant } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { QrScannerScreen, type QrScanFeedback } from "@/components/ui/QrScannerScreen";
import { Grid, Col } from "@/components/layout/Grid";
import { FeedbackLinks } from "@/components/events/FeedbackLinks";
import type { jsPDF } from "jspdf";
import { EVENT_TYPES, EVENT_SPACES, PARTICIPANT_CATEGORIES } from "@/lib/managed-events/constants";
import {
  checkInParticipant,
  checkOutParticipant,
  createEventParticipant,
  createManagedEvent,
  deleteEventParticipant,
  deleteManagedEvent,
  downloadAllInvitesPdf,
  downloadInvitePdf,
  downloadParticipantsCsvTemplate,
  fetchAllAttendance,
  fetchAllEventParticipants,
  fetchAllManagedEvents,
  fetchAttendanceSummary,
  fetchParticipantQrPng,
  importParticipantsCsv,
  interpretarFalhaDeImportacao,
  updateEventParticipant,
  updateManagedEvent,
} from "@/lib/managed-events/client";
import {
  CSV_TAMANHO_MAXIMO,
  type AttendanceRow,
  type AttendanceSummary,
  type EventoEstado,
  type GestaoEvento,
  type GestaoParticipante,
  type ImportFailure,
  type ImportParticipantsResult,
  type ManagedEventParticipantType,
} from "@/lib/managed-events/types";
import {
  extrairTokenDoQr,
  paraGestaoEvento,
  paraGestaoParticipante,
  paraPayloadDeActualizacao,
  paraPayloadDeActualizacaoDeParticipante,
  paraPayloadDeCriacao,
  paraPayloadDeEstudante,
  paraPayloadDeParticipante,
  STATUS_POR_ESTADO,
  type CadeteSelecionado,
} from "@/lib/managed-events/mapper";
import { fetchCourses } from "@/lib/courses/client";
import type { Course } from "@/lib/courses/types";
import { fetchCourseStudents } from "@/lib/users/client";
import type { Student } from "@/lib/users/types";
import { ApiError } from "@/lib/http/errors";
import { can } from "@/lib/auth/permissions";
import { useAuthStore } from "@/store/auth-store";
import {
  ATTENDANCE_MODES,
  attendanceConflictFeedback,
  attendanceDetails,
  unexpectedScanFeedback,
  type AttendanceMode,
} from "@/lib/scanner/feedback";

type ModuleTab =
  | "dashboard"
  | "eventos"
  | "participantes"
  | "qrcode"
  | "checkin"
  | "checkout"
  | "presenca"
  | "convites"
  | "feedback"
  | "relatorios";

const GENERAL_TABS: { id: ModuleTab; label: string; icon: string }[] = [
  { id: "eventos", label: "Gestão de Eventos", icon: "Calendar" },
];

const EVENT_TABS: { id: ModuleTab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Resumo", icon: "LayoutDashboard" },
  { id: "participantes", label: "Participantes", icon: "Users" },
  { id: "qrcode", label: "QR Code", icon: "QrCode" },
  { id: "checkin", label: "Check-in", icon: "LogIn" },
  { id: "checkout", label: "Check-out", icon: "LogOut" },
  { id: "presenca", label: "Presença", icon: "Activity" },
  { id: "convites", label: "Convites", icon: "Mail" },
  { id: "feedback", label: "Links de Feedback", icon: "Link2" },
  { id: "relatorios", label: "Relatórios", icon: "FileText" },
];

const EVENT_STATUS_VARIANT: Record<EventoEstado, BadgeVariant> = {
  Planeado: "info",
  Ativo: "success",
  Concluído: "secondary",
  Cancelado: "error",
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

const loadPdfLogo = () =>
  new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error("Não foi possível carregar o logótipo 42 Luanda."));
    image.src = "/42logo.png";
  });

// ---------------------------------------------------------------------------
// Helpers de desenho partilhados pelos PDFs deste módulo (relatório por
// evento e relatório geral) — mesma linguagem visual dos outros exports em
// PDF do backoffice: cabeçalho claro com o logótipo, cartões de estatística
// e tabelas com cabeçalho cinzento.
// ---------------------------------------------------------------------------

const PDF_PAGE_WIDTH = 210;
const PDF_PAGE_HEIGHT = 297;
const PDF_MARGIN = 15;
const PDF_TABLE_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN * 2;

const drawPdfHeader = (pdf: jsPDF, logo: string, title: string, subtitle: string): number => {
  pdf.setFillColor(250, 250, 250);
  pdf.rect(0, 0, PDF_PAGE_WIDTH, 32, "F");
  pdf.setDrawColor(190, 190, 190);
  pdf.line(0, 32, PDF_PAGE_WIDTH, 32);
  pdf.addImage(logo, "PNG", PDF_MARGIN, 8, 33, 15.1);
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text(title.toUpperCase(), PDF_PAGE_WIDTH - PDF_MARGIN, 15, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  pdf.text(
    `${subtitle}  •  Emitido em ${new Date().toLocaleString("pt-BR")}`,
    PDF_PAGE_WIDTH - PDF_MARGIN,
    21,
    { align: "right" },
  );
  return 44;
};

const drawPdfSectionTitle = (pdf: jsPDF, y: number, text: string): number => {
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(text, PDF_MARGIN, y);
  pdf.setDrawColor(20, 232, 196);
  pdf.setLineWidth(0.6);
  pdf.line(PDF_MARGIN, y + 2, PDF_MARGIN + 30, y + 2);
  return y + 9;
};

const drawPdfStatBoxes = (
  pdf: jsPDF,
  y: number,
  stats: { label: string; value: string }[],
): number => {
  const gap = 4;
  const boxHeight = 18;
  const boxWidth = (PDF_TABLE_WIDTH - gap * (stats.length - 1)) / stats.length;
  stats.forEach((stat, index) => {
    const x = PDF_MARGIN + index * (boxWidth + gap);
    pdf.setFillColor(250, 250, 250);
    pdf.roundedRect(x, y, boxWidth, boxHeight, 1.5, 1.5, "F");
    pdf.setDrawColor(210, 210, 210);
    pdf.roundedRect(x, y, boxWidth, boxHeight, 1.5, 1.5, "S");
    pdf.setTextColor(35, 35, 35);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text(stat.value, x + boxWidth / 2, y + 9, { align: "center", maxWidth: boxWidth - 4 });
    pdf.setTextColor(85, 85, 85);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.text(stat.label, x + boxWidth / 2, y + 14.5, { align: "center", maxWidth: boxWidth - 4 });
  });
  return y + boxHeight + 8;
};

const drawPdfBulletList = (pdf: jsPDF, y: number, title: string, lines: string[]): number => {
  if (lines.length === 0) return y;
  let cursorY = y;
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(title, PDF_MARGIN, cursorY);
  cursorY += 6;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  lines.forEach((line) => {
    const wrapped = pdf.splitTextToSize(`•  ${line}`, PDF_TABLE_WIDTH - 2);
    pdf.text(wrapped, PDF_MARGIN, cursorY);
    cursorY += wrapped.length * 5;
  });
  return cursorY + 4;
};

const drawPdfTable = (
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
): number => {
  let y = startY;
  const rowHeight = 8;
  const headerHeight = 9;

  const drawHeaderRow = () => {
    pdf.setFillColor(232, 232, 232);
    pdf.rect(PDF_MARGIN, y, PDF_TABLE_WIDTH, headerHeight, "F");
    pdf.setTextColor(35, 35, 35);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    let x = PDF_MARGIN;
    headers.forEach((header, index) => {
      pdf.text(header, x + 2, y + 6, { maxWidth: colWidths[index] - 3 });
      x += colWidths[index];
    });
    y += headerHeight;
  };

  drawHeaderRow();

  rows.forEach((row, rowIndex) => {
    if (y + rowHeight > PDF_PAGE_HEIGHT - PDF_MARGIN) {
      pdf.addPage();
      y = redrawHeader();
      drawHeaderRow();
    }
    if (rowIndex % 2 === 1) {
      pdf.setFillColor(248, 248, 248);
      pdf.rect(PDF_MARGIN, y, PDF_TABLE_WIDTH, rowHeight, "F");
    }
    pdf.setTextColor(60, 60, 60);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    let x = PDF_MARGIN;
    row.forEach((cell, cellIndex) => {
      pdf.text(cell, x + 2, y + 5.5, { maxWidth: colWidths[cellIndex] - 3 });
      x += colWidths[cellIndex];
    });
    pdf.setDrawColor(225, 225, 225);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + PDF_TABLE_WIDTH, y + rowHeight);
    y += rowHeight;
  });

  return y + 8;
};

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

/**
 * Hoje em AAAA-MM-DD na hora local. `toISOString()` dá a data em UTC, que
 * entre a meia-noite e a 01:00 de Luanda ainda é o dia anterior.
 */
const hojeLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Célula de CSV: aspas à volta quando tem vírgula, aspas ou quebra de linha. */
const csvCell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const formatDuration = (checkin: string | null, checkout: string | null) => {
  if (!checkin || !checkout) return "—";
  const minutes = Math.round((new Date(checkout).getTime() - new Date(checkin).getTime()) / 60000);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours > 0 ? `${hours}h ${remaining}min` : `${remaining}min`;
};

type EventFormState = {
  nome: string;
  tipo: string;
  descricao: string;
  local: string;
  data: string;
  hora: string;
  organizador: string;
  estado: EventoEstado;
};

/**
 * Opções de um Select a partir de uma lista fixa. Um evento antigo pode ter um
 * valor que já não está na lista: entra também, para não se perder ao editar.
 */
const withCurrentValue = (items: readonly string[], current: string) =>
  [...items, ...(current && !items.includes(current) ? [current] : [])].map((item) => ({
    value: item,
    label: item,
  }));

const emptyEventForm = (spaces: readonly string[]): EventFormState => ({
  nome: "",
  tipo: EVENT_TYPES[0],
  descricao: "",
  local: spaces[0] ?? "",
  data: hojeLocal(),
  hora: "10:00",
  organizador: "",
  estado: "Planeado",
});

/** Mínimo de caracteres para pesquisar cadetes a inscrever. */
const CADETE_SEARCH_MIN = 2;

type ParticipantFormState = {
  nome: string;
  email: string;
  telefone: string;
  instituicao: string;
  cargo: string;
  categoria: string;
};

const emptyParticipantForm = (categoria: string): ParticipantFormState => ({
  nome: "",
  email: "",
  telefone: "",
  instituicao: "",
  cargo: "",
  categoria,
});

// Mensagem legível a partir de um erro da API, para não mostrar "[object
// Object]" nem o stack ao utilizador. Fica fora do componente para poder ser
// usada nos `useCallback`/`useEffect` sem entrar nas dependências.
const mensagemDeErro = (erro: unknown, alternativa: string) => {
  if (erro instanceof ApiError) {
    const msg = erro.payload?.message;
    if (Array.isArray(msg)) return msg.join(" · ");
    if (msg) return msg;
    return erro.message;
  }
  return erro instanceof Error ? erro.message || alternativa : alternativa;
};

export default function GestaoEventosPage() {
  // O módulo abre sempre na área geral: é necessário escolher um evento
  // antes de aceder às operações que lhe pertencem.
  const [activeTab, setActiveTab] = useState<ModuleTab>("eventos");

  // Escritas exigem MANAGED_EVENTS/MANAGE na API (@RequirePermission); as
  // leituras — listas, QR, convites em PDF e template CSV — bastam com VIEW.
  const canManage = useAuthStore((s) => can(s.user, "MANAGED_EVENTS", "MANAGE"));

  const [eventos, setEventos] = useState<GestaoEvento[]>([]);
  const [isLoadingEventos, setIsLoadingEventos] = useState(false);
  const [eventosError, setEventosError] = useState<string | null>(null);

  // Os participantes são carregados por evento, e não todos de uma vez: a
  // API serve-os sob `/managed-events/:id/participants`.
  const [participantes, setParticipantes] = useState<GestaoParticipante[]>([]);
  const [isLoadingParticipantes, setIsLoadingParticipantes] = useState(false);
  const [participantesError, setParticipantesError] = useState<string | null>(null);

  const spaces = EVENT_SPACES;
  const eventTypes = EVENT_TYPES;
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const selectedEvent = eventos.find((e) => e.id === selectedEventId) ?? null;

  // Filtros da lista de eventos. Aplicados aqui, sobre a lista completa, e não
  // no servidor: o Relatório Geral usa a mesma lista e tem de ver todos os
  // eventos. As regras são as do `GET /managed-events`.
  const [eventSearch, setEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState<EventoEstado | "all">("all");
  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [eventDateFrom, setEventDateFrom] = useState("");
  const [eventDateTo, setEventDateTo] = useState("");

  const eventTypeOptions = useMemo(
    () =>
      [...new Set([...EVENT_TYPES, ...eventos.map((e) => e.tipo).filter(Boolean)])].sort((a, b) =>
        a.localeCompare(b, "pt"),
      ),
    [eventos],
  );

  const hasEventFilters =
    eventSearch.trim() !== "" ||
    eventStatusFilter !== "all" ||
    eventTypeFilter !== "all" ||
    eventDateFrom !== "" ||
    eventDateTo !== "";

  const clearEventFilters = () => {
    setEventSearch("");
    setEventStatusFilter("all");
    setEventTypeFilter("all");
    setEventDateFrom("");
    setEventDateTo("");
  };

  const filteredEventos = useMemo(() => {
    const termo = eventSearch.trim().toLowerCase();
    return eventos.filter((e) => {
      if (eventStatusFilter !== "all" && e.estado !== eventStatusFilter) return false;
      if (eventTypeFilter !== "all" && e.tipo !== eventTypeFilter) return false;
      // `data` vem em AAAA-MM-DD, por isso a comparação de texto ordena bem.
      if (eventDateFrom && e.data < eventDateFrom) return false;
      if (eventDateTo && e.data > eventDateTo) return false;
      if (!termo) return true;
      return (
        e.nome.toLowerCase().includes(termo) ||
        e.organizador.toLowerCase().includes(termo) ||
        e.local.toLowerCase().includes(termo)
      );
    });
  }, [eventos, eventSearch, eventStatusFilter, eventTypeFilter, eventDateFrom, eventDateTo]);
  // "Links de Feedback" aparece em todos os eventos: a API gera links de
  // avaliação para qualquer participante EXTERNAL, seja qual for o tipo do
  // evento. Sem externos, o próprio separador explica porque está vazio.
  const visibleEventTabs = EVENT_TABS;
  const isEventTab = EVENT_TABS.some((tab) => tab.id === activeTab);

  const eventParticipants = useMemo(
    () => participantes.filter((p) => p.eventoId === selectedEventId),
    [participantes, selectedEventId],
  );

  const carregarEventos = useCallback(async () => {
    setIsLoadingEventos(true);
    setEventosError(null);
    try {
      const lista = await fetchAllManagedEvents();
      if (lista && lista.length > 0) {
        const mapeados = lista.map(paraGestaoEvento);
        setEventos(mapeados);
        // Mantém o evento aberto se ainda existir. Não se escolhe o primeiro
        // por omissão: o módulo abre na lista e isso carregava participantes e
        // presenças de um evento que ninguém pediu.
        setSelectedEventId((prev) => (prev && mapeados.some((e) => e.id === prev) ? prev : ""));
      } else {
        setEventos([]);
        setSelectedEventId("");
      }
    } catch (erro) {
      setEventos([]);
      setSelectedEventId("");
      setEventosError(mensagemDeErro(erro, "Não foi possível carregar os eventos."));
    } finally {
      setIsLoadingEventos(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    // Adiado para um microtask para não chamar setState de forma síncrona
    // dentro do efeito (react-hooks/set-state-in-effect), como nas restantes
    // listagens. O guard evita ainda escrever estado depois de desmontar.
    void Promise.resolve().then(() => {
      if (!cancelado) void carregarEventos();
    });
    return () => {
      cancelado = true;
    };
  }, [carregarEventos]);

  const ajustarContagem = (eventId: string, delta: number) => {
    setEventos((prev) =>
      prev.map((e) =>
        e.id === eventId
          ? { ...e, totalParticipantes: Math.max(0, (e.totalParticipantes ?? 0) + delta) }
          : e,
      ),
    );
  };

  const carregarParticipantes = useCallback(async (eventId: string) => {
    if (!eventId) {
      setParticipantes([]);
      return;
    }
    setIsLoadingParticipantes(true);
    setParticipantesError(null);
    try {
      const lista = await fetchAllEventParticipants(eventId);
      if (lista && lista.length > 0) {
        setParticipantes(lista.map(paraGestaoParticipante));
      } else {
        setParticipantes([]);
      }
    } catch (erro) {
      setParticipantes([]);
      setParticipantesError(mensagemDeErro(erro, "Não foi possível carregar os participantes."));
    } finally {
      setIsLoadingParticipantes(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) void carregarParticipantes(selectedEventId);
    });
    return () => {
      cancelado = true;
    };
  }, [carregarParticipantes, selectedEventId]);

  const selectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    setParticipantSearch("");
    setParticipantCategoryFilter("all");
    setActiveTab("dashboard");
  };

  const returnToEventSelection = () => {
    setSelectedEventId("");
    setActiveTab("eventos");
  };

  // -----------------------------------------------------------------------
  // Dashboard
  // -----------------------------------------------------------------------
  const selectedEventStats = useMemo(() => {
    const totalParticipantes = eventParticipants.length;
    const presentes = eventParticipants.filter((p) => p.checkinAt).length;
    const ausentes = totalParticipantes - presentes;
    const naEscola = eventParticipants.filter((p) => p.checkinAt && !p.checkoutAt).length;
    return {
      totalParticipantes,
      presentes,
      ausentes,
      naEscola,
    };
  }, [eventParticipants]);

  // -----------------------------------------------------------------------
  // Gestão de Eventos
  // -----------------------------------------------------------------------
  const [isEventFormOpen, setIsEventFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState<EventFormState>(emptyEventForm(spaces));
  const [eventToDelete, setEventToDelete] = useState<GestaoEvento | null>(null);

  const openNewEventForm = () => {
    if (!canManage) return;
    setEditingEventId(null);
    setEventForm(emptyEventForm(spaces));
    setEventFormError(null);
    setIsEventFormOpen(true);
  };

  const openEditEventForm = (event: GestaoEvento) => {
    setEditingEventId(event.id);
    setEventForm({
      nome: event.nome,
      tipo: event.tipo,
      descricao: event.descricao,
      local: event.local,
      data: event.data,
      hora: event.hora,
      organizador: event.organizador,
      estado: event.estado,
    });
    setEventFormError(null);
    setIsEventFormOpen(true);
  };

  // Erros de escrita: aparecem dentro do modal que os provocou, e não numa
  // barra no topo que o modal aberto estaria a tapar.
  const [eventFormError, setEventFormError] = useState<string | null>(null);
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [deleteEventError, setDeleteEventError] = useState<string | null>(null);
  const [isDeletingEvent, setIsDeletingEvent] = useState(false);

  const saveEventForm = async () => {
    if (!eventForm.nome.trim() || !eventForm.organizador.trim() || !eventForm.data || isSavingEvent)
      return;

    // Não permitir criar eventos com datas que já passaram
    const todayStr = hojeLocal();
    if (!editingEventId && eventForm.data && eventForm.data < todayStr) {
      setEventFormError(
        "Não é permitido criar eventos com datas que já passaram. Por favor, escolha a data de hoje ou uma data futura.",
      );
      return;
    }

    setIsSavingEvent(true);
    setEventFormError(null);
    try {
      if (editingEventId) {
        const actualizado = await updateManagedEvent(
          editingEventId,
          paraPayloadDeActualizacao(eventForm),
        );
        const mapeado = paraGestaoEvento(actualizado);
        // O PATCH não devolve `_count`: mantém-se a contagem que já havia.
        setEventos((prev) =>
          prev.map((e) =>
            e.id === editingEventId
              ? { ...mapeado, totalParticipantes: mapeado.totalParticipantes ?? e.totalParticipantes }
              : e,
          ),
        );
      } else {
        const criado = await createManagedEvent(paraPayloadDeCriacao(eventForm));
        const mapeado = paraGestaoEvento(criado);
        setEventos((prev) => [mapeado, ...prev]);
        selectEvent(mapeado.id);
      }
      setIsEventFormOpen(false);
    } catch (erro) {
      setEventFormError(mensagemDeErro(erro, "Não foi possível guardar o evento."));
    } finally {
      setIsSavingEvent(false);
    }
  };

  const duplicateEvent = async (event: GestaoEvento) => {
    setEventosError(null);
    try {
      const criado = await createManagedEvent(
        paraPayloadDeCriacao({ ...event, nome: `${event.nome} (Cópia)`, estado: "Planeado" }),
      );
      setEventos((prev) => [...prev, paraGestaoEvento(criado)]);
    } catch (erro) {
      setEventosError(mensagemDeErro(erro, "Não foi possível duplicar o evento."));
    }
  };

  const setEventEstado = async (eventId: string, estado: EventoEstado) => {
    const anterior = eventos.find((e) => e.id === eventId);
    if (!anterior) return;

    // Troca optimista: mudar o estado é um clique num menu e esperar pela
    // resposta faria o selector saltar para trás durante meio segundo.
    setEventos((prev) => prev.map((e) => (e.id === eventId ? { ...e, estado } : e)));
    setEventosError(null);
    try {
      const actualizado = await updateManagedEvent(eventId, {
        status: STATUS_POR_ESTADO[estado],
      });
      const mapeado = paraGestaoEvento(actualizado);
      setEventos((prev) =>
        prev.map((e) =>
          e.id === eventId
            ? { ...mapeado, totalParticipantes: mapeado.totalParticipantes ?? e.totalParticipantes }
            : e,
        ),
      );
    } catch (erro) {
      setEventos((prev) => prev.map((e) => (e.id === eventId ? anterior : e)));
      setEventosError(mensagemDeErro(erro, "Não foi possível mudar o estado do evento."));
    }
  };

  const confirmDeleteEvent = async () => {
    if (!eventToDelete || isDeletingEvent) return;
    setIsDeletingEvent(true);
    setDeleteEventError(null);
    try {
      await deleteManagedEvent(eventToDelete.id);
      if (eventToDelete.id === selectedEventId) returnToEventSelection();
      setEventos((prev) => prev.filter((e) => e.id !== eventToDelete.id));
      setParticipantes((prev) => prev.filter((p) => p.eventoId !== eventToDelete.id));
      setEventToDelete(null);
    } catch (erro) {
      // O backend recusa com 409 enquanto houver participantes inscritos.
      setDeleteEventError(mensagemDeErro(erro, "Não foi possível eliminar o evento."));
    } finally {
      setIsDeletingEvent(false);
    }
  };

  // -----------------------------------------------------------------------
  // Participantes
  // -----------------------------------------------------------------------
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantCategoryFilter, setParticipantCategoryFilter] = useState<string>("all");
  const [isParticipantFormOpen, setIsParticipantFormOpen] = useState(false);
  const [editingParticipantId, setEditingParticipantId] = useState<string | null>(null);
  const [participantForm, setParticipantForm] = useState<ParticipantFormState>(
    emptyParticipantForm(PARTICIPANT_CATEGORIES[0] ?? ""),
  );
  const [participantToDelete, setParticipantToDelete] = useState<GestaoParticipante | null>(null);

  const filteredParticipants = useMemo(() => {
    const term = participantSearch.trim().toLowerCase();
    return eventParticipants.filter((p) => {
      // Mesmos campos que a pesquisa do `GET /participants`: nome, email e instituição.
      const matchesSearch =
        !term ||
        p.nome.toLowerCase().includes(term) ||
        p.email.toLowerCase().includes(term) ||
        p.instituicao.toLowerCase().includes(term);
      const matchesCategory =
        participantCategoryFilter === "all" || p.categoria === participantCategoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [eventParticipants, participantSearch, participantCategoryFilter]);

  // A categoria é texto livre na API: quem foi importado por CSV pode ter uma
  // que não está na lista fixa, e tem de aparecer no filtro para ser filtrável.
  const participantCategoryOptions = useMemo(
    () => [
      ...new Set([
        ...PARTICIPANT_CATEGORIES,
        ...eventParticipants.map((p) => p.categoria).filter(Boolean),
      ]),
    ],
    [eventParticipants],
  );

  // -----------------------------------------------------------------------
  // Inscrição de cadetes (participantes STUDENT)
  //
  // A API só inscreve cadetes com conta local (`userId`), por isso a pesquisa
  // usa a lista local de `GET /users/courses/:cursusId/students` com
  // `status=active` — que procura por nome, login ou email na base de dados e
  // traz sempre o `id`. Cadetes que nunca entraram no CheckCadete não têm
  // conta local e não aparecem.
  // -----------------------------------------------------------------------
  const [participantKind, setParticipantKind] = useState<ManagedEventParticipantType>("EXTERNAL");
  const [cadeteCourses, setCadeteCourses] = useState<Course[]>([]);
  const [cadeteCursusId, setCadeteCursusId] = useState("");
  const [cadeteSearch, setCadeteSearch] = useState("");
  const [cadeteResults, setCadeteResults] = useState<Student[]>([]);
  const [isSearchingCadetes, setIsSearchingCadetes] = useState(false);
  const [cadeteSearchError, setCadeteSearchError] = useState<string | null>(null);
  const [selectedCadete, setSelectedCadete] = useState<CadeteSelecionado | null>(null);

  // Só na criação: ao editar, o tipo de um participante já não muda.
  const isStudentForm = !editingParticipantId && participantKind === "STUDENT";
  const cadeteSearchTerm = cadeteSearch.trim();

  // Cadetes já inscritos neste evento, para não os oferecer outra vez.
  const enrolledUserIds = useMemo(
    () => new Set(eventParticipants.map((p) => p.userId).filter((id): id is string => !!id)),
    [eventParticipants],
  );

  // Os cursos só são pedidos quando alguém escolhe inscrever um cadete.
  useEffect(() => {
    if (!isParticipantFormOpen || !isStudentForm || cadeteCourses.length > 0) return;
    let cancelado = false;
    fetchCourses()
      .then((cursos) => {
        if (cancelado) return;
        setCadeteCourses(cursos);
        const preferido = cursos.find((c) => c.slug === "42cursus") ?? cursos[0];
        setCadeteCursusId((actual) => actual || (preferido ? String(preferido.id) : ""));
      })
      .catch((erro) => {
        if (!cancelado) {
          setCadeteSearchError(mensagemDeErro(erro, "Não foi possível carregar os cursos."));
        }
      });
    return () => {
      cancelado = true;
    };
  }, [isParticipantFormOpen, isStudentForm, cadeteCourses.length]);

  // Pesquisa com atraso de 300 ms, para não disparar um pedido por tecla.
  useEffect(() => {
    const cursusId = Number(cadeteCursusId);
    if (
      !isParticipantFormOpen ||
      !isStudentForm ||
      !cursusId ||
      cadeteSearchTerm.length < CADETE_SEARCH_MIN
    ) {
      return;
    }
    let cancelado = false;
    const timer = setTimeout(() => {
      setIsSearchingCadetes(true);
      setCadeteSearchError(null);
      fetchCourseStudents(cursusId, { status: "active", search: cadeteSearchTerm, perPage: 10 })
        .then((resposta) => {
          if (!cancelado) setCadeteResults(resposta.data ?? []);
        })
        .catch((erro) => {
          if (cancelado) return;
          setCadeteResults([]);
          setCadeteSearchError(mensagemDeErro(erro, "Não foi possível pesquisar cadetes."));
        })
        .finally(() => {
          if (!cancelado) setIsSearchingCadetes(false);
        });
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(timer);
      // O pedido cancelado já não chega ao `finally`; o seguinte volta a ligar.
      setIsSearchingCadetes(false);
    };
  }, [isParticipantFormOpen, isStudentForm, cadeteCursusId, cadeteSearchTerm]);

  // Com menos de 2 caracteres não se mostra nada (evita resultados de um termo antigo).
  const visibleCadeteResults = cadeteSearchTerm.length >= CADETE_SEARCH_MIN ? cadeteResults : [];

  const resetCadeteSearch = () => {
    setCadeteSearch("");
    setCadeteResults([]);
    setCadeteSearchError(null);
    setSelectedCadete(null);
  };

  const changeParticipantKind = (kind: ManagedEventParticipantType) => {
    if (kind === participantKind) return;
    setParticipantKind(kind);
    setParticipantFormError(null);
    resetCadeteSearch();
    const categoriaPorOmissao =
      kind === "STUDENT" && PARTICIPANT_CATEGORIES.includes("Participante Interno")
        ? "Participante Interno"
        : (PARTICIPANT_CATEGORIES[0] ?? "");
    setParticipantForm(emptyParticipantForm(categoriaPorOmissao));
  };

  const selectCadete = (student: Student) => {
    if (!student.id) return;
    setSelectedCadete({
      id: student.id,
      login: student.login,
      displayName: student.displayName,
      email: student.email,
    });
  };

  const openNewParticipantForm = () => {
    setEditingParticipantId(null);
    setParticipantKind("EXTERNAL");
    resetCadeteSearch();
    setParticipantForm(emptyParticipantForm(PARTICIPANT_CATEGORIES[0] ?? ""));
    setParticipantFormError(null);
    setIsParticipantFormOpen(true);
  };

  const openEditParticipantForm = (participant: GestaoParticipante) => {
    setEditingParticipantId(participant.id);
    setParticipantForm({
      nome: participant.nome,
      email: participant.email,
      telefone: participant.telefone,
      instituicao: participant.instituicao,
      cargo: participant.cargo,
      categoria: participant.categoria,
    });
    setParticipantFormError(null);
    setIsParticipantFormOpen(true);
  };

  const [participantFormError, setParticipantFormError] = useState<string | null>(null);
  const [isSavingParticipant, setIsSavingParticipant] = useState(false);
  const [deleteParticipantError, setDeleteParticipantError] = useState<string | null>(null);
  const [isDeletingParticipant, setIsDeletingParticipant] = useState(false);

  const canSaveParticipant = isStudentForm
    ? selectedCadete !== null && !!participantForm.categoria
    : !!participantForm.nome.trim();

  const saveParticipantForm = async () => {
    if (!canSaveParticipant || !selectedEventId || isSavingParticipant) return;
    setIsSavingParticipant(true);
    setParticipantFormError(null);
    try {
      if (editingParticipantId) {
        const actualizado = await updateEventParticipant(
          selectedEventId,
          editingParticipantId,
          paraPayloadDeActualizacaoDeParticipante(participantForm),
        );
        const mapeado = paraGestaoParticipante(actualizado);
        setParticipantes((prev) => prev.map((p) => (p.id === editingParticipantId ? mapeado : p)));
      } else {
        const criado = await createEventParticipant(
          selectedEventId,
          isStudentForm && selectedCadete
            ? paraPayloadDeEstudante(selectedCadete, participantForm)
            : paraPayloadDeParticipante(participantForm),
        );
        setParticipantes((prev) => [...prev, paraGestaoParticipante(criado)]);
        ajustarContagem(selectedEventId, +1);
      }
      setIsParticipantFormOpen(false);
    } catch (erro) {
      setParticipantFormError(mensagemDeErro(erro, "Não foi possível guardar o participante."));
    } finally {
      setIsSavingParticipant(false);
    }
  };

  const confirmDeleteParticipant = async () => {
    if (!participantToDelete || !selectedEventId || isDeletingParticipant) return;
    setIsDeletingParticipant(true);
    setDeleteParticipantError(null);
    try {
      await deleteEventParticipant(selectedEventId, participantToDelete.id);
      setParticipantes((prev) => prev.filter((p) => p.id !== participantToDelete.id));
      ajustarContagem(selectedEventId, -1);
      setParticipantToDelete(null);
    } catch (erro) {
      // 409 quando o participante já tem presença ou avaliação registada.
      setDeleteParticipantError(mensagemDeErro(erro, "Não foi possível remover o participante."));
    } finally {
      setIsDeletingParticipant(false);
    }
  };

  // -----------------------------------------------------------------------
  // Importação por CSV
  //
  // Era um POST por linha feito aqui no browser; passou a ser o endpoint
  // `/participants/import`, que recebe o ficheiro inteiro. A diferença que
  // conta para quem usa: o servidor cria tudo dentro de uma transação, por
  // isso ou entram todos os participantes ou não entra nenhum. Um ficheiro com
  // três linhas erradas não deixa cá as boas — daí valer a pena mostrar a
  // lista de erros linha a linha em vez de uma frase só.
  // -----------------------------------------------------------------------
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportParticipantsResult | null>(null);
  const [importFailure, setImportFailure] = useState<ImportFailure | null>(null);
  const [isTemplateLoading, setIsTemplateLoading] = useState(false);

  const limparEstadoDeImportacao = () => {
    setImportResult(null);
    setImportFailure(null);
  };

  const handleDownloadTemplate = async () => {
    if (!selectedEventId || isTemplateLoading) return;
    setIsTemplateLoading(true);
    limparEstadoDeImportacao();
    try {
      const blob = await downloadParticipantsCsvTemplate(selectedEventId);
      downloadBlob(blob, "participantes-template.csv");
    } catch (erro) {
      setImportFailure({
        tipo: "simples",
        message: mensagemDeErro(erro, "Não foi possível obter o template."),
      });
    } finally {
      setIsTemplateLoading(false);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!selectedEventId || isImporting) return;
    limparEstadoDeImportacao();

    // Validado aqui só para poupar uma viagem: quem manda é o servidor, que
    // aplica as mesmas duas regras (extensão .csv e 5 MB no interceptor).
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setImportFailure({
        tipo: "simples",
        message: "O ficheiro deve estar no formato CSV (.csv).",
      });
      return;
    }
    if (file.size > CSV_TAMANHO_MAXIMO) {
      setImportFailure({
        tipo: "simples",
        message: `O ficheiro tem ${(file.size / 1024 / 1024).toFixed(1)} MB e o limite é 5 MB.`,
      });
      return;
    }

    setIsImporting(true);
    try {
      const resultado = await importParticipantsCsv(selectedEventId, file);
      setImportResult(resultado);
      // A resposta traz os participantes criados, mas sem todos os campos que
      // a tabela mostra (falta o estado de presença e os convites). Recarregar
      // é mais barato do que remendar o objecto e arriscar ficar dessincronizado.
      await carregarParticipantes(selectedEventId);
      await carregarEventos();
    } catch (erro) {
      setImportFailure(interpretarFalhaDeImportacao(erro));
    } finally {
      setIsImporting(false);
    }
  };

  // -----------------------------------------------------------------------
  // Credencial (QR Code)
  //
  // O PNG vem do servidor e não é desenhado aqui. O QR codifica o `qrToken`
  // da base de dados, que nenhuma rota de leitura devolve — um código gerado
  // no browser a partir do `id` seria recusado pelo check-in.
  //
  // Não há regeneração: o backend não expõe rota para trocar o `qrToken`.
  // -----------------------------------------------------------------------
  const [qrParticipant, setQrParticipant] = useState<GestaoParticipante | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [isQrLoading, setIsQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    let urlCriado: string | null = null;

    void Promise.resolve().then(async () => {
      if (cancelado) return;

      if (!qrParticipant) {
        setQrImageUrl(null);
        setQrError(null);
        return;
      }

      setIsQrLoading(true);
      setQrError(null);
      try {
        const blob = await fetchParticipantQrPng(qrParticipant.eventoId, qrParticipant.id);
        if (cancelado) return;
        urlCriado = URL.createObjectURL(blob);
        setQrImageUrl(urlCriado);
      } catch (erro) {
        // Sem QR de recurso desenhado no browser: não levaria o `qrToken` e o
        // check-in recusá-lo-ia. Mostra-se o motivo dado pelo servidor.
        if (!cancelado) {
          setQrImageUrl(null);
          setQrError(mensagemDeErro(erro, "Não foi possível obter o QR Code."));
        }
      } finally {
        if (!cancelado) setIsQrLoading(false);
      }
    });

    return () => {
      cancelado = true;
      // Sem isto cada abertura da credencial deixa um blob preso em memória.
      if (urlCriado) URL.revokeObjectURL(urlCriado);
    };
  }, [qrParticipant]);

  const downloadQrPng = async (participant: GestaoParticipante) => {
    try {
      const blob = await fetchParticipantQrPng(participant.eventoId, participant.id);
      downloadBlob(blob, `qr-${participant.nome.toLowerCase().replace(/\s+/g, "-")}.png`);
    } catch (erro) {
      setQrError(mensagemDeErro(erro, "Não foi possível transferir o QR Code."));
    }
  };

  // -----------------------------------------------------------------------
  // Check-in / Check-out
  //
  // Só por leitura de QR. O backend identifica o participante pelo `qrToken`
  // que vai dentro do código — não há rota para registar presença a partir do
  // `participantId`, por isso o antigo selector manual não tinha como chegar
  // ao servidor e foi retirado.
  // -----------------------------------------------------------------------
  // Um só scanner: abre no modo do separador (Entrada ou Saída) e o staff
  // pode trocar lá dentro. Cada modo chama apenas o seu endpoint.
  const [scannerMode, setScannerMode] = useState<AttendanceMode | null>(null);
  const [scanFeedback, setScanFeedback] = useState<QrScanFeedback | null>(null);
  const [lastCheckin, setLastCheckin] = useState<{ nome: string; quando: string } | null>(null);
  const [lastCheckout, setLastCheckout] = useState<{ nome: string; quando: string } | null>(null);

  const openScanner = (mode: AttendanceMode) => {
    if (!canManage) return;
    setScanFeedback(null);
    setScannerMode(mode);
  };

  const registarPresenca = async (raw: string, accao: AttendanceMode) => {
    if (!selectedEventId) return;

    const token = extrairTokenDoQr(raw);
    if (!token) {
      setScanFeedback({
        tone: "error",
        title: "QR Code inválido",
        message: "Este código não é uma credencial de participante de evento.",
      });
      return;
    }

    try {
      const resultado =
        accao === "checkin"
          ? await checkInParticipant(selectedEventId, token)
          : await checkOutParticipant(selectedEventId, token);
      const { participant } = resultado;

      const quando = accao === "checkin" ? participant.checkedInAt : participant.checkedOutAt;
      const registo = { nome: participant.name, quando: quando ?? "" };
      if (accao === "checkin") setLastCheckin(registo);
      else setLastCheckout(registo);

      setScanFeedback({
        tone: "success",
        title: accao === "checkin" ? "Entrada registada" : "Saída registada",
        person: { name: participant.name, subtitle: participant.category },
        details: attendanceDetails(participant.checkedInAt, participant.checkedOutAt),
      });

      // A presença mudou no servidor; o que está no ecrã ficou velho.
      await Promise.all([
        carregarParticipantes(selectedEventId),
        carregarPresencas(selectedEventId),
      ]);
    } catch (erro) {
      // O backend distingue os casos (404 token errado, 409 já registado,
      // 409 evento cancelado) com mensagens próprias — o cartão mostra-as.
      if (erro instanceof ApiError && erro.status === 409) {
        setScanFeedback(attendanceConflictFeedback(erro));
      } else if (erro instanceof ApiError && erro.status === 404) {
        setScanFeedback({ tone: "error", title: "Credencial inválida", message: erro.message });
      } else {
        setScanFeedback(unexpectedScanFeedback(erro));
      }
    }
  };

  const handleScan = (raw: string) =>
    scannerMode ? registarPresenca(raw, scannerMode) : undefined;

  // -----------------------------------------------------------------------
  // Presença
  //
  // Vem toda do servidor: a lista de `/attendance` (que traz o historial de
  // cada passagem e quem a registou) e as contagens de `/attendance/summary`.
  // O resumo é pedido em vez de contado aqui porque é o servidor que define
  // a taxa de presença — contá-la no browser daria números diferentes dos
  // dos relatórios assim que a paginação entrasse ao barulho.
  // -----------------------------------------------------------------------
  const [presencas, setPresencas] = useState<AttendanceRow[]>([]);
  const [resumoPresencas, setResumoPresencas] = useState<AttendanceSummary | null>(null);
  const [isPresencasLoading, setIsPresencasLoading] = useState(false);
  const [presencasError, setPresencasError] = useState<string | null>(null);

  const carregarPresencas = useCallback(
    async (eventId: string) => {
      setIsPresencasLoading(true);
      setPresencasError(null);
      try {
        const [linhas, resumo] = await Promise.all([
          fetchAllAttendance(eventId),
          fetchAttendanceSummary(eventId),
        ]);
        setPresencas(linhas || []);
        setResumoPresencas(resumo || null);
      } catch (erro) {
        setPresencas([]);
        setResumoPresencas(null);
        setPresencasError(mensagemDeErro(erro, "Não foi possível carregar as presenças."));
      } finally {
        setIsPresencasLoading(false);
      }
    },
    [setPresencas, setResumoPresencas],
  );

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (cancelado) return;
      if (!selectedEventId) {
        setPresencas([]);
        setResumoPresencas(null);
        return;
      }
      void carregarPresencas(selectedEventId);
    });
    return () => {
      cancelado = true;
    };
  }, [carregarPresencas, selectedEventId]);

  const [presenceFilter, setPresenceFilter] = useState<
    "all" | "presentes" | "ausentes" | "naEscola" | "saidos"
  >("all");

  const presenceRows = presencas.filter((p) => {
    switch (presenceFilter) {
      case "presentes":
        return !!p.checkedInAt;
      case "ausentes":
        return !p.checkedInAt;
      case "naEscola":
        return !!p.checkedInAt && !p.checkedOutAt;
      case "saidos":
        return !!p.checkedInAt && !!p.checkedOutAt;
      default:
        return true;
    }
  });

  // -----------------------------------------------------------------------
  // Convites
  // -----------------------------------------------------------------------
  // O backend gera os PDFs — um por participante, com o QR lá dentro, ou um
  // só com os convites todos. O envio por email existe no servidor mas está
  // fora do Swagger (@ApiExcludeEndpoint), por isso não é chamado daqui.
  const [invitePendingId, setInvitePendingId] = useState<string | null>(null);
  const [isBulkInviteLoading, setIsBulkInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const baixarConvite = async (participant: GestaoParticipante) => {
    if (invitePendingId) return;
    setInvitePendingId(participant.id);
    setInviteError(null);
    try {
      const blob = await downloadInvitePdf(participant.eventoId, participant.id);
      downloadBlob(blob, `convite-${participant.nome.toLowerCase().replace(/\s+/g, "-")}.pdf`);
    } catch (erro) {
      setInviteError(mensagemDeErro(erro, "Não foi possível gerar o convite."));
    } finally {
      setInvitePendingId(null);
    }
  };

  // Pré-visualização do PDF com todos os convites.
  //
  // Vale a pena ver antes de transferir: o PDF tem uma página por participante
  // e é gerado a partir do estado actual da lista, por isso é fácil pedi-lo
  // com alguém a faltar ou com um nome ainda por corrigir. O mesmo blob serve
  // as duas coisas — o servidor só é chamado uma vez.
  //
  // A mesma pré-visualização serve o convite de um só participante (botão
  // "Imprimir Credencial" do QR Code): assim a credencial sai impressa com o
  // modelo do servidor, igual ao do PDF de todos, e não com a página do
  // browser por trás.
  const [bulkInvitePdfUrl, setBulkInvitePdfUrl] = useState<string | null>(null);
  const [bulkInvitePdfBlob, setBulkInvitePdfBlob] = useState<Blob | null>(null);
  const [invitePreviewMeta, setInvitePreviewMeta] = useState<{
    titulo: string;
    descricao?: string;
    ficheiro: string;
  } | null>(null);
  const [isCredentialPrintLoading, setIsCredentialPrintLoading] = useState(false);
  const invitePreviewFrameRef = React.useRef<HTMLIFrameElement>(null);

  const nomeDoFicheiroDeConvites = () =>
    `convites-${(selectedEvent?.nome ?? "evento").toLowerCase().replace(/\s+/g, "-")}.pdf`;

  const fecharPreVisualizacao = useCallback(() => {
    setBulkInvitePdfUrl((anterior) => {
      // Sem revogar, cada pré-visualização deixa um PDF inteiro preso em memória.
      if (anterior) URL.revokeObjectURL(anterior);
      return null;
    });
    setBulkInvitePdfBlob(null);
  }, []);

  // O blob morre com a página; não o deixar pendurado ao sair do módulo.
  useEffect(() => fecharPreVisualizacao, [fecharPreVisualizacao]);

  const preVisualizarTodosOsConvites = async () => {
    if (!selectedEventId || isBulkInviteLoading) return;
    setIsBulkInviteLoading(true);
    setInviteError(null);
    try {
      const blob = await downloadAllInvitesPdf(selectedEventId);
      fecharPreVisualizacao();
      setInvitePreviewMeta({
        titulo: "Convites do evento",
        descricao: selectedEvent
          ? `${eventParticipants.length} convite(s) de "${selectedEvent.nome}" — uma página por participante.`
          : undefined,
        ficheiro: nomeDoFicheiroDeConvites(),
      });
      setBulkInvitePdfBlob(blob);
      setBulkInvitePdfUrl(URL.createObjectURL(blob));
    } catch (erro) {
      // Sem PDF de recurso feito no browser: sairia sem QR Code válido e com
      // um ID de credencial inventado. Mostra-se o motivo dado pelo servidor.
      setInviteError(mensagemDeErro(erro, "Não foi possível gerar os convites."));
    } finally {
      setIsBulkInviteLoading(false);
    }
  };

  const baixarTodosOsConvites = () => {
    if (!bulkInvitePdfBlob) return;
    downloadBlob(bulkInvitePdfBlob, invitePreviewMeta?.ficheiro ?? nomeDoFicheiroDeConvites());
  };

  /** Abre o convite em PDF do participante, pronto a imprimir. */
  const imprimirCredencial = async (participant: GestaoParticipante) => {
    if (isCredentialPrintLoading) return;
    setIsCredentialPrintLoading(true);
    setQrError(null);
    try {
      const blob = await downloadInvitePdf(participant.eventoId, participant.id);
      fecharPreVisualizacao();
      setInvitePreviewMeta({
        titulo: `Credencial — ${participant.nome}`,
        descricao: "Convite com o QR Code, no mesmo modelo do PDF de todos os convites.",
        ficheiro: `convite-${participant.nome.toLowerCase().replace(/\s+/g, "-")}.pdf`,
      });
      setBulkInvitePdfBlob(blob);
      setBulkInvitePdfUrl(URL.createObjectURL(blob));
      setQrParticipant(null);
    } catch (erro) {
      // Idem: nada de credencial de recurso sem o QR Code do servidor.
      setQrError(mensagemDeErro(erro, "Não foi possível gerar a credencial."));
    } finally {
      setIsCredentialPrintLoading(false);
    }
  };

  /** Imprime só o PDF da pré-visualização, não a página do painel. */
  const imprimirPreVisualizacao = () => {
    const frame = invitePreviewFrameRef.current?.contentWindow;
    if (frame) {
      frame.focus();
      frame.print();
    } else if (bulkInvitePdfUrl) {
      window.open(bulkInvitePdfUrl, "_blank");
    }
  };

  // -----------------------------------------------------------------------
  // Relatórios
  // -----------------------------------------------------------------------
  type ReportKind = "lista" | "presentes" | "ausentes" | "entradas" | "saidas" | "instituicao";

  const REPORT_OPTIONS: { value: ReportKind; label: string }[] = [
    { value: "lista", label: "Lista de Participantes" },
    { value: "presentes", label: "Presentes" },
    { value: "ausentes", label: "Ausentes" },
    { value: "entradas", label: "Entradas" },
    { value: "saidas", label: "Saídas" },
    { value: "instituicao", label: "Participação por Instituição" },
  ];

  const [reportKind, setReportKind] = useState<ReportKind>("lista");
  const [isReportExporting, setIsReportExporting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const getReportRows = (): { headers: string[]; rows: string[][] } => {
    switch (reportKind) {
      case "presentes":
        return {
          headers: ["Nome", "Categoria", "Entrada", "Saída"],
          rows: eventParticipants
            .filter((p) => p.checkinAt)
            .map((p) => [
              p.nome,
              p.categoria,
              formatDateTime(p.checkinAt),
              formatDateTime(p.checkoutAt),
            ]),
        };
      case "ausentes":
        return {
          headers: ["Nome", "Email", "Categoria"],
          rows: eventParticipants
            .filter((p) => !p.checkinAt)
            .map((p) => [p.nome, p.email || "—", p.categoria]),
        };
      case "entradas":
        return {
          headers: ["Nome", "Categoria", "Hora de Entrada"],
          rows: eventParticipants
            .filter((p) => p.checkinAt)
            .map((p) => [p.nome, p.categoria, formatDateTime(p.checkinAt)]),
        };
      case "saidas":
        return {
          headers: ["Nome", "Categoria", "Hora de Saída", "Permanência"],
          rows: eventParticipants
            .filter((p) => p.checkoutAt)
            .map((p) => [
              p.nome,
              p.categoria,
              formatDateTime(p.checkoutAt),
              formatDuration(p.checkinAt, p.checkoutAt),
            ]),
        };
      case "instituicao": {
        const byInstitution = new Map<string, number>();
        eventParticipants.forEach((p) => {
          // A instituição é opcional na API; sem ela, agrupa-se numa linha própria.
          const instituicao = p.instituicao || "Sem instituição";
          byInstitution.set(instituicao, (byInstitution.get(instituicao) ?? 0) + 1);
        });
        return {
          headers: ["Instituição", "Participantes"],
          rows: Array.from(byInstitution.entries()).map(([instituicao, count]) => [
            instituicao,
            String(count),
          ]),
        };
      }
      default:
        return {
          headers: ["Nome", "Email", "Categoria", "Instituição", "Estado"],
          rows: eventParticipants.map((p) => [
            p.nome,
            p.email || "—",
            p.categoria,
            p.instituicao || "—",
            p.checkoutAt ? "Já saiu" : p.checkinAt ? "Presente" : "Ausente",
          ]),
        };
    }
  };

  const exportReportCsv = () => {
    const { headers, rows } = getReportRows();
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    // O BOM faz o Excel ler o ficheiro como UTF-8 (acentos dos nomes e categorias).
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `${reportKind}-${selectedEvent?.id ?? "evento"}.csv`);
  };

  const exportReportPdf = async () => {
    if (!selectedEvent) return;
    setIsReportExporting(true);
    setReportError(null);
    try {
      const { jsPDF } = await import("jspdf");
      const logo = await loadPdfLogo();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const { headers, rows } = getReportRows();
      const reportLabel = REPORT_OPTIONS.find((o) => o.value === reportKind)?.label ?? "";
      const redrawHeader = () => drawPdfHeader(pdf, logo, reportLabel, selectedEvent.nome);

      const registados = eventParticipants.length;
      const presentesCount = eventParticipants.filter((p) => p.checkinAt).length;
      const ausentesCount = registados - presentesCount;
      const taxaPresenca = registados > 0 ? Math.round((presentesCount / registados) * 100) : 0;

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "REGISTADOS", value: String(registados) },
        { label: "PRESENTES", value: String(presentesCount) },
        { label: "AUSENTES", value: String(ausentesCount) },
        { label: "TAXA DE PRESENÇA", value: `${taxaPresenca}%` },
      ]);

      y = drawPdfSectionTitle(pdf, y, reportLabel);
      const colWidth = PDF_TABLE_WIDTH / headers.length;
      drawPdfTable(
        pdf,
        y,
        headers,
        headers.map(() => colWidth),
        rows,
        redrawHeader,
      );

      pdf.save(`${reportKind}-${selectedEvent.id}.pdf`);
    } catch (erro) {
      setReportError(mensagemDeErro(erro, "Não foi possível exportar o relatório."));
    } finally {
      setIsReportExporting(false);
    }
  };

  // -----------------------------------------------------------------------
  // Relatório Geral (interno) — visão agregada de todos os eventos, para
  // além do relatório focado num único evento acima.
  // -----------------------------------------------------------------------
  const [isGeneralReportExporting, setIsGeneralReportExporting] = useState(false);

  const exportGeneralReportPdf = async () => {
    setIsGeneralReportExporting(true);
    setReportError(null);
    try {
      const { jsPDF } = await import("jspdf");
      const logo = await loadPdfLogo();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () =>
        drawPdfHeader(pdf, logo, "Relatório Geral", "Gestão de Eventos — 42 Luanda");

      // O estado só tem os participantes do evento aberto, e este relatório
      // cobre todos. Em vez de descarregar os participantes de cada evento,
      // pede-se o `/attendance/summary` de cada um — são as contagens do
      // servidor, as mesmas do separador Presença.
      const eventStats = await Promise.all(
        eventos.map(async (event) => {
          try {
            const { summary } = await fetchAttendanceSummary(event.id);
            return {
              event,
              registados: summary.totalParticipants,
              presentes: summary.totalPresent,
            };
          } catch {
            // Um evento que falhe não deve deitar o relatório todo abaixo:
            // fica com o total da lista (`_count`) e sem presenças.
            return { event, registados: event.totalParticipantes ?? 0, presentes: 0 };
          }
        }),
      );

      const totalEventos = eventos.length;
      const totalParticipantes = eventStats.reduce((soma, x) => soma + x.registados, 0);
      const totalPresencas = eventStats.reduce((soma, x) => soma + x.presentes, 0);
      const totalAusencias = totalParticipantes - totalPresencas;
      const taxaPresencaGeral =
        totalParticipantes > 0 ? Math.round((totalPresencas / totalParticipantes) * 100) : 0;

      const typeCounts = new Map<string, number>();
      eventos.forEach((e) => typeCounts.set(e.tipo, (typeCounts.get(e.tipo) ?? 0) + 1));
      const mostFrequentType = [...typeCounts.entries()].sort((a, b) => b[1] - a[1])[0];

      const busiestEvent = [...eventStats].sort((a, b) => b.presentes - a.presentes)[0];

      let y = redrawHeader();
      y = drawPdfStatBoxes(pdf, y, [
        { label: "TOTAL DE EVENTOS", value: String(totalEventos) },
        { label: "TOTAL DE PRESENÇAS", value: String(totalPresencas) },
        { label: "TOTAL DE AUSÊNCIAS", value: String(totalAusencias) },
        { label: "TAXA DE PRESENÇA MÉDIA", value: `${taxaPresencaGeral}%` },
      ]);

      y = drawPdfBulletList(pdf, y, "Destaques", [
        mostFrequentType
          ? `Tipo de evento mais frequente: ${mostFrequentType[0]} (${mostFrequentType[1]} evento(s))`
          : "Sem eventos registados no período.",
        busiestEvent && busiestEvent.presentes > 0
          ? `Evento mais concorrido: ${busiestEvent.event.nome} (${busiestEvent.presentes} presentes)`
          : "Nenhum evento com presenças registadas.",
      ]);

      y = drawPdfSectionTitle(pdf, y, "Eventos");
      drawPdfTable(
        pdf,
        y,
        ["#", "EVENTO", "TIPO", "DATA", "ESTADO", "REGISTADOS", "PRESENTES", "TAXA"],
        [8, 46, 26, 20, 20, 22, 20, PDF_TABLE_WIDTH - (8 + 46 + 26 + 20 + 20 + 22 + 20)],
        eventStats.map(({ event, registados, presentes }, index) => [
          String(index + 1),
          event.nome,
          event.tipo,
          formatDate(event.data),
          event.estado,
          String(registados),
          String(presentes),
          registados > 0 ? `${Math.round((presentes / registados) * 100)}%` : "—",
        ]),
        redrawHeader,
      );

      pdf.save("relatorio-geral-gestao-eventos.pdf");
    } catch (erro) {
      setReportError(mensagemDeErro(erro, "Não foi possível exportar o relatório geral."));
    } finally {
      setIsGeneralReportExporting(false);
    }
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-128 w-128 opacity-[0.06] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path className="stroke-module-accent" d="M40 40 L200 200 L40 360" strokeWidth="26" />
        <path className="stroke-module-mid" d="M160 40 L320 200 L160 360" strokeWidth="26" />
      </svg>

      {/* Hero Banner */}
      <div
        className="border-module-deep-border bg-module-deep relative overflow-hidden border p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-module-deep-accent absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(ellipse at 85% 20%, var(--color-module-accent) 0%, transparent 60%), linear-gradient(115deg, transparent 40%, var(--color-module-mid) 40%, var(--color-module-mid) 60%, transparent 60%)",
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="ClipboardList">
                Módulo Operacional
              </Badge>
              <span className="text-module-deep-accent text-xs font-extrabold tracking-widest uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-module-deep-accent">_</span>GESTÃO DE EVENTOS
            </h1>
            <p className="text-module-deep-fg mt-1 max-w-208 text-xs leading-relaxed sm:mt-2 sm:text-sm">
              Criação de eventos, participantes, QR Codes, check-in/check-out, presença, convites e
              relatórios — tudo num único módulo operacional.
            </p>

            {/* Micro-stats bar */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="bg-module-deep-accent h-2 w-2 rounded-full" />
                <span className="font-bold">{eventos.length}</span> eventos registados
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-bold">
                  {eventos.filter((e) => e.estado === "Ativo").length}
                </span>{" "}
                ativos
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="bg-module-deep-fg h-2 w-2 rounded-full" />
                <span className="font-bold">
                  {eventos.reduce((sum, e) => sum + (e.totalParticipantes ?? 0), 0)}
                </span>{" "}
                participantes
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {canManage && (
              <Button
                variant="brand"
                iconLeft="Plus"
                onClick={() => {
                  openNewEventForm();
                  setActiveTab("eventos");
                }}
                className="shadow-module-accent/20 shadow-lg"
              >
                Novo Evento
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Navegação geral: estas áreas não dependem de um evento. */}
      {(!selectedEvent || !isEventTab) && (
        <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
          {GENERAL_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === "eventos") setSelectedEventId("");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black tracking-wider uppercase transition-colors ${
                activeTab === tab.id
                  ? "text-brand-on-surface dark:text-module-accent border-module-accent border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Icon name={tab.icon} size="xs" />
              {tab.label}
              <span
                className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                  activeTab === tab.id
                    ? "bg-module-accent/15 text-brand-on-surface dark:text-module-accent"
                    : "bg-secondary/40 text-text-muted"
                }`}
              >
                {tab.id === "eventos" ? eventos.length : tab.id === "relatorios" ? 2 : 1}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* As operações abaixo pertencem exclusivamente ao evento escolhido. */}
      {selectedEvent && isEventTab && (
        <>
          <Card
            elevation="sm"
            radius="lg"
            className="border-border/60 bg-surface/90 border-l-module-accent border-l-4 shadow-sm"
          >
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="bg-module-accent/15 ring-module-accent/30 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1">
                  <Icon name="Calendar" size="md" className="text-module-on-surface" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-module-on-surface text-[10px] font-black tracking-widest uppercase">
                      Evento selecionado
                    </span>
                    <Badge
                      variant={EVENT_STATUS_VARIANT[selectedEvent.estado]}
                      size="sm"
                      className="shrink-0"
                    >
                      {selectedEvent.estado}
                    </Badge>
                  </div>
                  <h2 className="text-text-primary mt-1 text-lg font-black tracking-tight wrap-break-word">
                    {selectedEvent.nome}
                  </h2>
                  <div className="text-text-secondary mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Icon name="Tag" size="xs" className="text-text-muted" />
                      {selectedEvent.tipo}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Icon name="Calendar" size="xs" className="text-text-muted" />
                      {formatDate(selectedEvent.data)} às {selectedEvent.hora}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Icon name="MapPin" size="xs" className="text-text-muted" />
                      {selectedEvent.local}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="ArrowLeft"
                  onClick={returnToEventSelection}
                  className="hover:border-module-accent/50"
                >
                  Voltar à lista de eventos
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
            {visibleEventTabs.map((tab) => {
              const count =
                tab.id === "participantes" || tab.id === "qrcode" || tab.id === "convites"
                  ? eventParticipants.length
                  : tab.id === "presenca"
                    ? presencas.length
                    : null;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black tracking-wider uppercase transition-colors ${
                    activeTab === tab.id
                      ? "text-brand-on-surface dark:text-module-accent border-module-accent border-b-2"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <Icon name={tab.icon} size="xs" />
                  {tab.label}
                  {count !== null && (
                    <span
                      className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                        activeTab === tab.id
                          ? "bg-module-accent/15 text-brand-on-surface dark:text-module-accent"
                          : "bg-secondary/40 text-text-muted"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* DASHBOARD                                                          */}
      {/* ================================================================= */}
      {activeTab === "dashboard" && selectedEvent && (
        <div className="space-y-6">
          <Grid cols={12} gap="lg">
            {[
              {
                label: "Total de Participantes",
                value: selectedEventStats.totalParticipantes,
                icon: "Users",
                subtext: "Inscrições registadas",
                classes: "bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30",
              },
              {
                label: "Presentes",
                value: selectedEventStats.presentes,
                icon: "UserCheck",
                subtext:
                  selectedEventStats.totalParticipantes > 0
                    ? `${Math.round((selectedEventStats.presentes / selectedEventStats.totalParticipantes) * 100)}% de comparência`
                    : "Ainda sem presenças",
                classes: "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30",
              },
              {
                label: "Ausentes",
                value: selectedEventStats.ausentes,
                icon: "UserX",
                subtext:
                  selectedEventStats.totalParticipantes > 0
                    ? `${Math.round((selectedEventStats.ausentes / selectedEventStats.totalParticipantes) * 100)}% por comparecer`
                    : "—",
                classes: "bg-red-500/15 text-red-400 ring-1 ring-red-500/30",
              },
              {
                label: "Na Escola Agora",
                value: selectedEventStats.naEscola,
                icon: "Building2",
                isLive: true,
                subtext: "Entraram e ainda não saíram",
                classes: "bg-module-accent/15 text-module-accent ring-1 ring-module-accent/30",
              },
            ].map((stat) => (
              <Col span={12} mdSpan={6} lgSpan={3} key={stat.label}>
                <Card
                  elevation="sm"
                  radius="lg"
                  className="border-border/60 hover:border-module-accent/40 h-full transition-all duration-200"
                >
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-text-muted text-xs font-bold tracking-wider uppercase">
                          {stat.label}
                        </p>
                        {stat.isLive && (
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                          </span>
                        )}
                      </div>
                      <div className="text-text-primary mt-2 text-3xl font-black">{stat.value}</div>
                      <p className="text-text-secondary mt-1 text-xs">{stat.subtext}</p>
                    </div>
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.classes}`}
                    >
                      <Icon name={stat.icon} size="md" />
                    </div>
                  </CardContent>
                </Card>
              </Col>
            ))}
          </Grid>

          <Card elevation="md" radius="lg" cutCorner className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Icon name="CalendarClock" size="md" className="text-module-on-surface" />
                DETALHES DO EVENTO
              </CardTitle>
              <CardDescription>
                {selectedEvent.descricao || "Sem descrição registada para este evento."}
              </CardDescription>
            </CardHeader>
            <CardContent className="border-border/50 border-t pt-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border-border/50 bg-secondary/15 rounded-lg border p-3.5">
                  <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                    Nome
                  </span>
                  <p className="text-text-primary mt-1 font-bold">{selectedEvent.nome}</p>
                </div>
                <div className="border-border/50 bg-secondary/15 rounded-lg border p-3.5">
                  <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                    Horário & Local
                  </span>
                  <p className="text-text-primary mt-1 font-bold">
                    {formatDate(selectedEvent.data)} às {selectedEvent.hora}
                  </p>
                  <p className="text-text-secondary text-xs">{selectedEvent.local}</p>
                </div>
                <div className="border-border/50 bg-secondary/15 rounded-lg border p-3.5">
                  <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                    Organizador
                  </span>
                  <p className="text-text-primary mt-1 font-bold">
                    {selectedEvent.organizador || "42 Luanda"}
                  </p>
                </div>
                <div className="border-border/50 bg-secondary/15 flex items-center justify-between rounded-lg border p-3.5">
                  <div>
                    <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                      Estado
                    </span>
                    <div className="mt-1">
                      <Badge variant={EVENT_STATUS_VARIANT[selectedEvent.estado]} size="sm">
                        {selectedEvent.estado}
                      </Badge>
                    </div>
                  </div>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      iconLeft="Edit"
                      onClick={() => openEditEventForm(selectedEvent)}
                    >
                      Editar
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* GESTÃO DE EVENTOS                                                  */}
      {/* ================================================================= */}
      {activeTab === "eventos" && (
        <Card elevation="md" radius="lg" cutCorner className="border-border/60">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>LISTA DE EVENTOS</CardTitle>
                <CardDescription>
                  Selecione um evento para gerir participantes, credenciais, presenças, convites e
                  relatórios.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                iconLeft={isLoadingEventos ? "Loader" : "RefreshCw"}
                onClick={() => void carregarEventos()}
                disabled={isLoadingEventos}
                className={`shrink-0 ${isLoadingEventos ? "animate-pulse" : ""}`}
              >
                Actualizar
              </Button>
            </div>
            <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
              <div className="min-w-0 flex-1 lg:min-w-64">
                <Input
                  iconLeft="Search"
                  placeholder="Pesquisar por nome, organização ou local…"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                />
              </div>
              <div className="w-full lg:w-44">
                <Select
                  value={eventStatusFilter}
                  onChange={(v) => setEventStatusFilter(v as EventoEstado | "all")}
                  options={[
                    { value: "all", label: "Todos os estados" },
                    ...(Object.keys(EVENT_STATUS_VARIANT) as EventoEstado[]).map((estado) => ({
                      value: estado,
                      label: estado,
                    })),
                  ]}
                  variant="underlined"
                />
              </div>
              <div className="w-full lg:w-52">
                <Select
                  value={eventTypeFilter}
                  onChange={setEventTypeFilter}
                  options={[
                    { value: "all", label: "Todos os tipos" },
                    ...eventTypeOptions.map((tipo) => ({ value: tipo, label: tipo })),
                  ]}
                  variant="underlined"
                />
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:flex">
                <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                  De
                </span>
                <Input
                  type="date"
                  value={eventDateFrom}
                  max={eventDateTo || undefined}
                  onChange={(e) => setEventDateFrom(e.target.value)}
                  aria-label="Data inicial"
                />
                <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                  até
                </span>
                <Input
                  type="date"
                  value={eventDateTo}
                  min={eventDateFrom || undefined}
                  onChange={(e) => setEventDateTo(e.target.value)}
                  aria-label="Data final"
                />
              </div>
              {hasEventFilters && (
                <Button variant="ghost" size="sm" iconLeft="X" onClick={clearEventFilters}>
                  Limpar
                </Button>
              )}
            </div>
            {hasEventFilters && (
              <p className="text-text-muted mt-2 text-xs">
                {filteredEventos.length} de {eventos.length} evento(s)
              </p>
            )}
            {eventosError && (
              <div className="mt-3 flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{eventosError}</p>
              </div>
            )}
          </CardHeader>
          <CardContent className="border-border/50 overflow-x-auto border-t p-0">
            <table className="w-full min-w-240 text-left text-sm">
              <thead className="bg-secondary/30 text-text-secondary border-border/60 border-b text-xs font-black tracking-wider uppercase">
                <tr>
                  <th className="px-5 py-3.5">Evento</th>
                  <th className="px-5 py-3.5">Tipo</th>
                  <th className="px-5 py-3.5">Data / Hora</th>
                  <th className="px-5 py-3.5">Local</th>
                  <th className="px-5 py-3.5">Participantes</th>
                  <th className="px-5 py-3.5">Estado</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-border/40 divide-y">
                {isLoadingEventos && eventos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-text-muted px-5 py-12 text-center text-sm">
                      <span className="inline-flex items-center gap-2">
                        <Icon name="Loader" size="sm" className="text-module-accent animate-spin" />
                        A carregar eventos…
                      </span>
                    </td>
                  </tr>
                ) : filteredEventos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-text-muted px-5 py-12 text-center text-sm">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Icon name="CalendarX" size="lg" className="text-text-muted/60" />
                        <p className="font-semibold">
                          {eventosError
                            ? "Não foi possível carregar os eventos."
                            : hasEventFilters
                              ? "Nenhum evento corresponde aos filtros."
                              : "Nenhum evento registado."}
                        </p>
                        {hasEventFilters && (
                          <Button variant="ghost" size="sm" onClick={clearEventFilters}>
                            Limpar filtros
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredEventos.map((event) => (
                    <tr
                      key={event.id}
                      className="text-text-secondary hover:bg-secondary/25 transition-colors duration-150"
                    >
                      <td className="text-text-primary px-5 py-4 font-bold">
                        <div className="flex items-center gap-2.5">
                          <span className="bg-module-accent/60 h-2 w-2 rounded-full" />
                          <div>
                            <span className="text-base font-black">{event.nome}</span>
                            <div className="text-text-muted text-xs font-normal">
                              {event.organizador}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="bg-secondary/30 rounded-md px-2 py-1 text-xs font-medium">
                          {event.tipo}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium whitespace-nowrap">
                        <div>{formatDate(event.data)}</div>
                        <div className="text-text-muted">{event.hora}</div>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium">{event.local}</td>
                      <td className="px-5 py-4">
                        <span className="bg-secondary/40 text-text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold">
                          <Icon name="Users" size="xs" className="text-text-muted" />
                          {event.totalParticipantes ?? 0}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={EVENT_STATUS_VARIANT[event.estado]} size="sm">
                          {event.estado}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="brand"
                            size="sm"
                            className="w-24 justify-center shadow-xs"
                            iconLeft="ArrowRight"
                            title={`Gerir ${event.nome}`}
                            onClick={() => selectEvent(event.id)}
                          >
                            Gerir
                          </Button>
                          {canManage && (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-secondary/60 h-8 w-8 p-0"
                                iconLeft="Edit"
                                title="Editar"
                                onClick={() => openEditEventForm(event)}
                              />
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-secondary/60 h-8 w-8 p-0"
                                iconLeft="Copy"
                                title="Duplicar"
                                onClick={() => duplicateEvent(event)}
                              />
                              {event.estado !== "Concluído" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-emerald-400 hover:bg-emerald-500/10"
                                  iconLeft="CheckCircle2"
                                  title="Encerrar"
                                  onClick={() => setEventEstado(event.id, "Concluído")}
                                />
                              )}
                              {event.estado !== "Cancelado" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-amber-400 hover:bg-amber-500/10"
                                  iconLeft="Ban"
                                  title="Cancelar"
                                  onClick={() => setEventEstado(event.id, "Cancelado")}
                                />
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-400 hover:bg-red-500/10"
                                iconLeft="Trash2"
                                title="Excluir"
                                onClick={() => setEventToDelete(event)}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* PARTICIPANTES                                                      */}
      {/* ================================================================= */}
      {activeTab === "participantes" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>PARTICIPANTES</CardTitle>
                <CardDescription>
                  {selectedEvent
                    ? `Participantes de "${selectedEvent.nome}"`
                    : "Selecione um evento"}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft={isTemplateLoading ? "Loader" : "FileDown"}
                  onClick={() => void handleDownloadTemplate()}
                  disabled={!selectedEventId || isTemplateLoading}
                  className={isTemplateLoading ? "animate-pulse" : ""}
                >
                  Template CSV
                </Button>
                {canManage && (
                  <label className={selectedEventId ? "cursor-pointer" : "cursor-not-allowed"}>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      disabled={!selectedEventId || isImporting}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportFile(file);
                        // Limpar permite reimportar o mesmo ficheiro depois de o corrigir.
                        e.target.value = "";
                      }}
                    />
                    <span
                      className={`border-border/60 text-text-primary hover:bg-secondary/30 inline-flex h-9 items-center gap-2 rounded-lg border px-4 text-xs font-extrabold tracking-wider uppercase transition-colors ${
                        isImporting || !selectedEventId
                          ? "animate-pulse opacity-60"
                          : "cursor-pointer"
                      }`}
                    >
                      <Icon name={isImporting ? "Loader" : "Upload"} size="sm" />
                      {isImporting ? "A importar…" : "Importar CSV"}
                    </span>
                  </label>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft={isLoadingParticipantes ? "Loader" : "RefreshCw"}
                  onClick={() => void carregarParticipantes(selectedEventId)}
                  disabled={isLoadingParticipantes || !selectedEventId}
                  className={isLoadingParticipantes ? "animate-pulse" : ""}
                >
                  Actualizar
                </Button>
                {canManage && (
                  <Button variant="brand" size="sm" iconLeft="Plus" onClick={openNewParticipantForm}>
                    Adicionar Participante
                  </Button>
                )}
              </div>
            </div>

            {participantesError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{participantesError}</p>
              </div>
            )}

            {importResult && (
              <div className="flex items-start justify-between gap-3 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3">
                <div className="flex min-w-0 items-start gap-3">
                  <Icon
                    name="CheckCircle2"
                    size="sm"
                    className="mt-0.5 shrink-0 text-emerald-500"
                  />
                  <p className="text-text-primary text-sm font-bold">{importResult.message}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft="X"
                  onClick={limparEstadoDeImportacao}
                  className="shrink-0"
                >
                  Fechar
                </Button>
              </div>
            )}

            {importFailure && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                    <div className="min-w-0">
                      <p className="text-text-primary text-sm font-bold">{importFailure.message}</p>
                      {/* A importação é uma transação só: nada entrou. Dizê-lo
                          evita que alguém corrija só as linhas com erro e
                          reimporte, ficando com metade dos participantes. */}
                      {importFailure.tipo !== "simples" && (
                        <p className="text-text-secondary mt-0.5 text-xs">
                          Nenhum participante foi importado — corrija o ficheiro e tente de novo.
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft="X"
                    onClick={limparEstadoDeImportacao}
                    className="shrink-0"
                  >
                    Fechar
                  </Button>
                </div>

                {importFailure.tipo === "estrutura" && (
                  <div className="text-text-secondary mt-3 space-y-1 text-xs wrap-break-word sm:pl-8">
                    {importFailure.missingColumns.length > 0 && (
                      <p>
                        <span className="text-text-primary font-bold">Colunas em falta:</span>{" "}
                        <code className="font-mono">{importFailure.missingColumns.join(", ")}</code>
                      </p>
                    )}
                    {importFailure.unexpectedColumns.length > 0 && (
                      <p>
                        <span className="text-text-primary font-bold">Colunas a mais:</span>{" "}
                        <code className="font-mono">
                          {importFailure.unexpectedColumns.join(", ")}
                        </code>
                      </p>
                    )}
                    <p>
                      <span className="text-text-primary font-bold">Esperado:</span>{" "}
                      <code className="font-mono">{importFailure.expectedColumns.join(", ")}</code>
                    </p>
                    <p className="pt-1">Transfira o template para garantir o cabeçalho certo.</p>
                  </div>
                )}

                {(importFailure.tipo === "validacao" || importFailure.tipo === "duplicados") && (
                  <div className="mt-3 max-h-56 overflow-auto sm:pl-8">
                    <table className="w-full text-left text-xs">
                      <thead className="text-text-secondary text-[10px] font-black tracking-wider uppercase">
                        <tr>
                          <th className="py-1 pr-3">Linha</th>
                          <th className="py-1 pr-3">Campo</th>
                          <th className="py-1">Problema</th>
                        </tr>
                      </thead>
                      <tbody className="text-text-secondary">
                        {importFailure.errors.map((erro, indice) => (
                          <tr key={`${erro.row}-${erro.field ?? ""}-${indice}`}>
                            <td className="text-text-primary py-0.5 pr-3 font-mono font-bold">
                              {erro.row}
                            </td>
                            <td className="py-0.5 pr-3 font-mono">{erro.field ?? "—"}</td>
                            <td className="py-0.5">{erro.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Icon
                  name="Search"
                  size="sm"
                  className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
                <Input
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  placeholder="Pesquisar por nome, email ou instituição..."
                  className="w-full pl-10"
                />
              </div>
              <Select
                value={participantCategoryFilter}
                onChange={setParticipantCategoryFilter}
                options={[
                  { value: "all", label: "Todas as categorias" },
                  ...participantCategoryOptions.map((c) => ({ value: c, label: c })),
                ]}
                className="w-full sm:w-56"
                variant="underlined"
              />
            </div>
            {inviteError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{inviteError}</p>
              </div>
            )}
          </CardHeader>
          <CardContent className="border-border/50 overflow-x-auto border-t p-0">
            <table className="w-full min-w-225 text-left text-sm">
              <thead className="bg-secondary/30 text-text-secondary text-[11px] font-black tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3.5">Nome</th>
                  <th className="px-4 py-3.5">Contacto</th>
                  <th className="px-4 py-3.5">Instituição</th>
                  <th className="px-4 py-3.5">Categoria</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-border/50 divide-y">
                {isLoadingParticipantes && filteredParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-text-muted px-4 py-8 text-center text-sm">
                      <span className="inline-flex items-center gap-2">
                        <Icon name="Loader" size="sm" className="animate-spin" />A carregar
                        participantes…
                      </span>
                    </td>
                  </tr>
                ) : filteredParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-text-muted px-4 py-8 text-center text-sm">
                      Nenhum participante encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredParticipants.map((p) => (
                    <tr
                      key={p.id}
                      className="text-text-secondary hover:bg-secondary/25 transition-colors"
                    >
                      <td className="text-text-primary px-4 py-3 font-bold">
                        <span>{p.nome}</span>
                        {p.tipo === "STUDENT" && (
                          <Badge variant="brand" size="sm" className="ml-2 align-middle">
                            Cadete
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{p.email || (p.telefone ? "" : "—")}</div>
                        <div className="text-text-muted">{p.telefone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{p.instituicao || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" size="sm">
                          {p.categoria}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {p.checkoutAt ? (
                          <Badge variant="secondary" size="sm">
                            Já saiu
                          </Badge>
                        ) : p.checkinAt ? (
                          <Badge variant="success" size="sm">
                            Presente
                          </Badge>
                        ) : (
                          <Badge variant="outline" size="sm">
                            Ausente
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            iconLeft={invitePendingId === p.id ? "Loader" : "FileDown"}
                            title={`Gerar o convite em PDF de ${p.nome}`}
                            onClick={() => void baixarConvite(p)}
                            disabled={invitePendingId !== null}
                            className={
                              invitePendingId === p.id ? "h-8 animate-pulse px-2" : "h-8 px-2"
                            }
                          >
                            Convite PDF
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                iconLeft="Edit"
                                title="Editar"
                                onClick={() => openEditParticipantForm(p)}
                              />
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-400"
                                iconLeft="Trash2"
                                title="Remover"
                                onClick={() => setParticipantToDelete(p)}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* QR CODE                                                            */}
      {/* ================================================================= */}
      {activeTab === "qrcode" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader>
            <CardTitle>CREDENCIAIS QR CODE</CardTitle>
            <CardDescription>
              O QR Code é gerado pelo servidor e contém a credencial do participante. Serve para uma
              entrada e uma saída; depois disso o servidor recusa novas leituras.
            </CardDescription>
          </CardHeader>
          <CardContent className="border-border/50 overflow-x-auto border-t p-0">
            <table className="w-full min-w-175 text-left text-sm">
              <thead className="bg-secondary/30 text-text-secondary text-[11px] font-black tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3.5">Participante</th>
                  <th className="px-4 py-3.5">Categoria</th>
                  <th className="px-4 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-border/50 divide-y">
                {eventParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-text-muted px-4 py-8 text-center text-sm">
                      Nenhum participante neste evento.
                    </td>
                  </tr>
                ) : (
                  eventParticipants.map((p) => (
                    <tr
                      key={p.id}
                      className="text-text-secondary hover:bg-secondary/25 transition-colors"
                    >
                      <td className="text-text-primary px-4 py-3 font-bold">{p.nome}</td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" size="sm">
                          {p.categoria}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            iconLeft="QrCode"
                            onClick={() => setQrParticipant(p)}
                          >
                            Ver QR
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft="Download"
                            onClick={() => void downloadQrPng(p)}
                          >
                            PNG
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* CHECK-IN                                                           */}
      {/* ================================================================= */}
      {activeTab === "checkin" && (
        <Grid cols={12} gap="lg">
          <Col span={12} mdSpan={6}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon name="LogIn" size="md" className="text-module-on-surface" />
                  REGISTAR ENTRADA
                </CardTitle>
                <CardDescription>
                  Leia o QR Code do participante com a câmara. O servidor identifica-o pela
                  credencial que está dentro do código.
                </CardDescription>
              </CardHeader>
              <CardContent className="border-border/50 space-y-4 border-t pt-4">
                <Button
                  variant="brand"
                  size="sm"
                  iconLeft="ScanLine"
                  onClick={() => openScanner("checkin")}
                  disabled={!selectedEventId || !canManage}
                  title={canManage ? undefined : "Sem permissão para registar presenças."}
                  className="w-full"
                >
                  Escanear QR Code
                </Button>

                {/* Não há registo manual porque não há endpoint para isso: o
                    check-in do backend só aceita o token do QR, nunca o id do
                    participante. Um selector aqui daria a ideia de registar
                    presenças que nunca chegariam ao servidor. */}
                <p className="text-text-muted text-xs leading-relaxed">
                  O registo é sempre por leitura do QR. Se um participante não trouxer a credencial,
                  transfira o PNG ou o convite em PDF no separador QR Code.
                </p>

                {lastCheckin && (
                  <div className="flex items-center gap-3 border border-emerald-500/30 bg-emerald-500/5 p-4">
                    <Icon name="CheckCircle2" size="md" className="text-emerald-400" />
                    <div>
                      <p className="text-text-primary text-sm font-bold">{lastCheckin.nome}</p>
                      <p className="text-text-muted text-xs">
                        Entrada registada às {formatDateTime(lastCheckin.quando)}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </Col>
          <Col span={12} mdSpan={6}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle>ÚLTIMAS ENTRADAS</CardTitle>
                <CardDescription>Do registo de presenças do servidor.</CardDescription>
              </CardHeader>
              <CardContent className="border-border/50 space-y-2 border-t pt-4">
                {presencas.filter((p) => p.checkedInAt).length === 0 ? (
                  <p className="text-text-muted py-4 text-center text-sm">
                    {isPresencasLoading ? "A carregar…" : "Ainda não há entradas registadas."}
                  </p>
                ) : (
                  presencas
                    .filter((p) => p.checkedInAt)
                    .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? ""))
                    .slice(0, 8)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="border-border/50 flex items-center justify-between gap-3 border-b py-2 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="text-text-primary text-sm font-bold">{p.name}</p>
                          <p className="text-text-secondary text-xs">{p.category}</p>
                        </div>
                        <span className="text-text-muted text-xs">
                          {formatDateTime(p.checkedInAt)}
                        </span>
                      </div>
                    ))
                )}
              </CardContent>
            </Card>
          </Col>
        </Grid>
      )}

      {/* ================================================================= */}
      {/* CHECK-OUT                                                          */}
      {/* ================================================================= */}
      {activeTab === "checkout" && (
        <Grid cols={12} gap="lg">
          <Col span={12} mdSpan={6}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon name="LogOut" size="md" className="text-module-on-surface" />
                  REGISTAR SAÍDA
                </CardTitle>
                <CardDescription>
                  Leia o mesmo QR Code usado à entrada. O servidor recusa a saída de quem ainda não
                  entrou.
                </CardDescription>
              </CardHeader>
              <CardContent className="border-border/50 space-y-4 border-t pt-4">
                <Button
                  variant="brand"
                  size="sm"
                  iconLeft="ScanLine"
                  onClick={() => openScanner("checkout")}
                  disabled={!selectedEventId || !canManage}
                  title={canManage ? undefined : "Sem permissão para registar presenças."}
                  className="w-full"
                >
                  Escanear QR Code
                </Button>

                {lastCheckout && (
                  <div className="flex items-center gap-3 border border-sky-500/30 bg-sky-500/5 p-4">
                    <Icon name="LogOut" size="md" className="text-sky-400" />
                    <div>
                      <p className="text-text-primary text-sm font-bold">{lastCheckout.nome}</p>
                      <p className="text-text-muted text-xs">
                        Saída registada às {formatDateTime(lastCheckout.quando)}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </Col>
          <Col span={12} mdSpan={6}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle>AINDA NO CAMPUS</CardTitle>
                <CardDescription>Entraram e ainda não registaram saída.</CardDescription>
              </CardHeader>
              <CardContent className="border-border/50 space-y-2 border-t pt-4">
                {presencas.filter((p) => p.checkedInAt && !p.checkedOutAt).length === 0 ? (
                  <p className="text-text-muted py-4 text-center text-sm">
                    {isPresencasLoading ? "A carregar…" : "Ninguém no campus neste momento."}
                  </p>
                ) : (
                  presencas
                    .filter((p) => p.checkedInAt && !p.checkedOutAt)
                    .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? ""))
                    .slice(0, 8)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="border-border/50 flex items-center justify-between gap-3 border-b py-2 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="text-text-primary text-sm font-bold">{p.name}</p>
                          <p className="text-text-secondary text-xs">{p.category}</p>
                        </div>
                        <span className="text-text-muted text-xs">
                          desde {formatDateTime(p.checkedInAt)}
                        </span>
                      </div>
                    ))
                )}
              </CardContent>
            </Card>
          </Col>
        </Grid>
      )}

      {/* ================================================================= */}
      {/* PRESENÇA                                                           */}
      {/* ================================================================= */}
      {activeTab === "presenca" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>CONTROLO DE PRESENÇA</CardTitle>
                <CardDescription>
                  Registo de presenças do servidor, com o historial de cada passagem.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                iconLeft={isPresencasLoading ? "Loader" : "RefreshCw"}
                onClick={() => selectedEventId && void carregarPresencas(selectedEventId)}
                disabled={isPresencasLoading || !selectedEventId}
                className={isPresencasLoading ? "animate-pulse" : ""}
              >
                Actualizar
              </Button>
            </div>

            {presencasError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{presencasError}</p>
              </div>
            )}

            {/* Os números vêm de /attendance/summary. Contá-los aqui daria
                valores diferentes dos relatórios — a taxa é definida pelo
                servidor, com duas casas decimais. */}
            {resumoPresencas && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: "Participantes", valor: resumoPresencas.summary.totalParticipants },
                  { label: "Presentes", valor: resumoPresencas.summary.totalPresent },
                  { label: "Ausentes", valor: resumoPresencas.summary.totalAbsent },
                  { label: "No campus", valor: resumoPresencas.summary.totalStillPresent },
                  {
                    label: "Taxa de presença",
                    valor: `${resumoPresencas.summary.attendanceRate.toLocaleString("pt-BR", {
                      maximumFractionDigits: 2,
                    })}%`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="border-border/60 bg-secondary/15 rounded-xl border p-3.5 transition-all"
                  >
                    <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                      {kpi.label}
                    </p>
                    <p className="text-text-primary mt-1 text-2xl font-black">{kpi.valor}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
              {[
                { value: "all", label: "Todos" },
                { value: "presentes", label: "Presentes" },
                { value: "ausentes", label: "Ausentes" },
                { value: "naEscola", label: "Dentro da Escola" },
                { value: "saidos", label: "Já Saíram" },
              ].map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setPresenceFilter(filter.value as typeof presenceFilter)}
                  className={`px-3 py-2 text-xs font-black tracking-wider uppercase transition-colors ${
                    presenceFilter === filter.value
                      ? "text-brand-on-surface dark:text-module-accent border-module-accent border-b-2"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="border-border/50 overflow-x-auto border-t p-0">
            <table className="w-full min-w-215 text-left text-sm">
              <thead className="bg-secondary/30 text-text-secondary text-[11px] font-black tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3.5">Nome</th>
                  <th className="px-4 py-3.5">Instituição</th>
                  <th className="px-4 py-3.5">Categoria</th>
                  <th className="px-4 py-3.5">Entrada</th>
                  <th className="px-4 py-3.5">Saída</th>
                  <th className="px-4 py-3.5">Registado por</th>
                  <th className="px-4 py-3.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-border/50 divide-y">
                {presenceRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-text-muted px-4 py-8 text-center text-sm">
                      {isPresencasLoading
                        ? "A carregar presenças…"
                        : "Nenhum participante para este filtro."}
                    </td>
                  </tr>
                ) : (
                  presenceRows.map((p) => {
                    // A última passagem é a que diz quem esteve ao leitor; o
                    // historial vem por ordem crescente de tempo.
                    const ultima = p.attendance[p.attendance.length - 1];
                    const quem =
                      ultima?.performedBy?.displayName ?? ultima?.performedBy?.login ?? null;
                    return (
                      <tr
                        key={p.id}
                        className="text-text-secondary hover:bg-secondary/25 transition-colors"
                      >
                        <td className="text-text-primary px-4 py-3 font-bold">{p.name}</td>
                        <td className="px-4 py-3">{p.institution || "—"}</td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary" size="sm">
                            {p.category}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatDateTime(p.checkedInAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatDateTime(p.checkedOutAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {quem ?? "—"}
                          {p.attendance.length > 1 && (
                            <span className="text-text-muted ml-1 text-xs">
                              ({p.attendance.length} passagens)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {p.checkedOutAt ? (
                            <Badge variant="secondary" size="sm">
                              Já saiu
                            </Badge>
                          ) : p.checkedInAt ? (
                            <Badge variant="success" size="sm">
                              Dentro da escola
                            </Badge>
                          ) : (
                            <Badge variant="outline" size="sm">
                              Ausente
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* CONVITES                                                           */}
      {/* ================================================================= */}
      {activeTab === "convites" && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>CONVITES</CardTitle>
                <CardDescription>
                  O PDF do convite é gerado pelo servidor e já traz o QR Code do participante.
                </CardDescription>
              </div>
              <Button
                variant="brand"
                size="sm"
                iconLeft={isBulkInviteLoading ? "Loader" : "Eye"}
                onClick={() => void preVisualizarTodosOsConvites()}
                disabled={!selectedEventId || isBulkInviteLoading || eventParticipants.length === 0}
                className={isBulkInviteLoading ? "animate-pulse" : ""}
              >
                {isBulkInviteLoading ? "A gerar…" : "Ver todos os convites"}
              </Button>
            </div>

            {inviteError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{inviteError}</p>
              </div>
            )}
          </CardHeader>
          <CardContent className="border-border/50 overflow-x-auto border-t p-0">
            <table className="w-full min-w-205 text-left text-sm">
              <thead className="bg-secondary/30 text-text-secondary text-[11px] font-black tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3.5">Participante</th>
                  <th className="px-4 py-3.5">Contacto</th>
                  <th className="px-4 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-border/50 divide-y">
                {eventParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-text-muted px-4 py-8 text-center text-sm">
                      Nenhum participante neste evento.
                    </td>
                  </tr>
                ) : (
                  eventParticipants.map((p) => (
                    <tr
                      key={p.id}
                      className="text-text-secondary hover:bg-secondary/25 transition-colors"
                    >
                      <td className="text-text-primary px-4 py-3 font-bold">{p.nome}</td>
                      <td className="px-4 py-3 text-xs">
                        <div>{p.email || "—"}</div>
                        <div className="text-text-muted">{p.telefone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            iconLeft={invitePendingId === p.id ? "Loader" : "FileDown"}
                            onClick={() => void baixarConvite(p)}
                            disabled={invitePendingId !== null}
                            className={
                              invitePendingId === p.id ? "h-8 animate-pulse px-2" : "h-8 px-2"
                            }
                          >
                            Convite PDF
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            iconLeft="QrCode"
                            onClick={() => setQrParticipant(p)}
                          >
                            Ver QR
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* LINKS DE FEEDBACK (42Ping)                                         */}
      {/* ================================================================= */}
      {activeTab === "feedback" && selectedEventId && (
        <FeedbackLinks eventId={selectedEventId} nomeDoEvento={selectedEvent?.nome ?? "evento"} />
      )}

      {/* ================================================================= */}
      {/* RELATÓRIOS                                                         */}
      {/* ================================================================= */}
      {activeTab === "relatorios" && (
        <div className="space-y-6">
          {reportError && (
            <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
              <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-text-primary text-sm">{reportError}</p>
            </div>
          )}
          <Card elevation="md" radius="lg" cutCorner className="border-module-accent/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Icon name="BarChart2" size="md" className="text-module-on-surface" />
                RELATÓRIO GERAL (INTERNO)
              </CardTitle>
              <CardDescription>
                Visão agregada de todos os eventos: total de eventos, presenças, ausências, tipo de
                evento mais frequente e evento mais concorrido.
              </CardDescription>
            </CardHeader>
            <CardContent className="border-border/50 border-t pt-4">
              <Button
                variant="brand"
                size="sm"
                iconLeft={isGeneralReportExporting ? "Loader" : "FileDown"}
                onClick={exportGeneralReportPdf}
                disabled={isGeneralReportExporting}
                className={isGeneralReportExporting ? "animate-pulse" : ""}
              >
                Exportar Relatório Geral (PDF)
              </Button>
            </CardContent>
          </Card>

          <Card elevation="md" radius="lg" cutCorner>
            <CardHeader>
              <CardTitle>RELATÓRIOS DO EVENTO</CardTitle>
              <CardDescription>
                Gerar listas e estatísticas de participação em PDF ou CSV/Excel — inclui contagem de
                presentes e ausentes do evento selecionado.
              </CardDescription>
            </CardHeader>
            <CardContent className="border-border/50 space-y-4 border-t pt-4">
              <div className="flex flex-col flex-wrap gap-3 sm:flex-row sm:items-end">
                <div className="grid w-full gap-2 sm:w-64 lg:w-72">
                  <label className="text-text-primary text-xs font-black uppercase">
                    Tipo de Relatório
                  </label>
                  <Select
                    value={reportKind}
                    onChange={(v) => setReportKind(v as ReportKind)}
                    options={REPORT_OPTIONS}
                    variant="underlined"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="FileSpreadsheet"
                  onClick={exportReportCsv}
                  disabled={!selectedEvent}
                >
                  Exportar Excel/CSV
                </Button>
                <Button
                  variant="brand"
                  size="sm"
                  iconLeft={isReportExporting ? "Loader" : "FileDown"}
                  onClick={exportReportPdf}
                  disabled={!selectedEvent || isReportExporting}
                  className={isReportExporting ? "animate-pulse" : ""}
                >
                  Exportar PDF
                </Button>
              </div>

              <div className="border-border/50 overflow-x-auto border-t pt-4">
                {(() => {
                  const { headers, rows } = getReportRows();
                  return (
                    <table className="w-full min-w-175 text-left text-sm">
                      <thead className="bg-secondary/20 text-text-secondary text-xs font-black tracking-wider uppercase">
                        <tr>
                          {headers.map((header) => (
                            <th key={header} className="px-4 py-3">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-border/50 divide-y">
                        {rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={headers.length}
                              className="text-text-muted px-4 py-8 text-center text-sm"
                            >
                              Sem dados para este relatório.
                            </td>
                          </tr>
                        ) : (
                          rows.map((row, index) => (
                            <tr key={index} className="text-text-secondary">
                              {row.map((cell, cellIndex) => (
                                <td
                                  key={cellIndex}
                                  className={`px-4 py-3 ${cellIndex === 0 ? "text-text-primary font-bold" : ""}`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS                                                             */}
      {/* ================================================================= */}

      <Modal
        isOpen={isEventFormOpen}
        onClose={() => setIsEventFormOpen(false)}
        title={editingEventId ? "Editar Evento" : "Novo Evento"}
        description="Preencha as informações do evento."
        className="sm:max-w-152"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsEventFormOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="brand"
              size="sm"
              onClick={saveEventForm}
              disabled={
                !eventForm.nome.trim() ||
                // `organizer` é obrigatório no DTO (@IsNotEmpty).
                !eventForm.organizador.trim() ||
                // Sem data o ISO do `date` não se constrói (e o DTO exige-o).
                !eventForm.data ||
                isSavingEvent ||
                (!editingEventId &&
                  !!eventForm.data &&
                  eventForm.data < hojeLocal())
              }
              iconLeft={isSavingEvent ? "Loader" : undefined}
              className={isSavingEvent ? "animate-pulse" : ""}
            >
              Guardar Evento
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {eventFormError && (
            <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3 sm:col-span-2">
              <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-text-primary text-sm">{eventFormError}</p>
            </div>
          )}
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-text-primary text-xs font-black uppercase">Nome</label>
            <Input
              value={eventForm.nome}
              onChange={(e) => setEventForm((prev) => ({ ...prev, nome: e.target.value }))}
            />
          </div>
          <div className="grid gap-2">
            <label className="text-text-primary text-xs font-black uppercase">Tipo</label>
            <Select
              value={eventForm.tipo}
              onChange={(v) => setEventForm((prev) => ({ ...prev, tipo: v }))}
              options={withCurrentValue(eventTypes, eventForm.tipo)}
            />
          </div>
          {editingEventId ? (
            <div className="grid gap-2">
              <label className="text-text-primary text-xs font-black uppercase">Estado</label>
              <Select
                value={eventForm.estado}
                onChange={(v) => setEventForm((prev) => ({ ...prev, estado: v as EventoEstado }))}
                options={(["Planeado", "Ativo", "Concluído", "Cancelado"] as EventoEstado[]).map(
                  (estado) => ({ value: estado, label: estado }),
                )}
              />
            </div>
          ) : (
            <div className="grid gap-2">
              <label className="text-text-primary text-xs font-black uppercase">Estado</label>
              <div className="border-border/50 bg-secondary/20 text-text-muted flex h-11 items-center gap-2 rounded-md border px-3 text-sm">
                <Badge variant="info" size="sm">
                  Planeado
                </Badge>
                <span>Novos eventos começam sempre como Planeado.</span>
              </div>
            </div>
          )}
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-text-primary text-xs font-black uppercase">Descrição</label>
            <textarea
              value={eventForm.descricao}
              onChange={(e) => setEventForm((prev) => ({ ...prev, descricao: e.target.value }))}
              className="bg-secondary/30 border-border/50 text-text-primary focus:border-module-accent min-h-22.5 w-full resize-y rounded-md border p-3 text-sm focus:outline-none"
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-text-primary text-xs font-black uppercase">
              Local (espaço na 42 Luanda)
            </label>
            <Select
              value={eventForm.local}
              onChange={(v) => setEventForm((prev) => ({ ...prev, local: v }))}
              options={withCurrentValue(spaces, eventForm.local)}
            />
          </div>
          <div className="grid gap-2">
            <label className="text-text-primary text-xs font-black uppercase">Data</label>
            <Input
              type="date"
              min={!editingEventId ? hojeLocal() : undefined}
              value={eventForm.data}
              onChange={(e) => {
                const selectedDate = e.target.value;
                setEventForm((prev) => ({ ...prev, data: selectedDate }));
                const today = hojeLocal();
                if (!editingEventId && selectedDate && selectedDate < today) {
                  setEventFormError(
                    "Não é permitido criar eventos com datas que já passaram. Escolha a data de hoje ou uma data futura.",
                  );
                } else if (eventFormError?.includes("passa")) {
                  setEventFormError(null);
                }
              }}
            />
          </div>
          <div className="grid gap-2">
            <label className="text-text-primary text-xs font-black uppercase">Hora</label>
            <Input
              type="time"
              value={eventForm.hora}
              onChange={(e) => setEventForm((prev) => ({ ...prev, hora: e.target.value }))}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-text-primary text-xs font-black uppercase">Organizador</label>
            <Input
              value={eventForm.organizador}
              onChange={(e) => setEventForm((prev) => ({ ...prev, organizador: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={eventToDelete !== null}
        onClose={() => {
          setEventToDelete(null);
          setDeleteEventError(null);
        }}
        title="Excluir evento"
        description={
          eventToDelete ? `Tem a certeza que deseja excluir "${eventToDelete.nome}"?` : undefined
        }
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEventToDelete(null);
                setDeleteEventError(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={confirmDeleteEvent}
              disabled={isDeletingEvent}
              iconLeft={isDeletingEvent ? "Loader" : undefined}
              className={isDeletingEvent ? "animate-pulse" : ""}
            >
              Excluir Definitivamente
            </Button>
          </>
        }
      >
        {eventToDelete && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-md border border-red-500/30 bg-red-500/5 p-4">
              <Icon name="AlertTriangle" size="md" className="shrink-0 text-red-400" />
              <p className="text-text-secondary text-sm">Esta ação não pode ser revertida.</p>
            </div>
            {deleteEventError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-4">
                <Icon name="XCircle" size="md" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{deleteEventError}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={isParticipantFormOpen}
        onClose={() => setIsParticipantFormOpen(false)}
        title={editingParticipantId ? "Editar Participante" : "Adicionar Participante"}
        description={selectedEvent ? `Evento: ${selectedEvent.nome}` : undefined}
        className="sm:max-w-160"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsParticipantFormOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="brand"
              size="sm"
              onClick={saveParticipantForm}
              disabled={!canSaveParticipant || isSavingParticipant}
              iconLeft={isSavingParticipant ? "Loader" : undefined}
              className={isSavingParticipant ? "animate-pulse" : ""}
            >
              Guardar Participante
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {participantFormError && (
            <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3 sm:col-span-2">
              <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-text-primary text-sm">{participantFormError}</p>
            </div>
          )}
          {!editingParticipantId && (
            <div className="grid gap-2 sm:col-span-2">
              <label className="text-text-primary text-xs font-black uppercase">
                Tipo de participante
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={participantKind === "EXTERNAL" ? "brand" : "outline"}
                  size="sm"
                  iconLeft="User"
                  onClick={() => changeParticipantKind("EXTERNAL")}
                  aria-pressed={participantKind === "EXTERNAL"}
                >
                  Convidado externo
                </Button>
                <Button
                  variant={participantKind === "STUDENT" ? "brand" : "outline"}
                  size="sm"
                  iconLeft="GraduationCap"
                  onClick={() => changeParticipantKind("STUDENT")}
                  aria-pressed={participantKind === "STUDENT"}
                >
                  Cadete da 42
                </Button>
              </div>
            </div>
          )}
          {isStudentForm ? (
            <div className="grid gap-3 sm:col-span-2">
              {selectedCadete ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-[#14E8C4]/40 bg-[#14E8C4]/5 p-3">
                  <div className="min-w-0">
                    <p className="text-text-primary truncate text-sm font-bold">
                      {selectedCadete.displayName}
                    </p>
                    <p className="text-text-muted truncate text-xs">
                      {selectedCadete.login}
                      {selectedCadete.email ? ` · ${selectedCadete.email}` : ""}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedCadete(null)}>
                    Trocar
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <div className="grid gap-2">
                      <label className="text-text-primary text-xs font-black uppercase">
                        Curso
                      </label>
                      <Select
                        value={cadeteCursusId}
                        onChange={(v) => setCadeteCursusId(v)}
                        options={cadeteCourses.map((c) => ({ value: String(c.id), label: c.name }))}
                      />
                    </div>
                    <div className="grid gap-2">
                      <label className="text-text-primary text-xs font-black uppercase">
                        Pesquisar cadete
                      </label>
                      <Input
                        iconLeft="Search"
                        value={cadeteSearch}
                        onChange={(e) => setCadeteSearch(e.target.value)}
                        placeholder="Login, nome ou email…"
                      />
                    </div>
                  </div>
                  {cadeteSearchError && (
                    <p className="text-sm text-red-500">{cadeteSearchError}</p>
                  )}
                  <div className="max-h-56 overflow-y-auto rounded-md border border-[#5B21C4]/20">
                    {cadeteSearchTerm.length < CADETE_SEARCH_MIN ? (
                      <p className="text-text-muted p-3 text-xs">
                        Escreva pelo menos {CADETE_SEARCH_MIN} caracteres para pesquisar. Só aparecem
                        cadetes com conta no CheckCadete e sem bloqueio ativo.
                      </p>
                    ) : isSearchingCadetes ? (
                      <p className="text-text-muted p-3 text-xs">A pesquisar…</p>
                    ) : visibleCadeteResults.length === 0 ? (
                      <p className="text-text-muted p-3 text-xs">
                        Nenhum cadete encontrado neste curso. Quem nunca iniciou sessão no
                        CheckCadete ainda não tem conta e não pode ser inscrito.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#5B21C4]/10">
                        {visibleCadeteResults.map((student) => {
                          const jaInscrito = !!student.id && enrolledUserIds.has(student.id);
                          const indisponivel = !student.id || jaInscrito;
                          return (
                            <li key={student.id ?? student.intraId}>
                              <button
                                type="button"
                                disabled={indisponivel}
                                onClick={() => selectCadete(student)}
                                className="hover:bg-secondary/25 flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <span className="min-w-0">
                                  <span className="text-text-primary block truncate text-sm font-bold">
                                    {student.displayName}
                                  </span>
                                  <span className="text-text-muted block truncate text-xs">
                                    {student.login}
                                  </span>
                                </span>
                                {jaInscrito && (
                                  <Badge variant="secondary" size="sm">
                                    Já inscrito
                                  </Badge>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-2 sm:col-span-2">
                <label className="text-text-primary text-xs font-black uppercase">Nome</label>
                <Input
                  value={participantForm.nome}
                  onChange={(e) =>
                    setParticipantForm((prev) => ({ ...prev, nome: e.target.value }))
                  }
                />
              </div>
              <div className="grid gap-2">
                <label className="text-text-primary text-xs font-black uppercase">Email</label>
                <Input
                  type="email"
                  value={participantForm.email}
                  onChange={(e) =>
                    setParticipantForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                />
              </div>
            </>
          )}
          <div className="grid gap-2">
            <label className="text-text-primary text-xs font-black uppercase">Telefone</label>
            <Input
              value={participantForm.telefone}
              onChange={(e) =>
                setParticipantForm((prev) => ({ ...prev, telefone: e.target.value }))
              }
            />
          </div>
          {!isStudentForm && (
            <div className="grid gap-2">
              <label className="text-text-primary text-xs font-black uppercase">
                Instituição de Origem
              </label>
              <Input
                value={participantForm.instituicao}
                onChange={(e) =>
                  setParticipantForm((prev) => ({ ...prev, instituicao: e.target.value }))
                }
                placeholder="Se aplicável..."
              />
            </div>
          )}
          <div className="grid gap-2">
            <label className="text-text-primary text-xs font-black uppercase">Cargo</label>
            <Input
              value={participantForm.cargo}
              onChange={(e) => setParticipantForm((prev) => ({ ...prev, cargo: e.target.value }))}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-text-primary text-xs font-black uppercase">Categoria</label>
            <Select
              value={participantForm.categoria}
              onChange={(v) => setParticipantForm((prev) => ({ ...prev, categoria: v }))}
              options={withCurrentValue(PARTICIPANT_CATEGORIES, participantForm.categoria)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={participantToDelete !== null}
        onClose={() => {
          setParticipantToDelete(null);
          setDeleteParticipantError(null);
        }}
        title="Remover participante"
        description={
          participantToDelete
            ? `Tem a certeza que deseja remover ${participantToDelete.nome} deste evento?`
            : undefined
        }
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setParticipantToDelete(null);
                setDeleteParticipantError(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={confirmDeleteParticipant}
              disabled={isDeletingParticipant}
              iconLeft={isDeletingParticipant ? "Loader" : undefined}
              className={isDeletingParticipant ? "animate-pulse" : ""}
            >
              Remover
            </Button>
          </>
        }
      >
        {participantToDelete && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-md border border-red-500/30 bg-red-500/5 p-4">
              <Icon name="AlertTriangle" size="md" className="shrink-0 text-red-400" />
              <p className="text-text-secondary text-sm">
                O participante perderá o acesso à credencial e ao QR Code deste evento.
              </p>
            </div>
            {deleteParticipantError && (
              <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-4">
                <Icon name="XCircle" size="md" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm">{deleteParticipantError}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={qrParticipant !== null}
        onClose={() => setQrParticipant(null)}
        title={qrParticipant ? `QR Code — ${qrParticipant.nome}` : "QR Code"}
        description={
          qrParticipant
            ? `Credencial de ${qrParticipant.nome} (${qrParticipant.categoria}), gerada pelo servidor.`
            : undefined
        }
        footer={
          qrParticipant ? (
            <>
              {/* Não há "Regenerar": o backend não expõe rota para trocar o
                  qrToken de um participante. */}
              <Button
                variant="outline"
                size="sm"
                iconLeft="Download"
                onClick={() => void downloadQrPng(qrParticipant)}
                disabled={isQrLoading}
              >
                Baixar PNG
              </Button>
              <Button
                variant="brand"
                size="sm"
                iconLeft="Printer"
                onClick={() => void imprimirCredencial(qrParticipant)}
                disabled={isCredentialPrintLoading}
                isLoading={isCredentialPrintLoading}
              >
                Imprimir Credencial
              </Button>
            </>
          ) : undefined
        }
      >
        {qrParticipant && (
          <div className="flex flex-col items-center gap-4">
            <div className="border-border/50 flex h-60 w-60 items-center justify-center border bg-white p-4">
              {qrImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrImageUrl}
                  alt={`QR Code de ${qrParticipant.nome}`}
                  className="h-52 w-52"
                />
              ) : (
                <span className="text-text-primary/60 px-3 text-center text-xs font-bold uppercase">
                  {isQrLoading ? "A obter QR Code…" : (qrError ?? "—")}
                </span>
              )}
            </div>
            {qrError && qrImageUrl && <p className="text-xs text-red-500">{qrError}</p>}
            <div className="text-center">
              <p className="text-text-primary text-sm font-black">{qrParticipant.nome}</p>
              <p className="text-text-secondary text-xs">{qrParticipant.instituicao}</p>
              <p className="text-text-muted mt-2 text-xs">Válido para uma entrada e uma saída</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={bulkInvitePdfUrl !== null}
        onClose={fecharPreVisualizacao}
        title={invitePreviewMeta?.titulo ?? "Convites do evento"}
        description={invitePreviewMeta?.descricao}
        className="sm:max-w-5xl"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={fecharPreVisualizacao}>
              Fechar
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft="Printer"
              onClick={imprimirPreVisualizacao}
              disabled={!bulkInvitePdfUrl}
            >
              Imprimir
            </Button>
            <Button
              variant="brand"
              size="sm"
              iconLeft="Download"
              onClick={baixarTodosOsConvites}
              disabled={!bulkInvitePdfBlob}
            >
              Baixar PDF
            </Button>
          </>
        }
      >
        {bulkInvitePdfUrl && (
          <div className="space-y-2">
            {/* O PDF já está em memória — o visualizador do browser mostra-o a
                partir do blob, sem segundo pedido ao servidor. */}
            <iframe
              ref={invitePreviewFrameRef}
              src={bulkInvitePdfUrl}
              title="Pré-visualização dos convites"
              className="border-border/50 h-[70vh] w-full border bg-white"
            />
            <p className="text-text-muted text-xs">
              Se o PDF não aparecer, o browser pode estar a bloquear a pré-visualização — nesse caso
              use o botão Baixar.
            </p>
          </div>
        )}
      </Modal>

      <QrScannerScreen
        isOpen={scannerMode !== null}
        onClose={() => {
          setScannerMode(null);
          setScanFeedback(null);
        }}
        title={selectedEvent?.nome ?? "Presenças"}
        subtitle="Presenças do evento"
        hint="Centre a credencial do participante na moldura"
        modes={ATTENDANCE_MODES}
        mode={scannerMode ?? undefined}
        onModeChange={(value) => setScannerMode(value as AttendanceMode)}
        onScan={handleScan}
        feedback={scanFeedback}
      />
    </div>
  );
}
