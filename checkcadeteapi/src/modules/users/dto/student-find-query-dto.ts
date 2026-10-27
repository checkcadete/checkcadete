import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class FindStudentQueryDto {
    @ApiProperty({
        description: 'Login do estudante a ser pesquisado.',
        example: 'ateca',
        type: String,
    })
    @IsString()
    @IsNotEmpty()
    login!: string;
}
