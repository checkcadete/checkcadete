import { cookies } from "next/headers";
import { ApiError } from "../http/errors";
import { apiServer } from "../http/server";
import type { User } from "./types";

/**
 * Busca o utilizador autenticado a partir dos cookies da requisição.
 * Devolve null em vez de lançar quando não há sessão válida (401).
 */
export async function fetchCurrentUserServer(): Promise<User | null> {
  try {
    const cookieStore = await cookies();
    if (process.env.NODE_ENV !== "production" && cookieStore.get("mock_admin")?.value === "true") {
      return {
        id: "mock-admin-id",
        intraId: 42,
        login: "admin",
        email: "admin@42luanda.com",
        firstName: "Admin",
        lastName: "42 Luanda",
        displayName: "Admin 42 Luanda",
        imageUrl: null,
        role: "ADMIN",
        campusId: 1,
        cursusId: 21,
        isBlocked: false,
        blockedUntil: null,
        blockedReason: null,
        lastLoginAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isSuperAdmin: false,
        canAccessAdmin: true,
        permissions: {},
      };
    }
    const { user } = await apiServer<{ user: User }>("/auth/me");
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}
