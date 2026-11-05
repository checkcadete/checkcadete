import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { decrypt, encrypt } from './AESUtil';
import {
  buildStudentQrData,
  parseStudentQrData,
  STUDENT_QR_MAX_LENGTH,
  StudentQrPayload,
} from './student-qr.util';

// A chave (KEY_CRYPTO_QR_CODE) só existe no backend: cifrar e decifrar o QR do
// estudante acontece sempre aqui, nunca no browser, para ninguém conseguir
// fabricar uma credencial válida.

export function encodeStudentQr(
  student: Parameters<typeof buildStudentQrData>[0],
  config: ConfigService,
): string | null {
  return encrypt(buildStudentQrData(student), config);
}

export const INVALID_STUDENT_QR_MESSAGE =
  'QR Code inválido. Este código não é a credencial CheckCadete de um estudante.';

// Decifra e valida o texto lido de um QR Code. Só aceita o valor cifrado:
// um payload em claro seria trivial de forjar.
export function decodeStudentQr(
  rawValue: string,
  config: ConfigService,
): StudentQrPayload {
  const raw = (rawValue ?? '').trim();

  if (
    !raw ||
    raw.length > STUDENT_QR_MAX_LENGTH ||
    !/^[A-Za-z0-9+/=\s]+$/.test(raw)
  ) {
    throw new BadRequestException({
      message: INVALID_STUDENT_QR_MESSAGE,
      code: 'INVALID_QR',
    });
  }

  const decrypted = decrypt(raw.replace(/\s+/g, ''), config);
  const payload = decrypted ? parseStudentQrData(decrypted) : null;

  if (!payload) {
    throw new BadRequestException({
      message: INVALID_STUDENT_QR_MESSAGE,
      code: 'INVALID_QR',
    });
  }

  return payload;
}
