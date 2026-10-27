import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { PaceComplianceModule } from '../pace-compliance/pace-compliance.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { MealsController } from './meals.controller';
import { MealsService } from './meals.service';
import { MealsMapper } from './meals.mapper';
import { MealNotificationsService } from './meal-notifications.service';

import { MealReceptionsController } from './meal-receptions.controller';
import { MealReceptionsService } from './meal-receptions.service';

import { MealReviewsController } from './meal-reviews.controller';
import { MealReviewsService } from './meal-reviews.service';

@Module({
    imports: [
        PrismaModule,
        StorageModule,
        PaceComplianceModule,
        NotificationsModule,
    ],
    controllers: [
        MealsController,
        MealReceptionsController,
        MealReviewsController,
    ],
    providers: [
        MealsService,
        MealsMapper,
        MealNotificationsService,
        MealReceptionsService,
        MealReviewsService,
    ],
})
export class MealsModule { }