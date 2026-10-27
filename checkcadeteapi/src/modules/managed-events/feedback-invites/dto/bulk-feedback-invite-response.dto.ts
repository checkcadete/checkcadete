export class BulkFeedbackInviteResponseDto {
    requested!: number;
    created!: number;
    skipped!: number;
    failed!: number;

    results!: BulkFeedbackInviteResultDto[];
}

export class BulkFeedbackInviteResultDto {
    participantId!: string;
    status!: 'created' | 'skipped' | 'failed';
    message?: string;
    invite?: {
        id: string;
        email: string;
        sentAt: string;
        expiresAt: string;
        url: string;
    };
}