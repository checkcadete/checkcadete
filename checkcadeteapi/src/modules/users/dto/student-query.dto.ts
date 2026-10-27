
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

export class StudentQueryDto {
    @ApiPropertyOptional({
        example: 1,
        default: 1,
        description: 'Número da página.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({
        example: 30,
        default: 30,
        description: 'Quantidade de estudantes por página. Máximo 100.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 30;

    @ApiPropertyOptional({
        example: 'ateca',
        description: 'Pesquisa por login ou nome do estudante.',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        example: 'all',
        enum: ['all', 'blocked', 'active'],
        default: 'all',
        description: 'Filtra pelo estado de bloqueio local.',
    })
    @IsOptional()
    @IsIn(['all', 'blocked', 'active'])
    status: 'all' | 'blocked' | 'active' = 'all';

    @ApiPropertyOptional({
        description: 'Intervalo de datas ISO-8601 separadas por vírgula (begin,end).',
        example: '2023-01-01T00:00:00Z,2024-12-31T23:59:59Z',
        type: String,
    })
    @IsOptional()
    @IsString()
    rangeBegin?: string;
}