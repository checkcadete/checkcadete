import { cookies } from "next/headers";

import { parseApiError } from "./errors";

const API_URL = process.env.API_URL;
const API_PREFIX = "/api/v1";

export interface ApiServerOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

/**
 * Cliente HTTP genérico para uso em Server Components / Route Handlers.
 * Reencaminha os cookies httpOnly da requisição recebida para o backend.
 */
export async function apiServer<T>(path: string, options: ApiServerOptions = {}): Promise<T> {
  if (!API_URL) {
    throw new Error("API_URL não está configurada.");
  }

  const { body, headers, ...rest } = options;
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const response = await fetch(`${API_URL}${API_PREFIX}${path}`, {
    ...rest,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
