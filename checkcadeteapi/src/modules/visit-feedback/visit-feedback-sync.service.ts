import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PendingVisitFeedback, PingService } from '../integrations/42ping/42ping.service';
import { mapPendingVisitFeedback } from './visit-feedback.mapper';

const PAGE_SIZE = 50;

// Limite de segurança para uma única execução (PAGE_SIZE * MAX_PAGES feedbacks)
const MAX_PAGES = 100;

@Injectable()
export class VisitFeedbackSyncService {
    private readonly logger = new Logger(
        VisitFeedbackSyncService.name,
    );

    private running = false;

    constructor(
        private readonly prisma: PrismaService,
        private readonly pingService: PingService,
    ) { }

    get isRunning(): boolean {
        return this.running;
    }

    async syncPending(): Promise<{
        found: number;
        synced: number;
        failed: number;
    }> {
        if (this.running) {
            throw new ConflictException(
                'Já existe uma sincronização de feedbacks em curso.',
            );
        }

        this.running = true;

        try {
            return await this.syncAllPages();
        } finally {
            this.running = false;
        }
    }

    /**
     * Percorre todos os feedbacks pendentes. Os sincronizados deixam de estar pendentes no 42Ping,
     * por isso o offset avança apenas pelo número de falhas: assim um feedback com erro
     * não bloqueia os que vêm a seguir.
     */
    private async syncAllPages() {
        let found = 0;
        let synced = 0;
        let failed = 0;

        for (let page = 0; page < MAX_PAGES; page++) {
            const feedbacks =
                await this.pingService.getPendingVisitFeedbacks({
                    limit: PAGE_SIZE,
                    offset: failed,
                });

            if (feedbacks.length === 0) {
                break;
            }

            found += feedbacks.length;

            for (const feedback of feedbacks) {
                try {
                    await this.syncOne(feedback);

                    synced++;
                } catch (error) {
                    failed++;

                    this.logger.error(
                        `Falha ao sincronizar feedback ${feedback.id}`,
                        error instanceof Error ? error.stack : String(error),
                    );
                }
            }

            if (feedbacks.length < PAGE_SIZE) {
                break;
            }
        }

        return {
            found,
            synced,
            failed,
        };
    }

    private async syncOne(
        feedback: PendingVisitFeedback,
    ): Promise<void> {
        const invite = await this.findLocalInvite(feedback);

        if (!invite) {
            throw new Error(
                `Convite local não encontrado para externalInviteId=${feedback.invite_id} ` +
                `(participantId=${feedback.participant_id}, managedEventId=${feedback.managed_event_id})`,
            );
        }

        const data = mapPendingVisitFeedback(feedback);

        // Guarda o feedback e marca o convite local como utilizado de forma atómica.
        // Participante/evento vêm do convite local para garantir que as FKs são válidas.
        await this.prisma.$transaction([
            this.prisma.visitFeedback.upsert({
                where: {
                    inviteId: invite.id,
                },

                create: {
                    ...data,
                    inviteId: invite.id,
                    participantId: invite.participantId,
                    managedEventId: invite.managedEventId,
                },

                update: {},
            }),

            this.prisma.visitFeedbackInvite.update({
                where: {
                    id: invite.id,
                },
                data: {
                    usedAt: invite.usedAt ?? data.submittedAt,
                },
            }),
        ]);

        await this.pingService.markVisitFeedbackAsSynced(
            feedback.id,
        );
    }

    /**
     * Procura o convite local pelo id externo. Se não existir (ex.: a resposta do 42Ping
     * se perdeu ao criar o convite), recupera pelo par participante/evento e corrige o id externo,
     * para que o feedback não fique de fora.
     */
    private async findLocalInvite(feedback: PendingVisitFeedback) {
        const byExternalId =
            await this.prisma.visitFeedbackInvite.findUnique({
                where: {
                    externalInviteId: feedback.invite_id,
                },
            });

        if (byExternalId) {
            return byExternalId;
        }

        if (!feedback.participant_id || !feedback.managed_event_id) {
            return null;
        }

        const byParticipant =
            await this.prisma.visitFeedbackInvite.findUnique({
                where: {
                    participantId_managedEventId: {
                        participantId: feedback.participant_id,
                        managedEventId: feedback.managed_event_id,
                    },
                },
            });

        if (byParticipant) {
            this.logger.warn(
                `Convite local ${byParticipant.id} tinha externalInviteId=${byParticipant.externalInviteId}; ` +
                `corrigido para ${feedback.invite_id}.`,
            );

            return this.prisma.visitFeedbackInvite.update({
                where: {
                    id: byParticipant.id,
                },
                data: {
                    externalInviteId: feedback.invite_id,
                },
            });
        }

        // Convite criado no 42Ping mas nunca registado localmente: cria-o se o participante ainda existir
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: feedback.participant_id,
                    managedEventId: feedback.managed_event_id,
                },
                select: {
                    id: true,
                },
            });

        if (!participant) {
            return null;
        }

        this.logger.warn(
            `Convite ${feedback.invite_id} não existia localmente; criado a partir do feedback ${feedback.id}.`,
        );

        const submittedAt = new Date(feedback.submitted_at);

        return this.prisma.visitFeedbackInvite.create({
            data: {
                externalInviteId: feedback.invite_id,
                participantId: participant.id,
                managedEventId: feedback.managed_event_id,
                // Datas reais de envio/expiração não vêm no feedback; usa a submissão como referência
                sentAt: submittedAt,
                expiresAt: submittedAt,
                usedAt: submittedAt,
            },
        });
    }
}
