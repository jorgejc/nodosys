import api from './api';
import type { Process } from '@/types';
import type { CourseSession } from './sessions.service';

export type ParticipantDocumentType = 'CC' | 'TI' | 'RC' | 'PA' | 'CE';

export const PARTICIPANT_DOCUMENT_TYPES: { value: ParticipantDocumentType; label: string }[] = [
  { value: 'CC', label: 'CC · Cédula de ciudadanía' },
  { value: 'TI', label: 'TI · Tarjeta de identidad' },
  { value: 'RC', label: 'RC · Registro civil' },
  { value: 'PA', label: 'PA · Pasaporte' },
  { value: 'CE', label: 'CE · Cédula de extranjería' },
];

export interface ProcessParticipant {
  id: string;
  processId: string;
  firstNames: string;
  lastNames: string;
  documentType: ParticipantDocumentType | null;
  documentNumber: string | null;
  phone: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipantPayload {
  firstNames: string;
  lastNames: string;
  documentType: ParticipantDocumentType;
  documentNumber: string;
  phone?: string;
  email?: string;
}

export function participantName(p: Pick<ProcessParticipant, 'firstNames' | 'lastNames'>): string {
  return `${p.firstNames ?? ''} ${p.lastNames ?? ''}`.replace(/\s+/g, ' ').trim();
}

export function participantIncomplete(p: ProcessParticipant): boolean {
  return !p.lastNames?.trim() || !p.documentType || !p.documentNumber?.trim();
}

export interface ConsolidatedAttendee {
  participantId: string;
  fullName: string;
  documentType: ParticipantDocumentType | null;
  documentNumber: string | null;
  sessionsAttended: number;
  totalSessions: number;
  absences: number;
  certifiable: boolean;
  attendance: boolean[];
}

export interface ReportSessionIndex {
  index: number;
  sessionId: string;
  sessionNumber: number;
  date: string;
}

export interface ProcessReport {
  process: Process & { creator?: { id: string; name: string; email: string } };
  sessions: CourseSession[];
  sessionsIndex: ReportSessionIndex[];
  consolidatedAttendance: ConsolidatedAttendee[];
  totalSessions: number;
  dateRange: { start: string | null; end: string | null };
}

export const processesService = {
  getAll: (params?: { status?: string; type?: string }) =>
    api.get<Process[]>('/processes', { params }).then((r) => r.data),

  getById: (id: string) =>
    api.get<Process>(`/processes/${id}`).then((r) => r.data),

  create: (data: {
    name: string;
    description?: string;
    type?: string;
    nodoId?: string;
    workPlanTaskId?: string;
    strategyId?: string;
    missionAxisId?: string;
    sessionTemplate?: string;
    participants?: ParticipantPayload[];
  }) => api.post<Process>('/processes', data).then((r) => r.data),

  update: (id: string, data: {
    name?: string;
    description?: string;
    type?: string;
    status?: string;
    nodoId?: string;
    workPlanTaskId?: string;
    strategyId?: string;
    missionAxisId?: string;
    sessionTemplate?: string;
  }) => api.patch<Process>(`/processes/${id}`, data).then((r) => r.data),

  getReport: (id: string) =>
    api.get<ProcessReport>(`/processes/${id}/report`).then((r) => r.data),

  getParticipants: (id: string) =>
    api.get<ProcessParticipant[]>(`/processes/${id}/participants`).then((r) => r.data),

  addParticipant: (id: string, data: ParticipantPayload) =>
    api.post<ProcessParticipant>(`/processes/${id}/participants`, data).then((r) => r.data),

  updateParticipant: (id: string, participantId: string, data: Partial<ParticipantPayload>) =>
    api.patch<ProcessParticipant>(`/processes/${id}/participants/${participantId}`, data).then((r) => r.data),

  removeParticipant: (id: string, participantId: string) =>
    api.delete(`/processes/${id}/participants/${participantId}`),

  exportParticipantsExcel: async (id: string, processName: string) => {
    const response = await api.get(`/processes/${id}/participants/excel`, { responseType: 'blob' });
    const safe = processName.replace(/[^a-z0-9]/gi, '_').substring(0, 40);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([response.data]));
    link.download = `Participantes_${safe}.xlsx`;
    link.click();
    URL.revokeObjectURL(link.href);
  },
};
