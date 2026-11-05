import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { MealType } from '../../../../generated/prisma/enums';

// Cursus de referência para o nível e a situação lidos da Intra quando o
// relatório não filtra por cursus (42cursus).
export const DEFAULT_REPORT_CURSUS_ID = 21;

// Período obrigatório: estes relatórios listam pessoas e só fazem sentido num intervalo fechado
export class MealsRecipientsQueryDto {
  @ApiProperty({
    example: '2026-08-01T00:00:00.000+01:00',
    description:
      'Início do período (ISO 8601). Conta a data em que a refeição foi servida.',
  })
  @IsDateString()
  from!: string;

  @ApiProperty({
    example: '2026-09-30T23:59:59.999+01:00',
    description:
      'Fim do período (ISO 8601). Máximo de 366 dias depois de "from".',
  })
  @IsDateString()
  to!: string;

  @ApiPropertyOptional({
    example: 21,
    description:
      'Cursus das refeições. Sem valor = todos os cursus (como em GET /reports/meals). ' +
      `Também é o cursus usado para o nível e a situação na Intra; sem valor usa-se o ${DEFAULT_REPORT_CURSUS_ID} (42cursus).`,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursusId?: number;

  @ApiPropertyOptional({
    enum: MealType,
    description: 'Só refeições deste tipo.',
  })
  @IsOptional()
  @IsEnum(MealType)
  type?: MealType;
}
