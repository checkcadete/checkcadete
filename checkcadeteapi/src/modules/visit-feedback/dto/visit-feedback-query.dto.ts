import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { VisitFeedbackFilterDto } from './visit-feedback-filter.dto';
import {
  VISIT_FEEDBACK_LIST_INCLUDES,
  VISIT_FEEDBACK_SORT_FIELDS,
} from '../visit-feedback.constants';
import type {
  VisitFeedbackListInclude,
  VisitFeedbackSortField,
} from '../visit-feedback.constants';

export class VisitFeedbackQueryDto extends VisitFeedbackFilterDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    example: 20,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage: number = 20;

  @ApiPropertyOptional({
    enum: VISIT_FEEDBACK_SORT_FIELDS,
    default: 'submittedAt',
  })
  @IsOptional()
  @IsIn(VISIT_FEEDBACK_SORT_FIELDS)
  sortBy: VisitFeedbackSortField = 'submittedAt';

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({
    enum: VISIT_FEEDBACK_LIST_INCLUDES,
    description:
      'Com "details", cada linha traz também todos os campos do formulário (textos livres, notas detalhadas e listas de interesses), dispensando um GET /visit-feedback/:id por avaliação.',
  })
  @IsOptional()
  @IsIn(VISIT_FEEDBACK_LIST_INCLUDES)
  include?: VisitFeedbackListInclude;
}
