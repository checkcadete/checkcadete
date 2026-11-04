import type { QrScanFeedback, QrScanPerson } from "@/components/ui/QrScannerScreen";
import { ApiError } from "@/lib/http/errors";
import {
  STUDENT_WITHOUT_ACCOUNT_MESSAGE,
  formatScanTime,
  unexpectedScanFeedback,
} from "@/lib/scanner/feedback";
import { readBlockedRejection } from "@/lib/users/block";

/**
 * Cartão do scanner para uma recepção recusada, fiel às respostas de
 * POST /meals/:mealId/receptions:
 * - 409 `alreadyReceived`: já levantou esta refeição;
 * - 403 com `frozen` / `paceSuspended`: suspensões automáticas;
 * - 403 com `reason`/`blockedUntil`: bloqueio manual;
 * - 404: estudante sem conta no CheckCadete, ou refeição apagada.
 *
 * `previousReceivedAt` é a hora que a lista do curso já conhece, para o
 * balcão ver quando foi a primeira entrega.
 */
export function mealScanErrorFeedback(
  error: unknown,
  person: QrScanPerson,
  previousReceivedAt: string | null,
): QrScanFeedback {
  if (error instanceof ApiError && error.status === 409) {
    return {
      tone: "warning",
      title: "Já recebeu esta refeição",
      message: "Não entregue outra refeição a este cadete.",
      person,
      details: previousReceivedAt
        ? [{ label: "Levantou às", value: formatScanTime(previousReceivedAt) }]
        : undefined,
    };
  }

  const rejection = readBlockedRejection(error);
  if (rejection?.frozen) {
    return {
      tone: "freeze",
      title: "Estudante em freeze",
      message: "Sem direito a refeições enquanto durar o freeze.",
      note: "Os benefícios voltam automaticamente quando o freeze terminar.",
      person,
    };
  }
  if (rejection?.paceSuspended) {
    return {
      tone: "pace",
      title: "Suspenso por pace",
      message: rejection.reason ?? "Pace acima do limite permitido.",
      note: "A suspensão termina automaticamente quando o estudante cumprir o pace.",
      person,
    };
  }
  if (rejection) {
    return {
      tone: "error",
      title: "Estudante bloqueado",
      message: "Não pode receber refeições.",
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
    if (/refei/i.test(error.message)) {
      return {
        tone: "error",
        title: "Refeição não encontrada",
        message: "Esta refeição já não existe. Feche o scanner e volte à lista de refeições.",
      };
    }
    return {
      tone: "error",
      title: "Estudante sem conta",
      message: STUDENT_WITHOUT_ACCOUNT_MESSAGE,
      person,
    };
  }

  return unexpectedScanFeedback(error, person);
}
