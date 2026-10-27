import { Module } from '@nestjs/common';
import { PingService } from './42ping.service';

@Module({
    providers: [PingService],
    exports: [PingService],
})
export class PingModule { }