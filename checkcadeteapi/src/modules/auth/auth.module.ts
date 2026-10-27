import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { IntraModule } from '../integrations/intra/intra.module';
import { AuthJwtModule } from '../jwt/jwt.module';
import { UsersModule } from '../users/users.module';
import { JwtStrategy } from '../jwt/strategies/jwt.strategy';
import { RefreshJwtStrategy } from '../jwt/strategies/refresh-jwt.strategy';
import { AccessModule } from '../access/access.module';

@Module({
  imports: [IntraModule, UsersModule, AuthJwtModule, AccessModule],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, RefreshJwtStrategy],
})
export class AuthModule {}
