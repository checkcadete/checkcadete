import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class BlockedStudentQueryDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
    description: 'Número da página.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    example: 30,
    default: 30,
    description: 'Quantidade de estudantes por página. Máximo 100.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage: number = 30;

  @ApiPropertyOptional({
    example: 'ateca',
    description: 'Pesquisa por login, nome, email ou motivo do bloqueio.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description:
      'Inclui os bloqueios temporários cuja data já passou (já não têm efeito, mas continuam registados até alguém os levantar).',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  includeExpired: boolean = false;
}
