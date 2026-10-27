import { ApiProperty } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { EventCommentResponseDto } from './event-comment-response.dto';
import { EventResponseDto } from './event-response.dto';
import { EventUserPresenceResponseDto } from './event-user-presence-response.dto';

export class EventListResponseDto {
  @ApiProperty({ type: [EventResponseDto] })
  data!: EventResponseDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}

export class EventCommentListResponseDto {
  @ApiProperty({ type: [EventCommentResponseDto] })
  data!: EventCommentResponseDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}

export class EventUserPresenceListResponseDto {
  @ApiProperty({ type: [EventUserPresenceResponseDto] })
  data!: EventUserPresenceResponseDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}

export class AttendanceUserDto {
  @ApiProperty({ example: 123456 })
  intraId!: number;

  @ApiProperty({ example: 'António Teca' })
  displayName!: string;
}

export class AttendanceDataDto {
  @ApiProperty({ example: '2026-09-12T08:30:00.000Z', nullable: true })
  checkedInAt!: Date | null;

  @ApiProperty({ example: null, nullable: true })
  checkedOutAt!: Date | null;
}

export class AttendanceActionResponseDto {
  @ApiProperty({ example: 'Check-in realizado com sucesso.' })
  message!: string;

  @ApiProperty({ type: AttendanceUserDto })
  user!: AttendanceUserDto;

  @ApiProperty({ type: AttendanceDataDto })
  attendance!: AttendanceDataDto;
}
