import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class EnforcePaceRuleDto {
    @ApiProperty({
        example: 114,
        description: 'Número de estudantes a suspender indicado no relatório (expectedSuspensions). Serve de confirmação.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(0)
    expectedSuspensions!: number;
}
