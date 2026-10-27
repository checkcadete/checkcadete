import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MealType } from '../../../../generated/prisma/enums';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';

export class MealResponseDto {
  @ApiProperty({ example: 'cm123abc' })
  id!: string;

  @ApiProperty({ example: 'Arroz com frango' })
  name!: string;

  @ApiProperty({ enum: MealType, example: MealType.LUNCH })
  type!: MealType;

  @ApiProperty({ example: 350 })
  quantity!: number;

  @ApiProperty({ example: 21 })
  cursusId!: number;

  @ApiPropertyOptional({ example: 'meals/21/2026/image.jpg', nullable: true, type: String })
  imageKey!: string | null;

  @ApiProperty({
    example: 'https://storage.example.com/meals/21/2026/image.jpg?X-Amz-Signature=...',
    nullable: true,
    type: String,
    description: 'URL temporária (pré-assinada) da imagem da refeição.',
  })
  imageUrl!: string | null;

  @ApiProperty({ example: '2026-09-12T08:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-09-12T08:00:00.000Z' })
  updatedAt!: Date;
}

export class MealListResponseDto {
  @ApiProperty({ type: [MealResponseDto] })
  data!: MealResponseDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}

export class MealDeleteResponseDto {
  @ApiProperty({ example: 'Refeição removida com sucesso.' })
  message!: string;
}
