import type { FeedbackInviteStatus } from './feedback-invite-query.dto';

export class FeedbackInviteResponseDto {
    participantId!: string;
    participantName!: string;
    email!: string | null;

    status!: FeedbackInviteStatus;

    sentAt!: string | null;
    expiresAt!: string | null;
    usedAt!: string | null;
}
