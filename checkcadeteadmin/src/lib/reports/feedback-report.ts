// ---------------------------------------------------------------------------
// Relatório de feedback dos convidados — o documento que se leva a uma
// reunião de direcção.
//
// A ordem das secções segue a ordem das perguntas que a direcção faz: como
// correu, quem recomenda, o que fazer a seguir, e só depois os números que
// sustentam a resposta.
// ---------------------------------------------------------------------------

import {
  AREA_LABELS,
  COLABORACAO_LABELS,
  DURACAO_LABELS,
  OBJECTIVO_LABELS,
  PRAZO_LABELS,
  RESPOSTA_LABELS,
  SETOR_LABELS,
  URGENCIA_LABELS,
  analisarFeedback,
  formatarData,
  mediaDaAvaliacao,
  recomendacoes,
  type AnaliseFeedback,
  type AvaliacaoVisita,
  type Resposta,
} from "@/lib/feedback-visitas";
import {
  PDF_TABLE_WIDTH,
  downloadBlob,
  drawPdfBars,
  drawPdfBulletList,
  drawPdfHeader,
  drawPdfParagraph,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
  drawPdfTable,
  ensureSpace,
  loadPdfBrand,
  savePdf,
} from "@/lib/reports/pdf-kit";

const rotuloResposta = (r: Resposta) => (r === "" ? "—" : RESPOSTA_LABELS[r]);

const listaRotulos = <T extends string>(ids: T[], labels: Record<T, string>) =>
  ids.length === 0 ? "—" : ids.map((id) => labels[id]).join("; ");

/* ==========================================================================
   CSV — uma linha por avaliação, com todas as respostas do formulário
   ========================================================================== */

const CSV_HEADERS = [
  "ID",
  "Evento",
  "Submetido em",
  "Organização",
  "Sector",
  "Representante",
  "Cargo",
  "Email",
  "Telefone",
  "Data da visita",
  "Duração",
  "Nº participantes",
  "Áreas de interesse",
  "Objectivos",
  "Perfil procurado",
  "Urgência",
  "Instalações",
  "Equipamentos",
  "Ambiente",
  "Metodologia",
  "Organização da visita",
  "Conhecia metodologia",
  "Comentário infraestrutura",
  "Receptividade",
  "Apresentação",
  "Conhecimento",
  "Profissionalismo",
  "Autonomia",
  "Destaque positivo",
  "Interesse em parceria",
  "Tipos de colaboração",
  "Prazo",
  "Vagas",
  "Aceita seguimento",
  "Observações da parceria",
  "Nota global",
  "NPS",
  "Média das classificações",
  "Pontos fortes",
  "Sugestões de melhoria",
  "Autoriza divulgação",
];

