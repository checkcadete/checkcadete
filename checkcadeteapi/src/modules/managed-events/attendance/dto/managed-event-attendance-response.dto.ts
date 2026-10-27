import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ManagedEventParticipantType } from '../../../../../generated/prisma/enums';

export class ParticipantInfoDto {
    @ApiProperty({
        example: '123e4567-e89b-12d3-a456-426614174000',
        description: 'ID do participante.',
    })
    @IsString()
    @IsNotEmpty()
    id!: string;

    @ApiProperty({
        example: 'João da Silva',
        description: 'Nome do participante.',
    })
    @IsString()
    @IsNotEmpty()
    name!: string;

    @ApiProperty({
        example: 'joao.silva@example.com',
        description: 'Email do participante.',
    })
    @IsString()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({
        enum: ManagedEventParticipantType,
        example: ManagedEventParticipantType.EXTERNAL,
        description: 'Tipo do participante.',
    })
    @IsEnum(ManagedEventParticipantType)
    type!: string;

    @ApiProperty({
        example: 'PARTICIPANT',
        description: 'Categoria do participante.',
    })
    @IsString()
    @IsNotEmpty()
    category!: string;

    @ApiProperty({
        example: '2024-06-01T10:00:00Z',
        description: 'Data e hora do check-in do participante.',
    })
    checkedInAt!: Date | null;

    @ApiProperty({
        example: '2024-06-01T12:00:00Z',
        description: 'Data e hora do check-out do participante.',
    })
    checkedOutAt!: Date | null;
}

export class AttendanceInfoDto {
    @ApiProperty({
        example: '123e4567-e89b-12d3-a456-426614174000',
        description: 'ID do registro de presença (check-in).',
    })
    @IsString()
    @IsNotEmpty()
    id!: string;

    @ApiProperty({
        example: 'CHECKIN',
        description: 'Ação realizada no registro de presença.',
    })
    @IsString()
    @IsNotEmpty()
    action!: string;

    @ApiProperty({
        example: '2024-06-01T10:00:00Z',
        description: 'Data e hora em que a ação ocorreu.',
    })
    occurredAt!: Date;
}

export class ManagedEventAttendanceResponseDto {
    @ApiProperty({
        example: 'Check-in realizado com sucesso.',
        description: 'Mensagem de sucesso da operação.',
    })
    @IsString()
    @IsNotEmpty()
    message!: string;

    @ApiProperty({
        description: 'Informações do participante que realizou o check-in.',
        type: ParticipantInfoDto,
    })
    participant!: ParticipantInfoDto;

    @ApiProperty({
        description: 'Informações do registro de presença (check-in) realizado.',
        type: AttendanceInfoDto,
    })
    attendance!: AttendanceInfoDto;
}