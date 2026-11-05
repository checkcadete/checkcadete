// Campus 42 Luanda na Intra. Usado no conteúdo do QR Code do estudante.
export const STUDENT_QR_CAMPUS_ID = 68;

// Opções de renderização partilhadas pelos QR Codes de estudante (PDF e imagem individual)
export const STUDENT_QR_OPTIONS = {
  errorCorrectionLevel: 'M',
  margin: 1,
} as const;

const STUDENT_QR_PREFIX = 'cc42user';
const STUDENT_QR_SEPARATOR = '#';

// Tamanho máximo aceite para o texto lido de um QR Code (o QR real tem ~100-200 caracteres).
export const STUDENT_QR_MAX_LENGTH = 1024;

// "#" é o separador dos campos: se aparecesse no login ou no nome, o QR ficava
// com campos a mais e o leitor rejeitava-o. O nome só serve para mostrar no
// scanner, por isso retirá-lo é inofensivo.
const sanitizeQrField = (value: string | undefined): string =>
  (value ?? '').split(STUDENT_QR_SEPARATOR).join('').trim();

/*
 * Conteúdo (ainda por criptografar) do QR Code do estudante:
 * cc42user<intraId>#<login>#<displayName>#<cursusId>#<campusId>#
 * Tem de ser igual em todos os sítios onde o QR é gerado, porque o leitor depende deste formato.
 * O 6.º campo (vazio) era a foto nos QR Codes da aplicação móvel antiga.
 */
export function buildStudentQrData(student: {
  intraId: number | undefined;
  login: string | undefined;
  displayName: string | undefined;
  cursusId: number | undefined;
}): string {
  return (
    STUDENT_QR_PREFIX +
    student.intraId +
    STUDENT_QR_SEPARATOR +
    sanitizeQrField(student.login) +
    STUDENT_QR_SEPARATOR +
    sanitizeQrField(student.displayName) +
    STUDENT_QR_SEPARATOR +
    student.cursusId +
    STUDENT_QR_SEPARATOR +
    STUDENT_QR_CAMPUS_ID +
    STUDENT_QR_SEPARATOR
  );
}

export interface StudentQrPayload {
  intraId: number;
  login: string;
  displayName: string;
  cursusId: number;
  campusId: number;
}

const toPositiveInt = (value: string): number | null => {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

/*
 * Lê o conteúdo já decifrado do QR Code do estudante (formato de buildStudentQrData,
 * ou o da aplicação móvel antiga, que traz a foto no 6.º campo).
 * Devolve null quando o texto não é a credencial de um estudante.
 */
export function parseStudentQrData(value: string): StudentQrPayload | null {
  if (!value.startsWith(STUDENT_QR_PREFIX)) {
    return null;
  }

  const fields = value
    .slice(STUDENT_QR_PREFIX.length)
    .split(STUDENT_QR_SEPARATOR);

  if (fields.length !== 6) {
    return null;
  }

  const [id, login, displayName, cursus, campus] = fields;
  const intraId = toPositiveInt(id);
  const cursusId = toPositiveInt(cursus);
  const campusId = toPositiveInt(campus);

  if (
    intraId === null ||
    cursusId === null ||
    campusId === null ||
    !login ||
    !displayName
  ) {
    return null;
  }

  return { intraId, login, displayName, cursusId, campusId };
}
