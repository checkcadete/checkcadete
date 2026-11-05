import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../database/prisma.service';

import { MealReceptionQrDto } from './dto/meal-reception-qr.dto';
import { MealReceptionQueryDto } from './dto/meal-reception-query.dto';

import { Prisma } from '../../../generated/prisma/client';

import { isManualBlockActive } from '../users/utils/block.util';
import { decodeStudentQr } from '../users/utils/student-qr.codec';
import { STUDENT_QR_CAMPUS_ID } from '../users/utils/student-qr.util';
import { PaceEnforcementService } from '../pace-compliance/pace-enforcement.service';
import { canViewAllMeals, MealViewer } from './meal-viewer';

// Identidade lida do QR Code. login/displayName só existem quando o backend decifrou o QR.
interface ScannedStudent {
  intraId: number;
  campusId: number;
  cursusId: number;
  login?: string;
  displayName?: string;
}

/*
 * Corpo de todas as recusas do registo: `code` permite ao cliente distinguir os
 * casos sem depender do texto, e `student` permite mostrar quem foi lido mesmo
 * quando o registo é recusado (o cliente já não decifra o QR Code).
 */
type ReceptionRejectionCode =
  | 'MEAL_NOT_FOUND'
  | 'STUDENT_NOT_FOUND'
  | 'CAMPUS_MISMATCH'
  | 'CURSUS_MISMATCH'
  | 'BLOCKED'
  | 'BENEFIT_RESTRICTED'
  | 'ALREADY_RECEIVED';

