import {
  Injectable, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Process, ProcessStatus, SessionTemplate } from './entities/process.entity';
import { ProcessParticipant } from './entities/process-participant.entity';
import { CourseSession } from '../sessions/entities/course-session.entity';
import { CreateProcessDto, UpdateProcessDto } from './dto/processes.dto';
import { CreateParticipantDto, UpdateParticipantDto } from './dto/participants.dto';
import { ParticipantsService, participantFullName } from './participants.service';
import { User, UserRole } from '../users/entities/user.entity';

@Injectable()
export class ProcessesService {
  // Solo admin ve todos los procesos; cualquier otro usuario ve solo los suyos
  private readonly globalRoles: UserRole[] = [
    UserRole.ADMIN,
  ];

  constructor(
    @InjectRepository(Process)
    private readonly repo: Repository<Process>,

    @InjectRepository(CourseSession)
    private readonly sessionRepo: Repository<CourseSession>,

    private readonly participants: ParticipantsService,

    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateProcessDto, user: User): Promise<Process> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Process);
      const process = repo.create(this.buildProcess(dto, user));
      const saved = await repo.save(process);
      if (dto.participants?.length) {
        await this.participants.createMany(saved.id, dto.participants, manager);
      }
      return saved;
    });
  }

  private buildProcess(dto: CreateProcessDto, user: User): Partial<Process> {
    return {
      name:            dto.name,
      description:     dto.description ?? null,
      type:            dto.type,
      nodoId:          dto.nodoId ?? user.nodoId ?? null,
      workPlanTaskId:  dto.workPlanTaskId ?? null,
      strategyId:      dto.strategyId ?? null,
      missionAxisId:   dto.missionAxisId ?? null,
      sessionTemplate: dto.sessionTemplate ?? SessionTemplate.TRES_MOMENTOS,
      createdBy:       user.id,
      status:          ProcessStatus.ACTIVO,
    };
  }

  async listParticipants(id: string, user: User): Promise<ProcessParticipant[]> {
    await this.findOne(id, user);
    return this.participants.list(id);
  }

  async addParticipant(id: string, dto: CreateParticipantDto, user: User): Promise<ProcessParticipant> {
    await this.assertCanEdit(id, user);
    return this.participants.create(id, dto);
  }

  async updateParticipant(id: string, participantId: string, dto: UpdateParticipantDto, user: User): Promise<ProcessParticipant> {
    await this.assertCanEdit(id, user);
    return this.participants.update(id, participantId, dto);
  }

  async removeParticipant(id: string, participantId: string, user: User): Promise<void> {
    await this.assertCanEdit(id, user);
    await this.participants.remove(id, participantId);
  }

  async exportParticipantsExcel(id: string, user: User): Promise<{ buffer: Buffer; filename: string }> {
    const process = await this.findOne(id, user);
    const buffer = await this.participants.exportExcel(id, process.name);
    const safe = process.name.replace(/[^a-z0-9]/gi, '_').substring(0, 40);
    return { buffer, filename: `Participantes_${safe}.xlsx` };
  }

  private async assertCanEdit(id: string, user: User): Promise<Process> {
    const process = await this.findOne(id, user);
    if (!this.canEdit(process, user)) throw new ForbiddenException('No tienes permisos para editar este proceso');
    return process;
  }

  async findAll(user: User): Promise<Process[]> {
    const qb = this.repo.createQueryBuilder('p')
      .leftJoinAndSelect('p.creator', 'creator')
      .leftJoinAndSelect('p.strategy', 'strategy')
      .leftJoinAndSelect('p.missionAxis', 'missionAxis')
      .select([
        'p.id', 'p.name', 'p.description', 'p.type', 'p.status',
        'p.nodoId', 'p.workPlanTaskId', 'p.strategyId', 'p.missionAxisId', 'p.sessionTemplate',
        'p.createdBy', 'p.createdAt', 'p.updatedAt',
        'creator.id', 'creator.name', 'creator.email',
        'strategy.id', 'strategy.name',
        'missionAxis.id', 'missionAxis.name',
      ])
      .orderBy('p.createdAt', 'DESC');

    if (this.globalRoles.includes(user.role)) {
      // Admin: sin filtro, ve todos
    } else {
      // Docente, enlace y cualquier otro: solo los propios
      qb.where('p.created_by = :uid', { uid: user.id });
    }

    return qb.getMany();
  }

  async findOne(id: string, user: User): Promise<Process> {
    const process = await this.repo.createQueryBuilder('p')
      .leftJoinAndSelect('p.creator', 'creator')
      .leftJoinAndSelect('p.strategy', 'strategy')
      .leftJoinAndSelect('p.missionAxis', 'missionAxis')
      .select([
        'p.id', 'p.name', 'p.description', 'p.type', 'p.status',
        'p.nodoId', 'p.workPlanTaskId', 'p.strategyId', 'p.missionAxisId', 'p.sessionTemplate',
        'p.createdBy', 'p.createdAt', 'p.updatedAt',
        'creator.id', 'creator.name', 'creator.email',
        'strategy.id', 'strategy.name',
        'missionAxis.id', 'missionAxis.name',
      ])
      .where('p.id = :id', { id })
      .getOne();
    if (!process) throw new NotFoundException('Proceso no encontrado');
    if (!this.canAccess(process, user)) throw new ForbiddenException();
    return process;
  }

  async update(id: string, dto: UpdateProcessDto, user: User): Promise<Process> {
    const process = await this.findOne(id, user);
    if (!this.canEdit(process, user)) throw new ForbiddenException('No tienes permisos para editar este proceso');
    Object.assign(process, {
      ...(dto.name            !== undefined && { name: dto.name }),
      ...(dto.description     !== undefined && { description: dto.description }),
      ...(dto.type            !== undefined && { type: dto.type }),
      ...(dto.status          !== undefined && { status: dto.status }),
      ...(dto.nodoId          !== undefined && { nodoId: dto.nodoId }),
      ...(dto.workPlanTaskId  !== undefined && { workPlanTaskId: dto.workPlanTaskId }),
      ...(dto.strategyId      !== undefined && { strategyId: dto.strategyId }),
      ...(dto.missionAxisId   !== undefined && { missionAxisId: dto.missionAxisId }),
      ...(dto.sessionTemplate !== undefined && { sessionTemplate: dto.sessionTemplate }),
    });
    return this.repo.save(process);
  }

  // ── Helpers de permisos ────────────────────────────────────

  private canAccess(process: Process, user: User): boolean {
    if (this.globalRoles.includes(user.role)) return true;
    return process.createdBy === user.id;
  }

  private canEdit(process: Process, user: User): boolean {
    if (user.role === UserRole.ADMIN) return true;
    return process.createdBy === user.id;
  }

  async getReport(id: string, user: User) {
    const process = await this.findOne(id, user);

    const sessions = await this.sessionRepo.find({
      where: { processId: id },
      relations: ['moments', 'attendees', 'evidences'],
      order: { sessionNumber: 'ASC' } as never,
    });

    const totalSessions = sessions.length;

    const sessionsIndex = sessions.map((s, i) => ({
      index:         i + 1,
      sessionId:     s.id,
      sessionNumber: s.sessionNumber,
      date:          s.date,
    }));

    const participants = await this.participants.list(id);
    const attendanceById = new Map<string, boolean[]>(
      participants.map((p) => [p.id, new Array<boolean>(totalSessions).fill(false)]),
    );

    sessions.forEach((session, i) => {
      for (const attendee of session.attendees) {
        if (!attendee.participantId || !attendee.attended) continue;
        const row = attendanceById.get(attendee.participantId);
        if (row) row[i] = true;
      }
    });

    const consolidatedAttendance = participants.map((p) => {
      const attendance = attendanceById.get(p.id)!;
      const sessionsAttended = attendance.filter(Boolean).length;
      const absences = totalSessions - sessionsAttended;
      return {
        participantId:  p.id,
        fullName:       participantFullName(p),
        documentType:   p.documentType,
        documentNumber: p.documentNumber,
        attendance,
        sessionsAttended,
        totalSessions,
        absences,
        certifiable: absences <= 4,
      };
    });

    const dates = sessions.map((s) => s.date).sort();

    return {
      process,
      sessions,
      sessionsIndex,
      consolidatedAttendance,
      totalSessions,
      dateRange: {
        start: dates[0] ?? null,
        end:   dates[dates.length - 1] ?? null,
      },
    };
  }
}
