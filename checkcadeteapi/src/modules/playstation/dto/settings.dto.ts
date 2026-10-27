import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayUnique,
    IsArray,
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Matches,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

import { HH_MM } from './common.dto';

export class UpdatePsSettingsDto {
    @ApiPropertyOptional({ example: 'Africa/Luanda' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    timezone?: string;

    @ApiPropertyOptional({ example: [1, 2, 3, 4, 5], description: '1 = segunda ... 7 = domingo' })
    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @IsIn([1, 2, 3, 4, 5, 6, 7], { each: true })
    openWeekdays?: number[];

    @ApiPropertyOptional({ example: '08:00' })
    @IsOptional()
    @Matches(HH_MM, { message: 'openTime deve estar no formato HH:MM.' })
    openTime?: string;

    @ApiPropertyOptional({ example: '17:00' })
    @IsOptional()
    @Matches(HH_MM, { message: 'closeTime deve estar no formato HH:MM.' })
    closeTime?: string;

    @ApiPropertyOptional({ example: 30, description: 'Antecedência mínima da requisição (Art. 4.º-c).' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(1440)
    minAdvanceMin?: number;

    @ApiPropertyOptional({ example: 60, description: 'Tempo máximo por dia, por cadete (Art. 4.º-f).' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(5)
    @Max(600)
    maxDailyMin?: number;

    @ApiPropertyOptional({ example: 15, description: 'Granularidade das horas de início e da duração.' })
    @IsOptional()
    @Type(() => Number)
    @IsIn([5, 10, 15, 20, 30, 60])
    slotStepMin?: number;

    @ApiPropertyOptional({ example: 7 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(60)
    maxAdvanceDays?: number;

    @ApiPropertyOptional({ example: 1, description: 'Reservas futuras em simultâneo por cadete.' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(10)
    maxUpcomingPerUser?: number;

    @ApiPropertyOptional({ example: 15, description: 'Minutos de tolerância para levantar a consola.' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(120)
    noShowGraceMin?: number;

    @ApiPropertyOptional({ example: 60, description: 'Prolongamento máximo sem lista de espera (Art. 4.º-f).' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(600)
    maxExtensionMin?: number;

    @ApiPropertyOptional({ example: 68 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    campusId?: number;

    @ApiPropertyOptional({ example: 21 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    cursusId?: number;

    @ApiPropertyOptional({
        example: ['42cursus-libft', '42cursus-ft_printf', '42cursus-get_next_line', 'born2beroot'],
        description: 'Slugs da Intra dos projectos que compõem as órbitas 0 a 2 do Holy Graph (Art. 3.º-b). Ver GET /playstation/admin/intra/cursus-projects.',
    })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    @MaxLength(100, { each: true })
    requiredProjectSlugs?: string[];

    @ApiPropertyOptional({ example: 22, description: 'Ritmo máximo (Art. 3.º-c).' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(60)
    maxPace?: number;

    @ApiPropertyOptional({ example: 4, description: 'Mínimo de avaliações feitas na janela ("acima de 3" = 4) (Art. 3.º-d).' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(100)
    minEvaluations?: number;

    @ApiPropertyOptional({ example: 30 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(365)
    evaluationWindowDays?: number;

    @ApiPropertyOptional({ example: true, description: 'Considera atraso grave quando o prazo da milestone já passou (Art. 3.º-f).' })
    @IsOptional()
    @IsBoolean()
    checkMilestoneDeadline?: boolean;

    @ApiPropertyOptional({ example: 360, description: 'Minutos durante os quais os dados da Intra são reutilizados.' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(5)
    @Max(10080)
    intraCacheMinutes?: number;
}
