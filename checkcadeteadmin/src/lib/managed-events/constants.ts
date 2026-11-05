// ---------------------------------------------------------------------------
// Listas fixas do módulo "Gestão de Eventos": tipos de evento, espaços do
// campus, categorias de participante e instituições sugeridas no formulário.
//
// São apenas sugestões do ecrã — na API estes campos são texto livre.
// ---------------------------------------------------------------------------

/** Tipos de evento que se podem realizar na 42 Luanda. "Outro" para o resto. */
export const EVENT_TYPES = [
  "Evento Geral",
  "Hackathon",
  "Workshop",
  "Palestra",
  "Conferência",
  "Formação",
  "Bootcamp",
  "Piscine",
  "Exame",
  "Apresentação de Projetos",
  "Competição",
  "Reunião",
  "Networking",
  "Visita Institucional",
  "Open Day",
  "Feira / Exposição",
  "Webinar",
  "Cerimónia",
  "Evento Cultural",
  "Evento Desportivo",
  "Outro",
] as const;

export type EventoTipo = (typeof EVENT_TYPES)[number];

// Espaços dentro do campus 42 Luanda — todos os eventos acontecem na escola,
// o que muda de evento para evento é apenas o espaço utilizado.
export const EVENT_SPACES = [
  "Copa",
  "Auditório Sonangol",
  "Auditório Informal",
  "Recepção",
  "Cluster Sul",
  "Cluster Norte",
  "Cluster Luanda",
  "Cluster Baía de Luanda",
  "Zona de Descompressão",
  "Bocal",
  "Sala de Reuniões",
  "42 Luanda",
  "Outros",
] as const;

export const CATEGORY_GROUPS: { label: string; categories: string[] }[] = [
  {
    label: "Geral",
    categories: ["Visitante", "Organizador", "Prestador de Serviço", "Palestrante", "Funcionário"],
  },
  {
    label: "Hackathon",
    categories: [
      "Organizador",
      "Staff",
      "Mentor",
      "Jurado",
      "Patrocinador",
      "Participante Interno",
      "Participante Externo",
      "Equipa",
    ],
  },
];

/**
 * Todas as categorias de participante, sem repetições, para qualquer tipo de
 * evento. "Outros" fica no fim para quem não encaixa em nenhuma.
 */
export const PARTICIPANT_CATEGORIES: string[] = [
  ...new Set(CATEGORY_GROUPS.flatMap((group) => group.categories)),
  "Outros",
];

export const INSTITUTIONS = [
  "42 Luanda",
  "ISPTEC",
  "Universidade Agostinho Neto",
  "Unitel",
  "Banco BAI",
];
