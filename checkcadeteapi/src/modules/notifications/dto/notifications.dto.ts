import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    IsArray,
    IsEnum,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUrl,
    Matches,
    Max,
    MaxLength,
    Min,
    ValidateIf,
    ValidateNested,
} from 'class-validator';

import { NotificationApp } from '../../../../generated/prisma/enums';

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export class NotificationAppQueryDto {
    @ApiProperty({ enum: NotificationApp, description: 'APP = checkcadeteapp; ADMIN = checkcadeteadmin.' })
    @IsEnum(NotificationApp)
    app!: NotificationApp;
}

export class NotificationListQueryDto extends NotificationAppQueryDto {
    @ApiPropertyOptional({ enum: ['true', 'false'], description: 'true = só as não lidas.' })
    @IsOptional()
    @IsIn(['true', 'false'])
    unread?: 'true' | 'false';

    @ApiPropertyOptional({ example: 1, default: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({ example: 20, default: 20 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    perPage: number = 20;
}

export class PushSubscriptionKeysDto {
    @ApiProperty({ description: 'subscription.toJSON().keys.p256dh' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    p256dh!: string;

    @ApiProperty({ description: 'subscription.toJSON().keys.auth' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    auth!: string;
}

export class SubscribePushDto extends NotificationAppQueryDto {
    @ApiProperty({ description: 'subscription.endpoint (URL do serviço de push do browser).' })
    @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: false })
    @MaxLength(1000)
    endpoint!: string;

    @ApiProperty({ type: PushSubscriptionKeysDto })
    @ValidateNested()
    @Type(() => PushSubscriptionKeysDto)
    keys!: PushSubscriptionKeysDto;

    @ApiPropertyOptional({ description: 'navigator.userAgent, para o utilizador reconhecer o dispositivo.' })
    @IsOptional()
    @IsString()
    @MaxLength(300)
    userAgent?: string;
}

export class UnsubscribePushDto {
    @ApiProperty({ description: 'subscription.endpoint a remover (ex.: ao terminar a sessão).' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    endpoint!: string;
}

export class UpdateNotificationSettingsDto {
    @ApiPropertyOptional({
        type: [String],
        example: ['WS_SUSPECT_DETECTED'],
        description: 'Tipos sem push (continuam no centro de notificações). Lista completa: substitui a anterior.',
    })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    mutedTypes?: string[];

    @ApiPropertyOptional({ example: '22:00', nullable: true, description: 'Início do silêncio (hora de Luanda). null = sem silêncio.' })
    @IsOptional()
    @ValidateIf((_, value) => value !== null)
    @Matches(HH_MM, { message: 'quietHoursStart deve ser HH:MM.' })
    quietHoursStart?: string | null;

    @ApiPropertyOptional({ example: '07:00', nullable: true })
    @IsOptional()
    @ValidateIf((_, value) => value !== null)
    @Matches(HH_MM, { message: 'quietHoursEnd deve ser HH:MM.' })
    quietHoursEnd?: string | null;
}
