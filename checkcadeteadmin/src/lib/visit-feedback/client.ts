import { apiClient } from "@/lib/http/client";
import type {
  AreaId,
  AvaliacaoVisita,
  ColaboracaoId,
  DuracaoId,
  ObjectivoId,
  PrazoId,
  Resposta,
  SetorId,
  UrgenciaId,
} from "@/lib/feedback-visitas";
import type {
  BulkFeedbackInviteResponse,
  FeedbackInviteListResponse,
  FeedbackInviteQuery,
  GeneratedFeedbackInvite,
  VisitFeedbackDetail,
  VisitFeedbackFilter,
  VisitFeedbackListResponse,
  VisitFeedbackQuery,
  VisitFeedbackSummary,
  VisitFeedbackSyncResult,
} from "./types";

function buildQuery(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

/* ==========================================================================
   LINKS DE AVALIAÇÃO
   ========================================================================== */

/**
 * Gera o link de avaliação de um participante externo.
 *
 * O backend não envia nada: devolve o `url` para ser partilhado pelo canal que
 * fizer sentido (email, WhatsApp, SMS…). Com `renovar`, um link pendente ou
 * expirado é substituído por um novo; sem ele, o servidor recusa com 409.
 */
export function generateFeedbackInvite(
  eventId: string,
  participantId: string,
  renovar = false,
): Promise<GeneratedFeedbackInvite> {
  return apiClient<GeneratedFeedbackInvite>(
    `/managed-events/${eventId}/participants/${participantId}/feedback-invite`,
    { method: "POST", body: { reenviar: renovar } },
  );
}

/**
 * Gera links para vários participantes de uma vez. Falhas individuais não
 * fazem falhar o pedido: vêm em `results[]` com `status: "failed"`.
 */
export function generateBulkFeedbackInvites(
  eventId: string,
  participantIds: string[],
  renovar = false,
): Promise<BulkFeedbackInviteResponse> {
  return apiClient<BulkFeedbackInviteResponse>(`/managed-events/${eventId}/feedback-invites/bulk`, {
    method: "POST",
    body: { participantIds, reenviar: renovar },
  });
}

/** Participantes externos do evento com o estado do respectivo link. */
export function fetchFeedbackInvites(
  eventId: string,
  query: FeedbackInviteQuery = {},
): Promise<FeedbackInviteListResponse> {
  return apiClient<FeedbackInviteListResponse>(
    `/managed-events/${eventId}/feedback-invites${buildQuery(query)}`,
  );
}

/* ==========================================================================
   AVALIAÇÕES
   ========================================================================== */

export function fetchVisitFeedbacks(
  query: VisitFeedbackQuery = {},
): Promise<VisitFeedbackListResponse> {
  return apiClient<VisitFeedbackListResponse>(`/visit-feedback${buildQuery(query)}`);
}

export function fetchVisitFeedback(id: string): Promise<VisitFeedbackDetail> {
  return apiClient<VisitFeedbackDetail>(`/visit-feedback/${id}`);
}

export function fetchVisitFeedbackSummary(
  filter: VisitFeedbackFilter = {},
): Promise<VisitFeedbackSummary> {
  return apiClient<VisitFeedbackSummary>(`/visit-feedback/summary${buildQuery(filter)}`);
}

/** CSV com todos os campos do formulário, gerado pelo servidor (separador ";"). */
export function exportVisitFeedbacksCsv(filter: VisitFeedbackFilter = {}): Promise<Blob> {
  return apiClient<Blob>(`/visit-feedback/export${buildQuery(filter)}`, { responseType: "blob" });
}

/** Só ADMIN. 409 se já houver uma sincronização a correr. */
export function syncVisitFeedbacks(): Promise<VisitFeedbackSyncResult> {
  return apiClient<VisitFeedbackSyncResult>("/visit-feedback/sync", { method: "POST" });
}

/** Só ADMIN. Irreversível: a avaliação já não volta a ser importada do 42Ping. */
export function deleteVisitFeedback(id: string): Promise<void> {
  return apiClient<void>(`/visit-feedback/${id}`, { method: "DELETE" });
}

/** Corre `operation` sobre os itens com no máximo `limite` pedidos em voo. */
async function mapConcorrente<T, R>(
  itens: T[],
  limite: number,
  operation: (item: T) => Promise<R>,
): Promise<R[]> {
  const resultados = new Array<R>(itens.length);
  let proximo = 0;

  const trabalhador = async () => {
    while (proximo < itens.length) {
      const indice = proximo;
      proximo += 1;
      resultados[indice] = await operation(itens[indice]);
    }
  };

  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return resultados;
}

/**
 * Traz todas as avaliações com todos os campos.
 *
 * A listagem não devolve os textos livres nem as notas detalhadas, e as
 * análises do painel (critério mais fraco, testemunhos, leads…) precisam
 * deles. Por isso percorre-se a lista para obter os ids e pede-se o detalhe de
 * cada um, com poucos pedidos em paralelo para não sobrecarregar o servidor.
 */
export async function fetchAllVisitFeedbackDetails(
  filter: VisitFeedbackFilter = {},
): Promise<VisitFeedbackDetail[]> {
  const perPage = 100;
  const first = await fetchVisitFeedbacks({ ...filter, page: 1, perPage });
  const ids = first.data.map((f) => f.id);

  const totalPages = first.pagination?.totalPages ?? 1;
  if (totalPages > 1) {
    const restantes = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetchVisitFeedbacks({ ...filter, page: i + 2, perPage }),
      ),
    );
    restantes.forEach((pagina) => ids.push(...pagina.data.map((f) => f.id)));
  }

  return mapConcorrente(ids, 6, fetchVisitFeedback);
}

