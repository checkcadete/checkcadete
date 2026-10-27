import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  AccessLevel,
  Role,
  StaffArea,
} from '../../../../generated/prisma/enums';

export class PermissionItemDto {
  @ApiProperty({ enum: StaffArea, example: StaffArea.MEALS })
  @IsEnum(StaffArea)
  area!: StaffArea;

  @ApiProperty({ enum: AccessLevel, example: AccessLevel.MANAGE })
  @IsEnum(AccessLevel)
  level!: AccessLevel;
}

export class SetPermissionsDto {
  @ApiProperty({
    type: [PermissionItemDto],
    description:
      'Lista completa das permissões. As áreas que não constarem ficam sem acesso.',
    example: [
      { area: 'MEALS', level: 'MANAGE' },
      { area: 'REPORTS', level: 'VIEW' },
    ],
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PermissionItemDto)
  permissions!: PermissionItemDto[];
}

export class SetRoleDto {
  @ApiProperty({
    enum: [Role.STAFF, Role.ADMIN],
    description: 'ADMIN = acesso total; STAFF = só as permissões dadas.',
  })
  @IsIn([Role.STAFF, Role.ADMIN])
  role!: typeof Role.STAFF | typeof Role.ADMIN;
}

export class StaffQueryDto {
  @ApiPropertyOptional({ description: 'Pesquisa por login ou nome.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  search?: string;
}

export class AccessAuditQueryDto {
  @ApiPropertyOptional({
    description: 'Só alterações feitas por ou a este login.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  login?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage = 30;
}
