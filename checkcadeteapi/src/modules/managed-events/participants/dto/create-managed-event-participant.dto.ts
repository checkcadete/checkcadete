import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEmail,
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
} from 'class-validator';
import { ManagedEventParticipantType } from '../../../../../generated/prisma/enums';

export class CreateManagedEventParticipantDto {
    @ApiProperty({
        enum: ManagedEventParticipantType,
        example: ManagedEventParticipantType.STUDENT,
    })
    @IsEnum(ManagedEventParticipantType)
    type!: ManagedEventParticipantType;

    @ApiPropertyOptional({
        example: 'cm123456789',
        description:
            'ID do User local. Obrigatório quando o participante é um estudante.',
    })
    @IsOptional()
    @IsString()
    userId?: string;

    @ApiProperty({
        example: 'António Teca',
        description: 'Nome do participante.',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name!: string;

    @ApiPropertyOptional({
        example: 'ateca@example.com',
        description: 'Email do participante.',
    })
    @IsOptional()
    @IsEmail()
    @MaxLength(255)
    email?: string;

    @ApiPropertyOptional({
        example: '+244923000000',
        description: 'Número de telefone do participante.',
    })
    @IsOptional()
    @IsString()
    @MaxLength(30)
    phone?: string;

    @ApiPropertyOptional({
        example: '42 Luanda',
        description: 'Instituição do participante.',
    })
    @IsOptional()
    @IsString()
    @MaxLength(150)
    institution?: string;

    @ApiPropertyOptional({
        example: 'Mentor', // Ex: "Mentor", "Speaker", "Organizer", etc.
        description: 'Função do participante no evento.',
    })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    role?: string;

    @ApiProperty({
        example: 'PARTICIPANT', // Ex: "PARTICIPANT", "ORGANIZER", "SPEAKER", etc.
        description: 'Categoria do participante no evento.',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    category!: string;
}

export class CreateManagedEventParticipantResponseDto extends CreateManagedEventParticipantDto {

    @ApiProperty({
        example: 'cmuh1j2ff0000v4we9tcvgy6v',
        description: 'ID do participante no evento gerido.',
    })
    @IsUUID()
    id!: string;

    @ApiProperty({
        example: 'cmuh1j2ff0000v4we9tcvgy6v',
        description: 'ID do evento gerido.',
    })
    managedEventId!: string;

    @ApiProperty({
        example: new Date(),
        description: 'Data de check-in do participante.',
    })
    checkedInAt?: Date | null;

    @ApiProperty({
        example: new Date(),
        description: 'Data de check-out do participante.',
    })
    checkedOutAt?: Date | null;

    @ApiProperty({
        example: null,
        description: 'Data de envio do convite por email.',
    })
    emailInviteSentAt?: Date | null;

    @ApiProperty({
        example: null,
        description: 'Data de envio do convite por WhatsApp.',
    })
    whatsappInviteSentAt?: Date | null;

    @ApiProperty({
        example: "2026-09-25T14:14:10.705Z",
        description: 'Data de criação do registro.',
    })
    createdAt?: string;

    @ApiProperty({
        example: "2026-09-25T14:14:10.705Z",
        description: 'Data de atualização do registro.',
    })
    updatedAt?: string;
}