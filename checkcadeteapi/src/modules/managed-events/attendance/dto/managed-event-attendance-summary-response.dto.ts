import { ApiProperty } from "@nestjs/swagger";

export class ManagedEventAttendanceSummaryResponseDto {
    @ApiProperty({
        description: "Informações do evento gerido.",
        type: "object",
        properties: {
            id: { type: "string", example: "cm_event_123" },
            name: { type: "string", example: "Hackathon de Inteligência Artificial" },
            status: { type: "string", example: "ACTIVE" }
        }
    })
    event!: {
        id: string;
        name: string;
        status: string;
    };

    @ApiProperty({
        description: "Resumo das presenças do evento.",
        type: "object",
        properties: {
            totalParticipants: { type: "number", example: 150 },
            totalPresent: { type: "number", example: 112 },
            totalAbsent: { type: "number", example: 38 },
            totalCheckedOut: { type: "number", example: 64 },
            totalStillPresent: { type: "number", example: 48 },
            attendanceRate: { type: "number", example: 74.67 }
        }
    })
    summary!: {
        totalParticipants: number;
        totalPresent: number;
        totalAbsent: number;
        totalCheckedOut: number;
        totalStillPresent: number;
        attendanceRate: number;
    };
}