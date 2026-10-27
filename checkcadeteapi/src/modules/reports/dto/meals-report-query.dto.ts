import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MealType } from '../../../../generated/prisma/enums';
import { ReportPeriodDto } from './report-period.dto';

export class MealsReportQueryDto extends ReportPeriodDto {
  @ApiPropertyOptional({ example: 21, description: 'Filtro por cursusId.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursusId?: number;

  @ApiPropertyOptional({ enum: MealType, description: 'Filtro por tipo de refeição.' })
  @IsOptional()
  @IsEnum(MealType)
  type?: MealType;
}
