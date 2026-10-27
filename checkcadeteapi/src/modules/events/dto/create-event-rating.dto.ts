import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  Max,
  Min,
} from 'class-validator';

export class CreateEventRatingDto {
  @ApiProperty({
    description: 'Avaliação do evento de 1 a 5 estrelas.',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number; // !: Indica que a propriedade é obrigatória e não pode ser nula ou indefinida. Isso é útil para garantir que a avaliação do evento seja sempre fornecida ao criar uma nova avaliação, evitando erros de validação ou inconsistências nos dados.
}