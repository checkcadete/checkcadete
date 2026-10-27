import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

export class ReportPeriodDto {
  @ApiPropertyOptional({
    example: '2026-09-01T00:00:00.000Z',
    description: 'Início do período (ISO 8601). Sem valor = sem limite inferior.',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-09-30T23:59:59.999Z',
    description: 'Fim do período (ISO 8601). Sem valor = sem limite superior.',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}
