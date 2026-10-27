import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { MealType } from '../../../../generated/prisma/enums';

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
    default: DEFAULT_REPORT_CURSUS_ID,
    description:
      'Cursus das refeições. Também é o cursus usado para o nível e a situação na Intra.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursusId: number = DEFAULT_REPORT_CURSUS_ID;

  @ApiPropertyOptional({
    enum: MealType,
    description: 'Só refeições deste tipo.',
  })
  @IsOptional()
  @IsEnum(MealType)
  type?: MealType;
}
