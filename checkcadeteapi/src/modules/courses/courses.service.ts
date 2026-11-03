import { Injectable } from '@nestjs/common';

import { IntraService } from '../integrations/intra/intra.service';
import { IntraCursusDetails } from '../integrations/intra/intra.types';

import type { Role } from '../../../generated/prisma/enums';

@Injectable()
export class CoursesService {
  constructor(
    private readonly intraService: IntraService,
  ) { }
  async findAll(userId: string, userLogin: string, cursusId: number, role: Role) {
    const courses = await this.intraService.getCursus(userId, userLogin, cursusId, role);
    return {
      success: true,
      data: courses.map((course: IntraCursusDetails) => ({
        id: course.id,
        name: course.name,
        slug: course.slug,
        created_at: course.created_at,
      })),
    };
  }
}