import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';

export class MealReviewUserDto {
  @ApiProperty({ example: 'cm123abc' })
  id!: string;

  @ApiProperty({ example: 'ateca' })
  login!: string;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;

  @ApiPropertyOptional({ example: 'https://cdn.intra.42.fr/users/ateca.jpg', nullable: true, type: String })
  imageUrl!: string | null;
}

export class MealReviewDataDto {
  @ApiProperty({ example: 'cm123review' })
  id!: string;

  @ApiProperty({ example: 5 })
  rating!: number;

  @ApiPropertyOptional({ example: 'A refeição estava muito boa.', nullable: true, type: String })
  comment!: string | null;

  @ApiProperty({ example: false })
  isAnonymous!: boolean;

  @ApiProperty({ example: '2026-09-12T12:30:00.000Z' })
  createdAt!: Date;

  @ApiPropertyOptional({ type: MealReviewUserDto, nullable: true })
  user?: MealReviewUserDto | null;
}

export class MealReviewActionResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ example: 'Avaliação registada com sucesso.' })
  message!: string;

  @ApiProperty({ type: MealReviewDataDto })
  data!: MealReviewDataDto;
}

export class MealReviewResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: MealReviewDataDto, nullable: true })
  data!: MealReviewDataDto | null;
}

export class MealReviewSummaryDto {
  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 4.52 })
  average!: number;

  @ApiProperty({ example: { '5': 20, '4': 15, '3': 5, '2': 1, '1': 1 }, type: 'object', additionalProperties: { type: 'number' } })
  distribution!: Record<string, number>;
}

export class MealReviewListResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: [MealReviewDataDto] })
  data!: MealReviewDataDto[];

  @ApiProperty({ type: MealReviewSummaryDto })
  summary!: MealReviewSummaryDto;

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}
