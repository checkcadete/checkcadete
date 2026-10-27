import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

import { CreatePaceRuleDto } from './create-pace-rule.dto';

export class UpdatePaceRuleDto extends PartialType(CreatePaceRuleDto) {
    @ApiPropertyOptional({
        example: false,
        description: 'Desactivar levanta as suspensões da regra e volta a pô-la em simulação.',
    })
    @IsOptional()
    @IsBoolean()
    active?: boolean;
}
