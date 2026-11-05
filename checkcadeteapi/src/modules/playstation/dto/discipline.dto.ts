import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import {
  PsCompensationStatus,
  PsIncidentStatus,
  PsIncidentType,
  PsOverrideMode,
  PsReportCategory,
  PsReportStatus,
  PsSanctionSeverity,
  PsSanctionType,
} from '../../../../generated/prisma/enums';
import {
  ISO_DATETIME_WITH_OFFSET,
  IsOptionalNotNull,
  LOGIN,
  PaginationDto,
} from './common.dto';

/*
 * ============================================================
 * DENÚNCIAS (Art. 8.º)
 * ============================================================
 */

export class CreateReportDto {
  @ApiProperty({ enum: PsReportCategory, example: PsReportCategory.CONDUCT })
  @IsEnum(PsReportCategory)
  category!: PsReportCategory;

  @ApiProperty({
    example: 'Durante a sessão das 14h o comando foi atirado ao chão.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;

  @ApiPropertyOptional({
    example: 'jdoe',
    description: 'Login do cadete denunciado (opcional).',
  })
  @IsOptional()
  @Matches(LOGIN, { message: 'reportedLogin inválido.' })
  reportedLogin?: string;

  @ApiPropertyOptional({
    example: 'cm123res',
    description: 'Reserva relacionada (opcional).',
  })
  @IsOptional()
  @IsString()
  reservationId?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Se true, o autor não é guardado.',
  })
  @IsOptional()
  @IsBoolean()
  anonymous?: boolean;
}

export class ReportQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PsReportStatus })
  @IsOptional()
  @IsEnum(PsReportStatus)
  status?: PsReportStatus;
}

export class UpdateReportDto {
  @ApiProperty({ enum: PsReportStatus, example: PsReportStatus.IN_REVIEW })
  @IsEnum(PsReportStatus)
  status!: PsReportStatus;

