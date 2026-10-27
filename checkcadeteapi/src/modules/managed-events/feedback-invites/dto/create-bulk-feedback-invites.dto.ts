import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    ArrayNotEmpty,
    ArrayUnique,
    IsArray,
    IsBoolean,
    IsOptional,
    IsString,
} from 'class-validator';

export class CreateBulkFeedbackInvitesDto {
    @ApiPropertyOptional({
        description: 'Lista de IDs dos participantes para os quais os convites de feedback serão enviados.',
        example: ['1', '2', '3']
    })
    @IsArray()
    @ArrayNotEmpty()
    @ArrayUnique()
    @IsString({ each: true })
    participantIds!: string[];

    @ApiPropertyOptional({
        description: 'Indica se os convites de feedback devem ser reenviados para participantes que já os receberam.',
        example: true
    })
    @IsOptional()
    @IsBoolean()
    reenviar?: boolean;
}