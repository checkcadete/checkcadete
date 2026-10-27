import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class StudentQrPdfDto {
    @ApiPropertyOptional({
        description: 'Intervalo de datas ISO-8601 separadas por vírgula (begin,end).',
        example: '2023-01-01T00:00:00Z,2024-12-31T23:59:59Z',
        type: String,
    })
    @IsOptional()
    @IsString()
    rangeBegin?: string;
}