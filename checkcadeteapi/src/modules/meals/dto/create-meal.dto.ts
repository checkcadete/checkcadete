import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MealType } from '../../../../generated/prisma/enums';

export class CreateMealDto {
    @ApiProperty({
        example: 'Arroz com frango',
        description: 'Nome da refeição.',
    })
    @IsString()
    @IsNotEmpty()
    name!: string;

    @ApiProperty({
        enum: MealType,
        example: MealType.LUNCH,
        description: 'Tipo da refeição.',
    })
    @IsEnum(MealType)
    type!: MealType;

    @ApiProperty({
        example: 350,
        description: 'Quantidade de refeições disponíveis.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantity!: number;

    @ApiProperty({
        example: 21,
        description: 'ID do curso no Intra.',
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    cursusId!: number;

    /**
     * Não precisamos declarar image no DTO porque o ficheiro será tratado pelo @UploadedFile().
     */

    // O NestJS valida o corpo da requisição (@Body()) antes de olhar para o ficheiro.
    // Adicionado esta propriedade para o ValidationPipe global permitir o campo no body
    @IsOptional()
    @ApiPropertyOptional({
        type: 'string',
        format: 'binary',
        example: 'meal.jpg',
        description: 'Imagem opcional da refeição.',
    })
    @IsOptional()
    image?: Express.Multer.File;
}