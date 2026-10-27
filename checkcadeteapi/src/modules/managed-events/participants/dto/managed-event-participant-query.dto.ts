import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEnum,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ManagedEventParticipantType } from '../../../../../generated/prisma/enums';

export class ManagedEventParticipantQueryDto {
    @ApiPropertyOptional({
        example: 1,
        default: 1,
        minimum: 1,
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
        minimum: 1,
        maximum: 100,
        description: 'Quantidade de participantes por página.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 30;

    @ApiPropertyOptional({
        example: 'António',
        description: 'Pesquisa por nome, email ou instituição.',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        enum: ManagedEventParticipantType,
        description: 'Tipo de participante.',
    })
    @IsOptional()
    @IsEnum(ManagedEventParticipantType)
    type?: ManagedEventParticipantType;

    @ApiPropertyOptional({
        example: 'MENTOR',
        description: 'Categoria do participante.',
    })
    @IsOptional()
    @IsString()
    category?: string;

    @ApiPropertyOptional({
        enum: ['all', 'present', 'absent'],
        default: 'all',
        description: 'Estado de presença.',
    })
    @IsOptional()
    @IsIn(['all', 'present', 'absent'])
    attendance: 'all' | 'present' | 'absent' = 'all';
}