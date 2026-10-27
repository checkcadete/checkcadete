import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

export class PaceStatusQueryDto {
    @ApiPropertyOptional({ example: 1, default: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({ example: 30, default: 30 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 30;

    @ApiPropertyOptional({
        enum: ['true', 'false'],
        description: 'Filtrar por estudantes com os benefícios suspensos.',
    })
    @IsOptional()
    @IsIn(['true', 'false'])
    suspended?: 'true' | 'false';

    @ApiPropertyOptional({ example: 'ateca', description: 'Pesquisa por login.' })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    search?: string;
}
