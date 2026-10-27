import { Injectable } from '@nestjs/common';
import { Meal } from '../../../generated/prisma/client';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class MealsMapper {

    constructor(private readonly storage: StorageService) { }

    async toResponse(meal: Meal) {
        return {
            id: meal.id,
            name: meal.name,
            type: meal.type,
            quantity: meal.quantity,
            cursusId: meal.cursusId,
            imageKey: meal.imageKey,
            // Novo. `null` quando a refeição não tem foto.            
            imageUrl: meal.imageKey
                ? await this.storage.presignedUrl(meal.imageKey)
                : null,
            createdAt: meal.createdAt,
            updatedAt: meal.updatedAt,
        };
    }

    async toResponseList(meals: Meal[]) {
        return Promise.all(meals.map((meal) =>
            this.toResponse(meal),
        ));
    }
}