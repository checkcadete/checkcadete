export const MEAL_TYPES = [
  "BREAKFAST",
  "MORNING_SNACK",
  "LUNCH",
  "AFTERNOON_SNACK",
  "DINNER",
] as const;

export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: "Pequeno-almoço",
  MORNING_SNACK: "Lanche da manhã",
  LUNCH: "Almoço",
  AFTERNOON_SNACK: "Lanche da tarde",
  DINNER: "Jantar",
};

export interface Meal {
  id: string;
  name: string;
  type: MealType;
  quantity: number;
  cursusId: number;
  imageKey: string | null;
  /** URL assinado (temporário) da foto; null quando a refeição não tem foto. */
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MealQuery {
  cursusId?: number;
  type?: MealType;
  page?: number;
  perPage?: number;
}

export interface MealPayload {
  name: string;
  type: MealType;
  quantity: number;
  cursusId: number;
  /** Foto capturada pela câmara no momento do registo da refeição. */
  image?: Blob;
}

export type UpdateMealPayload = Partial<MealPayload>;

export interface MealReceptionStudent {
  id: string;
  intraId: number;
  login: string;
  displayName: string;
  imageUrl: string | null;
}

export interface MealReception {
  id: string;
  receivedAt: string;
  student: MealReceptionStudent;
}

/**
 * Corpo de POST /meals/:mealId/receptions: o texto lido do QR Code, sem
 * alterações. O backend decifra-o e valida campus e curso (a chave nunca vem
 * para o browser).
 */
export interface MealReceptionQrPayload {
  qrCode: string;
}

/** `code` das recusas de POST /meals/:mealId/receptions. */
export type MealReceptionRejectionCode =
  | "INVALID_QR"
  | "MEAL_NOT_FOUND"
  | "STUDENT_NOT_FOUND"
  | "CAMPUS_MISMATCH"
  | "CURSUS_MISMATCH"
  | "BLOCKED"
  | "BENEFIT_RESTRICTED"
  | "ALREADY_RECEIVED";

/** Corpo de erro de POST /meals/:mealId/receptions (para além de `message`). */
export interface MealReceptionRejection {
  code?: MealReceptionRejectionCode;
  alreadyReceived?: boolean;
  /** Hora do primeiro levantamento (só em ALREADY_RECEIVED). */
  receivedAt?: string | null;
  /** Quem foi lido, quando o servidor o identificou (login/nome podem faltar). */
  student?: {
    id?: string;
    intraId: number;
    login: string | null;
    displayName: string | null;
    imageUrl: string | null;
  };
}

export interface MealReceptionResult {
  success: boolean;
  message: string;
  alreadyReceived: boolean;
  data: {
    id: string;
    mealId: string;
    receivedAt: string;
    student: MealReceptionStudent;
  };
}

export interface MealReviewUser {
  id: string;
  login: string;
  displayName: string;
  imageUrl: string | null;
}

export interface MealReview {
  id: string;
  rating: number;
  comment: string | null;
  isAnonymous: boolean;
  createdAt: string;
  /** null quando a avaliação foi feita de forma anónima. */
  user: MealReviewUser | null;
}

export interface MealReviewsSummary {
  total: number;
  average: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}
