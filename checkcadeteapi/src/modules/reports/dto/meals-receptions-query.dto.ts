import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { MealsRecipientsQueryDto } from './meals-recipients-query.dto';

export class MealsReceptionsQueryDto extends MealsRecipientsQueryDto {
  @ApiPropertyOptional({
    example: 'temanuel',
    description: 'Só as refeições de um estudante.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  login?: string;
}
