import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Process } from './entities/process.entity';
import { ProcessParticipant } from './entities/process-participant.entity';
import { CourseSession } from '../sessions/entities/course-session.entity';
import { SessionAttendee } from '../sessions/entities/session-attendee.entity';
import { ProcessesService } from './processes.service';
import { ParticipantsService } from './participants.service';
import { ProcessesController } from './processes.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Process, ProcessParticipant, CourseSession, SessionAttendee])],
  controllers: [ProcessesController],
  providers: [ProcessesService, ParticipantsService],
  exports: [ProcessesService, ParticipantsService],
})
export class ProcessesModule {}
