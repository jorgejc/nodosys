import {
  IsString, IsOptional, IsEnum, MinLength, MaxLength, IsUUID,
  ValidateNested, ArrayMaxSize, IsArray,
} from 'class-validator';
import { PartialType, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ProcessType, ProcessStatus, SessionTemplate } from '../entities/process.entity';
import { CreateParticipantDto } from './participants.dto';

export class CreateProcessDto {
  @IsString()
  @MinLength(2)
  @MaxLength(300)
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(ProcessType)
  @IsOptional()
  type?: ProcessType;

  @IsUUID('loose' as any)
  @IsOptional()
  nodoId?: string;

  @IsUUID('loose' as any)
  @IsOptional()
  workPlanTaskId?: string;

  @IsUUID('loose' as any)
  @IsOptional()
  strategyId?: string;

  @IsUUID('loose' as any)
  @IsOptional()
  missionAxisId?: string;

  @IsEnum(SessionTemplate)
  @IsOptional()
  sessionTemplate?: SessionTemplate;

  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CreateParticipantDto)
  @IsOptional()
  participants?: CreateParticipantDto[];
}

export class UpdateProcessDto extends PartialType(OmitType(CreateProcessDto, ['participants'] as const)) {
  @IsEnum(ProcessStatus)
  @IsOptional()
  status?: ProcessStatus;
}