@Injectable()
export class MealReceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paceEnforcement: PaceEnforcementService,
    private readonly config: ConfigService,
  ) {}

  async register(mealId: string, qrData: MealReceptionQrDto) {
    // 1. Identidade do estudante: o QR Code é decifrado aqui (400 se for inválido).
    const scanned = this.resolveScannedStudent(qrData);

    const scannedSummary = {
      intraId: scanned.intraId,
      login: scanned.login ?? null,
      displayName: scanned.displayName ?? null,
      imageUrl: null,
    };

    // 2. A refeição tem de existir (é dela que vem o cursus a validar).
    const meal = await this.prisma.meal.findUnique({
      where: { id: mealId },
      select: { id: true, cursusId: true },
    });

    if (!meal) {
      throw this.rejection(404, 'MEAL_NOT_FOUND', 'Refeição não encontrada.');
    }

    // 3. Campus: as refeições são da 42 Luanda e todos os QR Codes emitidos
    //    pelo backend levam o campus 68.
    if (scanned.campusId !== STUDENT_QR_CAMPUS_ID) {
      throw this.rejection(
        409,
        'CAMPUS_MISMATCH',
        'Este QR Code não pertence a um estudante do campus 42 Luanda.',
        scannedSummary,
      );
    }

    // 4. O estudante tem de existir no CheckCadete.
    const user = await this.prisma.user.findUnique({
      where: { intraId: scanned.intraId },
      select: {
        id: true,
        intraId: true,
        login: true,
        displayName: true,
        imageUrl: true,
        cursusId: true,

        isBlocked: true,
        blockedUntil: true,
        blockedReason: true,
      },
    });

    if (!user) {
      throw this.rejection(
        404,
        'STUDENT_NOT_FOUND',
        'Estudante não encontrado no sistema.',
        scannedSummary,
      );
    }

    const student = {
      id: user.id,
      intraId: user.intraId,
      login: user.login,
      displayName: user.displayName,
      imageUrl: user.imageUrl,
    };

    // 5. Curso: a refeição é preparada para um cursus. Aceita-se o cursus gravado
    //    no QR Code (ex.: PDF da turma) ou o cursus actual do estudante — um QR
    //    impresso antes da passagem da Piscine para o 42cursus continua a servir
    //    nas refeições do curso actual.
    if (meal.cursusId !== scanned.cursusId && meal.cursusId !== user.cursusId) {
      throw this.rejection(
        409,
        'CURSUS_MISMATCH',
        'Esta refeição não é do curso do estudante.',
        student,
      );
    }

    // 6. Bloqueio manual.
    if (isManualBlockActive(user)) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: 'BLOCKED' satisfies ReceptionRejectionCode,
        message: 'Estudante bloqueado.',
        reason: user.blockedReason,
        blockedUntil: user.blockedUntil,
        student,
      });
    }

    // 7. Restrições automáticas independentes do bloqueio manual: suspensão por pace ou freeze.
    const benefitRestriction = await this.paceEnforcement.getBenefitRestriction(
      user.intraId,
      user.login,
    );

    if (benefitRestriction.restricted) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: 'BENEFIT_RESTRICTED' satisfies ReceptionRejectionCode,
        message: benefitRestriction.message,
        reason: benefitRestriction.reason,
        blockedUntil: benefitRestriction.blockedUntil,
        paceSuspended: benefitRestriction.paceSuspended,
        frozen: benefitRestriction.frozen,
        student,
      });
    }

    // 8. Registo. A unicidade (mealId, userId) é garantida pela base de dados,
    //    o que também cobre dois leitores a registar o mesmo estudante ao mesmo tempo.
    try {
      const reception = await this.prisma.mealReception.create({
        data: {
          mealId,
          userId: user.id,
        },
      });

      return {
        success: true,
        message: 'Estudante registado para a refeição com sucesso.',
        alreadyReceived: false,
        data: {
          id: reception.id,
          mealId: reception.mealId,
          receivedAt: reception.receivedAt,
          student,
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError && // P2002 é o código de erro para violação de chave única no Prisma
        error.code === 'P2002'
      ) {
        const previous = await this.prisma.mealReception.findUnique({
          where: { mealId_userId: { mealId, userId: user.id } },
          select: { receivedAt: true },
        });

        throw new ConflictException({
          message: 'Este estudante já recebeu esta refeição.',
          error: 'Conflict',
          statusCode: 409,
          code: 'ALREADY_RECEIVED' satisfies ReceptionRejectionCode,
          alreadyReceived: true,
          receivedAt: previous?.receivedAt ?? null,
          student,
        });
      }

      // A refeição foi apagada entre a verificação e o registo.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw this.rejection(404, 'MEAL_NOT_FOUND', 'Refeição não encontrada.');
      }

      throw error;
    }
  }

  private resolveScannedStudent(qrData: MealReceptionQrDto): ScannedStudent {
    if (qrData.qrCode !== undefined) {
      return decodeStudentQr(qrData.qrCode, this.config);
    }

    // Forma antiga do corpo: o DTO garante os três campos quando não há qrCode.
    return {
      intraId: qrData.intraId!,
      campusId: qrData.campusId!,
      cursusId: qrData.cursusId!,
    };
  }

  private rejection(
    status: 404 | 409,
    code: ReceptionRejectionCode,
    message: string,
    student?: object,
  ) {
    const body = {
      statusCode: status,
      error: status === 409 ? 'Conflict' : 'Not Found',
      code,
      message,
      alreadyReceived: false,
      ...(student ? { student } : {}),
    };

    return status === 409
      ? new ConflictException(body)
      : new NotFoundException(body);
  }

  async findAllByMeal(
    mealId: string,
    query: MealReceptionQueryDto,
    viewer: MealViewer,
  ) {
    const meal = await this.prisma.meal.findUnique({
      where: { id: mealId },
      select: { cursusId: true },
    });

    // Quem não é staff de refeições (estudantes na app) só vê as do seu cursus.
    if (
      !meal ||
      (!canViewAllMeals(viewer) && meal.cursusId !== viewer.cursusId)
    ) {
      throw new NotFoundException('Refeição não encontrada.');
    }

    const page = query.page ?? 1;
    const perPage = query.perPage ?? 20;

    const skip = (page - 1) * perPage;

    const [receptions, total] = await this.prisma.$transaction([
      this.prisma.mealReception.findMany({
        where: {
          mealId,
        },
        skip,
        take: perPage,
        orderBy: {
          receivedAt: 'desc',
        },
        select: {
          id: true,
          receivedAt: true,
          user: {
            select: {
              id: true,
              intraId: true,
              login: true,
              displayName: true,
              imageUrl: true,
            },
          },
        },
      }),

      this.prisma.mealReception.count({
        where: {
          mealId,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / perPage);

    return {
      success: true,
      data: receptions.map((reception) => ({
        id: reception.id,
        receivedAt: reception.receivedAt,
        student: reception.user,
      })),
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
}
