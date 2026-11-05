// ---------------------------------------------------------------------------
// Feedback de convidados — modelo espelhado do formulário público do 42ping
// (`42ping/src/lib/evaluation.ts`), que é onde as organizações convidadas
// deixam a avaliação depois de visitarem o campus.
//
// O formulário guarda **identificadores**, não texto: uma resposta dada em
// inglês e outra em português chegam com o mesmo valor. Os rótulos abaixo são
// a tradução desses identificadores, copiada de `42ping/src/lib/i18n/pt.ts`.
// Os dados vêm do backend (`GET /visit-feedback`), convertidos para este
// modelo por `paraAvaliacaoVisita` em `src/lib/visit-feedback/client.ts`.
// ---------------------------------------------------------------------------

export type Resposta = "sim" | "nao" | "talvez" | "";

/** Uma submissão do formulário de avaliação, tal como chega do 42ping. */
export interface AvaliacaoVisita {
  id: string;
  /** Evento da gestão de eventos a que esta visita pertence. */
  eventoId: string;
  /** Momento da submissão (ISO) — o formulário não o recolhe, o servidor carimba. */
  submetidoEm: string;

  /* 1 — Informações básicas */
  nomeEmpresa: string;
  setor: SetorId | "";
  nomeRepresentante: string;
  cargo: string;
  email: string;
  telefone: string;
  dataVisita: string;
  duracaoVisita: DuracaoId | "";
  numeroParticipantes: string;

  /* 2 — Áreas de interesse */
  areasInteresse: AreaId[];
  objectivosParceria: ObjectivoId[];
  perfilProcurado: string;
  nivelUrgencia: UrgenciaId | "";

  /* 3 — Infraestrutura & ensino */
  notaInstalacoes: number;
  notaEquipamentos: number;
  notaAmbiente: number;
  notaMetodologia: number;
  notaOrganizacao: number;
  conheciaMetodologia: Resposta;
  comentarioInfra: string;

  /* 4 — Interação & equipa */
  notaReceptividade: number;
  notaApresentacao: number;
  notaConhecimento: number;
  notaProfissionalismo: number;
  notaAutonomia: number;
  destaquePositivo: string;

  /* 5 — Interesse em parceria */
  interessadoParceria: Resposta;
  tiposColaboracao: ColaboracaoId[];
  prazoInicio: PrazoId | "";
  numeroVagas: string;
  aceitaSeguimento: boolean;
  observacoesParceria: string;

  /* 6 — Avaliação & feedback */
  notaGeral: number;
  recomendacaoNps: number;
  pontosFortes: string;
  sugestoesMelhoria: string;
  autorizaDivulgacao: boolean;
}

/* ==========================================================================
   RÓTULOS — tradução dos identificadores guardados pelo formulário
   ========================================================================== */

export const SETOR_LABELS = {
  banca: "Banca & Seguros",
  telecom: "Telecomunicações",
  energia: "Energia & Petróleo",
  tecnologia: "Tecnologia & Software",
  retalho: "Retalho & Distribuição",
  saude: "Saúde",
  educacao: "Educação",
  publico: "Administração Pública",
  logistica: "Logística & Transportes",
  consultoria: "Consultoria",
  startup: "Startup",
  outro: "Outro",
} as const;
export type SetorId = keyof typeof SETOR_LABELS;

export const DURACAO_LABELS = {
  menos1h: "Menos de 1 hora",
  uma: "1 hora",
  duas: "2 horas",
  meioDia: "Meio dia",
  diaInteiro: "Dia inteiro",
} as const;
export type DuracaoId = keyof typeof DURACAO_LABELS;

export const AREA_LABELS = {
  web: "Desenvolvimento Web",
  mobile: "Aplicações Mobile",
  ciberseguranca: "Cibersegurança",
  dados: "Dados & Inteligência Artificial",
  cloud: "Cloud & DevOps",
  redes: "Redes & Infraestrutura",
  design: "UI / UX Design",
  embebidos: "Sistemas Embebidos",
  blockchain: "Blockchain",
  jogos: "Game Development",
  robotica: "Automação & Robótica",
  suporte: "Suporte & Helpdesk",
} as const;
export type AreaId = keyof typeof AREA_LABELS;

export const OBJECTIVO_LABELS = {
  recrutamento: "Recrutamento",
  estagios: "Estágios curriculares",
  projectos: "Projectos conjuntos",
  formacao: "Formação de colaboradores",
  patrocinio: "Patrocínio / Mecenato",
  mentoria: "Mentoria",
  hackathons: "Hackathons & Desafios",
  visitas: "Visitas técnicas",
} as const;
export type ObjectivoId = keyof typeof OBJECTIVO_LABELS;

