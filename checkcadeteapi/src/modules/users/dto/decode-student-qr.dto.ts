import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { STUDENT_QR_MAX_LENGTH } from '../utils/student-qr.util';

export class DecodeStudentQrDto {
  @ApiProperty({
    example: 'k3Jt0q7kQb9...==',
    description: 'Texto lido do QR Code, sem alterações (cifrado).',
    maxLength: STUDENT_QR_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(STUDENT_QR_MAX_LENGTH)
  qrCode!: string;
}
