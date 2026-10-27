import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class PaceExemptionDto {
    @ApiProperty({ example: true })
    @IsBoolean()
    exempt!: boolean;

    @ApiPropertyOptional({
        example: 'Situação de saúde acompanhada pela pedagogia.',
        description: 'Obrigatório ao isentar.',
    })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    reason?: string;
}
