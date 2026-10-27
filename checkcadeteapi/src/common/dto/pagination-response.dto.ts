import { ApiProperty } from '@nestjs/swagger';

export class PaginationResponseDto {
  @ApiProperty({ example: 1, description: 'Número da página atual.' })
  page!: number;

  @ApiProperty({ example: 30, description: 'Quantidade de itens por página.' })
  perPage!: number;

  @ApiProperty({ example: 125, description: 'Quantidade total de itens.' })
  total!: number;

  @ApiProperty({ example: 5, description: 'Quantidade total de páginas.' })
  totalPages!: number;

  @ApiProperty({ example: true, description: 'Indica se existe uma página seguinte.' })
  hasNextPage!: boolean;

  @ApiProperty({ example: false, description: 'Indica se existe uma página anterior.' })
  hasPreviousPage!: boolean;
}
