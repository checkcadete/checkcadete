import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsDateString,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ManagedEventStatus } from '../../../../generated/prisma/enums';

export class ManagedEventQueryDto {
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
        example: 20,
        default: 20,
        minimum: 1,
        maximum: 100,
        description: 'Quantidade de eventos por página.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 20;

    @ApiPropertyOptional({
        example: 'hackathon',
        description: 'Pesquisa por nome ou organização.',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        enum: ManagedEventStatus,
        description: 'Filtra pelo estado do evento.',
    })
    @IsOptional()
    @IsIn(Object.values(ManagedEventStatus))
    status?: ManagedEventStatus;

    @ApiPropertyOptional({
        example: 'HACKATHON',
        description: 'Filtra pelo tipo de evento.',
    })
    @IsOptional()
    @IsString()
    type?: string;

    @ApiPropertyOptional({
        example: '2026-09-01T00:00:00.000Z',
        description: 'Data inicial.',
    })
    @IsOptional()
    @IsDateString()
    dateFrom?: string;

    @ApiPropertyOptional({
        example: '2026-09-30T23:59:59.999Z',
        description: 'Data final.',
    })
    @IsOptional()
    @IsDateString()
    dateTo?: string;
}