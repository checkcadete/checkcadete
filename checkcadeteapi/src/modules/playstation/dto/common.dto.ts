import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min, ValidateIf } from 'class-validator';

// Exige o fuso horário explícito: sem ele, a data seria interpretada no fuso do servidor
export const ISO_DATETIME_WITH_OFFSET =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
export const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const LOGIN = /^[a-z0-9_-]{1,40}$/i;

/*
 * Campos opcionais em PATCH:
 * - @IsOptional() aceita undefined (não alterar) e null (limpar) — usar só em colunas anuláveis;
 * - @IsOptionalNotNull() aceita undefined mas rejeita null — usar em colunas obrigatórias,
 *   para que um null explícito dê 400 em vez de um erro do Prisma.
 */
export function IsOptionalNotNull(): PropertyDecorator {
  return ValidateIf((_object: object, value: unknown) => value !== undefined);
}

export class PaginationDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ example: 30, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage: number = 30;
}
