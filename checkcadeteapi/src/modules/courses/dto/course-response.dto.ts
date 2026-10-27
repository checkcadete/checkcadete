import { ApiProperty } from '@nestjs/swagger';

export class CourseResponseDto {
  @ApiProperty({
    description: 'ID interno do curso.',
    example: 2,
  })
  id!: number;

  @ApiProperty({
    description: 'Nome do curso.',
    example: 'Piscine C',
  })
  name!: string;

  @ApiProperty({
    description: 'Slug do curso.',
    example: 'piscine-c',
  })
  slug!: string; // ! permite que o campo seja obrigatório, mesmo sem inicialização

  @ApiProperty({
    description: 'Data de criação do curso.',
    example: '2023-01-15T00:00:00.000Z',
  })
  created_at!: string;
}