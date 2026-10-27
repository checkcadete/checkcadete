import { ApiProperty } from '@nestjs/swagger';

export class EventRatingResponseDto {
  @ApiProperty({
    example: 'cm123abc',
  })
  id!: string;

  @ApiProperty({
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  rating!: number;

  @ApiProperty({
    example: '2026-08-14T10:30:00.000Z',
  })
  createdAt!: Date;
}
