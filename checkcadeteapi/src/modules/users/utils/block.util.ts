// Bloqueio manual (PATCH /users/:id/block): blockedUntil null = permanente.
// Um bloqueio temporário cuja data já passou deixa de contar, mesmo antes de alguém o levantar.
export function isManualBlockActive(
    user: { isBlocked: boolean; blockedUntil: Date | null },
    now: Date = new Date(),
): boolean {
    return user.isBlocked && (user.blockedUntil === null || user.blockedUntil > now);
}
