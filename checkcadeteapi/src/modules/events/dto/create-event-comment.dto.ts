import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateEventCommentDto {
  @ApiProperty({
    description: 'Texto do comentário.',
    example: 'O evento foi muito interessante.',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content!: string;

  @ApiProperty({
    description: 'Define se o comentário será apresentado anonimamente.',
    example: true,
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean = false;
}
