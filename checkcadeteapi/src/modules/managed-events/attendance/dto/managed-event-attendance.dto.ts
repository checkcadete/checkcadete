import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ManagedEventAttendanceDto {
    @ApiProperty({
        example: '9f8c7a...',
        description: 'Token lido através do QR Code do participante.',
    })
    @IsString()
    @IsNotEmpty()
    token!: string;
}