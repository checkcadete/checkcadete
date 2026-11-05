import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';

export class BlockedStudentDto {
  @ApiProperty({ example: 'cm123abc', description: 'ID local do estudante.' })
  id!: string;

  @ApiProperty({ example: 123456, description: 'ID do estudante no Intra.' })
  intraId!: number;

  @ApiProperty({ example: 'ateca' })
  login!: string;

  @ApiProperty({ example: 'antonio.teca@student.42luanda.com' })
  email!: string;

  @ApiPropertyOptional({ example: 'António', nullable: true })
  firstName?: string | null;

  @ApiPropertyOptional({ example: 'Teca', nullable: true })
  lastName?: string | null;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;

  @ApiPropertyOptional({
    example: 'https://cdn.intra.42.fr/users/medium_123.jpg',
    nullable: true,
  })
  imageUrl?: string | null;

  @ApiPropertyOptional({
    example: 21,
    description: 'Cursus actual do estudante.',
    nullable: true,
  })
  cursusId?: number | null;

  @ApiProperty({
    example: true,
    description:
      'Valor guardado (continua true num bloqueio temporário expirado).',
  })
  isBlocked!: boolean;

  @ApiProperty({
    example: true,
    description:
      'O bloqueio ainda tem efeito (permanente, ou temporário com data futura).',
  })
  isBlockActive!: boolean;

  @ApiProperty({
    example: false,
    description: 'Bloqueio temporário cuja data já passou: já não tem efeito.',
  })
  isExpired!: boolean;

  @ApiPropertyOptional({
    example: '2026-12-01T22:59:59.000Z',
    nullable: true,
    description: 'null = permanente.',
  })
  blockedUntil?: Date | null;

  @ApiPropertyOptional({ example: 'Motivo do bloqueio', nullable: true })
  blockedReason?: string | null;
}

export class BlockedStudentListResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: [BlockedStudentDto] })
  data!: BlockedStudentDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}
