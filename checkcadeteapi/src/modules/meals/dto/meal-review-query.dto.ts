import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class MealReviewQueryDto {
    @ApiPropertyOptional({
        example: 1,
        default: 1,
        description: 'Número da página.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({
        example: 20,
        default: 20,
        description: 'Quantidade de avaliações por página.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    @IsOptional()
    perPage?: number = 20;
}