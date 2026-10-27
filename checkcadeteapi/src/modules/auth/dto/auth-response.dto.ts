import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty({
    example: 'cmsukzh00000qz1g6b7',
    description: 'ID único do utilizador no sistema (UUID/CUID).'
  })
  id!: string;

  @ApiProperty({
    example: 228901,
    description: 'ID do utilizador no Intra da 42.'
  })
  intraId!: number;

  @ApiProperty({
    example: 'ateca',
    description: 'Login único do utilizador.'
  })
  login!: string;

  @ApiProperty({
    example: 'ateca@42luanda.com',
    description: 'E-mail institucional do utilizador.'
  })
  email!: string;

  @ApiProperty({
    example: 'António',
    description: 'Primeiro nome do utilizador.'
  })
  firstName!: string;

  @ApiProperty({
    example: 'Teca',
    description: 'Segundo nome do utilizador.'
  })
  lastName!: string;

  @ApiProperty({
    example: 'António Teca',
    description: 'Nome de exibição completo.'
  })
  displayName!: string;

  @ApiPropertyOptional({
    example: 'https://42.fr',
    nullable: true,
    description: 'URL da imagem de perfil. Pode ser nulo caso não tenha foto.'
  })
  imageUrl!: string | null;

  @ApiProperty({
    example: 'STAFF',
    enum: ['STUDENT', 'STAFF', 'ADMIN'],
    description: 'Nível de permissão / Cargo do utilizador no sistema.'
  })
  role!: string;

  @ApiProperty({
    example: 68,
    description: 'ID do Campus na Intra (ex: 68 para Luanda).'
  })
  campusId!: number;

  @ApiPropertyOptional({
    example: 21,
    nullable: true,
    description: 'ID do Cursus activo no Intra (ex: 21 para 42cursus). Nulo para Staff.'
  })
  cursusId!: number | null;

  @ApiProperty({
    example: false,
    description: 'Indica se o utilizador está actualmente bloqueado no sistema.'
  })
  isBlocked!: boolean;

  @ApiPropertyOptional({
    example: '2026-09-20T00:00:00.000Z',
    nullable: true,
    description: 'Data até à qual o utilizador ficará bloqueado. Nulo se não estiver bloqueado.'
  })
  blockedUntil!: string | null;

  @ApiPropertyOptional({
    example: 'Quebra dos termos de utilização comunitários',
    nullable: true,
    description: 'Razão/Motivo associado ao bloqueio do utilizador.'
  })
  blockedReason!: string | null;

  @ApiProperty({
    example: '2026-09-12T18:11:09.128Z',
    description: 'Data e hora do último login realizado.'
  })
  lastLoginAt!: string;

  @ApiProperty({
    example: '2026-08-15T16:19:08.751Z',
    description: 'Data de criação do registo do utilizador.'
  })
  createdAt!: string;

  @ApiProperty({
    example: '2026-09-14T21:09:35.518Z',
    description: 'Data da última atualização efectuada no registo.'
  })
  updatedAt!: string;

  @ApiProperty({
    example: false,
    description: 'Super admin (variável SUPER_ADMINS): acesso total e gestão de acessos em /access.'
  })
  isSuperAdmin!: boolean;

  @ApiProperty({
    example: true,
    description: 'Pode entrar no painel administrativo (STAFF, ADMIN ou super admin).'
  })
  canAccessAdmin!: boolean;

  @ApiProperty({
    example: { MEALS: 'MANAGE', REPORTS: 'VIEW' },
    description: 'Permissões efectivas por área (VIEW/MANAGE). ADMIN e super admins têm todas; estudantes {}.',
    type: 'object',
    additionalProperties: { type: 'string', enum: ['VIEW', 'MANAGE'] },
  })
  permissions!: Record<string, 'VIEW' | 'MANAGE'>;
}

export class AuthRefreshResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}

export class AuthMeResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}
