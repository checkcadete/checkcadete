// Types & constants for the "Gestão de Eventos" module.

export type EventoEstado = "Planeado" | "Ativo" | "Concluído" | "Cancelado";
export interface GestaoEvento {
  id: string;
  nome: string;
  /**
   * Texto livre: o backend guarda o tipo como string. `EVENT_TYPES` é a lista
   * que o formulário oferece; eventos antigos podem ter outros valores.
   */
  tipo: string;
  descricao: string;
  local: string; // espaço dentro do campus 42 Luanda — os eventos acontecem sempre na escola
  data: string; // YYYY-MM-DD
  hora: string; // HH:MM
  organizador: string;
  estado: EventoEstado;
  /**
   * Total de participantes, vindo do `_count` da API. Evita ter de carregar
   * os participantes de todos os eventos só para mostrar um número na lista.
   */
  totalParticipantes?: number;
}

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
  "Bocal",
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

export const MOCK_GESTAO_EVENTOS: GestaoEvento[] = [];

export interface GestaoParticipante {
  id: string;
  eventoId: string;
  nome: string;
  email: string;
  telefone: string;
  instituicao: string;
  cargo: string;
  categoria: string;
  checkinAt: string | null;
  checkoutAt: string | null;
  convites: { email: boolean };
}

export const MOCK_GESTAO_PARTICIPANTES: GestaoParticipante[] = [];
