import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsBoolean,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

export class CreateMealReviewDto {
    @ApiProperty({
        example: 5,
        description: 'Avaliação da refeição de 1 a 5 estrelas.',
        minimum: 1,
        maximum: 5,
    })
    @IsInt()
    @Min(1)
    @Max(5)
    rating!: number;

    @ApiPropertyOptional({
        example: 'A refeição estava muito boa.',
        description: 'Comentário opcional sobre a refeição.',
    })
    @IsOptional()
    @IsString()
    comment?: string;

    @ApiPropertyOptional({
        example: true,
        default: false,
        description:
            'Define se a avaliação será apresentada anonimamente.',
    })
    @IsOptional()
    @IsBoolean()
    isAnonymous: boolean = false;
}