import { Controller } from '@nestjs/common';
import { IntraService } from './intra.service';

@Controller('intra')
export class IntraController {
  constructor(private readonly intraService: IntraService) {}
}
