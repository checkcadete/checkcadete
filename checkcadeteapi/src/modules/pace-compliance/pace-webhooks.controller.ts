import {
    Body,
    Controller,
    HttpCode,
    Post,
    UseGuards,
} from '@nestjs/common';
import {
    ApiExcludeController,
} from '@nestjs/swagger';

import { PaceWebhookType } from '../../../generated/prisma/enums';

import { PaceDataService } from './pace-data.service';
import { WebhookSecret, WebhookSecretGuard } from './guards/webhook-secret.guard';

// Endpoints chamados pela Intra v3 (Student Management → Webhooks).
// Não usam JWT: a autenticação é o header X-Secret configurado na Intra.
// O corpo é recebido sem DTO (unknown) de propósito: a ValidationPipe global rejeitaria
// campos novos que a 42 venha a acrescentar ao payload; a validação é feita no mapper.
@ApiExcludeController()
@Controller('webhooks/42')
@UseGuards(WebhookSecretGuard)
export class PaceWebhooksController {
    constructor(
        private readonly paceData: PaceDataService,
    ) { }

    // Pace System → User
    @Post('pace')
    @HttpCode(200)
    @WebhookSecret('pace.paceWebhookSecret')
    async paceUser(@Body() body: unknown) {
        await this.paceData.handleWebhook(PaceWebhookType.PACE_USER, body);
        return { received: true };
    }

    // Freeze Management → User
    @Post('freeze-user')
    @HttpCode(200)
    @WebhookSecret('pace.freezeWebhookSecret')
    async freezeUser(@Body() body: unknown) {
        await this.paceData.handleWebhook(PaceWebhookType.FREEZE_USER, body);
        return { received: true };
    }

    // Freeze Management → Freeze
    @Post('freeze')
    @HttpCode(200)
    @WebhookSecret('pace.freezeWebhookSecret')
    async freeze(@Body() body: unknown) {
        await this.paceData.handleWebhook(PaceWebhookType.FREEZE, body);
        return { received: true };
    }
}
