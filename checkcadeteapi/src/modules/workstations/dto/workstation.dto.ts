import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { WsHealth } from '../../../../generated/prisma/enums';

// Igual ao "host" das locations da Intra (ex.: c1r2p3)
export const HOST = /^[a-z0-9][a-z0-9.-]{0,39}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HOST_PREFIX = /^[a-z][a-z0-9]{0,9}$/i;

export class PaginationDto {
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
}

/*
 * ============================================================
 * CLUSTERS
 * ============================================================
 */

export class CreateClusterDto {
  @ApiProperty({ example: 'Angola Norte' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name!: string;

  @ApiProperty({ example: 'angola-norte' })
  @Matches(SLUG, {
    message: 'slug deve ter só letras minúsculas, números e hífenes.',
  })
  @MaxLength(60)
  slug!: string;

  @ApiPropertyOptional({
    example: 'c2',
    description: 'Prefixo dos hosts na Intra (c2 → c2r5s7).',
  })
  @IsOptional()
  @Matches(HOST_PREFIX, { message: 'hostPrefix inválido (ex.: c2).' })
  hostPrefix?: string;

  @ApiPropertyOptional({ example: 'Zona 9' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({
    example: { rows: 6, seatsPerRow: 8 },
    description: 'Metadados livres usados pelo frontend para desenhar o mapa.',
  })
  @IsOptional()
  @IsObject()
  layout?: Record<string, unknown>;
}

export class UpdateClusterDto {
  @ApiPropertyOptional({ example: 'Angola Norte' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name?: string;

  @ApiPropertyOptional({ example: 'angola-norte' })
  @IsOptional()
  @Matches(SLUG, {
    message: 'slug deve ter só letras minúsculas, números e hífenes.',
  })
  @MaxLength(60)
  slug?: string;

  @ApiPropertyOptional({
    example: 'c2',
    description: 'Prefixo dos hosts na Intra (c2 → c2r5s7).',
  })
  @IsOptional()
  @Matches(HOST_PREFIX, { message: 'hostPrefix inválido (ex.: c2).' })
  hostPrefix?: string;

  @ApiPropertyOptional({ example: 'Zona 9' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  layout?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/*
 * ============================================================
 * POSTOS
 * ============================================================
 */

export class WorkstationPlacementDto {
  @ApiProperty({
    example: 'c1r2p3',
    description: 'Host tal como aparece nas locations da Intra.',
  })
  @Matches(HOST, { message: 'host inválido.' })
  host!: string;

  @ApiPropertyOptional({ example: 'Posto 3' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  label?: string;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  @Min(0)
  row?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(0)
  seat?: number;

  @ApiPropertyOptional({
    example: 42.5,
    description: 'Posição horizontal no mapa, em % (0–100).',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  posX?: number;

  @ApiPropertyOptional({
    example: 18,
    description: 'Posição vertical no mapa, em % (0–100).',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  posY?: number;

  @ApiPropertyOptional({ example: 'INV-00123' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  assetTag?: string;
}

export class CreateWorkstationDto extends WorkstationPlacementDto {
  @ApiProperty({ example: 'ws_cluster_angola_norte' })
  @IsString()
  @IsNotEmpty()
  clusterId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class BulkCreateWorkstationsDto {
  @ApiProperty({ example: 'ws_cluster_angola_norte' })
  @IsString()
  @IsNotEmpty()
  clusterId!: string;

  @ApiProperty({ type: [WorkstationPlacementDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkstationPlacementDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(300)
  workstations!: WorkstationPlacementDto[];
}

// Campos obrigatórios no posto: podem faltar, mas não podem ser null
const present = (_: object, value: unknown) => value !== undefined;
// Campos que podem ser apagados: null = limpar o valor guardado
const notNull = (_: object, value: unknown) =>
  value !== undefined && value !== null;

export class UpdateWorkstationDto {
  @ApiPropertyOptional({ description: 'Mudar o posto de cluster.' })
  @ValidateIf(present)
  @IsString()
  @IsNotEmpty()
  clusterId?: string;

  @ApiPropertyOptional({ example: 'c1r2p3' })
  @ValidateIf(present)
  @IsString()
  @Matches(HOST, { message: 'host inválido.' })
  host?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'null ou vazio = sem nome (usa o host).',
  })
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(40)
  label?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null = sem fila.',
  })
  @ValidateIf(notNull)
  @IsInt()
  @Min(0)
  row?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null = sem lugar.',
  })
  @ValidateIf(notNull)
  @IsInt()
  @Min(0)
  seat?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null = sem posição no mapa.',
  })
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(100)
  posX?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null = sem posição no mapa.',
  })
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(100)
  posY?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(60)
  assetTag?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @ApiPropertyOptional({ description: 'false = posto desactivado (RETIRED).' })
  @ValidateIf(present)
  @IsBoolean()
  active?: boolean;
}

export class SetMaintenanceDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  inMaintenance!: boolean;

  @ApiPropertyOptional({
    example: 'Troca da fonte de alimentação; volta amanhã.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class WorkstationQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clusterId?: string;

  @ApiPropertyOptional({ enum: WsHealth })
  @IsOptional()
  @IsEnum(WsHealth)
  health?: WsHealth;

  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description: 'Só postos marcados (ou não) como suspeitos.',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  suspect?: 'true' | 'false';

  @ApiPropertyOptional({
    example: 'c1r2',
    description: 'Procura no host, nome ou número de inventário.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  search?: string;
}
