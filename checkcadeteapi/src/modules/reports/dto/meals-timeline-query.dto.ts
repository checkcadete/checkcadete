import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MealType } from '../../../../generated/prisma/enums';
import { ReportPeriodDto } from './report-period.dto';

export type TimelineGroupBy = 'meal' | 'day' | 'week' | 'month';

export class MealsTimelineQueryDto extends ReportPeriodDto {
  @ApiPropertyOptional({ example: 21 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursusId?: number;

  @ApiPropertyOptional({ enum: MealType })
  @IsOptional()
  @IsEnum(MealType)
  type?: MealType;

  @ApiPropertyOptional({
    enum: ['meal', 'day', 'week', 'month'],
    default: 'day',
    description: 'Agrupamento temporal. "meal" = um ponto por refeição.',
  })
  @IsOptional()
  @IsEnum(['meal', 'day', 'week', 'month'])
  groupBy?: TimelineGroupBy = 'day';
}
