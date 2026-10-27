import { Module } from '@nestjs/common';

import { IntraModule } from '../integrations/intra/intra.module';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
    imports: [
        IntraModule,
    ],
    controllers: [
        CoursesController,
    ],
    providers: [
        CoursesService,
    ],
    exports: [
        CoursesService,
    ],
})
export class CoursesModule { }