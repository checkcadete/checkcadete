"use client";

// ---------------------------------------------------------------------------
// Gestão do feedback dos convidados, dentro da gestão de eventos.
//
// O mesmo componente serve dois âmbitos: as avaliações de um evento
// escolhido e a visão de todos os eventos. O que muda é apenas o conjunto
// que entra em `avaliacoes` e a existência do filtro por evento — as
// análises, as recomendações e os relatórios são os mesmos, para que um
// número lido no resumo de um evento signifique exactamente o mesmo no
// resumo geral.
// ---------------------------------------------------------------------------

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart as RechartsBarChart,
  Bar as RechartsBar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, BadgeVariant } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Grid, Col } from "@/components/layout/Grid";
import {
  AREA_LABELS,
  COLABORACAO_LABELS,
  CRITERIOS_CAMPUS,
  CRITERIOS_EQUIPA,
  CRITERIO_LABELS,
  DURACAO_LABELS,
  OBJECTIVO_LABELS,
  PRAZO_LABELS,
  RESPOSTA_LABELS,
  SETOR_LABELS,
  URGENCIA_LABELS,
  analisarFeedback,
  classeNps,
  formatarData,
  mediaDaAvaliacao,
  recomendacoes,
  type AvaliacaoVisita,
  type CriterioId,
  type Resposta,
  type SetorId,
} from "@/lib/feedback-visitas";
import { EventosAvaliadosTable } from "@/components/events/EventosAvaliadosTable";
import { exportarFeedbackCsv, exportarRelatorioFeedbackPdf } from "@/lib/reports/feedback-report";

export interface EventoResumo {
  id: string;
  nome: string;
  /** AAAA-MM-DD ou ISO; mostrado na tabela de eventos. */
  data?: string;
}

export interface FeedbackVisitasProps {
  avaliacoes: AvaliacaoVisita[];
  /** Eventos disponíveis — alimenta o filtro e os nomes nas tabelas. */
  eventos: EventoResumo[];
  /** "evento" esconde o filtro por evento; "geral" mostra-o. */
  escopo: "evento" | "geral";
  /** Nome do evento em foco, usado no cabeçalho dos relatórios. */
  nomeDoAmbito: string;
  /**
   * Remove a avaliação no servidor. Sem ela, o botão não aparece — é uma
   * operação irreversível e exige VISIT_FEEDBACK:MANAGE.
   */
  onRemover?: (avaliacao: AvaliacaoVisita) => Promise<void>;
  /**
   * Só no âmbito "geral": o separador Avaliações mostra a tabela de eventos e
   * clicar num deles chama isto, para abrir a vista própria desse evento.
   * `""` identifica as avaliações sem evento associado.
   */
  onAbrirEvento?: (eventoId: string) => void;
}

/* ========================================================================== */
/* Peças pequenas                                                             */
/* ========================================================================== */

