import { ApiProperty } from '@nestjs/swagger';
import {
    IsInt,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class MealReceptionQrDto {
    @ApiProperty({
        example: 123456,
        description: 'ID do estudante no Intra.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    intraId!: number;

    @ApiProperty({
        example: 1,
        description: 'ID do campus no Intra.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    campusId!: number;

    @ApiProperty({
        example: 21,
        description: 'ID do curso no Intra.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    cursusId!: number;
}