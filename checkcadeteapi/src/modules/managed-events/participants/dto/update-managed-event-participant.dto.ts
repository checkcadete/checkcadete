import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEmail,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class UpdateManagedEventParticipantDto {
    @ApiPropertyOptional({
        description: 'Nome do participante.',
        example: 'João Manuel',
        maxLength: 150,
    })
    @IsOptional()
    @IsString()
    @MaxLength(150)
    name?: string;

    @ApiPropertyOptional({
        description: 'Email do participante.',
        example: 'joao@example.com',
        maxLength: 255,
    })
    @IsOptional()
    @IsEmail()
    @MaxLength(255)
    email?: string;

    @ApiPropertyOptional({
        description: 'Telefone do participante.',
        example: '+244923000000',
        maxLength: 30,
    })
    @IsOptional()
    @IsString()
    @MaxLength(30)
    phone?: string;

    @ApiPropertyOptional({
        description: 'Instituição do participante externo.',
        example: 'UNITEL',
        maxLength: 150,
    })
    @IsOptional()
    @IsString()
    @MaxLength(150)
    institution?: string;

    @ApiPropertyOptional({
        description: 'Cargo do participante externo.',
        example: 'Mentor',
        maxLength: 100,
    })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    role?: string;

    @ApiPropertyOptional({
        description: 'Categoria do participante.',
        example: 'MENTOR',
        maxLength: 80,
    })
    @IsOptional()
    @IsString()
    @MaxLength(80)
    category?: string;
}