import { WsTicketCategory } from '../../../generated/prisma/enums';

// Subcategorias padronizadas por categoria (o cadete escolhe, não escreve)
export const WS_SUBCATEGORIES: Record<WsTicketCategory, string[]> = {
    PERIPHERALS: ['KEYBOARD', 'MOUSE', 'HEADPHONES', 'USB_PORT', 'WEBCAM'],
    DISPLAY: ['NO_SIGNAL', 'FLICKERING', 'DEAD_PIXELS', 'BROKEN_SCREEN', 'CABLE'],
    NETWORK: ['NO_INTERNET', 'SLOW', 'CABLE'],
    LOGIN_SESSION: ['LOGIN_LOOP', 'SESSION_LOCKED', 'HOME_FULL', 'CANNOT_LOGOUT'],
    SYSTEM_SOFTWARE: ['FROZEN', 'SLOW', 'MISSING_SOFTWARE', 'UPDATE_STUCK'],
    HARDWARE: ['NO_POWER', 'NOISE', 'OVERHEATING', 'RANDOM_REBOOT'],
    FURNITURE_POWER: ['CHAIR', 'DESK', 'POWER_SOCKET'],
    OTHER: [],
};

export const WS_MAX_PHOTOS = 3;
export const WS_MAX_PHOTO_BYTES = 3 * 1024 * 1024; // O frontend deve comprimir antes de enviar

// Limite de reportes por cadete, para evitar abuso
export const WS_MAX_TICKETS_PER_HOUR = 5;

// Mesmo posto e categoria resolvidos há menos deste tempo = reincidência
export const WS_RECURRENCE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

// Um ticket RESOLVED sem resposta de quem reportou fecha sozinho
export const WS_AUTO_CLOSE_AFTER_MS = 48 * 60 * 60 * 1000;

// As fotos de tickets fechados/rejeitados são apagadas do MinIO após este tempo
export const WS_ATTACHMENT_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

/*
 * Relatórios
 */

export const WS_TIMEZONE = 'Africa/Luanda'; // Os dias e as horas dos relatórios são em hora local

// Metas de atendimento (SLA): primeira resposta e resolução, por impacto
export const WS_SLA_HOURS = {
    acknowledge: 4,
    resolve: { BLOCKING: 24, PARTIAL: 72 },
} as const;

export const WS_REPORT_DEFAULT_DAYS = 30;
export const WS_REPORT_MAX_DAYS = 366;

// Fotografias horárias dos clusters guardadas durante este tempo
export const WS_SNAPSHOT_RETENTION_MS = 400 * 24 * 60 * 60 * 1000;

/*
 * Sessões da Intra e detecção de postos suspeitos
 */

// Sessões terminadas há mais tempo são apagadas
export const WS_SESSION_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

// SHORT_SESSIONS: pelo menos N sessões curtas, de pelo menos 2 cadetes, nas últimas 24h
export const WS_SHORT_SESSION_MS = 3 * 60 * 1000;
export const WS_SHORT_SESSIONS_THRESHOLD = 3;
export const WS_SHORT_SESSIONS_MIN_USERS = 2;
export const WS_SHORT_SESSIONS_WINDOW_MS = 24 * 60 * 60 * 1000;

// IDLE_WHILE_BUSY: sem sessões há N dias, enquanto a maioria do cluster foi usada
export const WS_IDLE_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;
export const WS_IDLE_CLUSTER_USAGE_RATIO = 0.7;
export const WS_IDLE_MIN_CLUSTER_SIZE = 5;
