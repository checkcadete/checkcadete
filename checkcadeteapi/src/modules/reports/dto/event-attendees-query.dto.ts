import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ReportPeriodDto } from './report-period.dto';

export const ATTENDEE_STATUSES = ['present', 'checkinonly', 'absent'] as const;

export type AttendeeStatus = (typeof ATTENDEE_STATUSES)[number];

export class EventAttendeesQueryDto extends ReportPeriodDto {
  @ApiPropertyOptional({
    enum: [...ATTENDEE_STATUSES],
    description: 'Filtro de status de presença. Sem valor = todos.',
  })
  @IsOptional()
  @IsIn([...ATTENDEE_STATUSES], {
    message: `status deve ser um de: ${ATTENDEE_STATUSES.join(', ')}.`,
  })
  status?: AttendeeStatus;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ example: 100, default: 100, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage = 100;
}
