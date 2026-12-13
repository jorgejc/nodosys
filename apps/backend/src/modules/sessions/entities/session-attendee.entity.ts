import {
  Entity, PrimaryGeneratedColumn, Column,
  ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { CourseSession } from './course-session.entity';
import { ProcessParticipant } from '../../processes/entities/process-participant.entity';

@Entity('session_attendees')
@Index('uq_session_attendees_participant', ['sessionId', 'participantId'], { unique: true })
@Index('idx_session_attendees_participant', ['participantId'])
export class SessionAttendee {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @Column({ name: 'participant_id', type: 'uuid', nullable: true })
  participantId: string | null;

  @ManyToOne(() => ProcessParticipant, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'participant_id' })
  participant: ProcessParticipant | null;

  @Column({ name: 'full_name', type: 'varchar', length: 200 })
  fullName: string;

  @Column({ name: 'document_number', type: 'varchar', length: 50, nullable: true })
  documentNumber: string | null;

  @Column({ default: true })
  attended: boolean;

  @Column({ name: 'absences_count', default: 0 })
  absencesCount: number;

  @Column({ default: true })
  certifiable: boolean;

  @ManyToOne(() => CourseSession, (s) => s.attendees, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: CourseSession;
}
