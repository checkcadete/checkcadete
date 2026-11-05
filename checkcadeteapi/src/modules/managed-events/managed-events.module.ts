import { Module } from '@nestjs/common';
import { ManagedEventsController } from './managed-events.controller';
import { ManagedEventsService } from './managed-events.service';

import { QrCredentialService } from './qr/qr-credential.service';

import { AttendanceController } from './attendance/attendance.controller';
import { AttendanceService } from './attendance/attendance.service';

import { InvitesController } from './invites/invites.controller';
import { InvitePdfService } from './invites/invite-pdf.service';

import { ManagedEventParticipantsController } from './participants/participants.controller';

import { ManagedEventParticipantsService } from './participants/participants.service';

import { InviteBulkPdfService } from './invites/invite-bulk-pdf.service';
import { InviteEmailService } from './invites/email/invite-email.service';
import {
  INVITE_MAILER,
  NotConfiguredInviteMailer,
} from './invites/email/invite-mailer';

import { PingModule } from '../integrations/42ping/42ping.module';
import { FeedbackInvitesModule } from './feedback-invites/feedback-invites.module';
import { PaceComplianceModule } from '../pace-compliance/pace-compliance.module';

@Module({
  imports: [FeedbackInvitesModule, PingModule, PaceComplianceModule],
  controllers: [
    ManagedEventsController,
    ManagedEventParticipantsController,
    AttendanceController,
    InvitesController,
  ],
  providers: [
    ManagedEventsService,
    ManagedEventParticipantsService,
    QrCredentialService,
    AttendanceService,
    InvitePdfService,
    InviteBulkPdfService,
    InviteEmailService,
    // Sem fornecedor de email configurado: substituir por uma implementação real de InviteMailer quando existir.
    { provide: INVITE_MAILER, useClass: NotConfiguredInviteMailer },
  ],
  exports: [
    ManagedEventsService,
    ManagedEventParticipantsService,
    QrCredentialService,
    AttendanceService,
    InvitePdfService,
  ],
})
export class ManagedEventsModule {}
