import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { ISO_DATETIME_WITH_OFFSET, IsOptionalNotNull } from './common.dto';

export class CreateConsoleDto {
  @ApiProperty({ example: 'PlayStation 5 – Sala comum' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({ example: '2 comandos DualSense.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

// PATCH: undefined = não alterar; null só é aceite nas colunas anuláveis (limpa o valor)
export class UpdateConsoleDto {
  @ApiPropertyOptional({ example: 'PlayStation 5 – Sala comum' })
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({
    example: '2 comandos DualSense.',
    nullable: true,
    description: 'null ou vazio limpa as notas.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiPropertyOptional({
    example: false,
    description: 'Desactivar cancela as reservas futuras desta consola.',
  })
  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;
}

export class CreateGameDto {
  @ApiProperty({ example: 'EA Sports FC 26' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @ApiPropertyOptional({ example: 'Desporto' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ example: 3, description: 'Classificação PEGI.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(18)
  pegiRating?: number;

  @ApiPropertyOptional({ example: 2, default: 2 })
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(16)
  maxPlayers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class UpdateGameDto {
  @ApiPropertyOptional({ example: 'EA Sports FC 26' })
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({
    example: 'Desporto',
    nullable: true,
    description: 'null ou vazio limpa a categoria.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string | null;

  @ApiPropertyOptional({
    example: 3,
    nullable: true,
    description: 'Classificação PEGI. null limpa o valor.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(18)
  pegiRating?: number | null;

  @ApiPropertyOptional({ example: 2 })
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(16)
  maxPlayers?: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'null ou vazio limpa a descrição.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiPropertyOptional({
    example: false,
    description: 'Jogos inactivos deixam de aparecer no catálogo.',
  })
  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;
}

export class CreateBlackoutDto {
  @ApiProperty({ example: '2026-10-15T08:00:00+01:00' })
  @Matches(ISO_DATETIME_WITH_OFFSET, {
    message: 'startsAt deve incluir o fuso horário.',
  })
  startsAt!: string;

  @ApiProperty({ example: '2026-10-15T13:00:00+01:00' })
  @Matches(ISO_DATETIME_WITH_OFFSET, {
    message: 'endsAt deve incluir o fuso horário.',
  })
  endsAt!: string;

  @ApiProperty({ example: 'Exame Rank 03' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  reason!: string;
}
