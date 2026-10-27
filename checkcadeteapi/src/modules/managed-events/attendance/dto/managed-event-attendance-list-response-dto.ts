
import { ApiProperty } from '@nestjs/swagger';
import { ManagedEventAttendanceResponseDto } from './managed-event-attendance-response.dto';

export class ManagedEventAttendanceListResponseDto {
    @ApiProperty({
        description: 'Lista de presenças dos participantes do evento gerido.',
        type: 'array',
        items: {
            type: 'object',
            properties: {
                id: { type: 'string', example: 'cm_participant_123' },
                type: { type: 'string', example: 'STUDENT' },
                name: { type: 'string', example: 'António Teca' },
                email: { type: 'string', example: 'ateca@example.com' },
                phone: { type: 'string', example: '+244923000000' },
                institution: { type: 'string', example: '42 Luanda' },
                role: { type: 'string', example: 'Participant' },
                category: { type: 'string', example: 'PARTICIPANT' },
                checkedInAt: { type: 'string', format: 'date-time', example: '2026-09-26T08:42:10.000Z' },
                checkedOutAt: { type: 'string', format: 'date-time', example: '2026-09-26T16:31:44.000Z' },
                attendance: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            id: { type: 'string', example: 'cm_attendance_1' },
                            action: { type: 'string', example: 'CHECKIN' },
                            occurredAt: { type: 'string', format: 'date-time', example: '2026-09-26T08：42：10.000Z' },
                            performedBy: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string', example: 'cm_staff_1' },
                                    displayName: { type: 'string', example: 'Staff 42' },
                                    login: { type: 'string', example: 'staff42' }
                                }
                            }
                        }
                    }
                }
            }
        }
    })
    data!: Array<ManagedEventAttendanceResponseDto>;
    @ApiProperty({
        description:
            "Informações de paginação da lista de presenças.",
        type:
            "object",
        properties:
        {
            page:
            {
                type: "number",
                example: 1
            },
            perPage:
            {
                type: "number",
                example: 20
            },
            total:
            {
                type: "number",
                example: 1
            },
            totalPages:
            {
                type: "number",
                example: 1
            }
            ,
            hasNextPage:
            {
                type: "boolean",
                example: false
            },
            hasPreviousPage: {
                type: "boolean",
                example: false
            }
        }
    })
    pagination!: {
        page: number;
        perPage: number;
        total: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}