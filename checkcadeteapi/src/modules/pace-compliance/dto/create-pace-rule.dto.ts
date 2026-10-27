import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsDateString,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Matches,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

// Exige o fuso horário explícito: sem ele, a data seria interpretada no fuso do servidor
export const ISO_DATETIME_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CreatePaceRuleDto {
    @ApiProperty({ example: 'Turma 2 – Pace 18' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name!: string;

    @ApiProperty({
        example: '2025-06-09',
        description: 'Primeiro dia de início do cursus abrangido (coluna "start_cursus" do SMT).',
    })
    @Matches(DATE_ONLY, { message: 'cursusStartFrom deve estar no formato AAAA-MM-DD.' })
    @IsDateString()
    cursusStartFrom!: string;

    @ApiProperty({
        example: '2025-06-09',
        description: 'Último dia de início do cursus abrangido (inclusive).',
    })
    @Matches(DATE_ONLY, { message: 'cursusStartTo deve estar no formato AAAA-MM-DD.' })
    @IsDateString()
    cursusStartTo!: string;

    @ApiPropertyOptional({
        example: 18,
        default: 18,
        description: 'Os benefícios são suspensos quando o pace é maior do que este valor.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(60)
    maxPace?: number;

    @ApiProperty({
        example: '2026-11-06T00:00:00+01:00',
        description: 'Momento a partir do qual as suspensões são aplicadas, com fuso horário. Ex.: fim do dia 5 de Novembro em Luanda = 2026-11-06T00:00:00+01:00.',
    })
    @Matches(ISO_DATETIME_WITH_OFFSET, {
        message: 'enforceFrom deve incluir o fuso horário (ex.: 2026-11-06T00:00:00+01:00).',
    })
    enforceFrom!: string;
}
