// ---------------------------------------------------------------------------
// Tradução entre o contrato da API e o modelo que o módulo usa no ecrã.
//
// Duas diferenças justificam esta camada:
//
//  1. A API guarda data e hora juntas num ISO 8601; o formulário tem dois
//     campos separados, porque é assim que se marca um evento.
//  2. O estado vem em maiúsculas e em inglês; o ecrã mostra-o em português.
//
// A conversão de datas é feita em **hora local**. Usar os getters UTC faria
// um evento marcado para as 09:00 em Luanda aparecer às 08:00 no ecrã.
// ---------------------------------------------------------------------------

import type {
  CreateManagedEventPayload,
  CreateParticipantPayload,
  EventoEstado,
  GestaoEvento,
  GestaoParticipante,
  ManagedEvent,
  ManagedEventParticipant,
  ManagedEventStatus,
  UpdateManagedEventPayload,
  UpdateParticipantPayload,
} from "./types";

export const ESTADO_POR_STATUS: Record<ManagedEventStatus, EventoEstado> = {
  PLANNED: "Planeado",
  ACTIVE: "Ativo",
  CONCLUDED: "Concluído",
  CANCELLED: "Cancelado",
};

export const STATUS_POR_ESTADO: Record<EventoEstado, ManagedEventStatus> = {
  Planeado: "PLANNED",
  Ativo: "ACTIVE",
  Concluído: "CONCLUDED",
  Cancelado: "CANCELLED",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO da API → os campos `data` (YYYY-MM-DD) e `hora` (HH:MM) do formulário. */
export function separarDataHora(iso: string): { data: string; hora: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { data: "", hora: "" };
  return {
    data: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** Os dois campos do formulário → o ISO que a API espera. */
export function juntarDataHora(data: string, hora: string): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  const [h, min] = (hora || "00:00").split(":").map(Number);
  const d = new Date(ano, (mes ?? 1) - 1, dia ?? 1, h ?? 0, min ?? 0, 0, 0);
  return d.toISOString();
}

export function paraGestaoEvento(evento: ManagedEvent): GestaoEvento {
  const { data, hora } = separarDataHora(evento.date);
  return {
    id: evento.id,
    nome: evento.name,
    tipo: evento.type,
    // `description` é opcional na API; o ecrã trata a ausência como vazio.
    descricao: evento.description ?? "",
    local: evento.location,
    data,
    hora,
    organizador: evento.organizer,
    estado: ESTADO_POR_STATUS[evento.status] ?? "Planeado",
    totalParticipantes: evento._count?.participants,
  };
}

export interface CamposDoFormulario {
  nome: string;
  tipo: string;
  descricao: string;
  local: string;
  data: string;
  hora: string;
  organizador: string;
  estado: EventoEstado;
}

export function paraPayloadDeCriacao(form: CamposDoFormulario): CreateManagedEventPayload {
  return {
    name: form.nome.trim(),
    type: form.tipo,
    // String vazia seria guardada como vazia; omitir deixa o campo nulo,
    // que é o que "sem descrição" quer dizer.
    ...(form.descricao.trim() ? { description: form.descricao.trim() } : {}),
    location: form.local,
    date: juntarDataHora(form.data, form.hora),
    organizer: form.organizador.trim(),
  };
}

export function paraPayloadDeActualizacao(form: CamposDoFormulario): UpdateManagedEventPayload {
  return {
    ...paraPayloadDeCriacao(form),
    // Ao editar, o `description` vazio tem de ser enviado para limpar o que
    // lá estava — ao contrário da criação, onde omitir basta.
    description: form.descricao.trim(),
    status: STATUS_POR_ESTADO[form.estado],
  };
}

/* ==========================================================================
   PARTICIPANTES
   ========================================================================== */

/**
 * Participante da API → modelo do ecrã.
 *
 * Sem `qrToken`: o segredo da credencial nunca sai do servidor. O QR Code
 * vem em PNG de `/participants/:id/qr` e o token só aparece ao ser lido pela
 * câmara. Já houve aqui um token derivado do `id` para o scanner funcionar
 * sem backend — não voltar a isso, porque o check-in real recusa-o.
 */
export function paraGestaoParticipante(p: ManagedEventParticipant): GestaoParticipante {
  return {
    id: p.id,
    eventoId: p.managedEventId,
    tipo: p.type,
    userId: p.userId,
    nome: p.name,
    email: p.email ?? "",
    telefone: p.phone ?? "",
    instituicao: p.institution ?? "",
    cargo: p.role ?? "",
    categoria: p.category,
    checkinAt: p.checkedInAt,
    checkoutAt: p.checkedOutAt,
    convites: { email: p.emailInviteSentAt !== null },
  };
}

export interface CamposDoParticipante {
  nome: string;
  email: string;
  telefone: string;
  instituicao: string;
  cargo: string;
  categoria: string;
}

/** Convidado externo: tudo o que o formulário recolhe vai tal como está. */
export function paraPayloadDeParticipante(form: CamposDoParticipante): CreateParticipantPayload {
  const opcional = (valor: string) => (valor.trim() ? valor.trim() : undefined);
  return {
    type: "EXTERNAL",
    name: form.nome.trim(),
    category: form.categoria,
    ...(opcional(form.email) ? { email: form.email.trim() } : {}),
    ...(opcional(form.telefone) ? { phone: form.telefone.trim() } : {}),
    ...(opcional(form.instituicao) ? { institution: form.instituicao.trim() } : {}),
    ...(opcional(form.cargo) ? { role: form.cargo.trim() } : {}),
  };
}

/** O cadete escolhido na pesquisa — só o que é preciso para o inscrever. */
export interface CadeteSelecionado {
  /** ID do utilizador local (cuid). Sem ele a API não aceita a inscrição. */
  id: string;
  login: string;
  displayName: string;
  email?: string | null;
}

/**
 * Cadete (`STUDENT`): a API exige o `userId` do utilizador local e valida-o
 * (bloqueio, PACE, inscrição repetida). Nome e email vêm da conta do cadete;
 * do formulário só se aproveitam categoria, cargo e telefone.
 */
export function paraPayloadDeEstudante(
  cadete: CadeteSelecionado,
  form: Pick<CamposDoParticipante, "telefone" | "cargo" | "categoria">,
): CreateParticipantPayload {
  const opcional = (valor: string) => (valor.trim() ? valor.trim() : undefined);
  const email = cadete.email?.trim();
  return {
    type: "STUDENT",
    userId: cadete.id,
    name: (cadete.displayName || cadete.login).trim(),
    category: form.categoria,
    institution: "42 Luanda",
    ...(email ? { email } : {}),
    ...(opcional(form.telefone) ? { phone: form.telefone.trim() } : {}),
    ...(opcional(form.cargo) ? { role: form.cargo.trim() } : {}),
  };
}

export function paraPayloadDeActualizacaoDeParticipante(
  form: CamposDoParticipante,
): UpdateParticipantPayload {
  // Campo apagado no formulário vira `null` para o servidor o limpar. Com
  // `""` o `@IsEmail()` do DTO rejeitava o pedido inteiro.
  const limpavel = (valor: string) => (valor.trim() ? valor.trim() : null);
  return {
    name: form.nome.trim(),
    category: form.categoria,
    email: limpavel(form.email),
    phone: limpavel(form.telefone),
    institution: limpavel(form.instituicao),
    role: limpavel(form.cargo),
  };
}

/**
 * Extrai o token de presença do conteúdo lido pela câmara.
 *
 * O formato é o que o `QrCredentialService` do backend grava no PNG:
 *   {"v":1,"type":"MANAGED_EVENT_PARTICIPANT","token":"<64 hex>"}
 *
 * Aceita-se também um token solto, para quem o cole à mão a partir de um
 * registo. Quem decide se serve é o servidor — responde 404 se o token não
 * for de um participante deste evento —, por isso aqui só se rejeita o que
 * seguramente não é um token: outros formatos de QR e texto qualquer.
 */
export function extrairTokenDoQr(raw: string): string | null {
  const texto = raw.trim();
  if (!texto) return null;

  try {
    const payload: unknown = JSON.parse(texto);
    if (
      typeof payload === "object" &&
      payload !== null &&
      (payload as { type?: unknown }).type === "MANAGED_EVENT_PARTICIPANT" &&
      typeof (payload as { token?: unknown }).token === "string" &&
      (payload as { token: string }).token.length > 0
    ) {
      return (payload as { token: string }).token;
    }
    // JSON válido mas de outro tipo de QR — não é uma credencial.
    return null;
  } catch {
    // O `qrToken` é gerado com randomBytes(32).toString("hex"): 64 hexadecimais.
    return /^[a-f0-9]{64}$/i.test(texto) ? texto : null;
  }
}
