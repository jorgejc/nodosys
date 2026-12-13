import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { ParticipantsService, participantFullName } from '../processes/participants.service';
import { AddSessionParticipantDto } from '../processes/dto/participants.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { CourseSession } from './entities/course-session.entity';
import { SessionMoment, MomentType } from './entities/session-moment.entity';
import { SessionAttendee } from './entities/session-attendee.entity';
import { SessionEvidence } from './entities/session-evidence.entity';
import { Process, SessionTemplate } from '../processes/entities/process.entity';
import {
  CreateSessionDto, UpdateSessionDto,
  AddAttendeeDto, UpdateAttendeeDto,
  AddSessionEvidenceDto,
} from './dto/sessions.dto';
import { User, UserRole } from '../users/entities/user.entity';

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(CourseSession)
    private readonly sessionRepo: Repository<CourseSession>,

    @InjectRepository(SessionMoment)
    private readonly momentRepo: Repository<SessionMoment>,

    @InjectRepository(SessionAttendee)
    private readonly attendeeRepo: Repository<SessionAttendee>,

    @InjectRepository(SessionEvidence)
    private readonly evidenceRepo: Repository<SessionEvidence>,

    @InjectRepository(Process)
    private readonly processRepo: Repository<Process>,

    private readonly dataSource: DataSource,

    private readonly participants: ParticipantsService,
  ) {}

  // ── Permisos ─────────────────────────────────────────────
  private readonly globalRoles = [
    UserRole.ADMIN, UserRole.VICERRECTOR_EXTENSION,
    UserRole.VICERRECTOR_ACADEMICO, UserRole.EQUIPO_EXTENSION,
    UserRole.DECANO, UserRole.COORDINADOR,
  ];

  private canManage(session: CourseSession, user: User): boolean {
    if (this.globalRoles.includes(user.role as UserRole)) return true;
    return session.createdBy === user.id;
  }

  // ── Sesiones ─────────────────────────────────────────────

  async findByActivity(activityId: string): Promise<CourseSession[]> {
    return this.sessionRepo.find({
      where: { activityId },
      relations: ['moments'],
      order: { sessionNumber: 'ASC', date: 'ASC' },
    });
  }

  async findByProcess(processId: string): Promise<CourseSession[]> {
    return this.sessionRepo.find({
      where: { processId },
      relations: ['moments'],
      order: { sessionNumber: 'ASC', date: 'ASC' },
    });
  }

  async createForProcess(
    processId: string,
    dto: CreateSessionDto,
    user: User,
  ): Promise<CourseSession> {
    const process = await this.processRepo.findOne({ where: { id: processId } });
    const template = process?.sessionTemplate ?? SessionTemplate.TRES_MOMENTOS;

    const count = await this.sessionRepo.count({ where: { processId } });

    const session = this.sessionRepo.create({
      activityId:          null,
      processId,
      sessionNumber:       count + 1,
      date:                dto.date,
      startTime:           dto.startTime ?? null,
      endTime:             dto.endTime ?? null,
      topic:               dto.topic ?? null,
      location:            dto.location ?? null,
      totalRegistered:     dto.totalRegistered ?? 0,
      experience:          dto.experience ?? null,
      temaTecnico:         dto.temaTecnico ?? null,
      herramientaSimulador: dto.herramientaSimulador ?? null,
      desarrollo:          dto.desarrollo ?? null,
      resultados:          dto.resultados ?? null,
      createdBy:           user.id,
    });

    const saved = await this.sessionRepo.save(session);

    if (template === SessionTemplate.TRES_MOMENTOS) {
      const momentTypes = [MomentType.EXPLORAR, MomentType.CREAR, MomentType.CONSOLIDAR];
      const momentsToSave = momentTypes.map((mt) => {
        const incoming = dto.moments?.find((m) => m.momentType === mt);
        return this.momentRepo.create({
          sessionId:       saved.id,
          momentType:      mt,
          objective:       incoming?.objective       ?? null,
          methodology:     incoming?.methodology     ?? null,
          materials:       incoming?.materials       ?? null,
          durationMinutes: incoming?.durationMinutes ?? null,
        });
      });
      await this.momentRepo.save(momentsToSave);
    }

    return this.findOne(saved.id);
  }

  async findOne(id: string): Promise<CourseSession> {
    const session = await this.sessionRepo.findOne({
      where: { id },
      relations: ['moments', 'attendees', 'creator', 'evidences'],
    });
    if (!session) throw new NotFoundException('Sesión no encontrada');

    // Ordenar momentos según el flujo pedagógico
    const ORDER = { explorar: 1, crear: 2, consolidar: 3 };
    session.moments.sort((a, b) => ORDER[a.momentType] - ORDER[b.momentType]);

    return session;
  }

  async create(
    activityId: string,
    dto: CreateSessionDto,
    user: User,
  ): Promise<CourseSession> {
    // Calcular número de sesión automáticamente
    const count = await this.sessionRepo.count({ where: { activityId } });

    const session = this.sessionRepo.create({
      activityId,
      sessionNumber: count + 1,
      date: dto.date,
      startTime: dto.startTime ?? null,
      endTime: dto.endTime ?? null,
      topic: dto.topic ?? null,
      location: dto.location ?? null,
      totalRegistered: dto.totalRegistered ?? 0,
      experience: dto.experience ?? null,
      createdBy: user.id,
    });

    const saved = await this.sessionRepo.save(session);

    // Crear los 3 momentos vacíos si no se enviaron, o guardar los enviados
    const momentTypes = [MomentType.EXPLORAR, MomentType.CREAR, MomentType.CONSOLIDAR];
    const momentsToSave = momentTypes.map((mt) => {
      const incoming = dto.moments?.find((m) => m.momentType === mt);
      return this.momentRepo.create({
        sessionId: saved.id,
        momentType: mt,
        objective:        incoming?.objective        ?? null,
        methodology:      incoming?.methodology      ?? null,
        materials:        incoming?.materials        ?? null,
        durationMinutes:  incoming?.durationMinutes  ?? null,
      });
    });

    await this.momentRepo.save(momentsToSave);
    return this.findOne(saved.id);
  }

  async update(
    id: string,
    dto: UpdateSessionDto,
    user: User,
  ): Promise<CourseSession> {
    const session = await this.findOne(id);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para editar esta sesión');
    }

    // Actualizar campos de la sesión
    Object.assign(session, {
      date:                 dto.date                 ?? session.date,
      startTime:            dto.startTime            ?? session.startTime,
      endTime:              dto.endTime              ?? session.endTime,
      topic:                dto.topic                ?? session.topic,
      location:             dto.location             ?? session.location,
      totalRegistered:      dto.totalRegistered      ?? session.totalRegistered,
      experience:           dto.experience           !== undefined ? dto.experience           : session.experience,
      temaTecnico:          dto.temaTecnico          !== undefined ? dto.temaTecnico          : session.temaTecnico,
      herramientaSimulador: dto.herramientaSimulador !== undefined ? dto.herramientaSimulador : session.herramientaSimulador,
      desarrollo:           dto.desarrollo           !== undefined ? dto.desarrollo           : session.desarrollo,
      resultados:           dto.resultados           !== undefined ? dto.resultados           : session.resultados,
    });
    await this.sessionRepo.save(session);

    // Actualizar momentos si se enviaron
    if (dto.moments?.length) {
      for (const m of dto.moments) {
        const existing = session.moments.find((sm) => sm.momentType === m.momentType);
        if (existing) {
          Object.assign(existing, {
            objective:       m.objective       ?? existing.objective,
            methodology:     m.methodology     ?? existing.methodology,
            materials:       m.materials       ?? existing.materials,
            durationMinutes: m.durationMinutes ?? existing.durationMinutes,
          });
          await this.momentRepo.save(existing);
        }
      }
    }

    return this.findOne(id);
  }

  async delete(id: string, user: User): Promise<void> {
    const session = await this.findOne(id);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para eliminar esta sesión');
    }
    await this.sessionRepo.remove(session);

    // Renumerar las sesiones restantes del mismo contexto (actividad o proceso)
    const where = session.processId
      ? { processId: session.processId }
      : { activityId: session.activityId ?? undefined };
    const remaining = await this.sessionRepo.find({
      where,
      order: { sessionNumber: 'ASC' },
    });
    for (let i = 0; i < remaining.length; i++) {
      remaining[i].sessionNumber = i + 1;
    }
    if (remaining.length) await this.sessionRepo.save(remaining);
  }

  private assertLegacyAttendees(session: CourseSession): void {
    if (session.processId) {
      throw new BadRequestException(
        'Las sesiones de un proceso usan la lista de participantes del proceso: marca la asistencia desde esa lista',
      );
    }
  }

  private async requireProcessSession(sessionId: string): Promise<CourseSession & { processId: string }> {
    const session = await this.findOne(sessionId);
    if (!session.processId) {
      throw new BadRequestException('Esta sesión no pertenece a un proceso');
    }
    return session as CourseSession & { processId: string };
  }

  async getSessionParticipants(sessionId: string, user: User) {
    const session = await this.requireProcessSession(sessionId);
    if (!this.canManage(session, user)) {
      const process = await this.processRepo.findOne({ where: { id: session.processId } });
      if (!process || process.createdBy !== user.id) {
        throw new ForbiddenException('Sin permiso para ver los participantes de esta sesión');
      }
    }

    const participants = await this.participants.list(session.processId);
    const rows = await this.attendeeRepo.find({ where: { sessionId } });
    const byParticipant = new Map(
      rows.filter((r) => r.participantId).map((r) => [r.participantId as string, r]),
    );

    return participants.map((p) => ({
      ...p,
      fullName: participantFullName(p),
      attended: byParticipant.get(p.id)?.attended ?? false,
    }));
  }

  async setAttendance(
    sessionId: string,
    participantId: string,
    attended: boolean,
    user: User,
  ): Promise<SessionAttendee> {
    const session = await this.requireProcessSession(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para gestionar asistentes');
    }
    const participant = await this.participants.findInProcess(session.processId, participantId);

    const existing = await this.attendeeRepo.findOne({ where: { sessionId, participantId } });
    if (existing) {
      existing.attended = attended;
      return this.attendeeRepo.save(existing);
    }

    return this.attendeeRepo.save(this.attendeeRepo.create({
      sessionId,
      participantId:  participant.id,
      fullName:       participantFullName(participant).slice(0, 200),
      documentNumber: participant.documentNumber,
      attended,
      absencesCount:  0,
      certifiable:    true,
    }));
  }

  async addParticipantFromSession(
    sessionId: string,
    dto: AddSessionParticipantDto,
    user: User,
  ) {
    const session = await this.requireProcessSession(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para gestionar asistentes');
    }
    const { attended, ...data } = dto;
    const participant = await this.participants.create(session.processId, data);
    await this.setAttendance(sessionId, participant.id, attended ?? true, user);
    return participant;
  }

  // ── Asistentes ───────────────────────────────────────────

  async addAttendee(
    sessionId: string,
    dto: AddAttendeeDto,
    user: User,
  ): Promise<SessionAttendee> {
    const session = await this.findOne(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para gestionar asistentes');
    }
    this.assertLegacyAttendees(session);

    const absences = dto.absencesCount ?? 0;
    const attendee = this.attendeeRepo.create({
      sessionId,
      fullName:       dto.fullName,
      documentNumber: dto.documentNumber ?? null,
      attended:       dto.attended ?? true,
      absencesCount:  absences,
      certifiable:    absences <= 4,
    });
    return this.attendeeRepo.save(attendee);
  }

  async updateAttendee(
    sessionId: string,
    attendeeId: string,
    dto: UpdateAttendeeDto,
    user: User,
  ): Promise<SessionAttendee> {
    const session = await this.findOne(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para gestionar asistentes');
    }
    this.assertLegacyAttendees(session);

    const attendee = await this.attendeeRepo.findOne({
      where: { id: attendeeId, sessionId },
    });
    if (!attendee) throw new NotFoundException('Asistente no encontrado');

    Object.assign(attendee, {
      fullName:       dto.fullName       ?? attendee.fullName,
      documentNumber: dto.documentNumber ?? attendee.documentNumber,
      attended:       dto.attended       ?? attendee.attended,
      absencesCount:  dto.absencesCount  ?? attendee.absencesCount,
    });
    attendee.certifiable = attendee.absencesCount <= 4;
    return this.attendeeRepo.save(attendee);
  }

  async deleteAttendee(
    sessionId: string,
    attendeeId: string,
    user: User,
  ): Promise<void> {
    const session = await this.findOne(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para gestionar asistentes');
    }
    this.assertLegacyAttendees(session);

    const attendee = await this.attendeeRepo.findOne({
      where: { id: attendeeId, sessionId },
    });
    if (!attendee) throw new NotFoundException('Asistente no encontrado');
    await this.attendeeRepo.remove(attendee);
  }

  // ── Evidencias de sesión ─────────────────────────────────

  async addEvidence(
    sessionId: string,
    dto: AddSessionEvidenceDto,
    user: User,
  ): Promise<SessionEvidence> {
    const session = await this.findOne(sessionId);
    if (!this.canManage(session, user)) {
      throw new ForbiddenException('Sin permiso para agregar evidencias');
    }
    const evidence = this.evidenceRepo.create({
      sessionId,
      fileUrl: dto.fileUrl,
      caption: dto.caption ?? null,
    });
    return this.evidenceRepo.save(evidence);
  }

  async getEvidences(sessionId: string): Promise<SessionEvidence[]> {
    return this.evidenceRepo.find({
      where: { sessionId },
      order: { uploadedAt: 'ASC' },
    });
  }

  async deleteEvidence(
    evidenceId: string,
    user: User,
  ): Promise<void> {
    const evidence = await this.evidenceRepo.findOne({
      where: { id: evidenceId },
      relations: ['session'],
    });
    if (!evidence) throw new NotFoundException('Evidencia no encontrada');
    if (!this.canManage(evidence.session, user)) {
      throw new ForbiddenException('Sin permiso para eliminar esta evidencia');
    }
    await this.evidenceRepo.remove(evidence);
  }

  // ── Reporte de asistencia por actividad ──────────────────

  async getAttendanceReport(activityId: string): Promise<object[]> {
    const result = await this.dataSource.query(
      `SELECT
         sa.full_name          AS "fullName",
         sa.document_number    AS "documentNumber",
         COUNT(DISTINCT cs.id) AS "totalSessions",
         SUM(CASE WHEN sa.attended THEN 1 ELSE 0 END)::int AS "attendedCount",
         SUM(sa.absences_count)::int                       AS "totalAbsences",
         BOOL_AND(sa.certifiable)                          AS "certifiable"
       FROM session_attendees sa
       JOIN course_sessions cs ON cs.id = sa.session_id
       WHERE cs.activity_id = $1
       GROUP BY sa.full_name, sa.document_number
       ORDER BY sa.full_name`,
      [activityId],
    );
    return result;
  }
}
