import { ApiProperty } from '@nestjs/swagger';
import { ManagedEventDetailResponseDto } from './managed-event-response.dto';
import { PaginationResponseDto } from '@/common/dto/pagination-response.dto';

export class ManagedEventListResponseDto {
    @ApiProperty({
        default: true,
        description: 'Indica se a requisição foi bem-sucedida.',
        example: true,
    })
    success!: boolean;

    @ApiProperty({
        description: 'Lista de eventos geridos.',
        type: [ManagedEventDetailResponseDto],
    })
    data!: ManagedEventDetailResponseDto[];

    @ApiProperty({ type: PaginationResponseDto })
    pagination!: PaginationResponseDto;
}