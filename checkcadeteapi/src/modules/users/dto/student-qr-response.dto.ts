import { ApiProperty } from '@nestjs/swagger';

export class StudentQrDataDto {
  @ApiProperty({
    example: 'U2FsdGVkX1+3v0...',
    description:
      'Conteúdo do QR Code, já cifrado pelo backend (o mesmo de GET /users/me/qr e do PDF da turma). O cliente só o desenha; nunca o deve tentar decifrar.',
  })
  qrCode!: string;

  @ApiProperty({ example: 123456, description: 'ID do estudante no Intra.' })
  intraId!: number;

  @ApiProperty({ example: 'ateca', description: 'Login do estudante.' })
  login!: string;

  @ApiProperty({
    example: 'António Teca',
    description: 'Nome de apresentação do estudante.',
  })
  displayName!: string;

  @ApiProperty({ example: 21, description: 'ID do cursus gravado no QR Code.' })
  cursusId!: number;

  @ApiProperty({
    example: 68,
    description: 'ID do campus gravado no QR Code (42 Luanda).',
  })
  campusId!: number;
}

export class StudentQrResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: StudentQrDataDto })
  data!: StudentQrDataDto;
}

export class DecodedStudentQrDto {
  @ApiProperty({ example: 123456, description: 'ID do estudante no Intra.' })
  intraId!: number;

  @ApiProperty({ example: 'ateca' })
  login!: string;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;

  @ApiProperty({ example: 21, description: 'ID do cursus gravado no QR Code.' })
  cursusId!: number;

  @ApiProperty({ example: 68, description: 'ID do campus gravado no QR Code.' })
  campusId!: number;
}

export class DecodeStudentQrResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: DecodedStudentQrDto })
  data!: DecodedStudentQrDto;
}
