import { ApiProperty } from '@nestjs/swagger';
import { ManagedEventStatus } from '../../../../generated/prisma/enums';
import { CreateManagedEventDto } from './create-managed-event.dto';

export class ManagedEventResponseDto extends CreateManagedEventDto {
    @ApiProperty({
        description: 'ID do evento gerido.',
        example: 'cm123abc',
    })
    id!: string;

    @ApiProperty({
        enum: ManagedEventStatus,
        description: 'Status do evento.',
        example: 'PLANNED',
    })
    status!: ManagedEventStatus;

    @ApiProperty({
        description: 'Data de criação do evento.',
        example: '2023-10-15T09:00:00.000Z',
    })
    createdAt!: Date;

    @ApiProperty({
        description: 'Data de atualização do evento.',
        example: '2023-10-15T09:00:00.000Z',
    })
    updatedAt!: Date;
}

// DTO de uma classe auxiliar para documentar o objecto do contador
export class ManagedEventCountDto {
    @ApiProperty({
        description: 'Número de participantes no evento.',
        example: 0,
    })
    participants!: number;
}

// Novo DTO que EXTENDE o seu DTO actual para quando precisa de mostrar o _count
export class ManagedEventDetailResponseDto extends ManagedEventResponseDto {
    @ApiProperty({
        description: 'Métricas de contagem do evento.',
        type: () => ManagedEventCountDto, // Use uma função para evitar problemas de referência circular 
    })
    _count!: ManagedEventCountDto;
}