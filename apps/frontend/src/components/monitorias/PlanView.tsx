import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Trash2, AlertTriangle, ExternalLink, FileSpreadsheet,
  Loader2, Paperclip, CalendarPlus, Pencil, CalendarRange, ClipboardList, SearchX,
} from 'lucide-react';
import { monitorsService } from '@/services/monitors.service';
import { apiErrorMessage } from '@/utils/apiError';
import { MAX_WEEKLY_HOURS } from '@/types';
import type { MonitorWorkPlan, MonitorWeek, MonitorWeekActivity } from '@/types';
import {
  MESES, fmtRange, isoMonthKey, monthBounds, monthKey, normalizeText, rangesOverlap, todayISO,
} from '@/utils/weeks';
import MonthSelector from '@/components/ui/MonthSelector';
import WeekAccordion from '@/components/ui/WeekAccordion';
import TaskFilters, { EMPTY_FILTERS, hasFilters, type TaskFilterValue } from '@/components/ui/TaskFilters';
import WeekModal from './WeekModal';
import ActivityModal from './ActivityModal';
import EvidenceModal from './EvidenceModal';

interface Props {
  plan:        MonitorWorkPlan;
  canEdit:     boolean;
  canOverride: boolean;
}

function hoursColor(hours: number): string {
  if (hours > MAX_WEEKLY_HOURS) return '#F87171';
  if (hours >= 10)              return '#FBBF24';
  return '#4ADE80';
}

