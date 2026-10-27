import { ApiProperty } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';

// 1. O Objecto do Estudante
class StudentDto {
    @ApiProperty({ example: 'cmtv6xb8100018swer8s599ji' })
    id!: string;

    @ApiProperty({ example: 174034 })
    intraId!: number;

    @ApiProperty({ example: 'ateca' })
    login!: string;

    @ApiProperty({ example: 'António Teca' })
    displayName!: string;

    @ApiProperty({ example: 'https://cdn.intra.42.fr/users/6910ad0b3436855b39a9faa3c62183f7/ateca.jpg' })
    imageUrl!: string;
}

// 2. O Item dentro do array 'data'
class StudentDataDto {
    @ApiProperty({ example: 'cmtwrzbtc0000ogwedh0td6wr' })
    id!: string;

    @ApiProperty({ example: '2026-09-11T09:50:13.395Z', type: String })
    receivedAt!: string;

    @ApiProperty({ type: StudentDto })
    student!: StudentDto;
}

export class MealReceptionResponseDto {
    @ApiProperty({ example: true })
    success!: boolean;

    @ApiProperty({ example: 'Estudante registado para a refeição com sucesso.' })
    message!: string;

    @ApiProperty({ example: false })
    alreadyReceived!: boolean;

    @ApiProperty({ type: StudentDataDto })
    data!: StudentDataDto;
}

// 3. O Objeto de Paginação Geral
class PaginationMetadataDto {
    @ApiProperty({ example: 1 })
    page!: number;

    @ApiProperty({ example: 20 })
    perPage!: number;

    @ApiProperty({ example: 1 })
    total!: number;

    @ApiProperty({ example: 1 })
    totalPages!: number;

    @ApiProperty({ example: false })
    hasNextPage!: boolean;

    @ApiProperty({ example: false })
    hasPreviousPage!: boolean;
}

// 4. A Resposta Final do Endpoint
export class MealReceptionListResponseDto {
    @ApiProperty({ example: true })
    success!: boolean;

    @ApiProperty({ type: [StudentDataDto] }) // [StudentDataDto] indica ao Swagger que é um Array
    data!: StudentDataDto[];

    @ApiProperty({ type: PaginationResponseDto })
    pagination!: PaginationResponseDto;
}
