import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StudentResponseDto {
  @ApiPropertyOptional({ example: 'cm123abc', description: 'ID local do estudante.', nullable: true })
  id?: string;

  @ApiProperty({ example: 123456, description: 'ID do estudante na plataforma Intra.' })
  intraId!: number;

  @ApiProperty({ example: 'ateca', description: 'Login do estudante.' })
  login!: string;

  @ApiProperty({ example: 'antonio.teca@student.42luanda.com', description: 'Email do estudante no Intra.' })
  email!: string;

  @ApiPropertyOptional({ example: 'António', nullable: true })
  firstName?: string | null;

  @ApiPropertyOptional({ example: 'Teca', nullable: true })
  lastName?: string | null;

  @ApiPropertyOptional({ example: 'https://cdn.intra.42.fr/users/medium_123.jpg', description: 'URL da imagem do estudante.', nullable: true })
  imageUrl?: string | null;

  @ApiProperty({ example: 'António Teca', description: 'Nome de apresentação do estudante.' })
  displayName!: string;

  @ApiPropertyOptional({ example: 21, description: 'ID do curso do estudante.', nullable: true })
  cursusId?: number | null;

  @ApiPropertyOptional({ example: '42cursus', description: 'Nome do curso do estudante.', nullable: true })
  cursusName?: string | null;

  @ApiPropertyOptional({ example: 'Transcender', description: 'Turma do estudante.', nullable: true })
  grade?: string | null;

  @ApiProperty({ example: 12.5, description: 'Nível do estudante no curso.' })
  level!: number;

  @ApiPropertyOptional({ example: '2024-01-15T08:00:00.000Z', description: 'Data de início no curso.', nullable: true })
  beginAt?: string | null;

  @ApiProperty({ example: true, description: 'Indica se o estudante está ativo.' })
  active!: boolean;

  @ApiProperty({ example: false, description: 'Indica se o estudante está bloqueado.' })
  isBlocked!: boolean;

  @ApiPropertyOptional({ example: '2023-10-10T10:00:00.000Z', nullable: true })
  blockedUntil?: Date | null;

  @ApiPropertyOptional({ example: 'Motivo do bloqueio', nullable: true })
  blockedReason?: string | null;
}
