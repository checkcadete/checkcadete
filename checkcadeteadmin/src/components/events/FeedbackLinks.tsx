"use client";

// ---------------------------------------------------------------------------
// Links de avaliação do evento (42Ping) — visitas e qualquer outro evento gerido.
//
// O backend não envia nada: gera, através do 42Ping, um link pessoal para o
// participante externo avaliar o evento (numa visita, a visita), e devolve o URL. Daqui o link é
// copiado e partilhado pelo canal que fizer sentido — email, WhatsApp, SMS.
//
// O URL só vem na resposta da geração (a listagem não o devolve), por isso é
// mostrado logo a seguir, pronto a copiar. Para o voltar a ter, gera-se um
// novo — o anterior deixa de valer.
// ---------------------------------------------------------------------------

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { can } from "@/lib/auth/permissions";
import { ApiError } from "@/lib/http/errors";
import { useAuthStore } from "@/store/auth-store";
import {
  fetchFeedbackInvites,
  generateBulkFeedbackInvites,
  generateFeedbackInvite,
} from "@/lib/visit-feedback/client";
import {
  FEEDBACK_INVITE_STATUSES,
  type FeedbackInviteRow,
  type FeedbackInviteStatus,
  type Pagination,
} from "@/lib/visit-feedback/types";

const STATUS_LABEL: Record<FeedbackInviteStatus, string> = {
  NOT_SENT: "Sem link",
  PENDING: "A aguardar resposta",
  USED: "Respondido",
  EXPIRED: "Expirado",
};

const STATUS_VARIANT: Record<FeedbackInviteStatus, BadgeVariant> = {
  NOT_SENT: "secondary",
  PENDING: "warning",
  USED: "success",
  EXPIRED: "error",
};

const PER_PAGE = 20;

const formatarDataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : "—";

const mensagemDeErro = (erro: unknown, alternativa: string) => {
  if (erro instanceof ApiError) {
    const msg = erro.payload?.message;
    if (Array.isArray(msg)) return msg.join(" · ");
    return msg || erro.message;
  }
  return erro instanceof Error ? erro.message : alternativa;
};

/**
 * Copia para a área de transferência. O `navigator.clipboard` só existe em
 * contexto seguro (HTTPS ou localhost); fora disso usa-se o método antigo.
 */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Cai para o método antigo.
  }
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

/** Botão que copia e confirma durante uns segundos. */
function BotaoCopiar({
  texto,
  rotulo = "Copiar",
  variant = "outline",
}: {
  texto: string;
  rotulo?: string;
  variant?: "outline" | "brand" | "ghost";
}) {
  const [estado, setEstado] = useState<"idle" | "ok" | "erro">("idle");

  useEffect(() => {
    if (estado === "idle") return;
    const t = setTimeout(() => setEstado("idle"), 2000);
    return () => clearTimeout(t);
  }, [estado]);

  return (
    <Button
      variant={variant}
      size="sm"
      className="h-8 px-2"
      iconLeft={estado === "ok" ? "Check" : estado === "erro" ? "XCircle" : "Copy"}
      onClick={async () => setEstado((await copiarTexto(texto)) ? "ok" : "erro")}
    >
      {estado === "ok" ? "Copiado" : estado === "erro" ? "Falhou" : rotulo}
    </Button>
  );
}

interface LinkGerado {
  participantId: string;
  nome: string;
  email: string;
  url: string;
  expiresAt: string;
}

interface FalhaDeGeracao {
  participantId: string;
  nome: string;
  motivo: string;
}

const mensagemParaPartilhar = (link: LinkGerado, nomeDoEvento: string) =>
  `Olá ${link.nome},\n\nObrigado pela sua participação em ${nomeDoEvento}, na 42 Luanda. ` +
  `Gostaríamos muito de saber a sua opinião — a avaliação leva poucos minutos:\n\n${link.url}\n\n` +
  `O link é pessoal e válido até ${formatarDataHora(link.expiresAt)}.`;

export interface FeedbackLinksProps {
  eventId: string;
  nomeDoEvento: string;
}

