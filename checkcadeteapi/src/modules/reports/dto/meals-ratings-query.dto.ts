import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MealType } from '../../../../generated/prisma/enums';
import { ReportPeriodDto } from './report-period.dto';

export class MealsRatingsQueryDto extends ReportPeriodDto {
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

  @ApiPropertyOptional({ example: 10, default: 10, description: 'Limite do ranking.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
