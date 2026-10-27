import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';

export interface StaffAreaInfo {
  label: string;
  view: string; // O que o nível VIEW permite
  manage: string | null; // O que o nível MANAGE acrescenta (null = área só de consulta)
}

// Áreas do painel administrativo. Uma área nova acrescenta-se aqui e no enum StaffArea.
export const STAFF_AREAS: Record<StaffArea, StaffAreaInfo> = {
  STUDENTS: {
    label: 'Estudantes',
    view: 'Lista e perfil dos estudantes, PDF dos QR Codes.',
    manage: 'Bloquear e desbloquear contas.',
  },
  MEALS: {
    label: 'Refeições',
    view: 'Refeições e entregas.',
    manage: 'Criar, editar e apagar refeições e registar entregas.',
  },
  EVENTS: {
    label: 'Eventos da Intra',
    view: 'Eventos e presenças (a lista é a mesma da app).',
    manage: 'Registar entradas e saídas.',
  },
  MANAGED_EVENTS: {
    label: 'Eventos geridos',
    view: 'Eventos, participantes e presenças.',
    manage: 'Criar eventos, convidar, registar presenças e pedir avaliações.',
  },
  PACE: {
    label: 'Pace',
    view: 'Regras, situação dos estudantes e histórico.',
    manage: 'Criar e aplicar regras, importar, avaliar e dar isenções.',
  },
  PLAYSTATION: {
    label: 'PlayStation',
    view: 'Reservas, incidentes e denúncias.',
    manage: 'Entregar e receber consolas, reservas, consolas e jogos, bloqueios, sanções e incidentes. As definições gerais são só para ADMIN.',
  },
  WORKSTATIONS: {
    label: 'Postos (SGA)',
    view: 'Mapa dos clusters, tickets e relatórios dos postos.',
    manage: 'Tratar e receber tickets, gerir clusters e postos.',
  },
  VISIT_FEEDBACK: {
    label: 'Avaliações de visitas',
    view: 'Consultar e exportar avaliações.',
    manage: 'Sincronizar com o 42Ping e apagar avaliações.',
  },
  REPORTS: {
    label: 'Relatórios',
    view: 'Relatórios de eventos e refeições.',
    manage: null,
  },
};

export const ALL_STAFF_AREAS = Object.keys(STAFF_AREAS) as StaffArea[];

// Nível mais alto que faz sentido em cada área
export const maxLevel = (area: StaffArea): AccessLevel =>
  STAFF_AREAS[area].manage ? AccessLevel.MANAGE : AccessLevel.VIEW;
