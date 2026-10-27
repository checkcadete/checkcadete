import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  Min,
} from 'class-validator';

export class EventAttendanceScanDto {
  @ApiProperty({
    description:
      'ID do estudante no Intra obtido através do QR Code.',
    example: 123456,
  })
  @IsInt()
  @Min(1)
  intraId!: number;
}