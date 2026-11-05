import type {
  QrScanDetail,
  QrScanFeedback,
  QrScanModeOption,
  QrScanPerson,
} from "@/components/ui/QrScannerScreen";
import { ApiError } from "@/lib/http/errors";

export type AttendanceMode = "checkin" | "checkout";

/** Selector do scanner de presenças. Entrada e saída nunca se adivinham. */
export const ATTENDANCE_MODES: QrScanModeOption[] = [
  { value: "checkin", label: "Entrada", icon: "LogIn" },
  { value: "checkout", label: "Saída", icon: "LogOut" },
];

export function attendanceDetails(
  checkedInAt: string | null | undefined,
  checkedOutAt: string | null | undefined,
): QrScanDetail[] {
  return [
    { label: "Entrada", value: formatScanTime(checkedInAt) },
    { label: "Saída", value: formatScanTime(checkedOutAt) },
  ];
}

/** Hora curta (HH:MM) para os cartões do scanner. */
export function formatScanTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Luanda" });
}

/** O backend só conhece quem já entrou uma vez no CheckCadete (404 no scan). */
export const STUDENT_WITHOUT_ACCOUNT_MESSAGE =
  "Este cadete ainda não entrou no CheckCadete. Peça-lhe que inicie sessão na aplicação uma vez e volte a ler o QR Code.";

/**
 * Falhas que não são uma recusa da regra de negócio: sessão, permissões do
 * staff, servidor ou rede. Nunca dão a leitura como aceite.
 */
export function unexpectedScanFeedback(error: unknown, person?: QrScanPerson): QrScanFeedback {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        tone: "error",
        title: "Sessão expirada",
        message: "Inicie sessão novamente e volte a ler o QR Code.",
        person,
      };
    }
    if (error.status === 403) {
      return {
        tone: "error",
        title: "Sem permissão",
        // O RolesGuard explica qual a permissão em falta (ex.: gerir "Refeições").
        message: error.message || "A sua conta não tem permissão para fazer este registo.",
        person,
      };
    }
    return { tone: "error", title: "Não foi possível registar", message: error.message, person };
  }
  return {
    tone: "error",
    title: "Sem ligação ao servidor",
    message: "Verifique a internet e volte a ler o QR Code. O registo não foi feito.",
    person,
  };
}

/**
 * 409 do check-in/check-out (eventos da Intra e eventos geridos). O título
 * resume o caso; a mensagem é a do servidor, que é quem decide.
 */
export function attendanceConflictFeedback(
  error: ApiError,
  person?: QrScanPerson,
  details?: QrScanDetail[],
): QrScanFeedback {
  const message = error.message;
  const text = message.toLowerCase();

  // Primeiro o evento encerrado: a mensagem também fala em "check-in".
  if (text.includes("cancelado") || text.includes("concluído")) {
    return { tone: "error", title: "Evento encerrado", message, person };
  }

  let title = "Registo recusado";
  if (text.includes("ainda não")) title = "Ainda não fez check-in";
  else if (text.includes("check-in")) title = "Já fez check-in";
  else if (text.includes("check-out") || text.includes("checkout")) title = "Já fez check-out";

  return { tone: "warning", title, message, person, details };
}
