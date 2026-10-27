import { ApiProperty } from '@nestjs/swagger';

export class EventRatingTotalResponseDto {
  @ApiProperty({ example: 4.5 })
  average!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({
    example: { 5: 20, 4: 15, 3: 5, 2: 1, 1: 1 },
    type: 'object',
    additionalProperties: { type: 'number' },
  })
  distribution!: Record<number, number>;
}
