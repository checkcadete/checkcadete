import { ApiProperty } from '@nestjs/swagger';

export class AppResponseDto {
  @ApiProperty({ example: 'CheckCadete API' })
  app!: string;
}
