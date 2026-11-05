import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

import { STUDENT_QR_MAX_LENGTH } from '../../users/utils/student-qr.util';

/*
 * Corpo de POST /meals/:mealId/receptions.
 *
 * Forma recomendada: `qrCode` com o texto lido do QR Code, tal como vem do
 * leitor. O backend decifra-o e valida-o (a chave só existe no servidor).
 *
 * Forma antiga (mantida por compatibilidade): `intraId`, `campusId` e
 * `cursusId` já decifrados pelo cliente. Só é usada quando `qrCode` não é enviado.
 */
export class MealReceptionQrDto {
  @ApiPropertyOptional({
    example: 'k3Jt0q7kQb9...==',
    description:
      'Texto lido do QR Code do estudante, sem alterações (cifrado). Quando é enviado, intraId/campusId/cursusId são ignorados.',
    maxLength: STUDENT_QR_MAX_LENGTH,
  })
  @ValidateIf((dto: MealReceptionQrDto) => dto.qrCode !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(STUDENT_QR_MAX_LENGTH)
  qrCode?: string;

  @ApiPropertyOptional({
    example: 123456,
    description:
      'Obsoleto — enviar qrCode. ID do estudante no Intra (obrigatório sem qrCode).',
    deprecated: true,
  })
  @ValidateIf((dto: MealReceptionQrDto) => dto.qrCode === undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  intraId?: number;

  @ApiPropertyOptional({
    example: 68,
    description:
      'Obsoleto — enviar qrCode. ID do campus no Intra (obrigatório sem qrCode).',
    deprecated: true,
  })
  @ValidateIf((dto: MealReceptionQrDto) => dto.qrCode === undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  campusId?: number;

  @ApiPropertyOptional({
    example: 21,
    description:
      'Obsoleto — enviar qrCode. ID do curso no Intra (obrigatório sem qrCode).',
    deprecated: true,
  })
  @ValidateIf((dto: MealReceptionQrDto) => dto.qrCode === undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursusId?: number;
}
