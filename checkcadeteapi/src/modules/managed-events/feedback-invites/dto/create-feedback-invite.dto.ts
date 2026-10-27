import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class CreateFeedbackInviteDto {
    @ApiPropertyOptional({
        description: 'Força a criação de um novo envio quando já existe um convite.',
        default: false,
    })
    @IsOptional()
    @IsBoolean()
    reenviar?: boolean = false;
}