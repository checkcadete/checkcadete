export type Role = "STUDENT" | "STAFF" | "ADMIN";

export interface User {
    id: string;
    intraId: number;
    login: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    displayName: string;
    imageUrl: string | null;
    role: Role;
    campusId: number | null;
    cursusId: number | null;
    isBlocked: boolean;
    blockedUntil: string | null;
    blockedReason: string | null;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface AuthResponse {
    user: User;
}