export function FeedbackLinks({ eventId, nomeDoEvento }: FeedbackLinksProps) {
  // Gerar links exige MANAGED_EVENTS:MANAGE na API; com VIEW só se consulta.
  const podeGerir = useAuthStore((s) => can(s.user, "MANAGED_EVENTS", "MANAGE"));
  const [rows, setRows] = useState<FeedbackInviteRow[]>([]);
  // Nomes de todos os convidados já vistos, para o resultado em massa quando a
  // selecção atravessa várias páginas.
  const nomesConhecidos = useRef(new Map<string, string>());
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [pesquisa, setPesquisa] = useState("");
  const [pesquisaAplicada, setPesquisaAplicada] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<FeedbackInviteStatus | "all">("all");
  const [contagens, setContagens] = useState<Record<FeedbackInviteStatus, number> | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [aGerar, setAGerar] = useState<string | "bulk" | null>(null);
  const [gerados, setGerados] = useState<LinkGerado[]>([]);
  const [falhas, setFalhas] = useState<FalhaDeGeracao[]>([]);
  const [resultadoAberto, setResultadoAberto] = useState(false);

  // Pesquisa com um pequeno atraso para não disparar um pedido por tecla.
  useEffect(() => {
    const t = setTimeout(() => {
      setPesquisaAplicada(pesquisa.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [pesquisa]);

  const carregar = useCallback(async () => {
    setIsLoading(true);
    setErro(null);
    try {
      const [lista, ...porEstado] = await Promise.all([
        fetchFeedbackInvites(eventId, {
          page,
          perPage: PER_PAGE,
          search: pesquisaAplicada || undefined,
          status: filtroEstado === "all" ? undefined : filtroEstado,
        }),
        // Uma página de 1 por estado chega para ter o total de cada um.
        ...FEEDBACK_INVITE_STATUSES.map((status) =>
          fetchFeedbackInvites(eventId, { page: 1, perPage: 1, status }),
        ),
      ]);
      setRows(lista.data);
      lista.data.forEach((r) => nomesConhecidos.current.set(r.participantId, r.participantName));
      setPagination(lista.pagination);
      setContagens(
        Object.fromEntries(
          FEEDBACK_INVITE_STATUSES.map((status, i) => [status, porEstado[i].pagination.total]),
        ) as Record<FeedbackInviteStatus, number>,
      );
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível carregar os links de avaliação."));
    } finally {
      setIsLoading(false);
    }
  }, [eventId, page, pesquisaAplicada, filtroEstado]);

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) void carregar();
    });
    return () => {
      cancelado = true;
    };
  }, [carregar]);

  // Mudar de evento limpa a selecção e os links da sessão anterior.
  useEffect(() => {
    void Promise.resolve().then(() => {
      setSeleccionados(new Set());
      setGerados([]);
      setFalhas([]);
      setPage(1);
    });
  }, [eventId]);

  const podeGerar = (r: FeedbackInviteRow) => podeGerir && r.status !== "USED" && !!r.email;

  const alternar = (id: string) =>
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const elegiveisNaPagina = rows.filter(podeGerar);
  const todosSeleccionados =
    elegiveisNaPagina.length > 0 &&
    elegiveisNaPagina.every((r) => seleccionados.has(r.participantId));

  const alternarTodos = () =>
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (todosSeleccionados) elegiveisNaPagina.forEach((r) => next.delete(r.participantId));
      else elegiveisNaPagina.forEach((r) => next.add(r.participantId));
      return next;
    });

  const gerarUm = async (r: FeedbackInviteRow) => {
    if (aGerar) return;
    setAGerar(r.participantId);
    try {
      const invite = await generateFeedbackInvite(
        eventId,
        r.participantId,
        r.status !== "NOT_SENT",
      );
      setGerados([
        {
          participantId: r.participantId,
          nome: r.participantName,
          email: invite.email,
          url: invite.url,
          expiresAt: invite.expiresAt,
        },
      ]);
      setFalhas([]);
    } catch (e) {
      setGerados([]);
      setFalhas([
        {
          participantId: r.participantId,
          nome: r.participantName,
          motivo: mensagemDeErro(e, "Não foi possível gerar o link."),
        },
      ]);
    } finally {
      setAGerar(null);
      setResultadoAberto(true);
      void carregar();
    }
  };

  const gerarSeleccionados = async () => {
    if (aGerar || seleccionados.size === 0) return;
    setAGerar("bulk");
    const nomes = nomesConhecidos.current;
    try {
      // `reenviar` em massa: quem já tem link pendente ou expirado recebe um novo.
      const resposta = await generateBulkFeedbackInvites(eventId, [...seleccionados], true);
      setGerados(
        resposta.results
          .filter((r) => r.status === "created" && r.invite)
          .map((r) => ({
            participantId: r.participantId,
            nome: nomes.get(r.participantId) ?? r.invite!.email,
            email: r.invite!.email,
            url: r.invite!.url,
            expiresAt: r.invite!.expiresAt,
          })),
      );
      setFalhas(
        resposta.results
          .filter((r) => r.status !== "created")
          .map((r) => ({
            participantId: r.participantId,
            nome: nomes.get(r.participantId) ?? r.participantId,
            motivo: r.message ?? (r.status === "skipped" ? "Ignorado." : "Falhou."),
          })),
      );
      setSeleccionados(new Set());
    } catch (e) {
      setGerados([]);
      setFalhas([
        {
          participantId: "",
          nome: "Pedido",
          motivo: mensagemDeErro(e, "Não foi possível gerar os links."),
        },
      ]);
    } finally {
      setAGerar(null);
      setResultadoAberto(true);
      void carregar();
    }
  };

  const todosOsLinks = gerados.map((g) => `${g.nome} — ${g.url}`).join("\n");

  return (
    <div className="space-y-6">
      <Card
        elevation="md"
        radius="lg"
        cutCorner
        className="border-border/60 bg-surface/90 shadow-sm"
      >
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Icon name="Link2" size="md" className="text-module-on-surface" />
                LINKS DE AVALIAÇÃO DO EVENTO
              </CardTitle>
              <CardDescription>
                Gere o link pessoal do 42Ping para cada convidado externo e partilhe-o por email,
                WhatsApp ou outro meio. Só aparecem os participantes externos; sem email não é
                possível gerar o link.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {gerados.length > 0 && !resultadoAberto && (
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="Link2"
                  onClick={() => setResultadoAberto(true)}
                >
                  Ver últimos links ({gerados.length})
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                iconLeft={isLoading ? "Loader" : "RefreshCw"}
                onClick={() => void carregar()}
                disabled={isLoading}
              >
                Actualizar
              </Button>
              <Button
                variant="brand"
                size="sm"
                iconLeft={aGerar === "bulk" ? "Loader" : "Link2"}
                onClick={() => void gerarSeleccionados()}
                disabled={seleccionados.size === 0 || aGerar !== null}
                className={aGerar === "bulk" ? "animate-pulse" : ""}
              >
                {aGerar === "bulk"
                  ? "A gerar…"
                  : `Gerar links seleccionados (${seleccionados.size})`}
              </Button>
            </div>
          </div>

          {/* Contagens por estado — servem também de filtro rápido */}
          <div className="flex flex-wrap gap-2.5">
            {FEEDBACK_INVITE_STATUSES.map((status) => (
              <button
                key={status}
                onClick={() => {
                  setFiltroEstado((atual) => (atual === status ? "all" : status));
                  setPage(1);
                }}
                className={`rounded-xl border px-3.5 py-2 text-left transition-all duration-200 ${
                  filtroEstado === status
                    ? "border-module-accent bg-module-accent/15 ring-module-accent/40 scale-[1.02] shadow-xs ring-1"
                    : "border-border/60 bg-secondary/15 hover:border-module-accent/50 hover:bg-secondary/30"
                }`}
              >
                <span className="text-text-muted block text-[10px] font-black tracking-wider uppercase">
                  {STATUS_LABEL[status]}
                </span>
                <span className="text-text-primary mt-0.5 block text-lg font-black">
                  {contagens ? contagens[status] : "—"}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
              <Input
                iconLeft="Search"
                placeholder="Pesquisar por nome ou email…"
                value={pesquisa}
                onChange={(e) => setPesquisa(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-56">
              <Select
                value={filtroEstado}
                onChange={(v) => {
                  setFiltroEstado(v as FeedbackInviteStatus | "all");
                  setPage(1);
                }}
                options={[
                  { value: "all", label: "Todos os estados" },
                  ...FEEDBACK_INVITE_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
                ]}
                variant="underlined"
              />
            </div>
          </div>

          {erro && (
            <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
              <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-text-primary text-sm">{erro}</p>
            </div>
          )}
        </CardHeader>

        <CardContent className="border-border/50 overflow-x-auto border-t p-0">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-secondary/30 text-text-secondary border-border/60 border-b text-xs font-black tracking-wider uppercase">
              <tr>
                <th className="w-10 px-5 py-3.5">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    checked={todosSeleccionados}
                    onChange={alternarTodos}
                    disabled={elegiveisNaPagina.length === 0}
                  />
                </th>
                <th className="px-4 py-3">Convidado</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Gerado em</th>
                <th className="px-4 py-3">Válido até</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-border/50 divide-y">
              {isLoading && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-text-muted px-4 py-8 text-center text-sm">
                    A carregar…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-text-muted px-4 py-8 text-center text-sm">
                    {pesquisaAplicada || filtroEstado !== "all"
                      ? "Nenhum convidado corresponde aos filtros."
                      : "Este evento não tem participantes externos."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const elegivel = podeGerar(r);
                  const aGerarEste = aGerar === r.participantId;
                  return (
                    <tr key={r.participantId} className="text-text-secondary">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${r.participantName}`}
                          checked={seleccionados.has(r.participantId)}
                          onChange={() => alternar(r.participantId)}
                          disabled={!elegivel}
                        />
                      </td>
                      <td className="text-text-primary px-4 py-3 font-bold">
                        {r.participantName}
                        <span className="text-text-muted block text-xs font-normal">
                          {r.email || "Sem email — adicione-o para gerar o link"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_VARIANT[r.status]} size="sm">
                          {STATUS_LABEL[r.status]}
                        </Badge>
                        {r.usedAt && (
                          <span className="text-text-muted mt-1 block text-[11px]">
                            em {formatarDataHora(r.usedAt)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">{formatarDataHora(r.sentAt)}</td>
                      <td className="px-4 py-3 text-xs">{formatarDataHora(r.expiresAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {r.status === "USED" ? (
                          <span className="text-text-muted text-xs">Avaliação recebida</span>
                        ) : (
                          <Button
                            variant={r.status === "NOT_SENT" ? "brand" : "outline"}
                            size="sm"
                            className={`h-8 px-2 ${aGerarEste ? "animate-pulse" : ""}`}
                            iconLeft={aGerarEste ? "Loader" : "Link2"}
                            onClick={() => void gerarUm(r)}
                            disabled={!elegivel || aGerar !== null}
                            title={
                              r.status === "NOT_SENT"
                                ? undefined
                                : "Gera um link novo; o anterior deixa de ser válido."
                            }
                          >
                            {r.status === "NOT_SENT" ? "Gerar link" : "Gerar novo link"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>

        {pagination && pagination.totalPages > 1 && (
          <div className="border-border/50 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <span className="text-text-muted text-xs">
              Página {pagination.page} de {pagination.totalPages} · {pagination.total} convidado(s)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                iconLeft="ChevronLeft"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPreviousPage || isLoading}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                iconRight="ChevronRight"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNextPage || isLoading}
              >
                Seguinte
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        isOpen={resultadoAberto}
        onClose={() => setResultadoAberto(false)}
        title={gerados.length > 0 ? "LINKS DE AVALIAÇÃO GERADOS" : "NÃO FOI POSSÍVEL GERAR"}
        description={
          gerados.length > 0
            ? "Copie o link ou a mensagem pronta e envie-a ao convidado pelo meio que preferir. O link só é mostrado agora — para o voltar a ter, gere um novo."
            : undefined
        }
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {gerados.length > 1 && (
              <BotaoCopiar texto={todosOsLinks} rotulo="Copiar todos os links" variant="brand" />
            )}
            <Button variant="outline" size="sm" onClick={() => setResultadoAberto(false)}>
              Fechar
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {gerados.map((g) => (
            <div key={g.participantId} className="border-border/60 space-y-2 border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-text-primary text-sm font-black">{g.nome}</p>
                <p className="text-text-muted min-w-0 text-xs [overflow-wrap:anywhere]">
                  {g.email} · válido até {formatarDataHora(g.expiresAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={g.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="border-border/60 bg-secondary/20 text-text-primary min-w-0 flex-1 border px-2 py-1.5 font-mono text-xs"
                  aria-label={`Link de avaliação de ${g.nome}`}
                />
                <BotaoCopiar texto={g.url} rotulo="Copiar link" variant="brand" />
              </div>
              <div className="flex flex-wrap gap-2">
                <BotaoCopiar
                  texto={mensagemParaPartilhar(g, nomeDoEvento)}
                  rotulo="Copiar mensagem pronta"
                  variant="ghost"
                />
              </div>
            </div>
          ))}

          {falhas.length > 0 && (
            <div className="space-y-2 rounded-md border border-red-500/30 bg-red-500/10 p-3">
              <p className="text-text-primary text-xs font-black tracking-wider uppercase">
                {falhas.length} sem link
              </p>
              <ul className="space-y-1">
                {falhas.map((f) => (
                  <li key={`${f.participantId}-${f.nome}`} className="text-text-primary text-sm">
                    <span className="font-bold">{f.nome}:</span>{" "}
                    <span className="text-text-secondary">{f.motivo}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
