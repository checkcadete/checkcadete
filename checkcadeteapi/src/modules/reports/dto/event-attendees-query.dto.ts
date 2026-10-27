import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { ReportPeriodDto } from './report-period.dto';

export class EventAttendeesQueryDto extends ReportPeriodDto {
  @ApiPropertyOptional({
    enum: ['present', 'checkinonly', 'absent'],
    description: 'Filtro de status de presença. Sem valor = todos.',
  })
  @IsOptional()
  status?: 'present' | 'checkinonly' | 'absent';

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ example: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  perPage = 100;
}
