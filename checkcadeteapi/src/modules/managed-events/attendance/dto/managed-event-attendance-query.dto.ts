import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ManagedEventAttendanceQueryDto {
    @ApiPropertyOptional({
        example: 1,
        default: 1,
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({
        example: 20,
        default: 20,
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 20;

    @ApiPropertyOptional({
        example: 'António',
        description: 'Pesquisa por nome, email ou instituição.',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        enum: ['all', 'present', 'absent'],
        default: 'all',
    })
    @IsOptional()
    @IsIn(['all', 'present', 'absent'])
    status: 'all' | 'present' | 'absent' = 'all';
}