export const COLABORACAO_LABELS = {
  contratacao: "Contratação directa",
  estagios: "Programa de estágios",
  desafio: "Desafio técnico patrocinado",
  equipamento: "Doação de equipamento",
  bolsas: "Bolsas de estudo",
  palestras: "Palestras & Workshops",
  acordo: "Acordo institucional",
} as const;
export type ColaboracaoId = keyof typeof COLABORACAO_LABELS;

export const PRAZO_LABELS = {
  imediato: "Imediato",
  curto: "1 a 3 meses",
  medio: "3 a 6 meses",
  longo: "Mais de 6 meses",
  indefinido: "Ainda indefinido",
} as const;
export type PrazoId = keyof typeof PRAZO_LABELS;

export const URGENCIA_LABELS = {
  exploratorio: "Exploratório",
  esteAno: "Planeado para este ano",
  activa: "Necessidade activa",
  urgente: "Urgente",
} as const;
export type UrgenciaId = keyof typeof URGENCIA_LABELS;

export const RESPOSTA_LABELS: Record<Exclude<Resposta, "">, string> = {
  sim: "Sim",
  nao: "Não",
  talvez: "Talvez",
};

/** Os dez critérios de 1 a 5, com a pista mostrada no formulário público. */
export const CRITERIO_LABELS = {
  notaInstalacoes: { label: "Instalações físicas", hint: "Espaços, conforto e acessibilidade" },
  notaEquipamentos: { label: "Equipamentos", hint: "Computadores, rede e material de apoio" },
  notaAmbiente: { label: "Ambiente de aprendizagem", hint: "Dinâmica e energia do campus" },
  notaMetodologia: { label: "Metodologia peer-to-peer", hint: "Aprendizagem entre pares" },
  notaOrganizacao: { label: "Organização da visita", hint: "Pontualidade e estrutura do percurso" },
  notaReceptividade: { label: "Receptividade", hint: "Acolhimento e simpatia da equipa" },
  notaApresentacao: { label: "Clareza da apresentação", hint: "Objectividade da informação" },
  notaConhecimento: { label: "Conhecimento técnico", hint: "Domínio dos temas apresentados" },
  notaProfissionalismo: { label: "Profissionalismo", hint: "Postura e preparação" },
  notaAutonomia: { label: "Autonomia dos estudantes", hint: "Resolver sem supervisão" },
} as const;
export type CriterioId = keyof typeof CRITERIO_LABELS;

/** Critérios do bloco "O campus" (etapa 3 do formulário). */
export const CRITERIOS_CAMPUS = [
  "notaInstalacoes",
  "notaEquipamentos",
  "notaAmbiente",
  "notaMetodologia",
  "notaOrganizacao",
] as const satisfies readonly CriterioId[];

/** Critérios do bloco "Equipa e estudantes" (etapa 4 do formulário). */
export const CRITERIOS_EQUIPA = [
  "notaReceptividade",
  "notaApresentacao",
  "notaConhecimento",
  "notaProfissionalismo",
  "notaAutonomia",
] as const satisfies readonly CriterioId[];

export const TODOS_CRITERIOS = [...CRITERIOS_CAMPUS, ...CRITERIOS_EQUIPA];

/* ==========================================================================
   ANÁLISE — o que transforma respostas em decisões
   ========================================================================== */

const media = (valores: number[]) =>
  valores.length === 0 ? 0 : valores.reduce((a, b) => a + b, 0) / valores.length;

/** Média das dez classificações de 1 a 5 de uma avaliação. */
export const mediaDaAvaliacao = (a: AvaliacaoVisita) =>
  media(TODOS_CRITERIOS.map((c) => a[c]).filter((n) => n > 0));

export type ClasseNps = "promotor" | "passivo" | "detractor";

/**
 * Classificação NPS padrão sobre a escala de 0 a 10 do formulário.
 * `-1` é o valor por preencher e não conta para lado nenhum.
 */
export const classeNps = (nota: number): ClasseNps | null => {
  if (nota < 0) return null;
  if (nota >= 9) return "promotor";
  if (nota >= 7) return "passivo";
  return "detractor";
};

export const NPS_LABELS: Record<ClasseNps, string> = {
  promotor: "Promotores",
  passivo: "Passivos",
  detractor: "Detractores",
};

/** Conta ocorrências de valores de uma lista, ordenadas da mais frequente. */
const contar = <T extends string>(valores: T[]): { id: T; total: number }[] => {
  const mapa = new Map<T, number>();
  valores.forEach((v) => mapa.set(v, (mapa.get(v) ?? 0) + 1));
  return [...mapa.entries()]
    .map(([id, total]) => ({ id, total }))
    .sort((a, b) => b.total - a.total);
};