const StatCard = ({
  label,
  value,
  hint,
  icon,
  classes,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: string;
  classes: string;
}) => (
  <Card
    elevation="sm"
    radius="lg"
    className="border-border/60 hover:border-module-accent/40 h-full transition-all duration-200"
  >
    <CardContent className="flex h-full items-start gap-3 p-4 sm:p-4.5 xl:gap-3.5 xl:p-5">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs xl:h-11 xl:w-11 ${classes}`}
      >
        <Icon name={icon} size="md" />
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="text-text-muted truncate text-[10px] font-black tracking-wider uppercase xl:text-[11px]"
          title={label}
        >
          {label}
        </p>
        <p className="text-text-primary mt-1 text-xl font-black tracking-tight xl:text-2xl">
          {value}
        </p>
        {hint && (
          <p className="text-text-secondary mt-1 truncate text-xs" title={hint}>
            {hint}
          </p>
        )}
      </div>
    </CardContent>
  </Card>
);

/** Paleta estrita de 3 cores para avaliação: Bom (#14E8C4), Médio (#F59E0B), Ruim (#EF4444). */
export const RATING_COLORS = {
  bom: "#14E8C4",
  medio: "#F59E0B",
  ruim: "#EF4444",
} as const;

export type RatingLevel = "bom" | "medio" | "ruim";

export const getNotaRating = (
  nota: number,
): { level: RatingLevel; label: "Bom" | "Médio" | "Ruim"; color: string } => {
  if (nota >= 4.0) return { level: "bom", label: "Bom", color: RATING_COLORS.bom };
  if (nota >= 3.0) return { level: "medio", label: "Médio", color: RATING_COLORS.medio };
  return { level: "ruim", label: "Ruim", color: RATING_COLORS.ruim };
};

/** Tooltip dinâmico e interativo para gráficos Recharts */
const ChartTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: {
      name?: string;
      value?: number;
      display?: string;
      percent?: number | string;
      hint?: string;
      ratingTag?: "Bom" | "Médio" | "Ruim";
      color?: string;
    };
  }>;
}) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    const data = item.payload || {};
    const name = data.name || item.name || "";
    const value = data.display ?? String(item.value ?? 0);
    const color = data.color || RATING_COLORS.bom;
    const percent = data.percent !== undefined ? ` (${data.percent}%)` : "";
    const ratingTag = data.ratingTag;

    return (
      <div className="rounded-xl border border-white/10 bg-[#1B0B3F]/95 p-3 text-white shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
          <p className="text-xs font-black tracking-wider text-white/90 uppercase">{name}</p>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-base font-black" style={{ color }}>
            {value}
            {percent}
          </span>
          {ratingTag && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-black tracking-wider uppercase"
              style={{
                backgroundColor: `${color}25`,
                color,
              }}
            >
              {ratingTag}
            </span>
          )}
        </div>
        {data.hint && (
          <p className="mt-1 max-w-[200px] text-[11px] leading-tight text-[#E2D9F3]/80">
            {data.hint}
          </p>
        )}
      </div>
    );
  }
  return null;
};

const NpsInteractiveChart = ({
  nps,
}: {
  nps: {
    score: number;
    respostas: number;
    promotores: number;
    passivos: number;
    detractores: number;
  };
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const total = Math.max(1, nps.respostas);
  const data = useMemo(
    () => [
      {
        name: "Promotores (9-10)",
        value: nps.promotores,
        display: `${nps.promotores} respostas`,
        percent: Math.round((nps.promotores / total) * 100),
        ratingTag: "Bom" as const,
        color: RATING_COLORS.bom,
        hint: "Altamente recomendam uma visita ao campus",
      },
      {
        name: "Passivos (7-8)",
        value: nps.passivos,
        display: `${nps.passivos} respostas`,
        percent: Math.round((nps.passivos / total) * 100),
        ratingTag: "Médio" as const,
        color: RATING_COLORS.medio,
        hint: "Satisfeitos mas neutros",
      },
      {
        name: "Detractores (0-6)",
        value: nps.detractores,
        display: `${nps.detractores} respostas`,
        percent: Math.round((nps.detractores / total) * 100),
        ratingTag: "Ruim" as const,
        color: RATING_COLORS.ruim,
        hint: "Experiência aquém do esperado",
      },
    ],
    [nps, total],
  );

  const scoreColor =
    nps.score >= 50 ? RATING_COLORS.bom : nps.score >= 0 ? RATING_COLORS.medio : RATING_COLORS.ruim;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={4}
                stroke="#1B0B3F"
                strokeWidth={2}
                onMouseEnter={(_, idx) => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`nps-cell-${index}`}
                    fill={entry.color}
                    opacity={activeIndex === null || activeIndex === index ? 1 : 0.4}
                    className="cursor-pointer transition-opacity duration-200"
                  />
                ))}
              </Pie>
              <RechartsTooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black tracking-tight" style={{ color: scoreColor }}>
              {nps.respostas > 0 ? (nps.score > 0 ? `+${nps.score}` : nps.score) : "—"}
            </span>
            <span className="text-text-muted text-[10px] font-black uppercase">NPS Score</span>
          </div>
        </div>

        <div className="flex w-full flex-1 flex-col justify-center space-y-2.5">
          {data.map((item, idx) => (
            <div
              key={item.name}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`cursor-pointer rounded-lg border p-2.5 transition-all duration-200 ${
                activeIndex === idx
                  ? "bg-secondary/80 scale-[1.02] border-white/30"
                  : "border-border/40 bg-surface hover:border-border"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-text-primary font-bold">{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-text-primary font-black">{item.value}</span>
                  <span className="text-text-muted text-[11px]">({item.percent}%)</span>
                </div>
              </div>
              <div className="bg-secondary mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const ParceriaInteractiveChart = ({
  parceria,
  total,
}: {
  parceria: {
    interessados: number;
    talvez: number;
    semInteresse: number;
    aguardamSeguimento: number;
    autorizamDivulgacao: number;
  };
  total: number;
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const totalVal = Math.max(1, total);
  const data = useMemo(
    () => [
      {
        name: "Interessados",
        value: parceria.interessados,
        display: `${parceria.interessados} respostas`,
        percent: Math.round((parceria.interessados / totalVal) * 100),
        ratingTag: "Bom" as const,
        color: RATING_COLORS.bom,
        hint: "Interesse firme em parceria",
      },
      {
        name: "Em ponderação",
        value: parceria.talvez,
        display: `${parceria.talvez} respostas`,
        percent: Math.round((parceria.talvez / totalVal) * 100),
        ratingTag: "Médio" as const,
        color: RATING_COLORS.medio,
        hint: "A ponderar formato ou timing",
      },
      {
        name: "Sem interesse",
        value: parceria.semInteresse,
        display: `${parceria.semInteresse} respostas`,
        percent: Math.round((parceria.semInteresse / totalVal) * 100),
        ratingTag: "Ruim" as const,
        color: RATING_COLORS.ruim,
        hint: "Sem planos de colaboração",
      },
    ],
    [parceria, totalVal],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={4}
                stroke="#1B0B3F"
                strokeWidth={2}
                onMouseEnter={(_, idx) => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`parc-cell-${index}`}
                    fill={entry.color}
                    opacity={activeIndex === null || activeIndex === index ? 1 : 0.4}
                    className="cursor-pointer transition-opacity duration-200"
                  />
                ))}
              </Pie>
              <RechartsTooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span
              className="text-2xl font-black tracking-tight"
              style={{ color: RATING_COLORS.bom }}
            >
              {total > 0 ? `${Math.round((parceria.interessados / totalVal) * 100)}%` : "—"}
            </span>
            <span className="text-text-muted text-[10px] font-black uppercase">Interesse</span>
          </div>
        </div>

        <div className="flex w-full flex-1 flex-col justify-center space-y-2.5">
          {data.map((item, idx) => (
            <div
              key={item.name}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`cursor-pointer rounded-lg border p-2.5 transition-all duration-200 ${
                activeIndex === idx
                  ? "bg-secondary/80 scale-[1.02] border-white/30"
                  : "border-border/40 bg-surface hover:border-border"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-text-primary font-bold">{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-text-primary font-black">{item.value}</span>
                  <span className="text-text-muted text-[11px]">({item.percent}%)</span>
                </div>
              </div>
              <div className="bg-secondary mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border-border/50 grid grid-cols-2 gap-3 border-t pt-3">
        <div className="border-border/40 bg-surface/80 rounded-lg border p-2.5">
          <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">
            Aceitam seguimento
          </p>
          <p className="text-text-primary text-lg font-black">{parceria.aguardamSeguimento}</p>
        </div>
        <div className="border-border/40 bg-surface/80 rounded-lg border p-2.5">
          <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">
            Autorizam divulgação
          </p>
          <p className="text-text-primary text-lg font-black">{parceria.autorizamDivulgacao}</p>
        </div>
      </div>
    </div>
  );
};

const CriteriosInteractiveChart = ({
  criterioIds,
  porCriterio,
}: {
  criterioIds: readonly CriterioId[];
  porCriterio: { id: CriterioId; label: string; media: number }[];
}) => {
  const chartData = useMemo(() => {
    return criterioIds.map((id) => {
      const entrada = porCriterio.find((c) => c.id === id);
      const valor = entrada?.media ?? 0;
      const rating = getNotaRating(valor);
      const info = CRITERIO_LABELS[id];
      return {
        id,
        name: info.label,
        shortLabel: info.label.length > 22 ? `${info.label.slice(0, 20)}…` : info.label,
        media: Number(valor.toFixed(1)),
        display: valor > 0 ? `${valor.toFixed(1)} / 5.0` : "—",
        ratingTag: rating.label,
        color: rating.color,
        hint: info.hint,
      };
    });
  }, [criterioIds, porCriterio]);

  return (
    <div className="h-[210px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RechartsBarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#3E1C7E" opacity={0.15} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 5]}
            ticks={[0, 1, 2, 3, 4, 5]}
            tick={{ fontSize: 10, fill: "#8e7fb2" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={130}
            tick={{ fontSize: 11, fill: "currentColor", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <RechartsTooltip content={<ChartTooltip />} />
          <RechartsBar dataKey="media" radius={[0, 6, 6, 0]} barSize={16}>
            {chartData.map((entry) => (
              <Cell key={`crit-bar-${entry.id}`} fill={entry.color} />
            ))}
          </RechartsBar>
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  );
};

const MetodologiaInteractiveChart = ({
  conheciam,
}: {
  conheciam: { sim: number; nao: number; talvez: number };
}) => {
  const total = Math.max(1, conheciam.sim + conheciam.nao + conheciam.talvez);
  const data = useMemo(
    () => [
      {
        name: "Sim",
        value: conheciam.sim,
        display: `${conheciam.sim} respostas`,
        percent: Math.round((conheciam.sim / total) * 100),
        ratingTag: "Bom" as const,
        color: RATING_COLORS.bom,
        hint: "Já conheciam a metodologia peer-to-peer",
      },
      {
        name: "Talvez",
        value: conheciam.talvez,
        display: `${conheciam.talvez} respostas`,
        percent: Math.round((conheciam.talvez / total) * 100),
        ratingTag: "Médio" as const,
        color: RATING_COLORS.medio,
        hint: "Tinham conhecimento superficial",
      },
      {
        name: "Não",
        value: conheciam.nao,
        display: `${conheciam.nao} respostas`,
        percent: Math.round((conheciam.nao / total) * 100),
        ratingTag: "Ruim" as const,
        color: RATING_COLORS.ruim,
        hint: "Primeiro contacto com o modelo de ensino",
      },
    ],
    [conheciam, total],
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart
            layout="vertical"
            data={data}
            margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#3E1C7E"
              opacity={0.15}
              horizontal={false}
            />
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: "#8e7fb2" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={70}
              tick={{ fontSize: 12, fill: "currentColor", fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
            />
            <RechartsTooltip content={<ChartTooltip />} />
            <RechartsBar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
              {data.map((entry) => (
                <Cell key={`metod-${entry.name}`} fill={entry.color} />
              ))}
            </RechartsBar>
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {data.map((item) => (
          <div
            key={item.name}
            className="border-border/50 bg-surface/80 hover:border-border rounded-xl border p-3.5 text-center transition-all"
          >
            <p className="text-2xl font-black" style={{ color: item.color }}>
              {item.value}
            </p>
            <p className="text-text-muted mt-1 text-[11px] font-black tracking-wider uppercase">
              {item.name} ({item.percent}%)
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

const HorizontalListChart = ({
  items,
  maxItems = 6,
}: {
  items: { id: string; label: string; total: number }[];
  maxItems?: number;
}) => {
  const chartData = useMemo(() => {
    const list = items.slice(0, maxItems);
    const maxVal = Math.max(1, list[0]?.total ?? 1);
    return list.map((item) => ({
      name: item.label,
      shortLabel: item.label.length > 22 ? `${item.label.slice(0, 20)}…` : item.label,
      value: item.total,
      display: `${item.total} respostas`,
      percent: Math.round((item.total / maxVal) * 100),
      color: RATING_COLORS.bom,
    }));
  }, [items, maxItems]);

  if (chartData.length === 0) {
    return <p className="text-text-muted text-xs">Sem respostas.</p>;
  }

  return (
    <div style={{ height: Math.max(130, chartData.length * 30) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RechartsBarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 2, right: 30, left: 10, bottom: 2 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#3E1C7E" opacity={0.15} horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 9, fill: "#8e7fb2" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={120}
            tick={{ fontSize: 10, fill: "currentColor", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <RechartsTooltip content={<ChartTooltip />} />
          <RechartsBar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            barSize={14}
            fill={RATING_COLORS.bom}
          />
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  );
};

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="border-border/60 bg-secondary/30 text-text-secondary rounded-md border px-2.5 py-0.5 text-[11px] font-medium">
    {children}
  </span>
);

/**
 * Estrelas da classificação, com o número ao lado para quem não as conta.
 *
 * As preenchidas levam `fill`: só a cor do traço deixava-as quase iguais às
 * vazias, e a diferença entre um 3 e um 5 lia-se pior do que devia.
 */
const Estrelas = ({ nota }: { nota: number }) => (
  <span className="flex items-center gap-0.5" title={`${nota} em 5`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Icon
        key={n}
        name="Star"
        size="xs"
        className={n <= nota ? "text-amber-400" : "text-text-muted/30"}
        fill={n <= nota ? "currentColor" : "none"}
      />
    ))}
    <span className="text-text-secondary ml-1 text-xs font-bold">{nota > 0 ? nota : "—"}</span>
  </span>
);

const INTERESSE_VARIANT: Record<Exclude<Resposta, "">, BadgeVariant> = {
  sim: "success",
  talvez: "warning",
  nao: "error",
};

const rotuloResposta = (r: Resposta) => (r === "" ? "—" : RESPOSTA_LABELS[r]);

const PRIORIDADE_VARIANT: Record<"alta" | "media" | "info", BadgeVariant> = {
  alta: "error",
  media: "warning",
  info: "info",
};

const PRIORIDADE_LABEL: Record<"alta" | "media" | "info", string> = {
  alta: "Prioridade alta",
  media: "Média",
  info: "Informativo",
};

/** Score agregado: verde a partir de 50, âmbar entre 0 e 50, vermelho abaixo. */
const npsScoreVariant = (score: number): BadgeVariant =>
  score >= 50 ? "success" : score >= 0 ? "warning" : "error";

/** Nota individual de 0 a 10, pela classificação NPS de quem a deu. */
const npsNotaVariant = (nota: number): BadgeVariant => {
  const classe = classeNps(nota);
  if (classe === "promotor") return "success";
  if (classe === "passivo") return "warning";
  if (classe === "detractor") return "error";
  return "secondary";
};

/* ========================================================================== */
/* Componente                                                                 */
/* ========================================================================== */

type SubTab = "resumo" | "avaliacoes" | "oportunidades" | "relatorio";

const SUB_TABS: { id: SubTab; label: string; icon: string }[] = [
  { id: "resumo", label: "Resumo", icon: "PieChart" },
  { id: "avaliacoes", label: "Avaliações", icon: "MessageSquare" },
  { id: "oportunidades", label: "Oportunidades", icon: "Handshake" },
  { id: "relatorio", label: "Relatório", icon: "FileText" },
];

export function FeedbackVisitas({
  avaliacoes,
  eventos,
  escopo,
  nomeDoAmbito,
  onRemover,
  onAbrirEvento,
}: FeedbackVisitasProps) {
  const [subTab, setSubTab] = useState<SubTab>("resumo");
  const [pesquisa, setPesquisa] = useState("");
  const [filtroInteresse, setFiltroInteresse] = useState("all");
  const [filtroSetor, setFiltroSetor] = useState("all");
  const [detalhe, setDetalhe] = useState<AvaliacaoVisita | null>(null);
  const [aExportar, setAExportar] = useState(false);
  const [confirmarRemocao, setConfirmarRemocao] = useState(false);
  const [aRemover, setARemover] = useState(false);
  const [erroRemocao, setErroRemocao] = useState<string | null>(null);

  const fecharDetalhe = () => {
    setDetalhe(null);
    setConfirmarRemocao(false);
    setErroRemocao(null);
  };

  const removerDetalhe = async () => {
    if (!detalhe || !onRemover) return;
    setARemover(true);
    setErroRemocao(null);
    try {
      await onRemover(detalhe);
      fecharDetalhe();
    } catch (erro) {
      setErroRemocao(
        erro instanceof Error ? erro.message : "Não foi possível remover a avaliação.",
      );
    } finally {
      setARemover(false);
    }
  };

  const nomeDoEvento = useMemo(() => {
    const mapa = new Map(eventos.map((e) => [e.id, e.nome]));
    return (id: string) => mapa.get(id) ?? "—";
  }, [eventos]);

  const filtradas = useMemo(() => {
    const termo = pesquisa.trim().toLowerCase();
    return avaliacoes.filter((a) => {
      if (filtroInteresse !== "all" && a.interessadoParceria !== filtroInteresse) return false;
      if (filtroSetor !== "all" && a.setor !== filtroSetor) return false;
      if (!termo) return true;
      return (
        a.nomeEmpresa.toLowerCase().includes(termo) ||
        a.nomeRepresentante.toLowerCase().includes(termo) ||
        a.email.toLowerCase().includes(termo)
      );
    });
  }, [avaliacoes, pesquisa, filtroInteresse, filtroSetor]);

  const analise = useMemo(() => analisarFeedback(filtradas), [filtradas]);
  const accoes = useMemo(() => recomendacoes(analise), [analise]);

  const setoresPresentes = useMemo(() => {
    const ids = [...new Set(avaliacoes.map((a) => a.setor).filter((s): s is SetorId => s !== ""))];
    return ids.sort((a, b) => (SETOR_LABELS[a] ?? a).localeCompare(SETOR_LABELS[b] ?? b));
  }, [avaliacoes]);

  const temFiltro =
    pesquisa.trim().length > 0 || filtroInteresse !== "all" || filtroSetor !== "all";

  const limparFiltros = () => {
    setPesquisa("");
    setFiltroInteresse("all");
    setFiltroSetor("all");
  };

  const sufixoFicheiro = escopo === "evento" ? "evento" : "geral";

  const exportarPdf = async () => {
    setAExportar(true);
    try {
      await exportarRelatorioFeedbackPdf(filtradas, {
        ambito: temFiltro ? `${nomeDoAmbito} (filtrado)` : nomeDoAmbito,
        nomeDoEvento,
        ficheiro: `relatorio-feedback-${sufixoFicheiro}.pdf`,
      });
    } finally {
      setAExportar(false);
    }
  };

  const exportarCsv = () =>
    exportarFeedbackCsv(filtradas, nomeDoEvento, `feedback-convidados-${sufixoFicheiro}.csv`);

  const vazio = filtradas.length === 0;

  return (
    <div className="space-y-6">
      {/* --- Filtros ---------------------------------------------------- */}
      <Card elevation="sm" radius="lg" className="border-border/60 bg-surface/90 shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <Input
              iconLeft="Search"
              placeholder="Procurar por organização, representante ou e-mail…"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
            />
          </div>
          <div className="w-full lg:w-44">
            <Select
              value={filtroInteresse}
              onChange={setFiltroInteresse}
              options={[
                { value: "all", label: "Todo o interesse" },
                { value: "sim", label: "Interessados" },
                { value: "talvez", label: "Em ponderação" },
                { value: "nao", label: "Sem interesse" },
              ]}
              variant="underlined"
            />
          </div>
          <div className="w-full lg:w-48">
            <Select
              value={filtroSetor}
              onChange={setFiltroSetor}
              options={[
                { value: "all", label: "Todos os sectores" },
                ...setoresPresentes.map((s) => ({ value: s, label: SETOR_LABELS[s] ?? s })),
              ]}
              variant="underlined"
            />
          </div>
          {temFiltro && (
            <Button variant="ghost" size="sm" iconLeft="X" onClick={limparFiltros}>
              Limpar
            </Button>
          )}
        </CardContent>
      </Card>

      {/* --- Números de topo -------------------------------------------- */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: "Avaliações",
            value: String(analise.total),
            hint: temFiltro ? `de ${avaliacoes.length} recebidas` : "submetidas pelos convidados",
            icon: "MessageSquare",
            classes: "bg-[#14E8C4]/15 text-[#14E8C4] ring-1 ring-[#14E8C4]/30",
          },
          {
            label: "Média global",
            value: analise.total > 0 ? `${analise.mediaGlobal.toFixed(1)}/5` : "—",
            hint: `Campus ${analise.mediaCampus.toFixed(1)} · Equipa ${analise.mediaEquipa.toFixed(1)}`,
            icon: "Star",
            classes:
              analise.total === 0
                ? "bg-secondary text-text-muted ring-1 ring-border"
                : analise.mediaGlobal >= 4.0
                  ? "bg-[#14E8C4]/15 text-[#14E8C4] ring-1 ring-[#14E8C4]/30"
                  : analise.mediaGlobal >= 3.0
                    ? "bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-[#F59E0B]/30"
                    : "bg-[#EF4444]/15 text-[#EF4444] ring-1 ring-[#EF4444]/30",
          },
          {
            label: "NPS",
            value: analise.nps.respostas > 0 ? String(analise.nps.score) : "—",
            hint: `${analise.nps.promotores} promotores · ${analise.nps.detractores} detractores`,
            icon: "TrendingUp",
            classes:
              analise.nps.respostas === 0
                ? "bg-secondary text-text-muted ring-1 ring-border"
                : analise.nps.score >= 50
                  ? "bg-[#14E8C4]/15 text-[#14E8C4] ring-1 ring-[#14E8C4]/30"
                  : analise.nps.score >= 0
                    ? "bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-[#F59E0B]/30"
                    : "bg-[#EF4444]/15 text-[#EF4444] ring-1 ring-[#EF4444]/30",
          },
          {
            label: "Interesse em parceria",
            value: analise.total > 0 ? `${analise.parceria.taxaInteresse}%` : "—",
            hint: `${analise.parceria.interessados} confirmados · ${analise.parceria.talvez} a ponderar`,
            icon: "Handshake",
            classes:
              analise.total === 0
                ? "bg-secondary text-text-muted ring-1 ring-border"
                : analise.parceria.taxaInteresse >= 60
                  ? "bg-[#14E8C4]/15 text-[#14E8C4] ring-1 ring-[#14E8C4]/30"
                  : analise.parceria.taxaInteresse >= 30
                    ? "bg-[#F59E0B]/15 text-[#F59E0B] ring-1 ring-[#F59E0B]/30"
                    : "bg-[#EF4444]/15 text-[#EF4444] ring-1 ring-[#EF4444]/30",
          },
          {
            label: "Vagas potenciais",
            value: String(analise.parceria.vagasPotenciais),
            hint: "declaradas por quem mostrou interesse",
            icon: "Briefcase",
            classes: "bg-[#5B21C4]/15 text-[#5B21C4] dark:text-[#A9A4FF] ring-1 ring-[#5B21C4]/30",
          },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            className={`min-w-0 ${idx === 4 ? "sm:col-span-2 lg:col-span-1" : ""}`}
          >
            <StatCard {...stat} />
          </div>
        ))}
      </div>

      {/* --- Navegação interna ------------------------------------------ */}
      <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
        {SUB_TABS.map((tab) => {
          const count =
            tab.id === "avaliacoes"
              ? filtradas.length
              : tab.id === "oportunidades"
                ? analise.leadsQuentes.length + analise.porContactar.length + analise.emRisco.length
                : null;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black tracking-wider uppercase transition-colors ${
                subTab === tab.id
                  ? "text-brand-on-surface dark:text-module-accent border-module-accent border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Icon name={tab.icon} size="xs" />
              {tab.label}
              {count !== null && (
                <span
                  className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                    subTab === tab.id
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

      {vazio ? (
        <Card elevation="md" radius="lg" cutCorner>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Icon name="Inbox" size="xl" className="text-text-muted" />
            <p className="text-text-primary text-sm font-black">
              {temFiltro ? "Nenhuma avaliação corresponde aos filtros" : "Ainda sem avaliações"}
            </p>
            <p className="text-text-secondary max-w-[28rem] text-xs leading-relaxed">
              {temFiltro
                ? "Alargue os critérios de pesquisa para voltar a ver resultados."
                : "As avaliações aparecem aqui assim que os convidados submeterem o formulário de visita."}
            </p>
            {temFiltro && (
              <Button variant="outline" size="sm" iconLeft="X" onClick={limparFiltros}>
                Limpar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* ============================================================ */}
          {/* RESUMO                                                        */}
          {/* ============================================================ */}
          {subTab === "resumo" && (
            <div className="space-y-6">
              <Grid cols={12} gap="lg">
                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-2">
                        <span>RECOMENDAÇÃO (NPS)</span>
                        <Badge variant={npsScoreVariant(analise.nps.score)} size="sm">
                          {analise.nps.score}
                        </Badge>
                      </CardTitle>
                      <CardDescription>
                        &quot;Recomendaria uma visita à 42 Luanda?&quot;, de 0 a 10. Promotores
                        (9-10) menos detractores (0-6), em percentagem das {analise.nps.respostas}{" "}
                        respostas.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-4">
                      <NpsInteractiveChart nps={analise.nps} />
                    </CardContent>
                  </Card>
                </Col>

                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>INTENÇÃO DE PARCERIA</CardTitle>
                      <CardDescription>
                        O que os convidados responderam sobre colaborar com a escola, e quanto disso
                        já tem prazo associado.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-4">
                      <ParceriaInteractiveChart parceria={analise.parceria} total={analise.total} />
                    </CardContent>
                  </Card>
                </Col>
              </Grid>

              {/* Classificações por critério */}
              <Grid cols={12} gap="lg">
                {(
                  [
                    ["O CAMPUS", CRITERIOS_CAMPUS, analise.mediaCampus],
                    ["EQUIPA E ESTUDANTES", CRITERIOS_EQUIPA, analise.mediaEquipa],
                  ] as const
                ).map(([titulo, criterios, mediaBloco]) => {
                  const rating = getNotaRating(mediaBloco);
                  return (
                    <Col key={titulo} span={12} lgSpan={6}>
                      <Card elevation="md" radius="lg" cutCorner className="h-full">
                        <CardHeader>
                          <CardTitle className="flex items-center justify-between gap-2">
                            <span>{titulo}</span>
                            <Badge
                              variant={
                                rating.level === "bom"
                                  ? "success"
                                  : rating.level === "medio"
                                    ? "warning"
                                    : "error"
                              }
                              size="sm"
                            >
                              {mediaBloco.toFixed(1)}/5 · {rating.label}
                            </Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="border-border/50 border-t pt-4">
                          <CriteriosInteractiveChart
                            criterioIds={criterios}
                            porCriterio={analise.porCriterio}
                          />
                        </CardContent>
                      </Card>
                    </Col>
                  );
                })}
              </Grid>

              {/* Procura do mercado */}
              <Grid cols={12} gap="lg">
                {(
                  [
                    ["ÁREAS DE TI PROCURADAS", analise.areas],
                    ["OBJECTIVOS DA APROXIMAÇÃO", analise.objectivos],
                    ["FORMATOS DE COLABORAÇÃO", analise.colaboracao],
                  ] as const
                ).map(([titulo, entradas]) => (
                  <Col key={titulo} span={12} lgSpan={4}>
                    <Card elevation="md" radius="lg" cutCorner className="h-full">
                      <CardHeader>
                        <CardTitle>{titulo}</CardTitle>
                      </CardHeader>
                      <CardContent className="border-border/50 border-t pt-4">
                        <HorizontalListChart items={entradas} />
                      </CardContent>
                    </Card>
                  </Col>
                ))}
              </Grid>

              {/* Contexto dos convidados */}
              <Grid cols={12} gap="lg">
                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>SECTOR DOS CONVIDADOS</CardTitle>
                      <CardDescription>
                        De onde vêm as organizações que visitaram o campus.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-4">
                      <HorizontalListChart items={analise.porSetor} />
                    </CardContent>
                  </Card>
                </Col>

                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>PRAZO E URGÊNCIA</CardTitle>
                      <CardDescription>
                        Quando é que as organizações querem começar — o que separa uma intenção de
                        um plano.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 space-y-4 border-t pt-4">
                      <div className="space-y-2">
                        <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                          Prazo de arranque
                        </p>
                        <HorizontalListChart items={analise.porPrazo} />
                      </div>
                      <div className="border-border/50 space-y-2 border-t pt-3">
                        <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                          Nível de urgência
                        </p>
                        <HorizontalListChart items={analise.porUrgencia} />
                      </div>
                    </CardContent>
                  </Card>
                </Col>
              </Grid>

              {/* Metodologia conhecida */}
              <Card elevation="md" radius="lg" cutCorner>
                <CardHeader>
                  <CardTitle>CONHECIAM A METODOLOGIA PEER-TO-PEER?</CardTitle>
                  <CardDescription>
                    Antes da visita. Quanto maior o &quot;não&quot;, mais cedo o modelo tem de ser
                    explicado no percurso.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-border/50 border-t pt-4">
                  <MetodologiaInteractiveChart conheciam={analise.conheciamMetodologia} />
                </CardContent>
              </Card>
            </div>
          )}

          {/* ============================================================ */}
          {/* AVALIAÇÕES                                                    */}
          {/* ============================================================ */}
          {subTab === "avaliacoes" && escopo === "geral" && onAbrirEvento && (
            <EventosAvaliadosTable avaliacoes={filtradas} onAbrirEvento={onAbrirEvento} />
          )}

          {subTab === "avaliacoes" && !(escopo === "geral" && onAbrirEvento) && (
            <Card elevation="md" radius="lg" cutCorner>
              <CardHeader>
                <CardTitle>AVALIAÇÕES RECEBIDAS ({filtradas.length})</CardTitle>
                <CardDescription>
                  Uma linha por submissão do formulário público. Abrir mostra as respostas todas,
                  etapa a etapa.
                </CardDescription>
              </CardHeader>
              <CardContent className="border-border/50 border-t pt-4">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-secondary/20 text-text-secondary text-xs font-black tracking-wider uppercase">
                      <tr>
                        <th className="px-4 py-3">Organização</th>
                        {escopo === "geral" && <th className="px-4 py-3">Evento</th>}
                        <th className="px-4 py-3">Representante</th>
                        <th className="px-4 py-3">Visita</th>
                        <th className="px-4 py-3">Média</th>
                        <th className="px-4 py-3">NPS</th>
                        <th className="px-4 py-3">Parceria</th>
                        <th className="px-4 py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border/50 divide-y">
                      {[...filtradas]
                        .sort(
                          (a, b) =>
                            new Date(b.submetidoEm).getTime() - new Date(a.submetidoEm).getTime(),
                        )
                        .map((a) => (
                          <tr key={a.id} className="text-text-secondary">
                            <td className="text-text-primary px-4 py-3 font-bold">
                              {a.nomeEmpresa}
                              <span className="text-text-muted block text-xs font-normal">
                                {a.setor ? SETOR_LABELS[a.setor] : "—"}
                              </span>
                            </td>
                            {escopo === "geral" && (
                              <td className="px-4 py-3 text-xs">{nomeDoEvento(a.eventoId)}</td>
                            )}
                            <td className="px-4 py-3">
                              {a.nomeRepresentante}
                              <span className="text-text-muted block text-xs">{a.cargo}</span>
                            </td>
                            <td className="px-4 py-3 text-xs">{formatarData(a.dataVisita)}</td>
                            <td className="px-4 py-3">
                              <Estrelas nota={Math.round(mediaDaAvaliacao(a))} />
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={npsNotaVariant(a.recomendacaoNps)} size="sm">
                                {a.recomendacaoNps >= 0 ? a.recomendacaoNps : "—"}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              {a.interessadoParceria === "" ? (
                                <span className="text-text-muted text-xs">—</span>
                              ) : (
                                <Badge variant={INTERESSE_VARIANT[a.interessadoParceria]} size="sm">
                                  {rotuloResposta(a.interessadoParceria)}
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                iconLeft="Eye"
                                onClick={() => setDetalhe(a)}
                              >
                                Ver
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ============================================================ */}
          {/* OPORTUNIDADES                                                 */}
          {/* ============================================================ */}
          {subTab === "oportunidades" && (
            <div className="space-y-6">
              <Card elevation="md" radius="lg" cutCorner className="border-module-accent/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon name="Flame" size="md" className="text-module-on-surface" />
                    CONTACTAR PRIMEIRO ({analise.leadsQuentes.length})
                  </CardTitle>
                  <CardDescription>
                    Interesse firme em parceria com arranque até 3 meses ou necessidade activa. É
                    aqui que o retorno da visita se perde se ninguém ligar.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-border/50 border-t pt-4">
                  {analise.leadsQuentes.length === 0 ? (
                    <p className="text-text-muted text-xs">
                      Nenhuma organização combina interesse firme com prazo curto.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {analise.leadsQuentes.map((l) => (
                        <div
                          key={l.id}
                          className="border-border/50 flex flex-col gap-3 border p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-text-primary text-sm font-black">{l.nomeEmpresa}</p>
                            <p className="text-text-secondary mt-0.5 text-xs">
                              {l.nomeRepresentante} · {l.cargo}
                            </p>
                            <p className="text-text-muted mt-1 text-xs [overflow-wrap:anywhere]">
                              {l.email} · {l.telefone}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {l.prazoInicio && <Chip>{PRAZO_LABELS[l.prazoInicio]}</Chip>}
                              {l.nivelUrgencia && <Chip>{URGENCIA_LABELS[l.nivelUrgencia]}</Chip>}
                              {l.numeroVagas && <Chip>{l.numeroVagas} vaga(s)</Chip>}
                              {l.tiposColaboracao.map((t) => (
                                <Chip key={t}>{COLABORACAO_LABELS[t]}</Chip>
                              ))}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Badge variant={npsNotaVariant(l.recomendacaoNps)} size="sm">
                              NPS {l.recomendacaoNps >= 0 ? l.recomendacaoNps : "—"}
                            </Badge>
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft="Eye"
                              onClick={() => setDetalhe(l)}
                            >
                              Ver
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Grid cols={12} gap="lg">
                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>
                        SEGUIMENTO POR CONVERTER ({analise.porContactar.length})
                      </CardTitle>
                      <CardDescription>
                        Aceitaram ser contactados mas ainda não confirmaram interesse — as conversas
                        mais baratas de ter.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 space-y-2 border-t pt-4">
                      {analise.porContactar.length === 0 ? (
                        <p className="text-text-muted text-xs">Nada pendente.</p>
                      ) : (
                        analise.porContactar.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setDetalhe(p)}
                            className="border-border/50 hover:border-module-accent/50 flex w-full items-center justify-between gap-3 border p-3 text-left transition-colors"
                          >
                            <span className="min-w-0">
                              <span className="text-text-primary block text-xs font-black">
                                {p.nomeEmpresa}
                              </span>
                              <span className="text-text-muted block truncate text-xs">
                                {p.email}
                              </span>
                            </span>
                            <Badge
                              variant={
                                p.interessadoParceria === ""
                                  ? "secondary"
                                  : INTERESSE_VARIANT[p.interessadoParceria]
                              }
                              size="sm"
                              className="shrink-0"
                            >
                              {rotuloResposta(p.interessadoParceria)}
                            </Badge>
                          </button>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </Col>

                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>AVALIAÇÕES EM RISCO ({analise.emRisco.length})</CardTitle>
                      <CardDescription>
                        Detractores ou nota global até 2. Merecem uma resposta directa antes que a
                        opinião circule.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 space-y-2 border-t pt-4">
                      {analise.emRisco.length === 0 ? (
                        <p className="text-text-muted text-xs">
                          Nenhuma avaliação negativa no período.
                        </p>
                      ) : (
                        analise.emRisco.map((r) => (
                          <button
                            key={r.id}
                            onClick={() => setDetalhe(r)}
                            className="border-border/50 hover:border-module-accent/50 w-full border p-3 text-left transition-colors"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-text-primary min-w-0 text-xs font-black">
                                {r.nomeEmpresa}
                              </span>
                              <Badge variant="error" size="sm" className="shrink-0">
                                NPS {r.recomendacaoNps >= 0 ? r.recomendacaoNps : "—"}
                              </Badge>
                            </span>
                            {(r.sugestoesMelhoria || r.comentarioInfra) && (
                              <span className="text-text-secondary mt-1 block text-xs leading-relaxed">
                                {r.sugestoesMelhoria || r.comentarioInfra}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </Col>
              </Grid>

              <Card elevation="md" radius="lg" cutCorner>
                <CardHeader>
                  <CardTitle>TESTEMUNHOS AUTORIZADOS ({analise.testemunhos.length})</CardTitle>
                  <CardDescription>
                    Avaliações positivas cujo autor autorizou o uso público — material pronto para a
                    página de parcerias.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-border/50 border-t pt-4">
                  {analise.testemunhos.length === 0 ? (
                    <p className="text-text-muted text-xs">
                      Ainda sem testemunhos autorizados neste conjunto.
                    </p>
                  ) : (
                    <Grid cols={2} gap="md">
                      {analise.testemunhos.map((t) => (
                        <div key={t.id} className="border-border/50 border p-4">
                          <Icon name="Quote" size="sm" className="text-module-accent" />
                          <p className="text-text-secondary mt-2 text-xs leading-relaxed italic">
                            {t.pontosFortes}
                          </p>
                          <p className="text-text-primary mt-3 text-xs font-black">
                            {t.nomeRepresentante}
                          </p>
                          <p className="text-text-muted text-xs">
                            {t.cargo}, {t.nomeEmpresa}
                          </p>
                        </div>
                      ))}
                    </Grid>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ============================================================ */}
          {/* RELATÓRIO                                                     */}
          {/* ============================================================ */}
          {subTab === "relatorio" && (
            <div className="space-y-6">
              <Card elevation="md" radius="lg" cutCorner className="border-module-accent/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon name="FileDown" size="md" className="text-module-on-surface" />
                    RELATÓRIO DE APOIO À DECISÃO
                  </CardTitle>
                  <CardDescription>
                    Leitura executiva, acções recomendadas, classificações por critério, procura do
                    mercado, pipeline de parceria e o detalhe de cada avaliação — sobre{" "}
                    {filtradas.length} avaliação(ões)
                    {temFiltro ? " (o filtro em cima também se aplica ao relatório)" : ""}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-border/50 flex flex-wrap gap-3 border-t pt-4">
                  <Button
                    variant="brand"
                    size="sm"
                    iconLeft={aExportar ? "Loader" : "FileDown"}
                    onClick={exportarPdf}
                    disabled={aExportar}
                    className={aExportar ? "animate-pulse" : ""}
                  >
                    Exportar Relatório (PDF)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft="FileSpreadsheet"
                    onClick={exportarCsv}
                  >
                    Exportar Respostas (Excel/CSV)
                  </Button>
                </CardContent>
              </Card>

              <Card elevation="md" radius="lg" cutCorner>
                <CardHeader>
                  <CardTitle>ACÇÕES RECOMENDADAS</CardTitle>
                  <CardDescription>
                    Cada recomendação vem de um limiar explícito sobre os dados filtrados — é a
                    mesma lista que sai no PDF.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-border/50 space-y-3 border-t pt-4">
                  {accoes.length === 0 ? (
                    <p className="text-text-muted text-xs">
                      Sem recomendações para este conjunto de avaliações.
                    </p>
                  ) : (
                    accoes.map((accao) => (
                      <div key={accao.titulo} className="border-border/50 border p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={PRIORIDADE_VARIANT[accao.prioridade]} size="sm">
                            {PRIORIDADE_LABEL[accao.prioridade]}
                          </Badge>
                          <p className="text-text-primary text-sm font-black">{accao.titulo}</p>
                        </div>
                        <p className="text-text-secondary mt-2 text-xs leading-relaxed">
                          {accao.detalhe}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Grid cols={12} gap="lg">
                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>SUGESTÕES DE MELHORIA ({analise.sugestoes.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="border-border/50 space-y-3 border-t pt-4">
                      {analise.sugestoes.length === 0 ? (
                        <p className="text-text-muted text-xs">Sem sugestões deixadas.</p>
                      ) : (
                        analise.sugestoes.map((s, i) => (
                          <div
                            key={`${s.empresa}-${i}`}
                            className="border-border/50 border-l-2 pl-3"
                          >
                            <p className="text-text-secondary text-xs leading-relaxed">{s.texto}</p>
                            <p className="text-text-muted mt-1 text-[11px] font-black">
                              {s.empresa}
                            </p>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </Col>
                <Col span={12} lgSpan={6}>
                  <Card elevation="md" radius="lg" cutCorner className="h-full">
                    <CardHeader>
                      <CardTitle>PONTOS FORTES ({analise.pontosFortes.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="border-border/50 space-y-3 border-t pt-4">
                      {analise.pontosFortes.length === 0 ? (
                        <p className="text-text-muted text-xs">Sem pontos fortes apontados.</p>
                      ) : (
                        analise.pontosFortes.map((p, i) => (
                          <div
                            key={`${p.empresa}-${i}`}
                            className="border-border/50 border-l-2 pl-3"
                          >
                            <p className="text-text-secondary text-xs leading-relaxed">{p.texto}</p>
                            <p className="text-text-muted mt-1 text-[11px] font-black">
                              {p.empresa}
                            </p>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </Col>
              </Grid>
            </div>
          )}
        </>
      )}

      {/* --- Detalhe de uma avaliação ----------------------------------- */}
      <Modal
        isOpen={detalhe !== null}
        onClose={fecharDetalhe}
        title={detalhe ? detalhe.nomeEmpresa : ""}
        description={
          detalhe
            ? `Avaliação submetida em ${new Date(detalhe.submetidoEm).toLocaleString("pt-PT")} · visita de ${formatarData(detalhe.dataVisita)}`
            : ""
        }
        footer={
          onRemover ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {erroRemocao && <span className="text-xs text-red-500">{erroRemocao}</span>}
              {confirmarRemocao ? (
                <>
                  <span className="text-text-secondary text-xs">
                    Remover de vez? Não volta a ser importada do 42Ping.
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmarRemocao(false)}
                    disabled={aRemover}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    iconLeft={aRemover ? "Loader" : "Trash2"}
                    onClick={() => void removerDetalhe()}
                    disabled={aRemover}
                  >
                    Confirmar remoção
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="Trash2"
                  onClick={() => setConfirmarRemocao(true)}
                >
                  Remover avaliação
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {detalhe && <DetalheAvaliacao avaliacao={detalhe} nomeDoEvento={nomeDoEvento} />}
      </Modal>
    </div>
  );
}

/* ========================================================================== */
/* Detalhe — as seis etapas do formulário, pela ordem em que foram respondidas */
/* ========================================================================== */

const Campo = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <p className="text-text-muted text-[10px] font-black tracking-wider uppercase">{label}</p>
    <div className="text-text-secondary mt-0.5 text-sm [overflow-wrap:anywhere]">
      {children || "—"}
    </div>
  </div>
);

const Seccao = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="border-border/50 border-t pt-4">
    <h3 className="text-text-primary mb-3 text-xs font-black tracking-wider uppercase">{titulo}</h3>
    {children}
  </section>
);

function DetalheAvaliacao({
  avaliacao: a,
  nomeDoEvento,
}: {
  avaliacao: AvaliacaoVisita;
  nomeDoEvento: (id: string) => string;
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Evento">{nomeDoEvento(a.eventoId)}</Campo>
        <Campo label="Sector">{a.setor ? SETOR_LABELS[a.setor] : ""}</Campo>
        <Campo label="Representante">
          {a.nomeRepresentante}
          {a.cargo ? ` · ${a.cargo}` : ""}
        </Campo>
        <Campo label="Contacto">
          {a.email}
          {a.telefone ? ` · ${a.telefone}` : ""}
        </Campo>
        <Campo label="Duração da visita">
          {a.duracaoVisita ? DURACAO_LABELS[a.duracaoVisita] : ""}
        </Campo>
        <Campo label="Nº de participantes">{a.numeroParticipantes}</Campo>
      </div>

      <Seccao titulo="Competências e objectivos">
        <div className="space-y-3">
          <Campo label="Áreas de interesse">
            <div className="mt-1 flex flex-wrap gap-1.5">
              {a.areasInteresse.length === 0 ? (
                <span className="text-text-muted">—</span>
              ) : (
                a.areasInteresse.map((id) => <Chip key={id}>{AREA_LABELS[id]}</Chip>)
              )}
            </div>
          </Campo>
          <Campo label="Objectivos da parceria">
            <div className="mt-1 flex flex-wrap gap-1.5">
              {a.objectivosParceria.length === 0 ? (
                <span className="text-text-muted">—</span>
              ) : (
                a.objectivosParceria.map((id) => <Chip key={id}>{OBJECTIVO_LABELS[id]}</Chip>)
              )}
            </div>
          </Campo>
          <Campo label="Perfil procurado">{a.perfilProcurado}</Campo>
          <Campo label="Nível de urgência">
            {a.nivelUrgencia ? URGENCIA_LABELS[a.nivelUrgencia] : ""}
          </Campo>
        </div>
      </Seccao>

      <Seccao titulo="O campus">
        <div className="space-y-2">
          {CRITERIOS_CAMPUS.map((id) => (
            <div key={id} className="flex items-center justify-between gap-3">
              <span className="text-text-secondary text-xs">{CRITERIO_LABELS[id].label}</span>
              <Estrelas nota={a[id]} />
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-3">
          <Campo label="Já conhecia a metodologia peer-to-peer?">
            {rotuloResposta(a.conheciaMetodologia)}
          </Campo>
          {a.comentarioInfra && <Campo label="Comentário">{a.comentarioInfra}</Campo>}
        </div>
      </Seccao>

      <Seccao titulo="Equipa e estudantes">
        <div className="space-y-2">
          {CRITERIOS_EQUIPA.map((id) => (
            <div key={id} className="flex items-center justify-between gap-3">
              <span className="text-text-secondary text-xs">{CRITERIO_LABELS[id].label}</span>
              <Estrelas nota={a[id]} />
            </div>
          ))}
        </div>
        {a.destaquePositivo && (
          <div className="mt-3">
            <Campo label="Destaque positivo">{a.destaquePositivo}</Campo>
          </div>
        )}
      </Seccao>

      <Seccao titulo="Interesse em parceria">
        <div className="space-y-3">
          <Campo label="Interessado numa parceria?">
            {a.interessadoParceria === "" ? (
              "—"
            ) : (
              <Badge variant={INTERESSE_VARIANT[a.interessadoParceria]} size="sm">
                {rotuloResposta(a.interessadoParceria)}
              </Badge>
            )}
          </Campo>
          <Campo label="Formatos de colaboração">
            <div className="mt-1 flex flex-wrap gap-1.5">
              {a.tiposColaboracao.length === 0 ? (
                <span className="text-text-muted">—</span>
              ) : (
                a.tiposColaboracao.map((id) => <Chip key={id}>{COLABORACAO_LABELS[id]}</Chip>)
              )}
            </div>
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Prazo de arranque">
              {a.prazoInicio ? PRAZO_LABELS[a.prazoInicio] : ""}
            </Campo>
            <Campo label="Nº de vagas">{a.numeroVagas}</Campo>
          </div>
          <Campo label="Aceita ser contactado">{a.aceitaSeguimento ? "Sim" : "Não"}</Campo>
          {a.observacoesParceria && <Campo label="Observações">{a.observacoesParceria}</Campo>}
        </div>
      </Seccao>

      <Seccao titulo="Avaliação final">
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Nota global">
              <Estrelas nota={a.notaGeral} />
            </Campo>
            <Campo label="Recomendação (0-10)">
              {a.recomendacaoNps >= 0 ? (
                <Badge variant={npsNotaVariant(a.recomendacaoNps)} size="sm">
                  {a.recomendacaoNps}
                </Badge>
              ) : (
                "—"
              )}
            </Campo>
          </div>
          {a.pontosFortes && <Campo label="Pontos fortes">{a.pontosFortes}</Campo>}
          {a.sugestoesMelhoria && <Campo label="Sugestões">{a.sugestoesMelhoria}</Campo>}
          <Campo label="Autoriza divulgação pública">{a.autorizaDivulgacao ? "Sim" : "Não"}</Campo>
        </div>
      </Seccao>
    </div>
  );
}
