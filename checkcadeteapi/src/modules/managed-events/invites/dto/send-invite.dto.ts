import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class SendInviteDto {
    @ApiPropertyOptional({
        example: 'Esperamos por si no evento!',
        description: 'Mensagem adicional opcional.',
    })
    @IsOptional()
    @IsString()
    message?: string;
}