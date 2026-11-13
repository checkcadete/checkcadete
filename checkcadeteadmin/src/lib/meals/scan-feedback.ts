import type { QrScanFeedback, QrScanPerson } from "@/components/ui/QrScannerScreen";
import { ApiError } from "@/lib/http/errors";
import {
  STUDENT_WITHOUT_ACCOUNT_MESSAGE,
  formatScanTime,
  unexpectedScanFeedback,
} from "@/lib/scanner/feedback";
import { readBlockedRejection } from "@/lib/users/block";
import type { MealReceptionRejection } from "./types";

/** Lê o corpo de uma recusa de POST /meals/:mealId/receptions (null se não for ApiError). */
export function readReceptionRejection(error: unknown): MealReceptionRejection | null {
  if (!(error instanceof ApiError) || !error.payload) return null;
  return error.payload as unknown as MealReceptionRejection;
}

/**
 * Quem foi lido, segundo o servidor. O admin já não decifra o QR Code, por isso
 * o nome e o login vêm da resposta (sucesso ou recusa).
 */
export function personFromRejection(
  rejection: MealReceptionRejection | null,
  fallbackImageUrl?: string | null,
): QrScanPerson | undefined {
  const student = rejection?.student;
  if (!student) return undefined;
  return {
    name:
      student.displayName || (student.login ? `@${student.login}` : `Intra #${student.intraId}`),
    subtitle: student.login ? `@${student.login}` : `Intra #${student.intraId}`,
    imageUrl: student.imageUrl ?? fallbackImageUrl ?? null,
  };
}

/**
 * Cartão do scanner para uma recepção recusada, fiel às respostas de
 * POST /meals/:mealId/receptions (o `code` do corpo decide, não o texto):
 * - 400 `INVALID_QR`: não é a credencial CheckCadete de um estudante;
 * - 409 `ALREADY_RECEIVED`: já levantou esta refeição;
 * - 409 `CURSUS_MISMATCH` / `CAMPUS_MISMATCH`: refeição de outro curso / QR de outro campus;
 * - 403 com `frozen` / `paceSuspended`: suspensões automáticas;
 * - 403 com `reason`/`blockedUntil`: bloqueio manual;
 * - 404 `STUDENT_NOT_FOUND` / `MEAL_NOT_FOUND`: estudante sem conta, ou refeição apagada.
 *
 * `previousReceivedAt` é a hora que a lista do curso já conhece, para o
 * balcão ver quando foi a primeira entrega (o servidor também a envia).
 */
export function mealScanErrorFeedback(
  error: unknown,
  person: QrScanPerson | undefined,
  previousReceivedAt: string | null,
): QrScanFeedback {
  const reception = readReceptionRejection(error);

  if (error instanceof ApiError && error.status === 400 && reception?.code === "INVALID_QR") {
    return {
      tone: "error",
      title: "QR Code inválido",
      message: error.message || "Este código não é a credencial CheckCadete de um estudante.",
    };
  }

  if (
    error instanceof ApiError &&
    error.status === 409 &&
    (reception?.code === "CURSUS_MISMATCH" || reception?.code === "CAMPUS_MISMATCH")
  ) {
    return {
      tone: "error",
      title: reception.code === "CURSUS_MISMATCH" ? "Refeição de outro curso" : "Campus diferente",
      message: error.message,
      note: "Não entregue esta refeição a este cadete.",
      person,
    };
  }

  if (error instanceof ApiError && error.status === 409) {
    const firstReceivedAt = reception?.receivedAt ?? previousReceivedAt;
    return {
      tone: "warning",
      title: "Já recebeu esta refeição",
      // Mensagem do servidor: "Este estudante já recebeu esta refeição."
      message: error.message,
      note: "Não entregue outra refeição a este cadete.",
      person,
      details: firstReceivedAt
        ? [{ label: "Levantou às", value: formatScanTime(firstReceivedAt) }]
        : undefined,
    };
  }

  const rejection = readBlockedRejection(error);
  // Só chega aqui com um ApiError (readBlockedRejection devolve null caso contrário).
  const serverMessage = error instanceof ApiError ? error.message : undefined;
  if (rejection?.frozen) {
    return {
      tone: "freeze",
      title: "Estudante em freeze",
      message: serverMessage ?? "Sem direito a refeições enquanto durar o freeze.",
      note: "Os benefícios voltam automaticamente quando o freeze terminar.",
      person,
    };
  }
  if (rejection?.paceSuspended && rejection.reason?.startsWith("Transcender")) {
    return {
      tone: "pace",
      title: "Transcender sem benefícios",
      message: serverMessage ?? "Estudante Transcender: concluiu o Common Core.",
      note: "Só o staff pode isentar o estudante (Benefícios → Alimentação).",
      person,
    };
  }
  if (rejection?.paceSuspended) {
    return {
      tone: "pace",
      title: "Suspenso por pace",
      message: serverMessage ?? "Pace acima do limite permitido.",
      note: "A suspensão termina automaticamente quando o estudante cumprir o pace.",
      person,
      details: rejection.reason ? [{ label: "Motivo", value: rejection.reason }] : undefined,
    };
  }
  if (rejection) {
    return {
      tone: "error",
      title: "Estudante bloqueado",
      message: `${serverMessage ?? "Estudante bloqueado."} Não pode receber refeições.`,
      person,
      details: [
        {
          label: "Bloqueado até",
          value: rejection.blockedUntil
            ? new Date(rejection.blockedUntil).toLocaleDateString("pt-BR")
            : "Permanente",
        },
        ...(rejection.reason ? [{ label: "Motivo", value: rejection.reason }] : []),
      ],
    };
  }

  if (error instanceof ApiError && error.status === 404) {
    if (
      reception?.code === "MEAL_NOT_FOUND" ||
      (!reception?.code && /refei/i.test(error.message))
    ) {
      return {
        tone: "error",
        title: "Refeição não encontrada",
        message: error.message,
        note: "Esta refeição já não existe. Feche o scanner e volte à lista de refeições.",
      };
    }
    return {
      tone: "error",
      title: "Estudante sem conta",
      message: error.message,
      note: STUDENT_WITHOUT_ACCOUNT_MESSAGE,
      person,
    };
  }

  return unexpectedScanFeedback(error, person);
}
