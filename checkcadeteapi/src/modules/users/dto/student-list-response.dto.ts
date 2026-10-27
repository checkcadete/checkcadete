import { ApiProperty } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { StudentResponseDto } from './student-response.dto';

export class StudentListResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({
    type: [StudentResponseDto],
    description: 'Lista com os dados dos estudantes encontrados.',
  })
  data!: StudentResponseDto[];

  @ApiProperty({ type: PaginationResponseDto })
  pagination!: PaginationResponseDto;
}

export class StudentLookupResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: StudentResponseDto })
  data!: StudentResponseDto;
}
