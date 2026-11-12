import { NotificationApp, Role, StaffArea } from '../../../generated/prisma/enums';

import type { SlackDestination } from './slack.service';

export interface NotificationTypeInfo {
    app: NotificationApp; // Frontend onde aparece
    roles: Role[]; // Quem pode recebê-la (e vê-la nas preferências)
    area?: StaffArea; // Notificações do painel: só a recebe quem tem acesso a esta área
    label: string;
    description: string;
    // Também publicada no Slack, neste destino (uma mensagem por evento, não por pessoa).
    // Só para avisos sem dados pessoais sensíveis: o canal é visto por várias pessoas.
    slack?: SlackDestination;
}

const STAFF: Role[] = [Role.STAFF, Role.ADMIN];
const EVERYONE: Role[] = [Role.STUDENT, Role.STAFF, Role.ADMIN];
const STUDENTS: Role[] = [Role.STUDENT];

// Todos os tipos de notificação. Um módulo novo acrescenta aqui os seus tipos.
export const NOTIFICATION_TYPES = {
    /*
     * SGA: Postos dos clusters e Helpdesk
     */
    WS_TICKET_RESOLVED: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Problema resolvido',
        description: 'Quando o staff resolve um problema que reportaste ou confirmaste.',
    },
    WS_TICKET_REJECTED: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Reporte não aceite',
        description: 'Quando o staff não aceita um reporte teu, com o motivo.',
    },
    WS_TICKET_COMMENT: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Comentários do staff',
        description: 'Quando o staff comenta um problema que reportaste ou confirmaste.',
    },
    WS_TICKET_BLOCKING_CREATED: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.WORKSTATIONS,
        label: 'Posto inutilizável',
        description: 'Quando um cadete reporta uma máquina que não dá para usar.',
        slack: 'staff',
    },
    WS_TICKET_ASSIGNED: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.WORKSTATIONS,
        label: 'Ticket atribuído a mim',
        description: 'Quando outro membro do staff te atribui um ticket.',
    },
    WS_TICKET_REOPENED: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.WORKSTATIONS,
        label: 'Ticket reaberto',
        description: 'Quando o cadete indica que um problema resolvido continua.',
        slack: 'staff',
    },
    WS_TICKET_SLA: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.WORKSTATIONS,
        label: 'Tickets fora do prazo',
        description: 'Quando um ticket fica sem resposta ou passa o prazo de resolução.',
        slack: 'staff',
    },
    WS_SUSPECT_DETECTED: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.WORKSTATIONS,
        label: 'Postos suspeitos',
        description: 'Quando o sistema detecta máquinas com sinais de avaria que ninguém reportou.',
        slack: 'staff',
    },

    /*
     * PlayStation
     */
    PS_RESERVATION_REMINDER: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Lembretes das reservas',
        description: 'A reserva começa em breve, ainda não levantaste a consola, a sessão está a terminar ou a devolução está em atraso.',
    },
    PS_RESERVATION_UPDATE: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Alterações às reservas',
        description: 'Foste incluído numa reserva, ou uma reserva tua foi cancelada, prolongada ou marcada como falta.',
    },
    PS_INCIDENT: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Danos na PlayStation',
        description: 'Quando é registado um dano em teu nome ou o valor a pagar muda.',
    },
    PS_DISCIPLINE: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Acesso à PlayStation e denúncias',
        description: 'Medidas disciplinares, alterações ao teu acesso e a conclusão das tuas denúncias.',
    },
    PS_REPORT_CREATED: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.PLAYSTATION,
        label: 'Novas denúncias da PlayStation',
        description: 'Quando um cadete faz uma denúncia.',
        slack: 'staff',
    },

    /*
     * Refeições
     */
    MEAL_AVAILABLE: {
        app: NotificationApp.APP,
        roles: STUDENTS,
        label: 'Refeições servidas',
        description: 'Quando uma refeição fica disponível na copa, com o que vai ser servido.',
    },

    /*
     * Conta e Pace
     */
    ACCOUNT_BLOCK: {
        app: NotificationApp.APP,
        roles: EVERYONE,
        label: 'Bloqueio da conta',
        description: 'Quando a tua conta é bloqueada ou desbloqueada.',
    },
    PACE_STATUS: {
        app: NotificationApp.APP,
        roles: STUDENTS,
        label: 'Situação de pace',
        description: 'Quando o teu pace te põe em risco de perder os benefícios, quando são suspensos ou repostos, e isenções.',
    },
    PACE_SAFETY_LIMIT: {
        app: NotificationApp.ADMIN,
        roles: STAFF,
        area: StaffArea.PACE,
        label: 'Limite de segurança do pace',
        description: 'Quando uma regra quer suspender mais estudantes do que o número confirmado e as suspensões ficam em espera.',
        slack: 'staff',
    },
} satisfies Record<string, NotificationTypeInfo>;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;

export const isNotificationType = (value: string): value is NotificationType =>
    Object.keys(NOTIFICATION_TYPES).includes(value);