/* ==========================================================================
   MAPEAMENTO PARA O MODELO DO PAINEL
   ========================================================================== */

/** Converte a avaliação do backend no modelo usado pelas análises do painel. */
export function paraAvaliacaoVisita(f: VisitFeedbackDetail): AvaliacaoVisita {
  return {
    id: f.id,
    eventoId: f.managedEventId ?? "",
    submetidoEm: f.submittedAt,

    nomeEmpresa: f.nomeEmpresa,
    setor: f.setor as SetorId,
    nomeRepresentante: f.nomeRepresentante,
    cargo: f.cargo,
    email: f.email,
    telefone: f.telefone,
    dataVisita: f.dataVisita,
    duracaoVisita: f.duracaoVisita as DuracaoId,
    numeroParticipantes: String(f.numeroParticipantes ?? ""),

    areasInteresse: (f.areasInteresse ?? []) as AreaId[],
    objectivosParceria: (f.objectivosParceria ?? []) as ObjectivoId[],
    perfilProcurado: f.perfilProcurado ?? "",
    nivelUrgencia: f.nivelUrgencia as UrgenciaId,

    notaInstalacoes: f.notaInstalacoes,
    notaEquipamentos: f.notaEquipamentos,
    notaAmbiente: f.notaAmbiente,
    notaMetodologia: f.notaMetodologia,
    notaOrganizacao: f.notaOrganizacao,
    conheciaMetodologia: f.conheciaMetodologia as Resposta,
    comentarioInfra: f.comentarioInfra ?? "",

    notaReceptividade: f.notaReceptividade,
    notaApresentacao: f.notaApresentacao,
    notaConhecimento: f.notaConhecimento,
    notaProfissionalismo: f.notaProfissionalismo,
    notaAutonomia: f.notaAutonomia,
    destaquePositivo: f.destaquePositivo ?? "",

    interessadoParceria: f.interessadoParceria as Resposta,
    tiposColaboracao: (f.tiposColaboracao ?? []) as ColaboracaoId[],
    prazoInicio: (f.prazoInicio ?? "") as PrazoId | "",
    numeroVagas: f.numeroVagas === null || f.numeroVagas === undefined ? "" : String(f.numeroVagas),
    aceitaSeguimento: f.aceitaSeguimento,
    observacoesParceria: f.observacoesParceria ?? "",

    notaGeral: f.notaGeral,
    recomendacaoNps: f.recomendacaoNps,
    pontosFortes: f.pontosFortes ?? "",
    sugestoesMelhoria: f.sugestoesMelhoria ?? "",
    autorizaDivulgacao: f.autorizaDivulgacao,
  };
}