const escaparCsv = (valor: string) =>
  /[",\n;]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;

export function linhasCsvFeedback(
  avaliacoes: AvaliacaoVisita[],
  nomeDoEvento: (eventoId: string) => string,
): string[][] {
  return avaliacoes.map((a) => [
    a.id,
    nomeDoEvento(a.eventoId),
    new Date(a.submetidoEm).toLocaleString("pt-PT"),
    a.nomeEmpresa,
    a.setor ? SETOR_LABELS[a.setor] : "—",
    a.nomeRepresentante,
    a.cargo,
    a.email,
    a.telefone,
    formatarData(a.dataVisita),
    a.duracaoVisita ? DURACAO_LABELS[a.duracaoVisita] : "—",
    a.numeroParticipantes,
    listaRotulos(a.areasInteresse, AREA_LABELS),
    listaRotulos(a.objectivosParceria, OBJECTIVO_LABELS),
    a.perfilProcurado,
    a.nivelUrgencia ? URGENCIA_LABELS[a.nivelUrgencia] : "—",
    String(a.notaInstalacoes),
    String(a.notaEquipamentos),
    String(a.notaAmbiente),
    String(a.notaMetodologia),
    String(a.notaOrganizacao),
    rotuloResposta(a.conheciaMetodologia),
    a.comentarioInfra,
    String(a.notaReceptividade),
    String(a.notaApresentacao),
    String(a.notaConhecimento),
    String(a.notaProfissionalismo),
    String(a.notaAutonomia),
    a.destaquePositivo,
    rotuloResposta(a.interessadoParceria),
    listaRotulos(a.tiposColaboracao, COLABORACAO_LABELS),
    a.prazoInicio ? PRAZO_LABELS[a.prazoInicio] : "—",
    a.numeroVagas || "—",
    a.aceitaSeguimento ? "Sim" : "Não",
    a.observacoesParceria,
    String(a.notaGeral),
    a.recomendacaoNps >= 0 ? String(a.recomendacaoNps) : "—",
    mediaDaAvaliacao(a).toFixed(2).replace(".", ","),
    a.pontosFortes,
    a.sugestoesMelhoria,
    a.autorizaDivulgacao ? "Sim" : "Não",
  ]);
}

export function exportarFeedbackCsv(
  avaliacoes: AvaliacaoVisita[],
  nomeDoEvento: (eventoId: string) => string,
  ficheiro: string,
) {
  const linhas = linhasCsvFeedback(avaliacoes, nomeDoEvento);
  const csv = [CSV_HEADERS, ...linhas]
    .map((linha) => linha.map((celula) => escaparCsv(celula ?? "")).join(";"))
    .join("\r\n");
  // ";" e vírgula decimal, como os restantes CSV (lib/reports/csv.ts), para o Excel em português.
  // O BOM faz o Excel abrir os acentos correctamente em vez de os partir.
  downloadBlob(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" }), ficheiro);
}

/* ==========================================================================
   PDF — relatório de apoio à decisão
   ========================================================================== */

export interface ContextoRelatorio {
  /** Subtítulo do cabeçalho: nome do evento, ou o âmbito global. */
  ambito: string;
  nomeDoEvento: (eventoId: string) => string;
  ficheiro: string;
}

export async function exportarRelatorioFeedbackPdf(
  avaliacoes: AvaliacaoVisita[],
  contexto: ContextoRelatorio,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const brand = await loadPdfBrand();
  const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });

  const analise: AnaliseFeedback = analisarFeedback(avaliacoes);
  const accoes = recomendacoes(analise);
  const redrawHeader = () => drawPdfHeader(pdf, brand, "Feedback dos Convidados", contexto.ambito);

  let y = redrawHeader();

  /* --- Números de topo ------------------------------------------------- */
  y = drawPdfStatBoxes(pdf, y, [
    { label: "AVALIAÇÕES", value: String(analise.total) },
    { label: "MÉDIA GLOBAL", value: `${analise.mediaGlobal.toFixed(1)}/5` },
    { label: "NPS", value: String(analise.nps.score) },
    { label: "INTERESSE EM PARCERIA", value: `${analise.parceria.taxaInteresse}%` },
    { label: "VAGAS POTENCIAIS", value: String(analise.parceria.vagasPotenciais) },
  ]);

  if (analise.total === 0) {
    drawPdfBulletList(pdf, y, "", ["Ainda não há avaliações submetidas para este âmbito."]);
    savePdf(pdf, brand, contexto.ficheiro);
    return;
  }

  /* --- Leitura executiva ----------------------------------------------- */
  y = drawPdfSectionTitle(pdf, y, "Leitura executiva");
  y = drawPdfBulletList(
    pdf,
    y,
    "",
    [
      `${analise.total} organização(ões) avaliaram a visita, com média global de ${analise.mediaGlobal.toFixed(1)} em 5 e nota global média de ${analise.mediaNotaGeral.toFixed(1)}.`,
      `NPS de ${analise.nps.score}: ${analise.nps.promotores} promotor(es), ${analise.nps.passivos} passivo(s) e ${analise.nps.detractores} detractor(es) em ${analise.nps.respostas} resposta(s).`,
      `Campus avaliado em ${analise.mediaCampus.toFixed(1)}/5 e equipa em ${analise.mediaEquipa.toFixed(1)}/5.`,
      `${analise.parceria.interessados} interessado(s) em parceria, ${analise.parceria.talvez} em ponderação e ${analise.parceria.semInteresse} sem interesse.`,
      analise.criterioMaisForte
        ? `Ponto mais forte: ${analise.criterioMaisForte.label} (${analise.criterioMaisForte.media.toFixed(1)}/5).`
        : "",
      analise.criterioMaisFraco
        ? `Ponto mais fraco: ${analise.criterioMaisFraco.label} (${analise.criterioMaisFraco.media.toFixed(1)}/5).`
        : "",
      `${analise.parceria.aguardamSeguimento} aceitaram ser contactados; ${analise.parceria.autorizamDivulgacao} autorizam divulgação pública da avaliação.`,
    ].filter(Boolean),
  );

  /* --- Acções recomendadas --------------------------------------------- */
  if (accoes.length > 0) {
    y = ensureSpace(pdf, y, 30, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Acções recomendadas");
    const etiqueta = { alta: "[PRIORIDADE ALTA]", media: "[MÉDIA]", info: "[INFORMATIVO]" };
    accoes.forEach((accao) => {
      y = drawPdfParagraph(
        pdf,
        y,
        `${etiqueta[accao.prioridade]} ${accao.titulo}`,
        accao.detalhe,
        redrawHeader,
      );
    });
  }

  /* --- Classificação por critério -------------------------------------- */
  y = ensureSpace(pdf, y, 40, redrawHeader);
  y = drawPdfSectionTitle(pdf, y, "Classificação por critério (1 a 5)");
  y = drawPdfBars(
    pdf,
    y,
    [...analise.porCriterio]
      .sort((a, b) => b.media - a.media)
      .map((c) => ({ label: c.label, value: c.media, display: c.media.toFixed(1) })),
    5,
    redrawHeader,
  );

  /* --- Procura do mercado ---------------------------------------------- */
  if (analise.areas.length > 0) {
    y = ensureSpace(pdf, y, 40, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Áreas de TI mais procuradas");
    y = drawPdfBars(
      pdf,
      y,
      analise.areas.slice(0, 8).map((a) => ({
        label: a.label,
        value: a.total,
        display: `${a.total}`,
      })),
      analise.areas[0].total,
      redrawHeader,
    );
  }

  if (analise.objectivos.length > 0) {
    y = ensureSpace(pdf, y, 40, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Objectivos procurados na parceria");
    y = drawPdfBars(
      pdf,
      y,
      analise.objectivos.map((o) => ({
        label: o.label,
        value: o.total,
        display: `${o.total}`,
      })),
      analise.objectivos[0].total,
      redrawHeader,
    );
  }

  /* --- Pipeline de parceria -------------------------------------------- */
  if (analise.leadsQuentes.length > 0) {
    y = ensureSpace(pdf, y, 40, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Contactar primeiro");
    y = drawPdfTable(
      pdf,
      y,
      ["ORGANIZAÇÃO", "REPRESENTANTE", "E-MAIL", "PRAZO", "URGÊNCIA", "VAGAS", "NPS"],
      [34, 30, 44, 22, 22, 14, PDF_TABLE_WIDTH - 166],
      analise.leadsQuentes.map((l) => [
        l.nomeEmpresa,
        l.nomeRepresentante,
        l.email,
        l.prazoInicio ? PRAZO_LABELS[l.prazoInicio] : "—",
        l.nivelUrgencia ? URGENCIA_LABELS[l.nivelUrgencia] : "—",
        l.numeroVagas || "—",
        l.recomendacaoNps >= 0 ? String(l.recomendacaoNps) : "—",
      ]),
      redrawHeader,
    );
  }

  if (analise.emRisco.length > 0) {
    y = ensureSpace(pdf, y, 40, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Avaliações em risco");
    y = drawPdfTable(
      pdf,
      y,
      ["ORGANIZAÇÃO", "REPRESENTANTE", "NOTA", "NPS", "SUGESTÃO DEIXADA"],
      [38, 34, 14, 14, PDF_TABLE_WIDTH - 100],
      analise.emRisco.map((r) => [
        r.nomeEmpresa,
        r.nomeRepresentante,
        r.notaGeral > 0 ? `${r.notaGeral}/5` : "—",
        r.recomendacaoNps >= 0 ? String(r.recomendacaoNps) : "—",
        r.sugestoesMelhoria || r.comentarioInfra || "—",
      ]),
      redrawHeader,
    );
  }

  /* --- Texto livre ------------------------------------------------------ */
  if (analise.sugestoes.length > 0) {
    y = ensureSpace(pdf, y, 30, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Sugestões de melhoria");
    y = drawPdfBulletList(
      pdf,
      y,
      "",
      analise.sugestoes.map((s) => `${s.empresa}: ${s.texto}`),
    );
  }

  if (analise.pontosFortes.length > 0) {
    y = ensureSpace(pdf, y, 30, redrawHeader);
    y = drawPdfSectionTitle(pdf, y, "Pontos fortes apontados");
    y = drawPdfBulletList(
      pdf,
      y,
      "",
      analise.pontosFortes.map((p) => `${p.empresa}: ${p.texto}`),
    );
  }

  /* --- Detalhe por avaliação -------------------------------------------
     Num relatório de um só evento a coluna do evento seria a mesma linha
     repetida; só aparece quando o relatório atravessa vários. */
  const variosEventos = new Set(avaliacoes.map((a) => a.eventoId)).size > 1;

  y = ensureSpace(pdf, y, 40, redrawHeader);
  y = drawPdfSectionTitle(pdf, y, "Avaliações recebidas");
  drawPdfTable(
    pdf,
    y,
    [
      "ORGANIZAÇÃO",
      ...(variosEventos ? ["EVENTO"] : []),
      "SECTOR",
      "VISITA",
      "MÉDIA",
      "NOTA",
      "NPS",
      "PARCERIA",
      "PRAZO",
    ],
    variosEventos
      ? [32, 30, 24, 18, 13, 12, 11, 20, PDF_TABLE_WIDTH - 160]
      : [40, 32, 22, 16, 14, 14, 22, PDF_TABLE_WIDTH - 160],
    [...avaliacoes]
      .sort((a, b) => mediaDaAvaliacao(b) - mediaDaAvaliacao(a))
      .map((a) => [
        a.nomeEmpresa,
        ...(variosEventos ? [contexto.nomeDoEvento(a.eventoId)] : []),
        a.setor ? SETOR_LABELS[a.setor] : "—",
        formatarData(a.dataVisita),
        mediaDaAvaliacao(a).toFixed(1),
        a.notaGeral > 0 ? `${a.notaGeral}/5` : "—",
        a.recomendacaoNps >= 0 ? String(a.recomendacaoNps) : "—",
        rotuloResposta(a.interessadoParceria),
        a.prazoInicio ? PRAZO_LABELS[a.prazoInicio] : "—",
      ]),
    redrawHeader,
  );

  savePdf(pdf, brand, contexto.ficheiro);
}
