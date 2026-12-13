import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Edit2, Trash2, Loader2, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import {
  processesService,
  participantIncomplete,
  type ProcessParticipant,
} from '@/services/processes.service';
import { apiErrorMessage } from '@/utils/apiError';
import ParticipantFormModal from './ParticipantFormModal';

interface Props {
  processId: string;
  processName: string;
  canEdit: boolean;
}

export default function ParticipantsManager({ processId, processName, canEdit }: Props) {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; participant: ProcessParticipant } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ['process-participants', processId],
    queryFn: () => processesService.getParticipants(processId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['process-participants', processId] });
    qc.invalidateQueries({ queryKey: ['session-participants'] });
  };

  const removeM = useMutation({
    mutationFn: (pid: string) => processesService.removeParticipant(processId, pid),
    onSuccess: () => { setError(null); invalidate(); },
    onError: (err) => setError(apiErrorMessage(err, 'No se pudo quitar el participante')),
  });

  async function handleExport() {
    setExporting(true);
    setError(null);
    try {
      await processesService.exportParticipantsExcel(processId, processName);
    } catch (err) {
      setError(apiErrorMessage(err, 'No se pudo exportar la lista'));
    } finally {
      setExporting(false);
    }
  }

  const participants = q.data ?? [];
  const incompleteCount = participants.filter(participantIncomplete).length;

  return (
    <div className="bg-[#111] border border-[#2A2A2A] rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#1E1E1E] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users size={15} className="text-[#FF6B2B]" />
          <span className="text-sm font-semibold text-white">Participantes del proceso</span>
          <span className="text-xs text-[#555] bg-[#1A1A1A] px-2 py-0.5 rounded-full">{participants.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || participants.length === 0}
            className="flex items-center gap-1.5 text-xs border border-[#2A2A2A] text-[#AAA] hover:text-white hover:border-[#444] disabled:opacity-40 px-3 py-1.5 rounded-lg transition-colors"
          >
            {exporting ? <Loader2 size={12} className="animate-spin" /> : <FileSpreadsheet size={12} />}
            Exportar a Excel
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setModal({ mode: 'create' })}
              className="flex items-center gap-1.5 text-xs bg-[#FF6B2B]/10 border border-[#FF6B2B]/30 text-[#FF6B2B] hover:bg-[#FF6B2B]/20 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus size={12} /> Agregar
            </button>
          )}
        </div>
      </div>

      {incompleteCount > 0 && (
        <div className="px-5 py-2.5 bg-yellow-500/5 border-b border-yellow-500/20 text-xs text-yellow-400 flex items-center gap-2">
          <AlertTriangle size={13} />
          {incompleteCount} participante(s) con datos por completar (apellidos o documento).
        </div>
      )}

      {error && (
        <div className="px-5 py-2.5 bg-red-500/5 border-b border-red-500/20 text-xs text-red-400">{error}</div>
      )}

      {q.isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 size={18} className="animate-spin text-[#FF6B2B]" /></div>
      ) : participants.length === 0 ? (
        <div className="py-10 text-center text-[#555] text-sm">
          {canEdit ? 'Agrega los participantes del proceso.' : 'Sin participantes registrados.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#1E1E1E]">
                {['#', 'Nombres', 'Apellidos', 'Documento', 'Teléfono', 'Correo', ''].map((h, i) => (
                  <th key={i} className="text-left text-xs font-mono text-[#555] uppercase px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {participants.map((p, i) => (
                <tr key={p.id} className="border-b border-[#1A1A1A] hover:bg-[#161616]">
                  <td className="px-4 py-2.5 text-[#555] text-xs">{i + 1}</td>
                  <td className="px-4 py-2.5 text-white font-medium">{p.firstNames}</td>
                  <td className="px-4 py-2.5 text-white">
                    {p.lastNames || <span className="text-yellow-400/80 text-xs">Por completar</span>}
                  </td>
                  <td className="px-4 py-2.5 text-[#888] text-xs whitespace-nowrap">
                    {p.documentType
                      ? `${p.documentType} ${p.documentNumber ?? ''}`
                      : <>{p.documentNumber ?? ''} <span className="text-yellow-400/80">· tipo por completar</span></>}
                  </td>
                  <td className="px-4 py-2.5 text-[#888] text-xs">{p.phone ?? '—'}</td>
                  <td className="px-4 py-2.5 text-[#888] text-xs">{p.email ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    {canEdit && (
                      <div className="flex items-center gap-3 justify-end">
                        <button
                          type="button"
                          onClick={() => setModal({ mode: 'edit', participant: p })}
                          className="text-[#555] hover:text-white transition-colors"
                          title="Editar"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Quitar a ${p.firstNames} ${p.lastNames} del proceso?`)) removeM.mutate(p.id);
                          }}
                          disabled={removeM.isPending}
                          className="text-[#444] hover:text-red-400 transition-colors"
                          title="Quitar"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal?.mode === 'create' && (
        <ParticipantFormModal
          title="Agregar participante"
          submitLabel="Agregar"
          onSubmit={async (data) => {
            await processesService.addParticipant(processId, data);
            invalidate();
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.mode === 'edit' && (
        <ParticipantFormModal
          title="Editar participante"
          initial={modal.participant}
          onSubmit={async (data) => {
            await processesService.updateParticipant(processId, modal.participant.id, data);
            invalidate();
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
