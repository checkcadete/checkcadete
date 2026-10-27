import { PartialType } from '@nestjs/swagger';
import { CreateManagedEventDto } from './create-managed-event.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsIn,
    IsOptional,
} from 'class-validator';
import { ManagedEventStatus } from '../../../../generated/prisma/enums';

export class UpdateManagedEventDto extends PartialType(
    CreateManagedEventDto,
) {
    @ApiPropertyOptional({
        enum: ManagedEventStatus,
        example: ManagedEventStatus.ACTIVE,
        description: 'Estado actual do evento.',
    })
    @IsOptional()
    @IsIn(Object.values(ManagedEventStatus))
    status?: ManagedEventStatus;
}