export interface AnaliseFeedback {
  total: number;
  /** Média global das dez classificações, de 1 a 5. */
  mediaGlobal: number;
  /** Média da "nota global" que o convidado atribui na última etapa. */
  mediaNotaGeral: number;
  mediaCampus: number;
  mediaEquipa: number;
  /** Média de cada um dos dez critérios, ordenada do mais fraco. */
  porCriterio: { id: CriterioId; label: string; media: number }[];
  criterioMaisFraco: { id: CriterioId; label: string; media: number } | null;
  criterioMaisForte: { id: CriterioId; label: string; media: number } | null;

  nps: {
    score: number;
    respostas: number;
    promotores: number;
    passivos: number;
    detractores: number;
  };

  parceria: {
    interessados: number;
    talvez: number;
    semInteresse: number;
    /** Percentagem de interessados sobre quem respondeu à pergunta. */
    taxaInteresse: number;
    /** Soma das vagas indicadas por quem demonstrou interesse. */
    vagasPotenciais: number;
    aguardamSeguimento: number;
    autorizamDivulgacao: number;
  };

  porPrazo: { id: PrazoId; label: string; total: number }[];
  porUrgencia: { id: UrgenciaId; label: string; total: number }[];
  porSetor: { id: SetorId; label: string; total: number }[];
  areas: { id: AreaId; label: string; total: number }[];
  objectivos: { id: ObjectivoId; label: string; total: number }[];
  colaboracao: { id: ColaboracaoId; label: string; total: number }[];

  /** Conheciam a metodologia peer-to-peer antes da visita. */
  conheciamMetodologia: { sim: number; nao: number; talvez: number };

  /** Interesse firme + prazo curto + necessidade activa: contactar primeiro. */
  leadsQuentes: AvaliacaoVisita[];
  /** Pediram seguimento e ainda não foram convertidos em interesse firme. */
  porContactar: AvaliacaoVisita[];
  /** Avaliações que autorizam divulgação e elogiaram — servem de testemunho. */
  testemunhos: AvaliacaoVisita[];
  /** Notas baixas: risco reputacional, merecem resposta directa. */
  emRisco: AvaliacaoVisita[];

  pontosFortes: { empresa: string; texto: string }[];
  sugestoes: { empresa: string; texto: string }[];
}

const PRAZO_URGENTE: PrazoId[] = ["imediato", "curto"];
const URGENCIA_ALTA: UrgenciaId[] = ["activa", "urgente"];

