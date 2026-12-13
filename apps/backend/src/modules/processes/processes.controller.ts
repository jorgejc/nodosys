import {
  Controller, Get, Post, Patch, Delete, Param, Body, UseGuards,
  ParseUUIDPipe, Res, HttpCode, HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ProcessesService } from './processes.service';
import { CreateProcessDto, UpdateProcessDto } from './dto/processes.dto';
import { CreateParticipantDto, UpdateParticipantDto } from './dto/participants.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@UseGuards(JwtAuthGuard)
@Controller('processes')
export class ProcessesController {
  constructor(private readonly processesService: ProcessesService) {}

  @Get()
  findAll(@CurrentUser() user: User) {
    return this.processesService.findAll(user);
  }

  @Post()
  create(@Body() dto: CreateProcessDto, @CurrentUser() user: User) {
    return this.processesService.create(dto, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.processesService.findOne(id, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProcessDto,
    @CurrentUser() user: User,
  ) {
    return this.processesService.update(id, dto, user);
  }

  @Get(':id/report')
  getReport(@Param('id') id: string, @CurrentUser() user: User) {
    return this.processesService.getReport(id, user);
  }

  @Get(':id/participants/excel')
  async exportParticipants(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.processesService.exportParticipantsExcel(id, user);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Get(':id/participants')
  listParticipants(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.processesService.listParticipants(id, user);
  }

  @Post(':id/participants')
  addParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateParticipantDto,
    @CurrentUser() user: User,
  ) {
    return this.processesService.addParticipant(id, dto, user);
  }

  @Patch(':id/participants/:pid')
  updateParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('pid', ParseUUIDPipe) pid: string,
    @Body() dto: UpdateParticipantDto,
    @CurrentUser() user: User,
  ) {
    return this.processesService.updateParticipant(id, pid, dto, user);
  }

  @Delete(':id/participants/:pid')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('pid', ParseUUIDPipe) pid: string,
    @CurrentUser() user: User,
  ) {
    return this.processesService.removeParticipant(id, pid, user);
  }
}
