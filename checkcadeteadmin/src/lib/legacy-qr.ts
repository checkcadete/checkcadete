"use client";

import CryptoJS from "crypto-js";

export interface LegacyStudentQr {
  type: "user";
  intraId: number;
  login: string;
  displayName: string;
  cursusId: string;
  campusId: string;
  imageUrl: string;
}

export interface LegacyEventQr {
  type: "event";
  eventId: string;
  staffId: string;
}

export interface LegacyMealQr {
  type: "meal";
  mealId: string;
  staffId: string;
}

export type LegacyQrPayload = LegacyStudentQr | LegacyEventQr | LegacyMealQr;

const LEGACY_USER_PREFIX = "cc42user";
const LEGACY_EVENT_PREFIX = "cc42event";
const LEGACY_MEAL_PREFIX = "cc42meal";

/**
 * The mobile application converts its key to UTF-8 bytes and encrypts with
 * AES-ECB + PKCS#7 using a raw Base64 ciphertext. CryptoJS's passphrase API
 * derives a different key, so it cannot be used for these QR values.
 *
 * `NEXT_PUBLIC_LEGACY_QR_AES_KEY` must contain the value provisioned in the
 * old application.
 */
const legacyKey = process.env.NEXT_PUBLIC_LEGACY_QR_AES_KEY;

function decryptBase64AesEcb(base64Ciphertext: string): string {
  if (!legacyKey) return "";
  return CryptoJS.AES.decrypt(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { ciphertext: CryptoJS.enc.Base64.parse(base64Ciphertext) } as any,
    CryptoJS.enc.Utf8.parse(legacyKey),
    {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    },
  ).toString(CryptoJS.enc.Utf8);
}

/**
 * ID do campus 42 Luanda. Espelha o `filter[campus_id]: 68` que o backend fixa
 * ao consultar o Intra — todos os estudantes listados são deste campus. Se um
 * dia houver outro campus, este valor tem de mudar aqui e no backend.
 */
export const LUANDA_CAMPUS_ID = 68;

export interface StudentQrInput {
  intraId: number;
  login: string;
  displayName: string;
  cursusId?: number | null;
  imageUrl?: string | null;
  campusId?: number | null;
}

function encryptBase64AesEcb(plainText: string): string | null {
  if (!legacyKey) return null;
  return CryptoJS.AES.encrypt(
    CryptoJS.enc.Utf8.parse(plainText),
    CryptoJS.enc.Utf8.parse(legacyKey),
    { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 },
  ).ciphertext.toString(CryptoJS.enc.Base64);
}

export type StudentQrProblem =
  "missing-key" | "missing-identity" | "missing-cursus" | "missing-image";

/**
 * Explica porque é que um estudante não pode ter QR Code, ou null se puder.
 *
 * `imageUrl` entra na lista porque o backend valida o campo com `@IsUrl()` e
 * `@IsNotEmpty()` em MealReceptionQrDto: um QR sem foto é lido pelo scanner
 * mas recusado com 400 ao registar a recepção. Mais vale não o imprimir.
 */
export function describeStudentQrProblem(student: StudentQrInput): StudentQrProblem | null {
  if (!legacyKey) return "missing-key";
  if (!Number.isSafeInteger(student.intraId) || student.intraId <= 0) return "missing-identity";
  if (!student.login?.trim() || !student.displayName?.trim()) return "missing-identity";
  if (!student.cursusId) return "missing-cursus";
  if (!student.imageUrl?.trim()) return "missing-image";
  return null;
}

export const STUDENT_QR_PROBLEM_LABELS: Record<StudentQrProblem, string> = {
  "missing-key": "NEXT_PUBLIC_LEGACY_QR_AES_KEY não está configurada.",
  "missing-identity": "Faltam dados de identidade do estudante no Intra.",
  "missing-cursus": "O estudante não tem curso associado no Intra.",
  "missing-image": "O estudante não tem foto no Intra — o backend recusa o QR sem ela.",
};

