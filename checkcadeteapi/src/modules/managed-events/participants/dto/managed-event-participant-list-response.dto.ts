import { PaginationResponseDto } from '@/common/dto/pagination-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { CreateManagedEventParticipantResponseDto } from './create-managed-event-participant.dto';

export class ManagedEventParticipantListResponseDto {
    @ApiProperty({
        default: true,
        description: 'Indica se a requisição foi bem-sucedida.',
        example: true,
    })
    success!: boolean;

    @ApiProperty({
        description: 'Lista de eventos geridos.',
        type: [CreateManagedEventParticipantResponseDto],
    })
    data!: CreateManagedEventParticipantResponseDto[];

    @ApiProperty({ type: PaginationResponseDto })
    pagination!: PaginationResponseDto;
}