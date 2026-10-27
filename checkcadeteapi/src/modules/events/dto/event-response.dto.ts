import { ApiProperty } from '@nestjs/swagger';
export class EventResponseDto {

  @ApiProperty({
    example: 43704,
    description: 'ID do evento.',
    type: Number,
  })
  id!: number;
  @ApiProperty({
    example: 'AMA ADMIN | BENEFÍCIOS - 3.ª TURMA',
    description: 'Nome do evento.',
    type: String,
  })
  name!: string;
  @ApiProperty({
    example: 'Sessão de Perguntas e Respostas – BENEFÍCIOS',
    description: 'Descrição do evento.',
    type: String,
  })
  description!: string;
  @ApiProperty({
    example: 'Auditório Formal',
    description: 'Local do evento.',
    type: String,
  })
  location!: string;
  @ApiProperty({
    example: '2026-09-10T11:45:00.000Z',
    description: 'Data e hora de início do evento.',
    type: String,
  })
  beginAt!: string;
  @ApiProperty({
    example: '2026-09-10T12:45:00.000Z',
    description: 'Data e hora de término do evento.',
    type: String,
  })
  endAt!: string;
  @ApiProperty({
    example: 'event',
    description: 'Tipo do evento.',
    type: String,
  })
  kind!: string;
  @ApiProperty({
    example: 100,
    description: 'Número máximo de pessoas que podem se inscrever no evento.',
    type: Number,
  })
  maxPeople!: number;
  @ApiProperty({
    example: 50,
    description: 'Número de pessoas inscritas no evento.',
    type: Number,
  })
  subscribers!: number;
  @ApiProperty({
    example: true,
    description: 'Indica se o usuário está inscrito no evento.',
    type: Boolean,
  })
  isSubscribed!: boolean;
}