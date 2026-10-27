import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AppResponseDto } from './dto/app-response.dto';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ operationId: 'getApiInfo', summary: 'Obtém informações da API' })
  @ApiOkResponse({ type: AppResponseDto })
  getHello(): any {
    return this.appService.getHello();
  }
}
