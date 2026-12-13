import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import {
  PARTICIPANT_DOCUMENT_TYPES,
  type ParticipantDocumentType,
  type ParticipantPayload,
  type ProcessParticipant,
} from '@/services/processes.service';
import { apiErrorMessage } from '@/utils/apiError';

interface Props {
  title: string;
  initial?: ProcessParticipant | ParticipantPayload | null;
  showAttended?: boolean;
  submitLabel?: string;
  onSubmit: (data: ParticipantPayload, attended: boolean) => Promise<unknown> | void;
  onClose: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputCls =
  'w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-[#444] outline-none focus:border-[#FF6B2B]';
const labelCls = 'text-xs text-[#666] uppercase tracking-wider block mb-1.5';

export default function ParticipantFormModal({
  title, initial, showAttended = false, submitLabel = 'Guardar', onSubmit, onClose,
}: Props) {
  const [form, setForm] = useState({
    firstNames:     initial?.firstNames ?? '',
    lastNames:      initial?.lastNames ?? '',
    documentType:   (initial?.documentType ?? '') as ParticipantDocumentType | '',
    documentNumber: initial?.documentNumber ?? '',
    phone:          initial?.phone ?? '',
    email:          initial?.email ?? '',
  });
  const [attended, setAttended] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const emailInvalid = !!form.email.trim() && !EMAIL_RE.test(form.email.trim());
  const valid =
    !!form.firstNames.trim() &&
    !!form.lastNames.trim() &&
    !!form.documentType &&
    !!form.documentNumber.trim() &&
    !emailInvalid;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(
        {
          firstNames:     form.firstNames.trim(),
          lastNames:      form.lastNames.trim(),
          documentType:   form.documentType as ParticipantDocumentType,
          documentNumber: form.documentNumber.trim(),
          phone:          form.phone.trim() || undefined,
          email:          form.email.trim() || undefined,
        },
        attended,
      );
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'No se pudo guardar el participante'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-[#111] border border-[#2A2A2A] rounded-xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <h3 className="text-white font-semibold">{title}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Nombres *</label>
            <input value={form.firstNames} onChange={set('firstNames')} placeholder="Ana María" className={inputCls} maxLength={200} />
          </div>
          <div>
            <label className={labelCls}>Apellidos *</label>
            <input value={form.lastNames} onChange={set('lastNames')} placeholder="García López" className={inputCls} maxLength={200} />
          </div>
          <div>
            <label className={labelCls}>Tipo de documento *</label>
            <select value={form.documentType} onChange={set('documentType')} className={inputCls}>
              <option value="">Selecciona…</option>
              {PARTICIPANT_DOCUMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Número de documento *</label>
            <input value={form.documentNumber} onChange={set('documentNumber')} placeholder="1234567890" className={inputCls} maxLength={50} />
          </div>
          <div>
            <label className={labelCls}>Teléfono</label>
            <input value={form.phone} onChange={set('phone')} placeholder="3001234567" className={inputCls} maxLength={30} />
          </div>
          <div>
            <label className={labelCls}>Correo electrónico</label>
            <input type="email" value={form.email} onChange={set('email')} placeholder="ana@correo.com" className={inputCls} maxLength={200} />
            {emailInvalid && <p className="text-red-400 text-xs mt-1">Correo no válido</p>}
          </div>
        </div>

        {showAttended && (
          <label className="flex items-center gap-3 p-3 bg-[#1A1A1A] rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={attended}
              onChange={(e) => setAttended(e.target.checked)}
              className="accent-[#FF6B2B]"
            />
            <span className="text-sm text-white">Asistió a esta sesión</span>
          </label>
        )}

        {error && <p className="text-red-400 text-xs">{error}</p>}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-[#2A2A2A] rounded-lg text-sm text-[#666] hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valid || busy}
            className="flex-1 bg-[#FF6B2B] hover:bg-[#e55c20] disabled:opacity-50 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
