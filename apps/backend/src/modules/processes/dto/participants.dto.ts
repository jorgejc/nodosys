import {
  IsString, IsOptional, IsEnum, IsEmail, IsNotEmpty, MaxLength, IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { DocumentType } from '../entities/process-participant.entity';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  return v === '' ? undefined : v;
};

export class CreateParticipantDto {
  @ApiProperty({ example: 'Ana María' })
  @Transform(trim)
  @IsString() @IsNotEmpty() @MaxLength(200)
  firstNames: string;

  @ApiProperty({ example: 'García López' })
  @Transform(trim)
  @IsString() @IsNotEmpty() @MaxLength(200)
  lastNames: string;

  @ApiProperty({ enum: DocumentType })
  @IsEnum(DocumentType)
  documentType: DocumentType;

  @ApiProperty({ example: '1234567890' })
  @Transform(trim)
  @IsString() @IsNotEmpty() @MaxLength(50)
  documentNumber: string;

  @ApiPropertyOptional({ example: '3001234567' })
  @Transform(emptyToUndefined)
  @IsString() @IsOptional() @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'ana@correo.com' })
  @Transform(emptyToUndefined)
  @IsEmail() @IsOptional() @MaxLength(200)
  email?: string;
}

export class UpdateParticipantDto extends PartialType(CreateParticipantDto) {}

export class AddSessionParticipantDto extends CreateParticipantDto {
  @ApiPropertyOptional({ default: true })
  @IsBoolean() @IsOptional()
  attended?: boolean;
}

export class SetAttendanceDto {
  @ApiProperty()
  @IsBoolean()
  attended: boolean;
}
