import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEnum,
    IsInt,
    IsOptional,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MealType } from '../../../../generated/prisma/enums';

export class MealQueryDto {
    @ApiPropertyOptional({
        example: 21,
        description: 'Filtrar refeições por curso.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    cursusId?: number;

    @ApiPropertyOptional({
        enum: MealType,
        enumName: 'MealType',
        example: MealType.LUNCH,
        description: 'Filtrar refeições por tipo.',
    })
    @IsOptional()
    @IsEnum(MealType)
    type?: MealType;

    @ApiPropertyOptional({
        example: 1,
        default: 1,
        description: 'Número da página a ser retornado.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page = 1;

    @ApiPropertyOptional({
        example: 20,
        default: 20,
        description: 'Número de itens por página.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    perPage = 20;
}