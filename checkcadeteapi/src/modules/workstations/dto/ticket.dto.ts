import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsBoolean,
    IsEnum,
    IsIn,
    IsNotEmpty,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
} from 'class-validator';

import {
    WsRootCause,
    WsTicketCategory,
    WsTicketImpact,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';
import { PaginationDto } from './workstation.dto';

const LOGIN = /^[a-z0-9_-]{1,40}$/i;

// Enviado como multipart/form-data, junto com as fotos (campo "photos")
export class CreateTicketDto {
    @ApiProperty({ enum: WsTicketCategory, example: WsTicketCategory.PERIPHERALS })
    @IsEnum(WsTicketCategory)
    category!: WsTicketCategory;

    @ApiPropertyOptional({ example: 'MOUSE', description: 'Uma das subcategorias de GET /workstations/catalog.' })
    @IsOptional()
    @IsString()
    @MaxLength(40)
    subcategory?: string;

    @ApiProperty({
        enum: WsTicketImpact,
        description: '"Consegues usar a máquina?" PARTIAL = sim, com limitação; BLOCKING = não.',
    })
    @IsEnum(WsTicketImpact)
    impact!: WsTicketImpact;

    @ApiPropertyOptional({ example: 'O rato não responde, já troquei de porta USB.' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string;
}

export class VerifyTicketDto {
    @ApiProperty({ example: true, description: 'true = ficou resolvido; false = o problema continua (reabre).' })
    @IsBoolean()
    fixed!: boolean;

    @ApiPropertyOptional({ example: 'O rato voltou a falhar passado uma hora.' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    comment?: string;
}

export class MyTicketsQueryDto extends PaginationDto {
    @ApiPropertyOptional({ enum: WsTicketStatus })
    @IsOptional()
    @IsEnum(WsTicketStatus)
    status?: WsTicketStatus;
}

export class StaffTicketQueryDto extends PaginationDto {
    @ApiPropertyOptional({ enum: WsTicketStatus })
    @IsOptional()
    @IsEnum(WsTicketStatus)
    status?: WsTicketStatus;

    @ApiPropertyOptional({ enum: ['true', 'false'], description: 'Só tickets activos (OPEN, ACKNOWLEDGED, IN_PROGRESS, WAITING_PARTS).' })
    @IsOptional()
    @IsIn(['true', 'false'])
    active?: 'true' | 'false';

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    clusterId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    workstationId?: string;

    @ApiPropertyOptional({ enum: WsTicketCategory })
    @IsOptional()
    @IsEnum(WsTicketCategory)
    category?: WsTicketCategory;

    @ApiPropertyOptional({ enum: WsTicketImpact })
    @IsOptional()
    @IsEnum(WsTicketImpact)
    impact?: WsTicketImpact;

    @ApiPropertyOptional({ enum: ['me', 'none'], description: 'me = atribuídos a mim; none = sem responsável.' })
    @IsOptional()
    @IsIn(['me', 'none'])
    assigned?: 'me' | 'none';

    @ApiPropertyOptional({
        enum: ['priority', 'oldest', 'newest'],
        default: 'priority',
        description: 'priority = BLOCKING primeiro, depois mais confirmações, depois mais antigos.',
    })
    @IsOptional()
    @IsIn(['priority', 'oldest', 'newest'])
    sort?: 'priority' | 'oldest' | 'newest';
}

export class UpdateTicketStatusDto {
    @ApiProperty({ enum: WsTicketStatus, example: WsTicketStatus.IN_PROGRESS })
    @IsEnum(WsTicketStatus)
    status!: WsTicketStatus;

    @ApiPropertyOptional({ example: 'A aguardar um rato novo do armazém.' })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    comment?: string;

    @ApiPropertyOptional({ enum: WsRootCause, description: 'Obrigatório para RESOLVED.' })
    @IsOptional()
    @IsEnum(WsRootCause)
    rootCause?: WsRootCause;

    @ApiPropertyOptional({ example: 'Rato substituído.', description: 'Obrigatório para RESOLVED.' })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    resolutionNote?: string;

    @ApiPropertyOptional({ example: 'Duplicado do #120.', description: 'Obrigatório para REJECTED.' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    rejectReason?: string;
}

export class AssignTicketDto {
    @ApiPropertyOptional({ example: 'jdoe', description: 'Login do membro do staff. Vazio = atribuir a mim.' })
    @IsOptional()
    @Matches(LOGIN, { message: 'login inválido.' })
    login?: string;

    @ApiPropertyOptional({ example: false, description: 'true = retirar o responsável.' })
    @IsOptional()
    @IsBoolean()
    unassign?: boolean;
}

export class TicketCommentDto {
    @ApiProperty({ example: 'Cabo de rede cortado dentro da calha; é preciso abrir amanhã.' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(2000)
    comment!: string;

    @ApiPropertyOptional({ example: true, description: 'true = nota interna, visível só para o staff.' })
    @IsOptional()
    @IsBoolean()
    internal?: boolean;
}
