// Valores aceites pelo formulário de avaliação do 42Ping (src/lib/feedback/constants.ts).
// Manter sincronizado: são usados para validar filtros e para devolver
// todas as categorias nas estatísticas (incluindo as que têm 0 respostas).

export const SETORES = [
  'banca',
  'telecom',
  'energia',
  'tecnologia',
  'retalho',
  'saude',
  'educacao',
  'publico',
  'logistica',
  'consultoria',
  'startup',
  'outro',
] as const;

export const DURACOES = [
  'menos1h',
  'uma',
  'duas',
  'meioDia',
  'diaInteiro',
] as const;

export const AREAS_INTERESSE = [
  'web',
  'mobile',
  'ciberseguranca',
  'dados',
  'cloud',
  'redes',
  'design',
  'embebidos',
  'blockchain',
  'jogos',
  'robotica',
  'suporte',
] as const;

export const OBJECTIVOS_PARCERIA = [
  'recrutamento',
  'estagios',
  'projectos',
  'formacao',
  'patrocinio',
  'mentoria',
  'hackathons',
  'visitas',
] as const;

export const TIPOS_COLABORACAO = [
  'contratacao',
  'estagios',
  'desafio',
  'equipamento',
  'bolsas',
  'palestras',
  'acordo',
] as const;

export const PRAZOS = [
  'imediato',
  'curto',
  'medio',
  'longo',
  'indefinido',
] as const;

export const NIVEIS_URGENCIA = [
  'exploratorio',
  'esteAno',
  'activa',
  'urgente',
] as const;

export const SIM_NAO_TALVEZ = ['sim', 'nao', 'talvez'] as const;

export const NPS_CATEGORIAS = ['promotor', 'neutro', 'detrator'] as const;

export type NpsCategoria = (typeof NPS_CATEGORIAS)[number];

export const VISIT_FEEDBACK_SORT_FIELDS = [
  'submittedAt',
  'notaGeral',
  'recomendacaoNps',
  'nomeEmpresa',
] as const;

export type VisitFeedbackSortField =
  (typeof VISIT_FEEDBACK_SORT_FIELDS)[number];

/**
 * Valores aceites em `include` na listagem. `details` acrescenta a cada linha
 * todos os campos do formulário (textos livres, notas detalhadas e listas),
 * para quem precisa das avaliações completas sem um pedido por avaliação.
 */
export const VISIT_FEEDBACK_LIST_INCLUDES = ['details'] as const;

export type VisitFeedbackListInclude =
  (typeof VISIT_FEEDBACK_LIST_INCLUDES)[number];
