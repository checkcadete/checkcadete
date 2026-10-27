import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer'; // npm install class-transformer
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator'; // npm install class-validator

export class EventQueryDto {

  @ApiPropertyOptional({
    example: '2023-01-01T00:00:00Z,2024-12-31T23:59:59Z',
    description: 'Data de início do intervalo de datas para os eventos.',
    type: String,
  })
  @IsOptional()
  @IsString()
  rangeBegin?: string;

  @ApiPropertyOptional({
    example: 1,
    default: 1,
    description: 'Número da página a ser retornado.',
  })
  @IsOptional() // Indica que o parâmetro `page` é opcional. Se não for fornecido, o valor padrão será usado.
  @Type(() => Number) // Converte o valor do parâmetro `page` para um número, garantindo que ele seja tratado como um tipo numérico, mesmo que seja passado como string na query.
  @IsInt()
  @Min(1) // Garante que o valor do parâmetro `page` seja um número inteiro maior ou igual a 1. Isso evita valores inválidos, como números negativos ou zero.
  page = 1; // Define o valor padrão do parâmetro `page` como 1, caso não seja fornecido na query. Isso significa que, se o usuário não especificar uma página, a primeira página será retornada por padrão.

  @ApiPropertyOptional({
    example: 20,
    default: 20,
    description: 'Número de itens por página.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // Garante que o valor do parâmetro `perPage` seja um número inteiro entre 1 e 100. Isso evita que o usuário solicite um número excessivo de itens por página, o que poderia sobrecarregar o sistema.
  perPage = 20; // Define o valor padrão do parâmetro `perPage` como 20, caso não seja fornecido na query. Isso significa que, se o usuário não especificar a quantidade de itens por página, serão retornados 20 itens por padrão.
}
