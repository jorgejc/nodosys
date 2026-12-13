import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
  ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { Process } from './process.entity';

export enum DocumentType {
  CC = 'CC',
  TI = 'TI',
  RC = 'RC',
  PA = 'PA',
  CE = 'CE',
}

@Entity('process_participants')
@Index('uq_process_participants_match', ['processId', 'matchKey'], { unique: true })
export class ProcessParticipant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'process_id', type: 'uuid' })
  processId: string;

  @Column({ name: 'first_names', type: 'varchar', length: 200 })
  firstNames: string;

  @Column({ name: 'last_names', type: 'varchar', length: 200, default: '' })
  lastNames: string;

  @Column({
    name: 'document_type',
    type: 'enum',
    enum: DocumentType,
    enumName: 'process_participants_document_type_enum',
    nullable: true,
  })
  documentType: DocumentType | null;

  @Column({ name: 'document_number', type: 'varchar', length: 50, nullable: true })
  documentNumber: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ name: 'match_key', type: 'varchar', length: 260 })
  matchKey: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Process, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'process_id' })
  process: Process;
}