  @ApiPropertyOptional({
    example: 'Situação confirmada; aplicada admoestação escrita.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolutionNote?: string;
}

/*
 * ============================================================
 * MEDIDAS DISCIPLINARES (Art. 9.º)
 * ============================================================
 */

export class CreateSanctionDto {
  @ApiProperty({ example: 'jdoe' })
  @Matches(LOGIN, { message: 'login inválido.' })
  login!: string;

  @ApiProperty({
    enum: PsSanctionType,
    example: PsSanctionType.ACCESS_SUSPENSION,
  })
  @IsEnum(PsSanctionType)
  type!: PsSanctionType;

  @ApiPropertyOptional({
    enum: PsSanctionSeverity,
    default: PsSanctionSeverity.MINOR,
    description:
      'SERIOUS conta como histórico disciplinar grave e impede o acesso (Art. 3.º-e).',
  })
  @IsOptional()
  @IsEnum(PsSanctionSeverity)
  severity?: PsSanctionSeverity;

  @ApiProperty({ example: 'Utilização fora do horário (Art. 4.º-a).' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ example: 'Art. 4.º-a' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  articleViolated?: string;

  @ApiPropertyOptional({
    example: '2026-10-12T00:00:00+01:00',
    description: 'Por defeito: agora.',
  })
  @IsOptional()
  @Matches(ISO_DATETIME_WITH_OFFSET, {
    message: 'startsAt deve incluir o fuso horário.',
  })
  startsAt?: string;

  @ApiPropertyOptional({
    example: '2026-11-12T00:00:00+01:00',
    description: 'Fim da medida. Sem fim = por tempo indeterminado.',
  })
  @IsOptional()
  @Matches(ISO_DATETIME_WITH_OFFSET, {
    message: 'endsAt deve incluir o fuso horário.',
  })
  endsAt?: string;

  @ApiPropertyOptional({
    example: true,
    description:
      'Aprovada pela Comissão de Gestão, sob proposta do Conselho Pedagógico.',
  })
  @IsOptional()
  @IsBoolean()
  approvedByCommission?: boolean;

  @ApiPropertyOptional({ description: 'Denúncia que originou a medida.' })
  @IsOptional()
  @IsString()
  reportId?: string;

  @ApiPropertyOptional({ description: 'Incidente que originou a medida.' })
  @IsOptional()
  @IsString()
  incidentId?: string;
}

export class RevokeSanctionDto {
  @ApiProperty({ example: 'Decisão revista pela Comissão de Gestão.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class SanctionQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'jdoe' })
  @IsOptional()
  @Matches(LOGIN)
  login?: string;

  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description:
      'true = só medidas em vigor; false = só medidas fora de vigor (terminadas, revogadas ou ainda por começar). Omitido = todas.',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  inForce?: 'true' | 'false';
}

/*
 * ============================================================
 * EXCEPÇÕES À ELEGIBILIDADE (Art. 3.º e 10.º)
 * ============================================================
 */

export class SetOverrideDto {
  @ApiProperty({
    enum: PsOverrideMode,
    description:
      'ALLOW: elegível apesar dos critérios académicos/Intra (não levanta sanções nem bloqueios). DENY: acesso restringido.',
  })
  @IsEnum(PsOverrideMode)
  mode!: PsOverrideMode;

  @ApiProperty({
    example:
      'Avaliação da equipa pedagógica: atraso significativo nos projectos.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional({
    example: '2026-12-31T23:59:00+01:00',
    description: 'Sem data = até ser removida.',
  })
  @IsOptional()
  @Matches(ISO_DATETIME_WITH_OFFSET, {
    message: 'expiresAt deve incluir o fuso horário.',
  })
  expiresAt?: string;
}

/*
 * ============================================================
 * INCIDENTES (Art. 7.º)
 * ============================================================
 */

export class CreateIncidentDto {
  @ApiProperty({ enum: PsIncidentType, example: PsIncidentType.DAMAGE })
  @IsEnum(PsIncidentType)
  type!: PsIncidentType;

  @ApiProperty({ example: 'Analógico esquerdo do comando 1 com drift.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;

  @ApiPropertyOptional({ description: 'Reserva em que ocorreu.' })
  @IsOptional()
  @IsString()
  reservationId?: string;

  @ApiPropertyOptional({
    description: 'Consola afectada (por defeito, a da reserva).',
  })
  @IsOptional()
  @IsString()
  consoleId?: string;

  @ApiPropertyOptional({
    example: 'jdoe',
    description: 'Cadete responsável (por defeito, o da reserva).',
  })
  @IsOptional()
  @Matches(LOGIN)
  responsibleLogin?: string;

  @ApiPropertyOptional({ example: 15000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  estimatedCost?: number;

  @ApiPropertyOptional({ enum: PsCompensationStatus })
  @IsOptional()
  @IsEnum(PsCompensationStatus)
  compensationStatus?: PsCompensationStatus;
}

// PATCH: undefined = não alterar; null só é aceite nas colunas anuláveis (limpa o valor)
export class UpdateIncidentDto {
  @ApiPropertyOptional({ enum: PsIncidentStatus })
  @IsOptionalNotNull()
  @IsEnum(PsIncidentStatus)
  status?: PsIncidentStatus;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    example: 15000,
    nullable: true,
    description: 'null limpa o custo estimado.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  estimatedCost?: number | null;

  @ApiPropertyOptional({ enum: PsCompensationStatus })
  @IsOptionalNotNull()
  @IsEnum(PsCompensationStatus)
  compensationStatus?: PsCompensationStatus;

  @ApiPropertyOptional({
    example: 'Comando substituído; custo pago pelo cadete.',
    nullable: true,
    description:
      'null ou vazio limpa a nota (não permitido num incidente resolvido).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolutionNote?: string | null;
}

export class IncidentQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PsIncidentStatus })
  @IsOptional()
  @IsEnum(PsIncidentStatus)
  status?: PsIncidentStatus;
}

export class AuditQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'PsReservation' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  entityType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  entityId?: string;
}