/**
 * Gera o QR Code de credencial do estudante no mesmo formato que a aplicação
 * móvel: payload `cc42user<id>#<login>#<nome>#<cursus>#<campus>#<foto>`
 * cifrado em AES-ECB e codificado em Base64.
 *
 * Devolve null quando faltam dados — ver `describeStudentQrProblem`.
 */
export function encodeLegacyStudentQr(student: StudentQrInput): string | null {
  if (describeStudentQrProblem(student) !== null) return null;

  // "#" é o separador dos campos: se aparecesse dentro de um deles o payload
  // ficaria com 7 campos e o parser rejeitava-o. O nome só é usado para o
  // texto que o scanner mostra, por isso limpá-lo é inofensivo.
  const sanitize = (value: string) => value.trim().replaceAll("#", "");

  const payload = [
    `${LEGACY_USER_PREFIX}${student.intraId}`,
    sanitize(student.login),
    sanitize(student.displayName),
    String(student.cursusId),
    String(student.campusId ?? LUANDA_CAMPUS_ID),
    sanitize(student.imageUrl!),
  ].join("#");

  return encryptBase64AesEcb(payload);
}

function parseLegacyStudentPayload(value: string): LegacyStudentQr | null {
  if (!value.startsWith(LEGACY_USER_PREFIX)) return null;

  const fields = value.slice(LEGACY_USER_PREFIX.length).split("#");
  if (fields.length !== 6) return null;

  const [id, login, displayName, cursusId, campusId, imageUrl] = fields;
  const intraId = Number(id);
  if (
    !Number.isSafeInteger(intraId) ||
    intraId <= 0 ||
    !login ||
    !displayName ||
    !cursusId ||
    !campusId
  ) {
    return null;
  }

  return { type: "user", intraId, login, displayName, cursusId, campusId, imageUrl };
}

function parseLegacyEventPayload(value: string): LegacyEventQr | null {
  if (!value.startsWith(LEGACY_EVENT_PREFIX)) return null;

  const fields = value.slice(LEGACY_EVENT_PREFIX.length).split("#");
  if (fields.length !== 2) return null;

  const [eventId, staffId] = fields;
  if (!eventId || !staffId) return null;

  return { type: "event", eventId, staffId };
}

function parseLegacyMealPayload(value: string): LegacyMealQr | null {
  if (!value.startsWith(LEGACY_MEAL_PREFIX)) return null;

  const fields = value.slice(LEGACY_MEAL_PREFIX.length).split("#");
  if (fields.length !== 2) return null;

  const [mealId, staffId] = fields;
  if (!mealId || !staffId) return null;

  return { type: "meal", mealId, staffId };
}

function parseLegacyPayload(value: string): LegacyQrPayload | null {
  return (
    parseLegacyStudentPayload(value) ||
    parseLegacyEventPayload(value) ||
    parseLegacyMealPayload(value)
  );
}

/** Returns the student's Intra ID from a valid encrypted CheckCadete QR. */
export function decodeLegacyStudentQr(rawValue: string): LegacyStudentQr | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  // Also accept a plain legacy payload: this is useful for a migration and
  // lets the format be diagnosed without relaxing validation of its fields.
  const plainPayload = parseLegacyStudentPayload(raw);
  if (plainPayload) return plainPayload;

  if (!legacyKey) return null;

  try {
    const decrypted = decryptBase64AesEcb(raw);
    return parseLegacyStudentPayload(decrypted);
  } catch {
    return null;
  }
}

/**
 * Decodes a legacy CheckCadete QR code payload (user, event, or meal).
 * Returns the parsed payload with type information, or null if invalid.
 */
export function decodeLegacyQr(rawValue: string): LegacyQrPayload | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  // First try plain text (for migration/debugging)
  const plainPayload = parseLegacyPayload(raw);
  if (plainPayload) return plainPayload;

  // Then try encrypted payload
  if (!legacyKey) return null;

  try {
    const decrypted = decryptBase64AesEcb(raw);
    return parseLegacyPayload(decrypted);
  } catch {
    return null;
  }
}
