import { ApiProperty } from '@nestjs/swagger';

export class EventUserPresenceResponseDto {
  @ApiProperty({
    example: 123456,
  })
  intraId!: number;

  @ApiProperty({
    example: 'ateca',
  })
  login!: string;

  @ApiProperty({
    example: 'António Teca',
  })
  displayName!: string;

  @ApiProperty({
    example: 'https://cdn.intra.42.fr/users/...',
    nullable: true,
  })
  imageUrl!: string | null;

  @ApiProperty({
    example: true,
  })
  checkedIn!: boolean;

  @ApiProperty({
    example: true,
  })
  checkedOut!: boolean;

  @ApiProperty({
    example: '2026-08-14T08:30:00.000Z',
    nullable: true,
  })
  checkedInAt!: Date | null;

  @ApiProperty({
    example: '2026-08-14T15:40:00.000Z',
    nullable: true,
  })
  checkedOutAt!: Date | null;
}