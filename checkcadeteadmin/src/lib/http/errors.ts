export interface ApiErrorPayload {
  statusCode?: number;
  message?: string | string[];
  error?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly payload: ApiErrorPayload | null;

  constructor(status: number, payload: ApiErrorPayload | null) {
    super(ApiError.resolveMessage(status, payload));
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }

  private static resolveMessage(status: number, payload: ApiErrorPayload | null): string {
    const { message } = payload ?? {};
    if (Array.isArray(message)) return message.join(", ");
    return message || `A requisição falhou com o status ${status}.`;
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let payload: ApiErrorPayload | null = null;

  try {
    payload = (await response.json()) as ApiErrorPayload;
  } catch {
    // Corpo vazio ou não-JSON — mantém payload nulo e usa a mensagem padrão.
  }

  return new ApiError(response.status, payload);
}
