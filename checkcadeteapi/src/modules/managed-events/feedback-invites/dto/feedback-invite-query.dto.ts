import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

export const FEEDBACK_INVITE_STATUSES = [
    'NOT_SENT',
    'PENDING',
    'USED',
    'EXPIRED',
] as const;

export type FeedbackInviteStatus =
    (typeof FEEDBACK_INVITE_STATUSES)[number];

export class FeedbackInviteQueryDto {
    @ApiPropertyOptional({ default: 1, minimum: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page = 1;

    @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage = 20;

    @ApiPropertyOptional({
        description: 'Pesquisa por nome ou email do participante.',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        enum: FEEDBACK_INVITE_STATUSES,
        description: 'Filtra pelo estado do convite de avaliação.',
    })
    @IsOptional()
    @IsIn(FEEDBACK_INVITE_STATUSES)
    status?: FeedbackInviteStatus;
}
