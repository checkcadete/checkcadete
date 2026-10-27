import { PartialType } from '@nestjs/swagger';
import { CreateMealDto } from './create-meal.dto';

// PartialType: Cria um DTO que herda de CreateMealDto, mas torna todos os campos opcionais. 
// Isso é útil para operações de actualização, onde nem todos os campos precisam ser fornecidos.

export class UpdateMealDto extends PartialType(
    CreateMealDto,
) { }