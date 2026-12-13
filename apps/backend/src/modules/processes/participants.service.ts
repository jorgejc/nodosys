import {
  Injectable, NotFoundException, ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager, Not } from 'typeorm';
import * as ExcelJS from 'exceljs';
import { ProcessParticipant } from './entities/process-participant.entity';
import { SessionAttendee } from '../sessions/entities/session-attendee.entity';
import { CreateParticipantDto, UpdateParticipantDto } from './dto/participants.dto';

export function participantFullName(p: Pick<ProcessParticipant, 'firstNames' | 'lastNames'>): string {
  return `${p.firstNames ?? ''} ${p.lastNames ?? ''}`.replace(/\s+/g, ' ').trim();
}

export function participantMatchKey(fullName: string, documentNumber?: string | null): string {
  const doc = (documentNumber ?? '').replace(/\s+/g, '').toLowerCase();
  if (doc) return `doc:${doc}`;
  return `name:${fullName.replace(/\s+/g, ' ').trim().toLowerCase()}`;
}

@Injectable()
export class ParticipantsService {
  constructor(
    @InjectRepository(ProcessParticipant)
    private readonly repo: Repository<ProcessParticipant>,

    @InjectRepository(SessionAttendee)
    private readonly attendeeRepo: Repository<SessionAttendee>,
  ) {}

  async list(processId: string): Promise<ProcessParticipant[]> {
    const rows = await this.repo.find({ where: { processId } });
    return rows.sort((a, b) => participantFullName(a).localeCompare(participantFullName(b), 'es'));
  }

  async findInProcess(processId: string, participantId: string): Promise<ProcessParticipant> {
    const p = await this.repo.findOne({ where: { id: participantId, processId } });
    if (!p) throw new NotFoundException('Participante no encontrado en este proceso');
    return p;
  }

  async create(processId: string, dto: CreateParticipantDto, manager?: EntityManager): Promise<ProcessParticipant> {
    const repo = manager ? manager.getRepository(ProcessParticipant) : this.repo;
    const entity = repo.create({
      processId,
      firstNames:     dto.firstNames.trim(),
      lastNames:      dto.lastNames.trim(),
      documentType:   dto.documentType,
      documentNumber: dto.documentNumber.trim(),
      phone:          dto.phone?.trim() || null,
      email:          dto.email?.trim() || null,
      matchKey:       '',
    });
    entity.matchKey = participantMatchKey(participantFullName(entity), entity.documentNumber);
    await this.assertUnique(repo, processId, entity.matchKey);
    return repo.save(entity);
  }

  async createMany(processId: string, dtos: CreateParticipantDto[], manager: EntityManager): Promise<void> {
    const seen = new Set<string>();
    for (const dto of dtos) {
      const key = participantMatchKey(`${dto.firstNames} ${dto.lastNames}`, dto.documentNumber);
      if (seen.has(key)) {
        throw new ConflictException(`El documento ${dto.documentNumber} está repetido en la lista de participantes`);
      }
      seen.add(key);
      await this.create(processId, dto, manager);
    }
  }

  async update(processId: string, participantId: string, dto: UpdateParticipantDto): Promise<ProcessParticipant> {
    const p = await this.findInProcess(processId, participantId);
    Object.assign(p, {
      ...(dto.firstNames     !== undefined && { firstNames: dto.firstNames.trim() }),
      ...(dto.lastNames      !== undefined && { lastNames: dto.lastNames.trim() }),
      ...(dto.documentType   !== undefined && { documentType: dto.documentType }),
      ...(dto.documentNumber !== undefined && { documentNumber: dto.documentNumber.trim() }),
      ...(dto.phone          !== undefined && { phone: dto.phone?.trim() || null }),
      ...(dto.email          !== undefined && { email: dto.email?.trim() || null }),
    });
    p.matchKey = participantMatchKey(participantFullName(p), p.documentNumber);
    await this.assertUnique(this.repo, processId, p.matchKey, p.id);
    return this.repo.save(p);
  }

  async remove(processId: string, participantId: string): Promise<void> {
    const p = await this.findInProcess(processId, participantId);
    const attended = await this.attendeeRepo.count({ where: { participantId: p.id, attended: true } });
    if (attended > 0) {
      throw new ConflictException(
        `No se puede quitar: el participante tiene ${attended} asistencia(s) registrada(s). Desmárcalas primero en cada sesión.`,
      );
    }
    await this.repo.remove(p);
  }

  async exportExcel(processId: string, processName: string): Promise<Buffer> {
    const participants = await this.list(processId);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'NodoSys · IU Digital';
    wb.created = new Date();
    const ws = wb.addWorksheet('Participantes');

    const headers = ['#', 'Nombres', 'Apellidos', 'Tipo de documento', 'Número de documento', 'Teléfono', 'Correo electrónico'];
    const lastCol = String.fromCharCode(64 + headers.length);

    ws.mergeCells(`A1:${lastCol}1`);
    const title = ws.getCell('A1');
    title.value = `PARTICIPANTES · ${processName.toUpperCase()}`;
    title.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
    title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF6B2B' } };
    title.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 28;

    ws.mergeCells(`A2:${lastCol}2`);
    const sub = ws.getCell('A2');
    sub.value = `${participants.length} participantes · Generado: ${new Date().toLocaleDateString('es-CO', { dateStyle: 'full' })}`;
    sub.font = { italic: true, size: 10, color: { argb: 'FF888888' } };
    sub.alignment = { horizontal: 'center' };

    const hr = ws.getRow(4);
    headers.forEach((h, i) => {
      const c = hr.getCell(i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF222222' } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.border = { bottom: { style: 'medium', color: { argb: 'FFFF6B2B' } } };
    });
    hr.height = 22;

    participants.forEach((p, i) => {
      const row = ws.getRow(5 + i);
      row.values = [
        i + 1,
        p.firstNames,
        p.lastNames,
        p.documentType ?? '',
        p.documentNumber ?? '',
        p.phone ?? '',
        p.email ?? '',
      ];
      const bg = i % 2 === 0 ? 'FFFFFFFF' : 'FFF5F5F5';
      row.eachCell({ includeEmpty: true }, (c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        c.font = { size: 10 };
        c.alignment = { vertical: 'middle' };
        c.border = { bottom: { style: 'thin', color: { argb: 'FFEEEEEE' } } };
      });
      row.getCell(5).numFmt = '@';
      row.getCell(6).numFmt = '@';
    });

    [5, 26, 26, 18, 22, 16, 32].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    ws.views = [{ state: 'frozen', ySplit: 4 }];
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: headers.length } };

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  private async assertUnique(
    repo: Repository<ProcessParticipant>,
    processId: string,
    matchKey: string,
    excludeId?: string,
  ): Promise<void> {
    const exists = await repo.findOne({
      where: { processId, matchKey, ...(excludeId ? { id: Not(excludeId) } : {}) },
    });
    if (exists) {
      throw new ConflictException(
        `Ya existe un participante con ese documento en el proceso: ${participantFullName(exists)}`,
      );
    }
  }
}
