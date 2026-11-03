import { Module, forwardRef } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { IntraClient } from './intra.client';
import { IntraService } from './intra.service';
import { IntraTokenCipherService } from './intra-token-cipher.service';
import { UsersModule } from '../../users/users.module';
import { RedisModule } from '../../../redis/redis.module';
import { AccessModule } from '../../access/access.module';

@Module({
  imports: [HttpModule, forwardRef(() => UsersModule), RedisModule, AccessModule],
  providers: [IntraClient, IntraService, IntraTokenCipherService],
  exports: [IntraService],
})
export class IntraModule { }