export function analisarFeedback(avaliacoes: AvaliacaoVisita[]): AnaliseFeedback {
  const total = avaliacoes.length;

  const porCriterio = TODOS_CRITERIOS.map((id) => ({
    id,
    label: CRITERIO_LABELS[id].label,
    media: media(avaliacoes.map((a) => a[id]).filter((n) => n > 0)),
  })).sort((a, b) => a.media - b.media);

  const comNps = avaliacoes
    .map((a) => classeNps(a.recomendacaoNps))
    .filter((c): c is ClasseNps => c !== null);
  const promotores = comNps.filter((c) => c === "promotor").length;
  const passivos = comNps.filter((c) => c === "passivo").length;
  const detractores = comNps.filter((c) => c === "detractor").length;
  const npsScore =
    comNps.length === 0 ? 0 : Math.round(((promotores - detractores) / comNps.length) * 100);

  const interessados = avaliacoes.filter((a) => a.interessadoParceria === "sim");
  const talvez = avaliacoes.filter((a) => a.interessadoParceria === "talvez");
  const semInteresse = avaliacoes.filter((a) => a.interessadoParceria === "nao");
  const responderamParceria = interessados.length + talvez.length + semInteresse.length;

  const vagasPotenciais = [...interessados, ...talvez].reduce((soma, a) => {
    const n = Number.parseInt(a.numeroVagas, 10);
    return soma + (Number.isFinite(n) ? n : 0);
  }, 0);

  const comLabel = <T extends string>(
    entradas: { id: T; total: number }[],
    labels: Record<T, string>,
  ) => entradas.map((e) => ({ ...e, label: labels[e.id] ?? e.id }));

  const leadsQuentes = avaliacoes
    .filter(
      (a) =>
        a.interessadoParceria === "sim" &&
        (PRAZO_URGENTE.includes(a.prazoInicio as PrazoId) ||
          URGENCIA_ALTA.includes(a.nivelUrgencia as UrgenciaId)),
    )
    .sort((b, a) => a.recomendacaoNps - b.recomendacaoNps);

  const porContactar = avaliacoes.filter(
    (a) => a.aceitaSeguimento && a.interessadoParceria !== "sim",
  );

  const testemunhos = avaliacoes.filter(
    (a) => a.autorizaDivulgacao && a.notaGeral >= 4 && a.pontosFortes.trim().length > 0,
  );

  const emRisco = avaliacoes.filter(
    (a) => classeNps(a.recomendacaoNps) === "detractor" || (a.notaGeral > 0 && a.notaGeral <= 2),
  );

  return {
    total,
    mediaGlobal: media(avaliacoes.map(mediaDaAvaliacao).filter((n) => n > 0)),
    mediaNotaGeral: media(avaliacoes.map((a) => a.notaGeral).filter((n) => n > 0)),
    mediaCampus: media(
      avaliacoes.flatMap((a) => CRITERIOS_CAMPUS.map((c) => a[c])).filter((n) => n > 0),
    ),
    mediaEquipa: media(
      avaliacoes.flatMap((a) => CRITERIOS_EQUIPA.map((c) => a[c])).filter((n) => n > 0),
    ),
    porCriterio,
    criterioMaisFraco: porCriterio[0] ?? null,
    criterioMaisForte: porCriterio[porCriterio.length - 1] ?? null,

    nps: {
      score: npsScore,
      respostas: comNps.length,
      promotores,
      passivos,
      detractores,
    },

    parceria: {
      interessados: interessados.length,
      talvez: talvez.length,
      semInteresse: semInteresse.length,
      taxaInteresse:
        responderamParceria === 0
          ? 0
          : Math.round((interessados.length / responderamParceria) * 100),
      vagasPotenciais,
      aguardamSeguimento: avaliacoes.filter((a) => a.aceitaSeguimento).length,
      autorizamDivulgacao: avaliacoes.filter((a) => a.autorizaDivulgacao).length,
    },

    porPrazo: comLabel(
      contar(avaliacoes.map((a) => a.prazoInicio).filter((p): p is PrazoId => p !== "")),
      PRAZO_LABELS,
    ),
    porUrgencia: comLabel(
      contar(avaliacoes.map((a) => a.nivelUrgencia).filter((u): u is UrgenciaId => u !== "")),
      URGENCIA_LABELS,
    ),
    porSetor: comLabel(
      contar(avaliacoes.map((a) => a.setor).filter((s): s is SetorId => s !== "")),
      SETOR_LABELS,
    ),
    areas: comLabel(contar(avaliacoes.flatMap((a) => a.areasInteresse)), AREA_LABELS),
    objectivos: comLabel(contar(avaliacoes.flatMap((a) => a.objectivosParceria)), OBJECTIVO_LABELS),
    colaboracao: comLabel(
      contar(avaliacoes.flatMap((a) => a.tiposColaboracao)),
      COLABORACAO_LABELS,
    ),

    conheciamMetodologia: {
      sim: avaliacoes.filter((a) => a.conheciaMetodologia === "sim").length,
      nao: avaliacoes.filter((a) => a.conheciaMetodologia === "nao").length,
      talvez: avaliacoes.filter((a) => a.conheciaMetodologia === "talvez").length,
    },

    leadsQuentes,
    porContactar,
    testemunhos,
    emRisco,

    pontosFortes: avaliacoes
      .filter((a) => a.pontosFortes.trim().length > 0)
      .map((a) => ({ empresa: a.nomeEmpresa, texto: a.pontosFortes.trim() })),
    sugestoes: avaliacoes
      .filter((a) => a.sugestoesMelhoria.trim().length > 0)
      .map((a) => ({ empresa: a.nomeEmpresa, texto: a.sugestoesMelhoria.trim() })),
  };
}

/* ==========================================================================
   RECOMENDAÇÕES — a leitura que a direcção precisa, já escrita
   ========================================================================== */

export interface Recomendacao {
  prioridade: "alta" | "media" | "info";
  titulo: string;
  detalhe: string;
}

/**
 * Traduz a análise em acções concretas. Cada regra tem um limiar explícito
 * para que a recomendação seja auditável — quem a lê consegue perceber o que
 * a fez aparecer, em vez de confiar num número opaco.
 */
