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
  /** Só na resposta do registo. null quando não há dados de pace. */
  pace?: MealReceptionPace | null;
}

export interface MealReceptionPace {
  pace: number | null;
  milestone: number | null;
  isFrozen: boolean;
  exempt: boolean;
  paceUpdatedAt: string | null;
}

export interface MealReception {
  id: string;
  receivedAt: string;
  student: MealReceptionStudent;
}

/** Dados descodificados do QR Code do estudante, enviados para o registo da recepção. */
export interface MealReceptionQrPayload {
  intraId: number;
  campusId: number;
  cursusId: number;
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
  displayName: string;
  imageUrl: string | null;
}

export interface MealReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  /** null quando a avaliação foi feita de forma anónima. */
  user: MealReviewUser | null;
}

export interface MealReviewsSummary {
  total: number;
  average: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}
