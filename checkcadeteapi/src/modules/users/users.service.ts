import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  forwardRef,
  Inject,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';

import { Role } from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';

import type {
  IntraCursusUser,
  IntraProjectUser,
  IntraUserProfile,
} from '../integrations/intra/intra.types';

import { BlockUserDto } from './dto/block-user.dto';
import { isManualBlockActive } from './utils/block.util';
import {
  STUDENT_QR_CAMPUS_ID,
  STUDENT_QR_OPTIONS,
} from './utils/student-qr.util';
import { decodeStudentQr, encodeStudentQr } from './utils/student-qr.codec';
import { StudentQueryDto } from './dto/student-query.dto';
import { BlockedStudentQueryDto } from './dto/blocked-student-query.dto';

import { IntraService } from '../integrations/intra/intra.service';

import { ConfigService } from '@nestjs/config';
import { AccountNotificationsService } from './account-notifications.service';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import {
  PDF_COLORS,
  PDF_MARGIN,
  drawPdfCutBox,
  drawPdfFooters,
  drawPdfHeader,
  drawPdfQrCode,
  mm,
  textLine,
} from '@/common/pdf/pdf-brand';
import { CHECKCADETE_DEVELOPERS, intraProfileUrl } from './developers.constants';

const userSelect = {
  id: true,
  intraId: true,
  login: true,
  email: true,
  firstName: true,
  lastName: true,
  displayName: true,
  imageUrl: true,
  role: true,
  campusId: true,
  cursusId: true,
  isBlocked: true,
  blockedUntil: true,
  blockedReason: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => IntraService)) // O forwardRef é usado para resolver dependências circulares entre serviços. Neste caso, o serviço IntraService depende do UsersService e vice-versa. Ao usar forwardRef, estamos dizendo ao NestJS para resolver a dependência de forma atrasada, permitindo que ambos os serviços sejam carregados corretamente.
    private readonly intraService: IntraService,
    private readonly config: ConfigService,
    private readonly accountNotifications: AccountNotificationsService,
  ) {}

  // Só aceita fotos do CDN da Intra, para o endpoint não servir de proxy aberto.
  // Equipa do CheckCadete: nome e login fixos; a foto vem de quem já entrou na CheckCadete
  async getDevelopers() {
    const logins = CHECKCADETE_DEVELOPERS.map((developer) => developer.login);
    const users = await this.prisma.user.findMany({
      where: { login: { in: logins } },
      select: { login: true, imageUrl: true },
    });
    const imageByLogin = new Map(users.map((user) => [user.login, user.imageUrl]));

    return {
      success: true,
      data: CHECKCADETE_DEVELOPERS.map((developer) => ({
        login: developer.login,
        name: developer.name,
        imageUrl: imageByLogin.get(developer.login) ?? null,
        profileUrl: intraProfileUrl(developer.login),
      })),
    };
  }

  async getIntraPhoto(userId: string, url: string) {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException('URL da foto inválido.');
    }

    if (parsed.protocol !== 'https:' || parsed.hostname !== 'cdn.intra.42.fr') {
      throw new BadRequestException('Só são aceites fotos do CDN da Intra.');
    }

    return this.intraService.getCdnImage(userId, parsed.toString());
  }

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
  }

  findByIdWithRefreshToken(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { ...userSelect, refreshTokenHash: true },
    });
  }

  updateRefreshTokenHash(id: string, refreshTokenHash: string | null) {
    return this.prisma.user.update({
      where: { id },
      data: { refreshTokenHash },
    });
  }

  findIntraCredentials(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        campusId: true,
        cursusId: true,
        intraAccessTokenEncrypted: true,
        intraRefreshTokenEncrypted: true,
        intraTokenExpiresAt: true,
      },
    });
  }

  updateIntraCredentials(
    id: string,
    credentials: {
      accessTokenEncrypted: string | null;
      refreshTokenEncrypted: string | null;
      expiresAt: Date | null;
    },
  ) {
    return this.prisma.user.update({
      where: { id },
      data: {
        intraAccessTokenEncrypted: credentials.accessTokenEncrypted,
        intraRefreshTokenEncrypted: credentials.refreshTokenEncrypted,
        intraTokenExpiresAt: credentials.expiresAt,
      },
    });
  }

  async findOrCreateFromIntra(data: IntraUserProfile) {
    const campusId = this.selectPrimaryCampusId(data);
    const cursusId = this.selectCurrentCursusId(data);

    return this.prisma.user.upsert({
      where: {
        intraId: data.id,
      },

      update: {
        login: data.login,
        email: data.email,
        firstName: data.first_name,
        lastName: data.last_name,
        displayName: data.displayname,
        imageUrl: data.image.link,
        campusId,
        cursusId,
        lastLoginAt: new Date(),
      },

      create: {
        intraId: data.id,
        login: data.login,
        email: data.email,
        firstName: data.first_name,
        lastName: data.last_name,
        displayName: data.displayname,
        imageUrl: data.image.link,
        campusId,
        cursusId,
        role: data.kind === 'student' ? Role.STUDENT : Role.STAFF,
        lastLoginAt: new Date(),
      },

      select: userSelect,
    });
  }

  private selectPrimaryCampusId(data: IntraUserProfile): number | null {
    // Procura o campus principal do usuário no array campus_users e retorna o campus_id correspondente. Se não houver um campus principal, retorna null.
    return (
      data.campus_users.find((campus) => campus.is_primary)?.campus_id ?? null
    );
  }

  private selectCurrentCursusId(data: IntraUserProfile): number | null {
    // Filtra os cursus activos do usuário (aqueles que não possuem data de término) e cria um conjunto de IDs de cursus activos.
    const activeCursusIds = new Set(
      data.cursus_users
        .filter((cursus) => cursus.end_at === null)
        .map((cursus) => cursus.cursus_id),
    );

    // Se houver apenas um cursus activo, retorna o ID desse cursus. Se não houver nenhum cursus activo, retorna null.
    if (activeCursusIds.size === 1) {
      return activeCursusIds.values().next().value ?? null;
    }

    // Se não houver nenhum cursus activo, retorna null.
    if (activeCursusIds.size === 0) {
      return null;
    }

    // Ordena os projectos do usuário com base na actividade mais recente (data de actualização, data de marcação ou data de criação) e procura o primeiro projecto que corresponda a um dos cursus activos. Retorna o ID do cursus correspondente ao projecto encontrado. Se não houver nenhum projeto correspondente, retorna null.
    const currentProject = [...data.projects_users]
      .sort(
        (left, right) =>
          this.projectActivityAt(right) - this.projectActivityAt(left),
      )
      .find((project) => {
        const matchingCursus = project.cursus_ids.filter((id) =>
          activeCursusIds.has(id),
        );
        return matchingCursus.length === 1;
      });

    if (!currentProject) {
      return null;
    }
    // Retorna o primeiro ID de cursus do projecto actual que corresponde a um dos cursus activos. Se não houver correspondência, retorna null.
    return (
      currentProject.cursus_ids.find((id) => activeCursusIds.has(id)) ?? null
    );
  }

  private projectActivityAt(project: IntraProjectUser): number {
    // Calcula a data de actividade mais recente do projecto, considerando a data de actualização, a data de marcação e a data de criação. Retorna o timestamp da actividade mais recente. Se não houver datas válidas, retorna 0.
    return Math.max(
      Date.parse(project.updated_at) || 0,
      Date.parse(project.marked_at) || 0,
      Date.parse(project.created_at) || 0,
    );
  }

  // Estado do bloqueio manual do próprio utilizador (o bloqueio por pace é exposto em /pace-compliance/me)
  async getMyBlockStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        isBlocked: true,
        blockedUntil: true,
        blockedReason: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Utilizador não encontrado.');
    }

    const isBlocked = isManualBlockActive(user);

    return {
      success: true,
      data: {
        isBlocked,
        isPermanent: isBlocked && user.blockedUntil === null,
        blockedUntil: isBlocked ? user.blockedUntil : null,
        reason: isBlocked ? user.blockedReason : null,
      },
    };
  }

  // QR Code do próprio estudante: mesmo conteúdo e criptografia dos QR Codes do PDF da turma
  async generateMyQr(userId: string): Promise<Buffer> {
    const QRCode = require('qrcode');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        intraId: true,
        login: true,
        displayName: true,
        cursusId: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Utilizador não encontrado.');
    }

    if (!user.cursusId) {
      throw new BadRequestException(
        'O utilizador não tem nenhum cursus associado.',
      );
    }

    const encrypted = this.encodeQrOrThrow({
      intraId: user.intraId,
      login: user.login,
      displayName: user.displayName,
      cursusId: user.cursusId,
    });

    return QRCode.toBuffer(encrypted, {
      ...STUDENT_QR_OPTIONS,
      type: 'png',
      width: 500,
    });
  }

  /*
   * QR Code de um estudante para o staff (ex.: reimprimir a credencial de um cadete).
   * Os dados vêm sempre do Intra — nunca do cliente — para que este endpoint
   * não sirva para cifrar uma identidade arbitrária.
   * Devolve o valor cifrado; o admin desenha a imagem (com o logótipo da 42).
   */
  async getStudentQr(userId: string, cursusId: number, login: string) {
    const student = await this.findIntraStudentInCourse(
      userId,
      login,
      cursusId,
    );

    if (
      !student.profile.campus_users?.some(
        (campus) => campus.campus_id === STUDENT_QR_CAMPUS_ID,
      )
    ) {
      throw new NotFoundException(
        'O estudante não pertence ao campus 42 Luanda.',
      );
    }

    const displayName =
      student.profile.displayname ??
      `${student.profile.first_name ?? ''} ${student.profile.last_name ?? ''}`.trim();

    const qrCode = this.encodeQrOrThrow({
      intraId: student.profile.id,
      login: student.profile.login,
      displayName,
      cursusId: student.cursusUser.cursus_id,
    });

    return {
      success: true,
      data: {
        qrCode,
        intraId: student.profile.id,
        login: student.profile.login,
        displayName,
        cursusId: student.cursusUser.cursus_id,
        campusId: STUDENT_QR_CAMPUS_ID,
      },
    };
  }

  // Decifra o QR Code lido por um scanner do painel (400 INVALID_QR se não for válido).
  decodeStudentQr(qrCode: string) {
    return {
      success: true,
      data: decodeStudentQr(qrCode, this.config),
    };
  }

  private encodeQrOrThrow(student: {
    intraId: number;
    login: string;
    displayName: string;
    cursusId: number;
  }): string {
    if (!student.login?.trim() || !student.displayName?.trim()) {
      throw new BadRequestException(
        'Faltam dados de identidade do estudante no Intra para gerar o QR Code.',
      );
    }

    const encrypted = encodeStudentQr(student, this.config);

    if (!encrypted) {
      throw new InternalServerErrorException(
        'Não foi possível gerar o QR Code.',
      );
    }

    return encrypted;
  }

  // Um bloqueio só conta enquanto isManualBlockActive o considerar activo:
  // permanente (blockedUntil null) ou temporário com data futura.
  private activeBlockWhere(now: Date): Prisma.UserWhereInput {
    return {
      isBlocked: true,
      OR: [{ blockedUntil: null }, { blockedUntil: { gt: now } }],
    };
  }

  // Lista global de bloqueios manuais (todos os cursos), a partir da base de dados local.
  async findBlockedStudents(query: BlockedStudentQueryDto) {
    const { page = 1, perPage = 30, search, includeExpired = false } = query;

    const now = new Date();
    // Sem filtro de role: qualquer conta bloqueada tem de aparecer para poder ser desbloqueada.
    const conditions: Prisma.UserWhereInput[] = [
      includeExpired ? { isBlocked: true } : this.activeBlockWhere(now),
    ];

    const term = search?.trim();

    if (term) {
      conditions.push({
        OR: [
          { displayName: { contains: term, mode: 'insensitive' } },
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { login: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
          { blockedReason: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.UserWhereInput = { AND: conditions };

    const [students, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          intraId: true,
          login: true,
          email: true,
          firstName: true,
          lastName: true,
          displayName: true,
          imageUrl: true,
          cursusId: true,
          isBlocked: true,
          blockedUntil: true,
          blockedReason: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    const totalPages = Math.ceil(total / perPage);

    return {
      success: true,
      data: students.map((student) => {
        const isBlockActive = isManualBlockActive(student, now);

        return {
          ...student,
          isBlockActive,
          isExpired: !isBlockActive,
        };
      }),
      pagination: {
        page,
        perPage,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async blockUser(userId: string, dto: BlockUserDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        intraId: true,
        login: true,
        displayName: true,
      },
    });

    // Bloqueia o estudante, definindo a data de bloqueio e o motivo. Se a data de bloqueio não for fornecida, o estudante será bloqueado permanentemente.
    const blockedUntil = dto.blockedUntil ? new Date(dto.blockedUntil) : null;

    const blockData = {
      isBlocked: true,
      blockedUntil,
      blockedReason: dto.reason,
    } as const;

    const updatedUser = existingUser
      ? await this.prisma.user.update({
          where: { id: existingUser.id },
          data: blockData,
          select: {
            id: true,
            intraId: true,
            login: true,
            displayName: true,
            isBlocked: true,
            blockedUntil: true,
            blockedReason: true,
          },
        })
      : await this.createBlockedUser(dto, blockData);

    this.accountNotifications.blocked(updatedUser.id);

    return {
      success: true,
      message: blockedUntil
        ? 'Estudante bloqueado temporariamente.'
        : 'Estudante bloqueado permanentemente.',
      data: updatedUser,
    };
  }

  private createBlockedUser(
    dto: BlockUserDto,
    blockData: {
      isBlocked: true;
      blockedUntil: Date | null;
      blockedReason: string;
    },
  ) {
    if (
      dto.intraId === undefined ||
      !dto.login ||
      !dto.email ||
      !dto.displayName
    ) {
      throw new BadRequestException(
        'Para bloquear um estudante que ainda não existe, envie intraId, login, email e displayName.',
      );
    }

    return this.prisma.user.upsert({
      where: { intraId: dto.intraId },
      update: {
        login: dto.login,
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        displayName: dto.displayName,
        imageUrl: dto.imageUrl,
        cursusId: dto.cursusId,
        ...blockData,
      },
      create: {
        intraId: dto.intraId,
        login: dto.login,
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        displayName: dto.displayName,
        imageUrl: dto.imageUrl,
        cursusId: dto.cursusId,
        role: Role.STUDENT,
        ...blockData,
      },
      select: {
        id: true,
        intraId: true,
        login: true,
        displayName: true,
        isBlocked: true,
        blockedUntil: true,
        blockedReason: true,
      },
    });
  }

  async unblockUser(userId: string) {
    const parsedIntraId = Number(userId);
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { id: userId },
          ...(Number.isInteger(parsedIntraId)
            ? [{ intraId: parsedIntraId }]
            : []), // Se o userId puder ser convertido para um número inteiro, adiciona uma condição para procurar pelo intraId correspondente. Caso contrário, apenas procura pelo id do usuário.
        ],
      },
      select: {
        id: true,
        intraId: true,
        login: true,
        displayName: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Estudante não encontrado.');
    }

    const updatedUser = await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        isBlocked: false,
        blockedUntil: null,
        blockedReason: null,
      },
      select: {
        id: true,
        intraId: true,
        login: true,
        displayName: true,
        isBlocked: true,
        blockedUntil: true,
        blockedReason: true,
      },
    });

    this.accountNotifications.unblocked(updatedUser.id);

    return {
      success: true,
      message: 'Estudante desbloqueado com sucesso.',
      data: updatedUser,
    };
  }

  async findStudentsByCourse(
    userId: string,
    cursusId: number,
    query: StudentQueryDto,
  ) {
    const { page = 1, perPage = 30, search, status, rangeBegin } = query;

    // console.log('Searching students with status:', status, 'and search term:', search);

    if (status !== 'all') {
      const skip = (page - 1) * perPage;
      const activeBlock = this.activeBlockWhere(new Date());

      // "blocked" = bloqueio com efeito (isManualBlockActive); "active" = o resto,
      // incluindo bloqueios temporários já expirados, que já não contam.
      const conditions: Prisma.UserWhereInput[] = [
        { role: Role.STUDENT, cursusId },
        status === 'blocked' ? activeBlock : { NOT: activeBlock },
      ];

      if (search?.trim()) {
        const term = search.trim();
        conditions.push({
          OR: [
            { displayName: { contains: term, mode: 'insensitive' } },
            { firstName: { contains: term, mode: 'insensitive' } },
            { lastName: { contains: term, mode: 'insensitive' } },
            { login: { contains: term, mode: 'insensitive' } },
            { email: { contains: term, mode: 'insensitive' } },
          ],
        });
      }

      const where: Prisma.UserWhereInput = { AND: conditions };

      const [students, total] = await this.prisma.$transaction([
        this.prisma.user.findMany({
          where,
          skip,
          take: perPage,
          orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
          select: {
            id: true,
            intraId: true,
            login: true,
            email: true,
            firstName: true,
            lastName: true,
            displayName: true,
            imageUrl: true,
            cursusId: true,
            isBlocked: true,
            blockedUntil: true,
            blockedReason: true,
          },
        }),
        this.prisma.user.count({ where }),
      ]);

      const totalPages = Math.ceil(total / perPage);

      return {
        success: true,
        data: students,
        pagination: {
          page,
          perPage,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      };
    }

    const result = await this.intraService.getCursusUsers(
      userId,
      cursusId,
      rangeBegin,
      page,
      perPage,
    );

    const students = result.data as IntraCursusUser[];
    const intraIds = students.flatMap((student) =>
      student.user?.id ? [student.user.id] : [],
    );

    const localUsers =
      intraIds.length > 0
        ? await this.prisma.user.findMany({
            where: { intraId: { in: intraIds } },
            select: {
              id: true,
              intraId: true,
              isBlocked: true,
              blockedUntil: true,
              blockedReason: true,
            },
          })
        : [];

    const localUsersIndexed = new Map(
      localUsers.map((user) => [user.intraId, user]),
    );

    const data = students.map((student) => {
      const localUser = localUsersIndexed.get(student.user?.id ?? -1);

      return {
        id: localUser?.id,
        intraId: student.user?.id,
        login: student.user?.login,
        email: student.user?.email,
        firstName: student.user?.first_name,
        lastName: student.user?.last_name,
        displayName:
          student.user?.displayname ??
          `${student.user?.first_name} ${student.user?.last_name}`,
        imageUrl: student.user?.image?.link,
        cursusId: student.cursus_id,
        cursusName: student.cursus?.name ?? null,
        grade: student.grade,
        level: student.level,
        beginAt: student.begin_at,
        active: student.end_at === null,
        isBlocked: localUser?.isBlocked ?? false,
        blockedUntil: localUser?.blockedUntil ?? null,
        blockedReason: localUser?.blockedReason ?? null,
      };
    });

    // O total vem do cabeçalho X-Total do Intra. Se faltar, não se pode
    // afirmar que é a última página: uma página cheia indica que há mais.
    const headerTotal = Number(result.headers['x-total']);
    const hasHeaderTotal = Number.isFinite(headerTotal) && headerTotal >= 0;
    const pageIsFull = students.length >= perPage;
    const total = hasHeaderTotal
      ? headerTotal
      : (page - 1) * perPage + students.length;
    const totalPages = hasHeaderTotal
      ? Math.ceil(total / perPage)
      : pageIsFull
        ? page + 1
        : page;

    return {
      success: true,
      data,
      pagination: {
        page,
        perPage,
        total,
        totalPages,
        hasNextPage: hasHeaderTotal ? page < totalPages : pageIsFull,
        hasPreviousPage: page > 1,
      },
    };
  }

  // Perfil do estudante na Intra, garantindo que está inscrito no cursus pedido.
  private async findIntraStudentInCourse(
    userId: string,
    login: string,
    cursusId: number,
  ): Promise<{ profile: IntraUserProfile; cursusUser: IntraCursusUser }> {
    if (!login || !login.trim()) {
      throw new BadRequestException('O login do estudante é obrigatório.');
    }

    // O login vai no caminho do pedido à Intra (/v2/users/:login): só caracteres de um login válido.
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(login.trim())) {
      throw new BadRequestException('Login do estudante inválido.');
    }

    // 404 da Intra -> NotFoundException('Estudante não encontrado na Intra.')
    const profile = await this.intraService.getUserProfileByUser(
      userId,
      login,
      cursusId,
    );

    if (!profile || !profile.id) {
      throw new NotFoundException(
        'Estudante não encontrado no curso especificado.',
      );
    }

    const cursusUser = (profile.cursus_users ?? []).find(
      (entry) => entry.cursus_id === cursusId,
    );

    if (!cursusUser) {
      throw new NotFoundException(
        'Estudante não encontrado no curso especificado.',
      );
    }

    return { profile, cursusUser };
  }

  async findStudentsByUser(userId: string, login: string, cursusId: number) {
    const { profile: student, cursusUser: cursusStudent } =
      await this.findIntraStudentInCourse(userId, login, cursusId);

    const localUser = await this.prisma.user.findUnique({
      where: { intraId: student.id },
      select: {
        id: true,
        isBlocked: true,
        blockedUntil: true,
        blockedReason: true,
      },
    });

    return {
      success: true,
      data: {
        id: localUser?.id,
        intraId: student.id,
        login: student.login,
        email: student.email,
        firstName: student.first_name,
        lastName: student.last_name,
        displayName:
          student.displayname ?? `${student.first_name} ${student.last_name}`,
        imageUrl: student.image?.link,
        cursusId: cursusStudent.cursus_id,
        cursusName: cursusStudent.cursus?.name ?? null,
        grade: cursusStudent.grade,
        level: cursusStudent.level,
        beginAt: cursusStudent.begin_at,
        active: cursusStudent.end_at === null,
        isBlocked: localUser?.isBlocked ?? false,
        blockedUntil: localUser?.blockedUntil ?? null,
        blockedReason: localUser?.blockedReason ?? null,
      },
    };
  }

  async generateStudentsQrPdf(
    userId: string,
    cursusName: string,
    cursusId: number,
    rangeBegin?: string,
  ): Promise<Buffer> {
    /*
     * ============================================================
     * BUSCAR TODOS OS ESTUDANTES DO CURSO
     * ============================================================
     */

    const students: IntraCursusUser[] = [];

    let page = 1;
    let totalPages = 1;

    do {
      const result = await this.intraService.getCursusUsers(
        userId,
        cursusId,
        rangeBegin,
        page,
        100, // Limite máximo de estudantes por página definido pela API da Intra.
      );

      students.push(...result.data);

      // Sem X-Total do Intra, continua enquanto as páginas vierem cheias.
      const total = Number(result.headers['x-total']);
      totalPages =
        Number.isFinite(total) && total >= 0
          ? Math.ceil(total / 100)
          : result.data.length >= 100
            ? page + 1
            : page;

      page++;
    } while (page <= totalPages && page <= 100);

    /*
     * ============================================================
     * CRIAR PDF (identidade 42 Luanda · CheckCadete)
     * ============================================================
     */

    // bufferPages: os rodapés ("Página x de y") escrevem-se no fim, quando já se sabe o total.
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      bufferPages: true,
      info: {
        Title: `QR Codes - ${cursusName}`,
        Author: '42 Luanda',
        Subject: 'QR Codes dos estudantes',
        Creator: 'CheckCadete',
      },
    });

    // O PDFKit gera o PDF em partes (chunks); juntam-se num Buffer no fim.
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    const pdfPromise = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      doc.on('error', reject);
    });

    const subtitle = [
      `${cursusName} (ID ${cursusId})`,
      `${students.length} estudante(s)`,
      rangeBegin ? `Início do cursus: ${rangeBegin}` : null,
    ]
      .filter(Boolean)
      .join('  ·  ');
    const header = () =>
      drawPdfHeader(doc, { title: 'QR Codes dos estudantes', subtitle });

    /*
     * ============================================================
     * GRELHA DE CARTÕES (3 × 4 por página, com linhas de corte)
     * ============================================================
     */

    const columns = 3;
    const rows = 4;
    const gapX = mm(5);
    const gapY = mm(4);
    const usableWidth = doc.page.width - PDF_MARGIN * 2;
    const cardWidth = (usableWidth - gapX * (columns - 1)) / columns;
    const cardHeight = mm(57);
    const qrSize = mm(34);
    const perPage = columns * rows;

    let gridTop = header();

    if (students.length === 0) {
      doc.font('Helvetica').fontSize(11).fillColor(PDF_COLORS.muted);
      textLine(doc, 'Nenhum estudante encontrado.', PDF_MARGIN, gridTop);
    }

    for (let index = 0; index < students.length; index++) {
      const student = students[index];
      const slot = index % perPage;

      if (index > 0 && slot === 0) {
        doc.addPage({ size: 'A4', margin: 0 });
        gridTop = header();
      }

      const cardX = PDF_MARGIN + (slot % columns) * (cardWidth + gapX);
      const cardY = gridTop + Math.floor(slot / columns) * (cardHeight + gapY);

      // Conteúdo cifrado do QR (mesmo formato de GET /users/me/qr)
      const encryptedQr = encodeStudentQr(
        {
          intraId: student.user?.id,
          login: student.user?.login,
          displayName: student.user?.displayname,
          cursusId: student.cursus_id,
        },
        this.config,
      );

      if (!encryptedQr) {
        throw new InternalServerErrorException(
          'Não foi possível gerar os QR Codes.',
        );
      }

      const qrBuffer: Buffer = await QRCode.toBuffer(encryptedQr, {
        ...STUDENT_QR_OPTIONS,
        type: 'png',
        width: 360,
      });

      drawPdfCutBox(doc, cardX, cardY, cardWidth, cardHeight);
      drawPdfQrCode(
        doc,
        qrBuffer,
        cardX + (cardWidth - qrSize) / 2,
        cardY + mm(5),
        qrSize,
      );

      const displayName =
        student.user?.displayname ??
        `${student.user?.first_name ?? ''} ${
          student.user?.last_name ?? ''
        }`.trim();
      const textWidth = cardWidth - mm(6);
      const textX = cardX + mm(3);

      doc.font('Helvetica-Bold').fontSize(9).fillColor(PDF_COLORS.ink);
      textLine(doc, displayName, textX, cardY + mm(43), {
        width: textWidth,
        align: 'center',
      });
      doc.font('Helvetica').fontSize(8).fillColor(PDF_COLORS.muted);
      textLine(
        doc,
        `@${student.user?.login}  ·  ID ${student.user?.id}`,
        textX,
        cardY + mm(48),
        { width: textWidth, align: 'center' },
      );
      doc
        .font('Helvetica-Bold')
        .fontSize(5.5)
        .fillColor(PDF_COLORS.turquoiseText);
      textLine(
        doc,
        'VÁLIDO PARA REFEIÇÕES E EVENTOS',
        textX,
        cardY + mm(52.3),
        {
          width: textWidth,
          align: 'center',
        },
      );
    }

    drawPdfFooters(doc);
    doc.end();

    return pdfPromise;
  }
}
