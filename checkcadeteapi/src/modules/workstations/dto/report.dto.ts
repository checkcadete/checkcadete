import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class WsReportQueryDto {
    @ApiPropertyOptional({
        example: '2026-09-01T00:00:00+01:00',
        description: 'Início do período (ISO 8601). Por defeito: há 30 dias.',
    })
    @IsOptional()
    @IsDateString()
    from?: string;

    @ApiPropertyOptional({
        example: '2026-09-30T23:59:59+01:00',
        description: 'Fim do período (ISO 8601). Por defeito: agora.',
    })
    @IsOptional()
    @IsDateString()
    to?: string;

    @ApiPropertyOptional({ description: 'Só este cluster.' })
    @IsOptional()
    @IsString()
    clusterId?: string;
}

export class WsTopWorkstationsQueryDto extends WsReportQueryDto {
    @ApiPropertyOptional({ example: 10, default: 10 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(50)
    limit: number = 10;
}
