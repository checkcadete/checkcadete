import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { STUDENT_QR_MAX_LENGTH } from '../../users/utils/student-qr.util';

/*
 * Corpo do check-in/checkout de eventos da Intra.
 *
 * - `qrCode`: texto lido do QR Code do estudante, tal como vem do leitor (cifrado).
 *   O backend decifra-o — a chave só existe no servidor.
 * - `intraId`: registo manual (o staff escolhe o estudante na lista de inscritos).
 *   Só é usado quando `qrCode` não é enviado.
 */
export class EventAttendanceScanDto {
  @ApiPropertyOptional({
    example: 'k3Jt0q7kQb9...==',
    description:
      'Texto lido do QR Code do estudante, sem alterações (cifrado). Quando é enviado, intraId é ignorado.',
    maxLength: STUDENT_QR_MAX_LENGTH,
  })
  @ValidateIf((dto: EventAttendanceScanDto) => dto.qrCode !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(STUDENT_QR_MAX_LENGTH)
  qrCode?: string;

  @ApiPropertyOptional({
    description:
      'ID do estudante no Intra, para o registo manual (obrigatório sem qrCode).',
    example: 123456,
  })
  @ValidateIf((dto: EventAttendanceScanDto) => dto.qrCode === undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  intraId?: number;
}
