import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsDateString,
    IsEmail,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
} from 'class-validator';

export class BlockUserDto {
    @ApiPropertyOptional({
        example: 123456,
        description:
            'ID do estudante no Intra. Obrigatório quando o estudante ainda não existe na base de dados.',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    intraId?: number;

    @ApiPropertyOptional({ example: 'ateca', description: 'Login do estudante no Intra.' })
    @IsOptional()
    @IsString()
    login?: string;

    @ApiPropertyOptional({ example: 'antonio.teca@student.42luanda.com' })
    @IsOptional()
    @IsEmail()
    email?: string;

    @ApiPropertyOptional({ example: 'António' })
    @IsOptional()
    @IsString()
    firstName?: string;

    @ApiPropertyOptional({ example: 'Teca' })
    @IsOptional()
    @IsString()
    lastName?: string;

    @ApiPropertyOptional({ example: 'António Teca' })
    @IsOptional()
    @IsString()
    displayName?: string;

    @ApiPropertyOptional({ example: 'https://cdn.intra.42.fr/users/123456.jpg' })
    @IsOptional()
    @IsString()
    imageUrl?: string;

    @ApiPropertyOptional({ example: 21, description: 'ID do cursus do estudante.' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    cursusId?: number;

    @ApiProperty({
        example: 'Indisciplina durante o evento.',
        description: 'Motivo do bloqueio.',
    })
    @IsString()
    @IsNotEmpty()
    reason!: string;

    @ApiPropertyOptional({
        example: '2026-09-10T18:00:00.000Z',
        description:
            'Data/hora em que o bloqueio termina. Se não for enviada, o bloqueio será permanente.',
    })
    @IsOptional()
    @IsDateString()
    blockedUntil?: string;
}