import { BadRequestException, ValidationError } from '@nestjs/common';

/*
 * Traduz para português as mensagens por omissão do class-validator (que vêm em inglês),
 * para que os painéis mostrem ao utilizador um erro compreensível.
 *
 * Mensagens personalizadas nos DTOs ({ message: '...' }) são mantidas tal como estão:
 * só se traduz quando a mensagem segue o formato inglês por omissão
 * ("<campo> must ...", "<campo> should ...", "property <campo> should not exist").
 */

const DEFAULT_MESSAGE = /\b(must|should|has to)\b/;

/** Extrai o primeiro número da mensagem inglesa (ex.: "shorter than or equal to 120 characters"). */
function firstNumber(message: string): string | undefined {
  return message.match(/-?\d+(\.\d+)?/)?.[0];
}

/** Extrai a lista de valores aceites ("one of the following values: A, B"). */
function allowedValues(message: string): string | undefined {
  return message.split('following values:')[1]?.trim();
}

type Translator = (field: string, message: string) => string;

const TRANSLATIONS: Record<string, Translator> = {
  isNotEmpty: (f) => `O campo "${f}" é obrigatório.`,
  isDefined: (f) => `O campo "${f}" é obrigatório.`,
  arrayNotEmpty: (f) => `O campo "${f}" não pode estar vazio.`,
  isString: (f) => `O campo "${f}" tem de ser texto.`,
  isInt: (f) => `O campo "${f}" tem de ser um número inteiro.`,
  isNumber: (f) => `O campo "${f}" tem de ser um número válido.`,
  isPositive: (f) => `O campo "${f}" tem de ser um número positivo.`,
  isBoolean: (f) => `O campo "${f}" tem de ser verdadeiro ou falso.`,
  isEmail: (f) => `O campo "${f}" tem de ser um email válido.`,
  isUrl: (f) => `O campo "${f}" tem de ser um URL válido.`,
  isUuid: (f) => `O campo "${f}" tem de ser um identificador válido.`,
  isDateString: (f) => `O campo "${f}" tem de ser uma data válida (ISO 8601).`,
  isIso8601: (f) => `O campo "${f}" tem de ser uma data válida (ISO 8601).`,
  isDate: (f) => `O campo "${f}" tem de ser uma data válida.`,
  isArray: (f) => `O campo "${f}" tem de ser uma lista.`,
  isObject: (f) => `O campo "${f}" tem de ser um objecto.`,
  isEnum: (f, m) => {
    const values = allowedValues(m);
    return values
      ? `O campo "${f}" tem de ser um dos valores: ${values}.`
      : `O campo "${f}" tem um valor inválido.`;
  },
  isIn: (f, m) => {
    const values = allowedValues(m);
    return values
      ? `O campo "${f}" tem de ser um dos valores: ${values}.`
      : `O campo "${f}" tem um valor inválido.`;
  },
  min: (f, m) =>
    `O campo "${f}" não pode ser inferior a ${firstNumber(m) ?? 'o mínimo permitido'}.`,
  max: (f, m) =>
    `O campo "${f}" não pode ser superior a ${firstNumber(m) ?? 'o máximo permitido'}.`,
  minLength: (f, m) =>
    `O campo "${f}" tem de ter pelo menos ${firstNumber(m) ?? '?'} caracteres.`,
  maxLength: (f, m) =>
    `O campo "${f}" não pode ter mais de ${firstNumber(m) ?? '?'} caracteres.`,
  isLength: (f, m) =>
    m.includes('shorter')
      ? `O campo "${f}" não pode ter mais de ${firstNumber(m) ?? '?'} caracteres.`
      : `O campo "${f}" tem de ter pelo menos ${firstNumber(m) ?? '?'} caracteres.`,
  arrayMinSize: (f, m) =>
    `O campo "${f}" tem de ter pelo menos ${firstNumber(m) ?? '?'} elemento(s).`,
  arrayMaxSize: (f, m) =>
    `O campo "${f}" não pode ter mais de ${firstNumber(m) ?? '?'} elemento(s).`,
  matches: (f) => `O campo "${f}" tem um formato inválido.`,
  whitelistValidation: (f) => `O campo "${f}" não é permitido.`,
  nestedValidation: (f) =>
    `O campo "${f}" tem de ser um objecto ou uma lista válida.`,
};

function translate(constraint: string, field: string, message: string): string {
  if (!DEFAULT_MESSAGE.test(message)) return message; // mensagem personalizada do DTO
  const translator = TRANSLATIONS[constraint];
  const translated = translator
    ? translator(field, message)
    : `O campo "${field}" é inválido.`;
  // "each value in tags must be ..." → aplica-se a cada elemento da lista
  return message.startsWith('each value in ')
    ? translated.replace(/^O campo/, 'Cada valor do campo')
    : translated;
}

function collectMessages(errors: ValidationError[], parentPath = ''): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    for (const [constraint, message] of Object.entries(
      error.constraints ?? {},
    )) {
      messages.push(translate(constraint, path, message));
    }
    if (error.children?.length) {
      messages.push(...collectMessages(error.children, path));
    }
  }
  return messages;
}

/** exceptionFactory do ValidationPipe global: mantém o formato { statusCode, message: string[], error }. */
export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException(collectMessages(errors));
}
