import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsDateString,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class CreateManagedEventDto {
    @ApiProperty({
        description: 'Nome do evento.',
        example: 'Hackathon de Inteligência Artificial',
        maxItems: 150,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name!: string;

    @ApiProperty({
        description: 'Tipo do evento.',
        example: 'HACKATHON',
        maxItems: 80,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    type!: string;

    @ApiPropertyOptional({
        description: 'Descrição do evento.',
        example: 'Hackathon promovido em parceria com a empresa X.',
        maxItems: 2000,
    })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    description?: string;

    @ApiProperty({
        description: 'Localização do evento.',
        example: 'Auditório Informal 42 Luanda - ISPTEC',
        maxItems: 200,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    location!: string;

    @ApiProperty({
        description: 'Data e hora do evento em formato ISO 8601.',
        example: '2026-10-15T09:00:00.000Z',
    })
    @IsDateString()
    date!: string;

    @ApiProperty({
        description: 'Organizador do evento.',
        example: 'UNITEL',
        maxItems: 150,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    organizer!: string;

    @ApiPropertyOptional({
        example: 12345,
        description:
            'ID do evento na Intra, quando este evento também existir na plataforma 42.',
    })
    @IsOptional()
    @IsInt()
    intraEventId?: number;
}