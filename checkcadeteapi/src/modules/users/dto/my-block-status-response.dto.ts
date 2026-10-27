import { ApiProperty } from '@nestjs/swagger';

export class MyBlockStatusDto {
  @ApiProperty({
    example: true,
    description: 'true quando existe um bloqueio manual activo. Um bloqueio temporário já expirado devolve false.',
  })
  isBlocked!: boolean;

  @ApiProperty({
    example: false,
    description: 'true quando o bloqueio activo não tem data de fim.',
  })
  isPermanent!: boolean;

  @ApiProperty({
    example: '2026-12-31T23:59:59.000Z',
    nullable: true,
    type: String,
    format: 'date-time',
    description: 'Data/hora em que o bloqueio termina. null quando não há bloqueio activo ou é permanente.',
  })
  blockedUntil!: Date | null;

  @ApiProperty({
    example: 'Incumprimento das regras.',
    nullable: true,
    type: String,
    description: 'Motivo do bloqueio. null quando não há bloqueio activo.',
  })
  reason!: string | null;
}

export class MyBlockStatusResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: MyBlockStatusDto })
  data!: MyBlockStatusDto;
}
