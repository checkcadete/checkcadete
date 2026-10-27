import { ApiProperty } from '@nestjs/swagger';
import { CourseResponseDto } from './course-response.dto';

export class CourseListResponseDto {
    @ApiProperty({
        example: true,
    })
    success!: boolean;

    @ApiProperty({
        type: [CourseResponseDto],
    })
    data!: CourseResponseDto[];
}