function weekAnchor(w: MonitorWeek): string | null {
  return w.startDate ?? w.endDate ?? null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export default function PlanView({ plan, canEdit, canOverride }: Props) {
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [filters, setFilters] = useState<TaskFilterValue>(EMPTY_FILTERS);
  const [openWeeks, setOpenWeeks] = useState<Set<string>>(new Set());
  const [weekModal, setWeekModal] = useState<{ week: MonitorWeek | null } | null>(null);
  const [activityModal, setActivityModal] = useState<
    { weekId: string; weekNumber: number; otherHours: number; activity: MonitorWeekActivity | null } | null
  >(null);
  const [evidenceModal, setEvidenceModal] = useState<{ activityId: string; label: string } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const invalidate = () => qc.invalidateQueries({ queryKey: ['monitor-plan'] });
  const onError = (e: unknown) => setError(apiErrorMessage(e));

  const deleteActivity = useMutation({ mutationFn: monitorsService.deleteActivity, onSuccess: invalidate, onError });
  const deleteEvidence = useMutation({ mutationFn: monitorsService.deleteEvidence, onSuccess: invalidate, onError });
  const deleteWeek     = useMutation({ mutationFn: monitorsService.deleteWeek,     onSuccess: invalidate, onError });

  const totalTasks = plan.weeks.reduce((s, w) => s + w.activityCount, 0);
  const nextWeekNumber = plan.weeks.length ? Math.max(...plan.weeks.map((w) => w.weekNumber)) + 1 : 1;
  const today = todayISO();

  const datedMonths = useMemo(() => {
    const keys = new Set<string>();
    plan.weeks.forEach((w) => { const a = weekAnchor(w); if (a) keys.add(isoMonthKey(a)); });
    return Array.from(keys).sort();
  }, [plan.weeks]);

  const years = useMemo(
    () => Array.from(new Set(datedMonths.map((k) => Number(k.slice(0, 4))))),
    [datedMonths],
  );

  const currentKey = monthKey(year, month);
  const filtering = hasFilters(filters);
  const query = normalizeText(filters.search.trim());
  const { min, max } = monthBounds(year, month);

  const matchesText = (a: MonitorWeekActivity) =>
    !query || normalizeText(`${a.description} ${a.overrideNote ?? ''}`).includes(query);

  const matchesDates = (w: MonitorWeek) => {
    if (!filters.from && !filters.to) return true;
    if (!w.startDate && !w.endDate) return false;
    const start = w.startDate ?? w.endDate!;
    const end = w.endDate ?? w.startDate!;
    return rangesOverlap(start, end, filters.from || min, filters.to || max);
  };

  const monthWeeks = useMemo(
    () => plan.weeks
      .filter((w) => { const a = weekAnchor(w); return a && isoMonthKey(a) === currentKey; })
      .sort((a, b) => (weekAnchor(b) ?? '').localeCompare(weekAnchor(a) ?? '') || b.weekNumber - a.weekNumber),
    [plan.weeks, currentKey],
  );
  const undatedWeeks = plan.weeks.filter((w) => !weekAnchor(w));

  const shown = (weeks: MonitorWeek[]) =>
    weeks
      .filter(matchesDates)
      .map((w) => ({ week: w, activities: w.activities.filter(matchesText) }))
      .filter(({ activities }) => !query || activities.length > 0);

  const visibleMonth = shown(monthWeeks);
  const visibleUndated = filters.from || filters.to ? [] : shown(undatedWeeks);
  const matchCount = [...visibleMonth, ...visibleUndated].reduce((s, v) => s + v.activities.length, 0);

  const monthTasks = monthWeeks.reduce((s, w) => s + w.activityCount, 0);
  const monthHours = round1(monthWeeks.reduce((s, w) => s + w.hours, 0));

  const lastMonthWithWeeks = datedMonths.length ? datedMonths[datedMonths.length - 1] : null;
  const fallbackKey = lastMonthWithWeeks && lastMonthWithWeeks !== currentKey ? lastMonthWithWeeks : null;

  useEffect(() => { setOpenWeeks(new Set()); }, [currentKey]);

  const setPeriod = (y: number, m: number) => {
    setYear(y);
    setMonth(m);
    setFilters(EMPTY_FILTERS);
  };

  const goToKey = (key: string) => setPeriod(Number(key.slice(0, 4)), Number(key.slice(5, 7)));

  const isOpen = (id: string) => (filtering && !!query) || openWeeks.has(id);
  const toggle = (id: string) =>
    setOpenWeeks((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const downloadExcel = async () => {
    setError('');
    setDownloading(true);
    try {
      await monitorsService.downloadPlanExcel(plan.id, plan.monitor?.name);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  const renderWeek = ({ week, activities }: { week: MonitorWeek; activities: MonitorWeekActivity[] }) => {
    const color = hoursColor(week.hours);
    const pct = Math.min(week.hours / MAX_WEEKLY_HOURS, 1) * 100;
    const isCurrent = !!week.startDate && !!week.endDate && today >= week.startDate && today <= week.endDate;
    const partial = query && activities.length !== week.activities.length;

    return (
      <WeekAccordion
        key={week.id}
        badge={week.weekNumber}
        title={`Semana ${week.weekNumber}`}
        range={fmtRange(week.startDate, week.endDate)}
        count={week.activityCount}
        countLabel={['tarea', 'tareas']}
        hours={<span style={{ color }}>{week.hours}<span className="text-[#555]"> / {MAX_WEEKLY_HOURS} h</span></span>}
        highlight={week.exceedsCap}
        isCurrent={isCurrent}
        open={isOpen(week.id)}
        onToggle={() => toggle(week.id)}
        headerExtra={
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1A1A]">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
          </div>
        }
        actions={canEdit ? (
          <>
            <button
              onClick={() => setActivityModal({ weekId: week.id, weekNumber: week.weekNumber, otherHours: week.hours, activity: null })}
              className="flex items-center gap-1 rounded-md border border-[#2A2A2A] px-2.5 py-1.5 text-xs font-medium text-[#888] transition-colors hover:border-[#FF6B2B]/40 hover:text-[#FF6B2B]"
            >
              <Plus size={13} /> Tarea
            </button>
            <button
              onClick={() => setWeekModal({ week })}
              className="flex items-center gap-1 rounded-md border border-[#2A2A2A] px-2.5 py-1.5 text-xs text-[#888] transition-colors hover:border-[#444] hover:text-white"
            >
              <Pencil size={12} /> Editar semana
            </button>
            <button
              onClick={() => { if (window.confirm(`¿Eliminar la semana ${week.weekNumber} y sus tareas?`)) deleteWeek.mutate(week.id); }}
              className="rounded-md border border-[#2A2A2A] p-1.5 text-[#666] transition-colors hover:border-red-500/40 hover:text-red-400"
              title="Eliminar semana"
            >
              <Trash2 size={13} />
            </button>
          </>
        ) : undefined}
      >
        {week.exceedsCap && (
          <div className="flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/5 px-4 py-2 text-xs text-amber-300 sm:px-5">
            <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
            <span>
              Supera el tope de {MAX_WEEKLY_HOURS} h.
              {week.activities.some((a) => a.overrideNote) ? ' Autorizada por el enlace.' : ' Requiere autorización del enlace.'}
            </span>
          </div>
        )}

        {partial && (
          <p className="border-b border-[#151515] px-4 py-2 text-[11px] text-[#666] sm:px-5">
            {activities.length} de {week.activities.length} tareas coinciden con la búsqueda
          </p>
        )}

        {week.activities.length === 0 ? (
          <div className="px-4 py-8 text-center sm:px-5">
            <p className="text-sm text-[#666]">Esta semana aún no tiene tareas.</p>
            {canEdit && (
              <button
                onClick={() => setActivityModal({ weekId: week.id, weekNumber: week.weekNumber, otherHours: 0, activity: null })}
                className="mt-2 text-sm font-medium text-[#FF6B2B] transition-opacity hover:opacity-80"
              >
                + Agregar la primera tarea
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#151515]">
            {activities.map((act) => (
              <div key={act.id} className="group px-4 py-3 transition-colors hover:bg-[#101010] sm:px-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#DDD]">{act.description}</p>
                    {act.overrideNote && (
                      <p className="mt-1.5 break-words text-xs italic text-amber-400/80">Autorización: {act.overrideNote}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {act.evidences.map((ev) => (
                        <span
                          key={ev.id}
                          className="group/ev inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#2A2A2A] bg-[#141414] px-2 py-1 text-xs text-[#38BDF8] transition-colors hover:border-[#38BDF8]/40"
                        >
                          <a href={ev.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 hover:underline">
                            <Paperclip size={11} className="flex-shrink-0" />
                            <span className="truncate">{ev.caption || 'Evidencia'}</span>
                          </a>
                          {canEdit && (
                            <button
                              onClick={() => deleteEvidence.mutate(ev.id)}
                              className="text-[#555] transition-opacity hover:text-red-400 sm:opacity-0 sm:group-hover/ev:opacity-100"
                              title="Eliminar evidencia"
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </span>
                      ))}
                      {canEdit && (
                        <button
                          onClick={() => setEvidenceModal({ activityId: act.id, label: act.description })}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#2A2A2A] px-2 py-1 text-xs text-[#666] transition-colors hover:border-[#38BDF8]/40 hover:text-[#38BDF8]"
                        >
                          <Plus size={11} /> Evidencia
                        </button>
                      )}
                    </div>
                  </div>

                  <span className="mt-0.5 flex-shrink-0 font-mono text-sm font-medium text-[#FF6B2B]">{act.hours} h</span>

                  {canEdit && (
                    <div className="flex flex-shrink-0 gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                      <button
                        onClick={() => setActivityModal({
                          weekId: week.id, weekNumber: week.weekNumber,
                          otherHours: round1(week.hours - act.hours), activity: act,
                        })}
                        className="p-1 text-[#555] transition-colors hover:text-white"
                        title="Editar tarea"
                      >
                        <ExternalLink size={13} />
                      </button>
                      <button
                        onClick={() => deleteActivity.mutate(act.id)}
                        className="p-1 text-[#555] transition-colors hover:text-red-400"
                        title="Eliminar tarea"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </WeekAccordion>
    );
  };

  const emptyMonth = monthWeeks.length === 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Horas acumuladas" value={plan.totalHours} accent big />
        <StatCard label="Semanas" value={plan.weeks.length} />
        <StatCard label="Tareas" value={totalTasks} />
        <StatCard label="Vigencia" value={plan.vigencia} mono />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          onClick={downloadExcel}
          disabled={downloading}
          className="flex items-center justify-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3.5 py-2 text-sm font-medium text-green-400 transition-colors hover:bg-green-500/20 disabled:opacity-50"
        >
          {downloading ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
          {downloading ? 'Generando…' : 'Exportar plan (Excel)'}
        </button>
        {canEdit && (
          <button
            onClick={() => setWeekModal({ week: null })}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#FF6B2B] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:ml-auto"
          >
            <CalendarPlus size={14} /> Agregar semana
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</div>
      )}

      {plan.weeks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2A2A2A] bg-[#0D0D0D] py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#2A2A2A] bg-[#141414]">
            <CalendarRange size={22} className="text-[#444]" />
          </div>
          <p className="text-sm text-[#888]">Todavía no hay semanas en este plan.</p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-[#555]">
            Crea la primera semana con su rango de fechas y empieza a registrar las tareas.
          </p>
          {canEdit && (
            <button
              onClick={() => setWeekModal({ week: null })}
              className="mx-auto mt-4 flex items-center gap-2 rounded-lg bg-[#FF6B2B] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              <CalendarPlus size={14} /> Crear primera semana
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] p-3 sm:flex-row sm:items-center sm:justify-between">
            <MonthSelector year={year} month={month} onChange={setPeriod} years={years} />
            <div className="flex items-center gap-4 px-1 text-xs text-[#666]">
              <span><span className="font-semibold text-white">{monthWeeks.length}</span> semana{monthWeeks.length === 1 ? '' : 's'}</span>
              <span><span className="font-semibold text-white">{monthTasks}</span> tarea{monthTasks === 1 ? '' : 's'}</span>
              <span><span className="font-mono font-semibold text-[#FF6B2B]">{monthHours}</span> h</span>
            </div>
          </div>

          <TaskFilters
            value={filters}
            onChange={setFilters}
            year={year}
            month={month}
            placeholder="Buscar tarea por descripción…"
            resultLabel={`${matchCount} tarea${matchCount === 1 ? '' : 's'} encontrada${matchCount === 1 ? '' : 's'} en ${MESES[month - 1].toLowerCase()}`}
          />

          {emptyMonth && !filtering && (
            <div className="rounded-xl border border-dashed border-[#2A2A2A] px-4 py-8 text-center">
              <ClipboardList size={24} className="mx-auto mb-2 text-[#333]" />
              <p className="text-sm text-[#888]">Sin semanas en {MESES[month - 1].toLowerCase()} {year}.</p>
              {fallbackKey && (
                <button
                  onClick={() => goToKey(fallbackKey)}
                  className="mt-2 text-sm font-medium text-[#FF6B2B] transition-opacity hover:opacity-80"
                >
                  Ir al último mes con semanas: {MESES[Number(fallbackKey.slice(5, 7)) - 1]} {fallbackKey.slice(0, 4)} →
                </button>
              )}
            </div>
          )}

          {filtering && visibleMonth.length === 0 && visibleUndated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A2A2A] py-12 text-center">
              <SearchX size={24} className="mx-auto mb-2 text-[#333]" />
              <p className="text-sm text-[#888]">Ninguna tarea coincide con el filtro en este mes.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleMonth.map(renderWeek)}
              {visibleUndated.length > 0 && (
                <>
                  <div className="flex items-center gap-2 pt-2 text-xs font-medium uppercase tracking-wide text-[#555]">
                    <CalendarRange size={12} /> Semanas sin fechas
                  </div>
                  {visibleUndated.map(renderWeek)}
                </>
              )}
            </div>
          )}
        </>
      )}

      {plan.looseEvidences.length > 0 && (
        <div className="rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#666]">
            <ClipboardList size={13} /> Evidencias generales (sin tarea)
          </div>
          <div className="flex flex-wrap gap-2">
            {plan.looseEvidences.map((ev) => (
              <span key={ev.id} className="group/ev inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#2A2A2A] bg-[#141414] px-2.5 py-1 text-xs text-[#38BDF8]">
                <a href={ev.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 hover:underline">
                  <Paperclip size={11} className="flex-shrink-0" /> <span className="truncate">{ev.caption || 'Evidencia'}</span>
                </a>
                {canEdit && (
                  <button
                    onClick={() => deleteEvidence.mutate(ev.id)}
                    className="text-[#555] transition-opacity hover:text-red-400 sm:opacity-0 sm:group-hover/ev:opacity-100"
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {weekModal && (
        <WeekModal planId={plan.id} week={weekModal.week} suggestNum={nextWeekNumber} onClose={() => setWeekModal(null)} />
      )}
      {activityModal && (
        <ActivityModal
          planId={plan.id}
          weekId={activityModal.weekId}
          weekNumber={activityModal.weekNumber}
          activity={activityModal.activity}
          otherHours={activityModal.otherHours}
          canOverride={canOverride}
          onClose={() => setActivityModal(null)}
        />
      )}
      {evidenceModal && (
        <EvidenceModal
          planId={plan.id}
          activityId={evidenceModal.activityId}
          activityLabel={evidenceModal.label}
          onClose={() => setEvidenceModal(null)}
        />
      )}
    </div>
  );
}

function StatCard({
  label, value, accent, big, mono,
}: { label: string; value: string | number; accent?: boolean; big?: boolean; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-[#666]">{label}</div>
      <div className={`mt-1 font-bold ${big ? 'text-2xl' : 'text-xl'} ${accent ? 'text-[#FF6B2B]' : 'text-white'} ${mono ? 'font-mono' : ''}`}>
        {value}
      </div>
    </div>
  );
}
