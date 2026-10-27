import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    Equals,
    ArrayMaxSize,
    ArrayUnique,
    IsBoolean,
    IsArray,
    IsEnum,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Matches,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from 'class-validator';

import {
    PsIncidentType,
    PsReservationStatus,
    PsReturnCondition,
} from '../../../../generated/prisma/enums';
import { DATE_ONLY, ISO_DATETIME_WITH_OFFSET, LOGIN, PaginationDto } from './common.dto';

export class AvailabilityQueryDto {
    @ApiProperty({ example: '2026-10-12', description: 'Dia (AAAA-MM-DD, hora de Luanda).' })
    @Matches(DATE_ONLY, { message: 'date deve estar no formato AAAA-MM-DD.' })
    date!: string;
}

export class CreateReservationDto {
    @ApiProperty({
        example: '2026-10-12T10:00:00+01:00',
        description: 'Início, com fuso horário. Pelo menos 30 min no futuro, seg–sex 08:00–17:00, múltiplo de 15 min.',
    })
    @Matches(ISO_DATETIME_WITH_OFFSET, {
        message: 'startsAt deve incluir o fuso horário (ex.: 2026-10-12T10:00:00+01:00).',
    })
    startsAt!: string;

    @ApiProperty({ example: 60, description: 'Minutos (múltiplo de 15, máximo 60 por dia).' })
    @Type(() => Number)
    @IsInt()
    @Min(5)
    @Max(600)
    durationMin!: number;

    @ApiPropertyOptional({ example: 'cm123game', description: 'Jogo do catálogo (opcional).' })
    @IsOptional()
    @IsString()
    gameId?: string;

    @ApiPropertyOptional({
        example: ['mfreitas', 'jdoe'],
        description: 'Logins dos colegas que também vão jogar. O responsável pela reserva é incluído automaticamente.',
        type: [String],
    })
    @IsOptional()
    @IsArray()
    @ArrayUnique({ message: 'Os participantes não podem estar repetidos.' })
    @ArrayMaxSize(15, { message: 'Uma sessão pode ter no máximo 16 jogadores, incluindo o responsável.' })
    @IsString({ each: true })
    @Matches(LOGIN, { each: true })
    participantLogins?: string[];
}

export class MyReservationsQueryDto extends PaginationDto {
    @ApiPropertyOptional({ enum: ['upcoming', 'past', 'all'], default: 'all' })
    @IsOptional()
    @IsIn(['upcoming', 'past', 'all'])
    scope: 'upcoming' | 'past' | 'all' = 'all';
}

export class StaffReservationsQueryDto extends PaginationDto {
    @ApiPropertyOptional({ example: '2026-10-12', description: 'Dia (hora de Luanda).' })
    @IsOptional()
    @Matches(DATE_ONLY, { message: 'date deve estar no formato AAAA-MM-DD.' })
    date?: string;

    @ApiPropertyOptional({ enum: PsReservationStatus })
    @IsOptional()
    @IsEnum(PsReservationStatus)
    status?: PsReservationStatus;

    @ApiPropertyOptional({ example: 'ateca' })
    @IsOptional()
    @Matches(LOGIN)
    login?: string;
}

export class CheckOutDto {
    @ApiProperty({
        example: true,
        description: 'Confirma que o cadete apresentou o Passe de Identificação de Cadete (Art. 4.º-g). Tem de ser true.',
    })
    @IsBoolean()
    @Equals(true, { message: 'É obrigatório verificar o Passe de Identificação de Cadete antes do levantamento.' })
    identityVerified!: boolean;
}

export class ReturnDto {
    @ApiProperty({ enum: PsReturnCondition, example: PsReturnCondition.GOOD })
    @IsEnum(PsReturnCondition)
    condition!: PsReturnCondition;

    @ApiPropertyOptional({ example: 'Comando 2 com o botão X preso.', description: 'Obrigatório quando condition = DAMAGED.' })
    @ValidateIf((dto: ReturnDto) => dto.condition === PsReturnCondition.DAMAGED || dto.notes !== undefined)
    @IsString()
    @IsNotEmpty({ message: 'Descreva o dano.' })
    @MaxLength(1000)
    notes?: string;

    @ApiPropertyOptional({ enum: PsIncidentType, default: PsIncidentType.DAMAGE, description: 'Tipo do incidente criado quando DAMAGED.' })
    @IsOptional()
    @IsEnum(PsIncidentType)
    incidentType?: PsIncidentType;

    @ApiPropertyOptional({ example: 15000, description: 'Custo estimado da reparação (Kz).' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    estimatedCost?: number;
}

export class ExtendDto {
    @ApiProperty({ example: 30, description: 'Minutos a acrescentar (múltiplo de 15).' })
    @Type(() => Number)
    @IsInt()
    @Min(5)
    @Max(600)
    minutes!: number;
}

export class CancelReservationDto {
    @ApiPropertyOptional({ example: 'Já não vou poder usar.' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    reason?: string;
}
