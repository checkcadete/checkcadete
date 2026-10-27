// Ciclo de vida de uma reserva: RESERVED → CHECKED_OUT → RETURNED,
// ou RESERVED → CANCELLED / NO_SHOW.

export type ReservationStatus = 'RESERVED' | 'CHECKED_OUT' | 'RETURNED' | 'CANCELLED' | 'NO_SHOW';
export type ReservationAction = 'cancel' | 'check-out' | 'return' | 'extend' | 'no-show';

const ALLOWED: Record<ReservationAction, ReservationStatus[]> = {
    'cancel': ['RESERVED'],
    'check-out': ['RESERVED'],
    'return': ['CHECKED_OUT'],
    'extend': ['CHECKED_OUT'],
    'no-show': ['RESERVED'],
};

const STATUS_LABEL: Record<ReservationStatus, string> = {
    RESERVED: 'reservada',
    CHECKED_OUT: 'levantada',
    RETURNED: 'devolvida',
    CANCELLED: 'cancelada',
    NO_SHOW: 'não levantada',
};

export function assertTransition(status: ReservationStatus, action: ReservationAction): string | null {
    return ALLOWED[action].includes(status)
        ? null
        : `Não é possível esta acção numa reserva ${STATUS_LABEL[status]}.`;
}

// Janela em que a consola pode ser levantada na recepção
export const CHECK_OUT_EARLY_MIN = 10;

export function checkOutWindowError(
    reservation: { startsAt: Date },
    noShowGraceMin: number,
    now: Date,
): string | null {
    const opensAt = reservation.startsAt.getTime() - CHECK_OUT_EARLY_MIN * 60_000;
    const closesAt = reservation.startsAt.getTime() + noShowGraceMin * 60_000;

    if (now.getTime() < opensAt) {
        return `O levantamento só é possível a partir de ${CHECK_OUT_EARLY_MIN} minutos antes do início.`;
    }

    if (now.getTime() > closesAt) {
        return 'O tempo de tolerância para o levantamento já passou.';
    }

    return null;
}

// Reservas que ocupam a consola (para disponibilidade e sobreposições)
export const OCCUPYING_STATUSES: ReservationStatus[] = ['RESERVED', 'CHECKED_OUT'];

// Reservas que contam para o limite diário (uma falta também consome o tempo do dia)
export const DAILY_USAGE_STATUSES: ReservationStatus[] = ['RESERVED', 'CHECKED_OUT', 'RETURNED', 'NO_SHOW'];
