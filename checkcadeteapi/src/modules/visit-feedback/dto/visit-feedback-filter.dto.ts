import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
    IsBoolean,
    IsDateString,
    IsIn,
    IsOptional,
    IsString,
} from 'class-validator';

import {
    NIVEIS_URGENCIA,
    NPS_CATEGORIAS,
    PRAZOS,
    SETORES,
    SIM_NAO_TALVEZ,
} from '../visit-feedback.constants';
import type { NpsCategoria } from '../visit-feedback.constants';

// Query strings chegam como texto: converte "true"/"false" em boolean
const toBoolean = ({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
};

/**
 * Filtros comuns à listagem, ao resumo estatístico e à exportação,
 * para que os três mostrem sempre o mesmo conjunto de avaliações.
 */
export class VisitFeedbackFilterDto {
    @ApiPropertyOptional({
        description: 'ID do evento gerido',
        example: 'cmuh1j2ff0000v4we9tcvgy6v',
    })
    @IsOptional()
    @IsString()
    managedEventId?: string;

    @ApiPropertyOptional({
        description: 'ID do participante',
        example: 'cmuh1kpap0001v4weddcj07gl',
    })
    @IsOptional()
    @IsString()
    participantId?: string;

    @ApiPropertyOptional({
        description: 'Pesquisa por nome da empresa, representante, email ou cargo.',
        example: 'Tech Angola',
    })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({
        description: 'Data de submissão inicial (inclusive), ISO 8601.',
        example: '2026-09-01',
    })
    @IsOptional()
    @IsDateString()
    from?: string;

    @ApiPropertyOptional({
        description: 'Data de submissão final (inclusive), ISO 8601. Uma data sem hora inclui o dia inteiro.',
        example: '2026-09-30',
    })
    @IsOptional()
    @IsDateString()
    to?: string;

    @ApiPropertyOptional({ enum: SETORES, description: 'Sector da empresa' })
    @IsOptional()
    @IsIn(SETORES)
    setor?: string;

    @ApiPropertyOptional({ enum: SIM_NAO_TALVEZ, description: 'Interesse em parceria' })
    @IsOptional()
    @IsIn(SIM_NAO_TALVEZ)
    interessadoParceria?: string;

    @ApiPropertyOptional({ enum: NIVEIS_URGENCIA, description: 'Nível de urgência' })
    @IsOptional()
    @IsIn(NIVEIS_URGENCIA)
    nivelUrgencia?: string;

    @ApiPropertyOptional({ enum: PRAZOS, description: 'Prazo estimado para início da parceria' })
    @IsOptional()
    @IsIn(PRAZOS)
    prazoInicio?: string;

    @ApiPropertyOptional({ description: 'Aceita ser contactado para seguimento' })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    aceitaSeguimento?: boolean;

    @ApiPropertyOptional({ description: 'Autoriza a divulgação do testemunho' })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    autorizaDivulgacao?: boolean;

    @ApiPropertyOptional({
        enum: NPS_CATEGORIAS,
        description: 'Categoria NPS: promotor (9-10), neutro (7-8), detrator (0-6)',
    })
    @IsOptional()
    @IsIn(NPS_CATEGORIAS)
    npsCategoria?: NpsCategoria;
}