export function recomendacoes(a: AnaliseFeedback): Recomendacao[] {
  const saida: Recomendacao[] = [];
  if (a.total === 0) return saida;

  if (a.leadsQuentes.length > 0) {
    saida.push({
      prioridade: "alta",
      titulo: `Contactar ${a.leadsQuentes.length} organização(ões) com interesse firme e prazo curto`,
      detalhe: `${a.leadsQuentes
        .slice(0, 4)
        .map((l) => l.nomeEmpresa)
        .join(
          ", ",
        )}${a.leadsQuentes.length > 4 ? " e outras" : ""}. Declararam interesse em parceria com necessidade activa ou arranque até 3 meses — é aqui que o retorno da visita se perde se ninguém ligar.`,
    });
  }

  if (a.criterioMaisFraco && a.criterioMaisFraco.media > 0 && a.criterioMaisFraco.media < 3.5) {
    saida.push({
      prioridade: "alta",
      titulo: `Corrigir "${a.criterioMaisFraco.label}" (${a.criterioMaisFraco.media.toFixed(1)}/5)`,
      detalhe: `É o critério pior classificado das visitas analisadas e está abaixo de 3,5. ${CRITERIO_LABELS[a.criterioMaisFraco.id].hint}.`,
    });
  }

  if (a.nps.respostas > 0 && a.nps.score < 0) {
    saida.push({
      prioridade: "alta",
      titulo: `NPS negativo (${a.nps.score})`,
      detalhe: `${a.nps.detractores} detractor(es) contra ${a.nps.promotores} promotor(es). Rever o percurso da visita antes de agendar novas delegações.`,
    });
  } else if (a.nps.respostas > 0 && a.nps.score >= 50) {
    saida.push({
      prioridade: "info",
      titulo: `NPS de ${a.nps.score} — os convidados recomendam a visita`,
      detalhe: `${a.nps.promotores} promotor(es) em ${a.nps.respostas} resposta(s). Pedir referências e apresentações a outras organizações.`,
    });
  }

  if (a.emRisco.length > 0) {
    saida.push({
      prioridade: "alta",
      titulo: `${a.emRisco.length} avaliação(ões) em risco reputacional`,
      detalhe: `${a.emRisco
        .slice(0, 3)
        .map((r) => r.nomeEmpresa)
        .join(
          ", ",
        )} deram nota baixa ou classificam-se como detractores. Vale uma resposta directa antes que a opinião circule.`,
    });
  }

  if (a.porContactar.length > 0) {
    saida.push({
      prioridade: "media",
      titulo: `${a.porContactar.length} pedido(s) de seguimento por converter`,
      detalhe:
        "Aceitaram ser contactados mas ainda não confirmaram interesse em parceria — são as conversas mais baratas de ter.",
    });
  }

  if (a.parceria.vagasPotenciais > 0) {
    saida.push({
      prioridade: "media",
      titulo: `${a.parceria.vagasPotenciais} vaga(s) potenciais declaradas`,
      detalhe:
        "Soma das vagas indicadas por quem mostrou interesse ou hesitou. Cruzar com o número de estudantes em fim de ciclo antes de assumir compromissos.",
    });
  }

  const areaTopo = a.areas[0];
  if (areaTopo && a.areas.length > 0) {
    saida.push({
      prioridade: "media",
      titulo: `Procura concentrada em "${areaTopo.label}"`,
      detalhe: `Referida por ${areaTopo.total} de ${a.total} organização(ões). Orientar projectos, desafios e parcerias para esta competência dá o retorno mais imediato.`,
    });
  }

  const objectivoTopo = a.objectivos[0];
  if (objectivoTopo) {
    saida.push({
      prioridade: "info",
      titulo: `Objectivo mais procurado: ${objectivoTopo.label}`,
      detalhe: `${objectivoTopo.total} organização(ões) apontaram este objectivo. Preparar uma proposta-tipo poupa tempo em cada nova conversa.`,
    });
  }

  if (a.conheciamMetodologia.nao > a.conheciamMetodologia.sim) {
    saida.push({
      prioridade: "media",
      titulo: "A maioria não conhecia a metodologia peer-to-peer",
      detalhe: `${a.conheciamMetodologia.nao} de ${a.total} desconheciam o modelo antes da visita. Explicá-lo mais cedo no percurso liberta tempo para o resto.`,
    });
  }

  if (a.testemunhos.length > 0) {
    saida.push({
      prioridade: "info",
      titulo: `${a.testemunhos.length} testemunho(s) autorizados para divulgação`,
      detalhe:
        "Avaliações positivas cujo autor autorizou o uso público — material pronto para a página de parcerias.",
    });
  }

  return saida;
}

/* ==========================================================================
   FORMATAÇÃO
   ========================================================================== */

export const formatarData = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-PT");
};

export const formatarNota = (n: number): string => (n > 0 ? n.toFixed(1) : "—");
