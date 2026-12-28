import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileDown, Loader2, CalendarPlus, ClipboardList } from 'lucide-react';
import { auxiliaryService } from '@/services/auxiliary.service';
import { apiErrorMessage } from '@/utils/apiError';
import type { AuxiliaryDaysPage, AuxiliaryActivity, AuxiliaryDay } from '@/types';
import { MESES, weeksOfMonth, fmtRange, todayISO } from '@/utils/weeks';
import WeekAccordion from '@/components/ui/WeekAccordion';
import TaskFilters, { hasFilters, type TaskFilterValue } from '@/components/ui/TaskFilters';
import DayCard from './DayCard';
import ActivityModal from './ActivityModal';
import AuxEvidenceModal from './AuxEvidenceModal';

interface Props {
  page:      AuxiliaryDaysPage;
  canEdit:   boolean;
  canReport: boolean;
  filtros:   TaskFilterValue;
  onFiltros: (f: TaskFilterValue) => void;
}

function fechaLarga(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

function sumHours(days: AuxiliaryDay[]): number | null {
  const withHours = days.filter((d) => d.totalHours !== null);
  if (!withHours.length) return null;
  return Math.round(withHours.reduce((s, d) => s + (d.totalHours ?? 0), 0) * 10) / 10;
}

export default function DaysView({ page, canEdit, canReport, filtros, onFiltros }: Props) {
  const qc = useQueryClient();
  const [activityModal, setActivityModal] = useState<
    { dayId: string; dayLabel: string; activity: AuxiliaryActivity | null } | null
  >(null);
  const [evidenceModal, setEvidenceModal] = useState<{ activityId: string; label: string } | null>(null);
  const [nuevoDia, setNuevoDia] = useState(todayISO());
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [openWeeks, setOpenWeeks] = useState<Set<string>>(new Set());

  const invalidate = () => qc.invalidateQueries({ queryKey: ['auxiliary-days'] });
  const onError = (e: unknown) => setError(apiErrorMessage(e));

  const crearDia = useMutation({
    mutationFn: () => auxiliaryService.createDay(nuevoDia),
    onSuccess: (day) => {
      invalidate();
      const slot = weeksOfMonth(page.year, page.month).find((w) => day.logDate >= w.start && day.logDate <= w.end);
      if (slot) setOpenWeeks((s) => new Set(s).add(slot.key));
    },
    onError,
  });
  const borrarDia = useMutation({ mutationFn: auxiliaryService.deleteDay, onSuccess: invalidate, onError });
  const borrarActividad = useMutation({ mutationFn: auxiliaryService.deleteActivity, onSuccess: invalidate, onError });
  const borrarEvidencia = useMutation({ mutationFn: auxiliaryService.deleteEvidence, onSuccess: invalidate, onError });

  const { summary, days } = page;
  const filtering = hasFilters(filtros);
  const today = todayISO();

  const weeks = useMemo(() => {
    return weeksOfMonth(page.year, page.month)
      .map((slot, i) => {
        const weekDays = days
          .filter((d) => d.logDate >= slot.start && d.logDate <= slot.end)
          .sort((a, b) => b.logDate.localeCompare(a.logDate));
        return {
          ...slot,
          number: i + 1,
          days: weekDays,
          activityCount: weekDays.reduce((s, d) => s + d.activityCount, 0),
          hours: sumHours(weekDays),
          isCurrent: today >= slot.start && today <= slot.end,
        };
      })
      .reverse();
  }, [days, page.year, page.month, today]);

  const visibleWeeks = filtering ? weeks.filter((w) => w.days.length > 0) : weeks;

  useEffect(() => {
    setOpenWeeks(new Set());
  }, [page.year, page.month]);

  const isOpen = (key: string) => filtering || openWeeks.has(key);
  const toggle = (key: string) =>
    setOpenWeeks((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const descargarReporte = async () => {
    setError('');
    setDownloading(true);
    try {
      await auxiliaryService.downloadMonthlyReport(page.auxiliary.id, page.year, page.month, page.auxiliary.name);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  const resultLabel = `${days.length} día${days.length === 1 ? '' : 's'} con coincidencias en ${MESES[page.month - 1].toLowerCase()}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Días con registro" value={summary.daysWithLog} accent big />
        <StatCard label="Actividades" value={summary.activityCount} />
        <StatCard label="Evidencias" value={summary.evidenceCount} />
        <StatCard
          label="Horas registradas"
          value={summary.totalHours !== null ? `${summary.totalHours} h` : '—'}
          hint={summary.totalHours === null ? 'Opcional, no se registraron' : undefined}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {canEdit ? (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={nuevoDia}
              onChange={(e) => setNuevoDia(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-[#2A2A2A] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF6B2B] sm:flex-none [color-scheme:dark]"
            />
            <button
              onClick={() => crearDia.mutate()}
              disabled={crearDia.isPending || !nuevoDia}
              className="flex flex-shrink-0 items-center gap-2 rounded-lg bg-[#FF6B2B] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {crearDia.isPending ? <Loader2 size={14} className="animate-spin" /> : <CalendarPlus size={14} />}
              Abrir día
            </button>
          </div>
        ) : <div className="hidden sm:block" />}

        {canReport && (
          <button
            onClick={descargarReporte}
            disabled={downloading}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#2A2A2A] px-4 py-2 text-sm font-medium text-[#888] transition-colors hover:border-[#FF6B2B]/40 hover:text-[#FF6B2B] disabled:opacity-50"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
            Reporte del mes
          </button>
        )}
      </div>

      <TaskFilters
        value={filtros}
        onChange={onFiltros}
        year={page.year}
        month={page.month}
        placeholder="Buscar en las actividades del mes…"
        resultLabel={resultLabel}
      />

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      {filtering && visibleWeeks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A2A2A] py-16 text-center">
          <ClipboardList size={28} className="mx-auto mb-3 text-[#333]" />
          <p className="text-sm text-[#888]">Ningún día coincide con el filtro.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {!filtering && days.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#2A2A2A] px-4 py-6 text-center">
              <p className="text-sm text-[#888]">Sin registros en {MESES[page.month - 1].toLowerCase()}.</p>
              {canEdit && <p className="mt-1 text-xs text-[#555]">Abre un día y empieza a registrar tus actividades.</p>}
            </div>
          )}
          {visibleWeeks.map((w) => (
            <WeekAccordion
              key={w.key}
              badge={w.number}
              title={`Semana ${w.number}`}
              range={fmtRange(w.start, w.end)}
              count={w.activityCount}
              countLabel={['actividad', 'actividades']}
              hours={
                w.hours !== null
                  ? <span className="text-[#4ADE80]">{w.hours} h</span>
                  : <span className="text-[#555]">—</span>
              }
              isCurrent={w.isCurrent}
              open={isOpen(w.key)}
              onToggle={() => toggle(w.key)}
            >
              {w.days.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-[#555] sm:px-5">Sin días registrados esta semana.</p>
              ) : (
                <div className="space-y-3 p-3 sm:p-4">
                  {w.days.map((d) => (
                    <DayCard
                      key={d.id}
                      day={d}
                      canEdit={canEdit}
                      onAddActivity={() => setActivityModal({ dayId: d.id, dayLabel: fechaLarga(d.logDate), activity: null })}
                      onEditActivity={(a) => setActivityModal({ dayId: d.id, dayLabel: fechaLarga(d.logDate), activity: a })}
                      onDeleteActivity={(a) => borrarActividad.mutate(a.id)}
                      onAddEvidence={(a) => setEvidenceModal({ activityId: a.id, label: a.description.slice(0, 60) })}
                      onDeleteEvidence={(id) => borrarEvidencia.mutate(id)}
                      onDeleteDay={() => borrarDia.mutate(d.id)}
                    />
                  ))}
                </div>
              )}
            </WeekAccordion>
          ))}
        </div>
      )}

      {activityModal && (
        <ActivityModal
          dayId={activityModal.dayId}
          dayLabel={activityModal.dayLabel}
          activity={activityModal.activity}
          onClose={() => setActivityModal(null)}
        />
      )}
      {evidenceModal && (
        <AuxEvidenceModal
          activityId={evidenceModal.activityId}
          label={evidenceModal.label}
          onClose={() => setEvidenceModal(null)}
        />
      )}
    </div>
  );
}

function StatCard({
  label, value, accent, big, hint,
}: { label: string; value: string | number; accent?: boolean; big?: boolean; hint?: string }) {
  return (
    <div className="rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] p-4">
      <div className="text-xs text-[#666]">{label}</div>
      <div className={`mt-1 font-bold ${big ? 'text-2xl' : 'text-xl'} ${accent ? 'text-[#FF6B2B]' : 'text-white'}`}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[10px] text-[#555]">{hint}</div>}
    </div>
  );
}
