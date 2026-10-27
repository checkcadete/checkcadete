import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserActionDataDto {
  @ApiProperty({ example: 'cm123abc' })
  id!: string;

  @ApiProperty({ example: 123456 })
  intraId!: number;

  @ApiProperty({ example: 'ateca' })
  login!: string;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;

  @ApiProperty({ example: true })
  isBlocked!: boolean;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z', nullable: true })
  blockedUntil!: Date | null;

  @ApiPropertyOptional({ example: 'Incumprimento das regras.', nullable: true })
  blockedReason!: string | null;
}

export class UserActionResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ example: 'Estudante bloqueado temporariamente.' })
  message!: string;

  @ApiProperty({ type: UserActionDataDto })
  data!: UserActionDataDto;
}
