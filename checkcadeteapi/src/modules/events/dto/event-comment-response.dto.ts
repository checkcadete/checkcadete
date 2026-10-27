import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class EventCommentAuthorDto {
  @ApiProperty({ example: 'cm123abc' })
  id!: string;

  @ApiProperty({ example: 'ateca' })
  login!: string;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;
}

export class EventCommentResponseDto {
  @ApiProperty({
    example: 'cm123abc',
  })
  id!: string;

  @ApiProperty({
    example: 'Este evento foi incrível! Adorei a experiência e recomendo a todos.',
  })
  content!: string;

  @ApiProperty({
    example: false,
  })
  isAnonymous!: boolean;

  @ApiPropertyOptional({ type: EventCommentAuthorDto, example: null, nullable: true })
  author?: EventCommentAuthorDto | null;

  @ApiProperty({
    example: '2026-08-14T10:30:00.000Z',
  })
  createdAt!: Date;
}
