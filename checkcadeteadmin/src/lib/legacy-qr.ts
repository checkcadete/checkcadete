/**
 * QR Codes CheckCadete no browser — SEM criptografia.
 *
 * A chave AES dos QR Codes (KEY_CRYPTO_QR_CODE) só existe no backend. Qualquer
 * chave num `NEXT_PUBLIC_*` acaba no bundle público e permitiria a qualquer
 * pessoa fabricar credenciais de estudante, por isso o admin nunca cifra nem
 * decifra QR Codes:
 *
 * - gerar o QR de um cadete: GET /users/courses/:cursusId/students/:login/qr
 *   (`fetchStudentQr` em lib/users/client.ts) devolve o valor já cifrado, que o
 *   admin apenas desenha (lib/qrcode.ts);
 * - registar uma refeição: POST /meals/:mealId/receptions com `{ qrCode }` — o
 *   texto lido, sem alterações (`registerMealReception` em lib/meals/client.ts);
 * - outros scanners: POST /users/qr/decode (`decodeStudentQr` em
 *   lib/users/client.ts) devolve a identidade validada pelo servidor.
 */

export interface LegacyStudentQr {
  type: "user";
  intraId: number;
  login: string;
  displayName: string;
  cursusId: string;
  campusId: string;
  /** Só os QR Codes antigos da aplicação móvel trazem a foto. */
  imageUrl: string | null;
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

  return {
    type: "user",
    intraId,
    login,
    displayName,
    cursusId,
    campusId,
    imageUrl: imageUrl || null,
  };
}

function parseLegacyPairPayload(
  value: string,
  prefix: string,
): [string, string] | null {
  if (!value.startsWith(prefix)) return null;

  const fields = value.slice(prefix.length).split("#");
  if (fields.length !== 2) return null;

  const [first, second] = fields;
  if (!first || !second) return null;

  return [first, second];
}

/**
 * Lê um payload CheckCadete **em claro** (utilizador, evento ou refeição).
 *
 * Não decifra nada: um QR Code cifrado (todos os de estudante emitidos pelo
 * backend) devolve null e tem de ser enviado ao servidor — ver o topo deste
 * ficheiro. Serve apenas para diagnóstico de payloads antigos em claro.
 *
 * @deprecated Os scanners devem enviar o texto lido ao backend.
 */
export function decodeLegacyQr(rawValue: string): LegacyQrPayload | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  const student = parseLegacyStudentPayload(raw);
  if (student) return student;

  const event = parseLegacyPairPayload(raw, LEGACY_EVENT_PREFIX);
  if (event) return { type: "event", eventId: event[0], staffId: event[1] };

  const meal = parseLegacyPairPayload(raw, LEGACY_MEAL_PREFIX);
  if (meal) return { type: "meal", mealId: meal[0], staffId: meal[1] };

  return null;
}
