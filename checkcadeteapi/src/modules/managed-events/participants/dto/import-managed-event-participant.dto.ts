import {
    IsEmail,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class ImportManagedEventParticipantDto {
    @IsString()
    @MaxLength(150)
    name!: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(150)
    email?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    phone?: string;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    institution?: string;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    role?: string;

    @IsString()
    @MaxLength(80)
    category!: string;
}