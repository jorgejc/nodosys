import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Save, Plus, Trash2, Edit2, Users } from 'lucide-react';
import { processesService, type ParticipantPayload } from '@/services/processes.service';
import { useAuth } from '@/hooks/useAuth';
import ParticipantFormModal from '@/components/procesos/ParticipantFormModal';
import ParticipantsManager from '@/components/procesos/ParticipantsManager';
import { workPlanService } from '@/services/workplan.service';
import { catalogsService } from '@/services/catalogs.service';

const SESSION_TEMPLATE_LABELS = {
  tres_momentos:     'Tres momentos (Explorar · Crear · Consolidar)',
  descripcion_libre: 'Descripción libre',
  investigacion:     'Investigación',
} as const;

const schema = z.object({
  name:            z.string().min(2, 'Mínimo 2 caracteres').max(300),
  description:     z.string().optional(),
  type:            z.enum(['curso', 'club', 'taller', 'proceso']),
  status:          z.enum(['activo', 'finalizado']).optional(),
  workPlanTaskId:  z.string().uuid('UUID inválido').optional().or(z.literal('')),
  strategyId:      z.string().uuid('UUID inválido').optional().or(z.literal('')),
  missionAxisId:   z.string().uuid('UUID inválido').optional().or(z.literal('')),
  sessionTemplate: z.enum(['tres_momentos', 'descripcion_libre', 'investigacion']).optional(),
});

type FormData = z.infer<typeof schema>;

export default function ProcesoFormPage() {
  const navigate   = useNavigate();
  const { id }     = useParams<{ id: string }>();
  const qc         = useQueryClient();
  const isEdit     = !!id;
  const { user, isAdmin } = useAuth();
  const [pending, setPending] = useState<ParticipantPayload[]>([]);
  const [pendingModal, setPendingModal] = useState<{ index: number | null } | null>(null);

  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'proceso', sessionTemplate: 'tres_momentos' },
  });

  const existing = useQuery({
    queryKey: ['process', id],
    queryFn:  () => processesService.getById(id!),
    enabled:  isEdit,
  });

  useEffect(() => {
    if (existing.data) {
      reset({
        name:            existing.data.name,
        description:     existing.data.description ?? '',
        type:            existing.data.type,
        status:          existing.data.status,
        workPlanTaskId:  existing.data.workPlanTaskId ?? '',
        strategyId:      existing.data.strategyId ?? '',
        missionAxisId:   existing.data.missionAxisId ?? '',
        sessionTemplate: existing.data.sessionTemplate ?? 'tres_momentos',
      });
    }
  }, [existing.data, reset]);

  const tasksQ = useQuery({
    queryKey: ['workplan-my-tasks'],
    queryFn:  workPlanService.getMyTasks,
  });

  const strategiesQ = useQuery({
    queryKey: ['strategies'],
    queryFn:  catalogsService.getStrategies,
  });

  const axesQ = useQuery({
    queryKey: ['mission-axes'],
    queryFn:  catalogsService.getMissionAxes,
  });

  const tasks: { id: string; label: string }[] = tasksQ.data ?? [];

  // Flatten axes tree to a single options list with indentation for children
  const axisOptions: { id: string; label: string }[] = [];
  for (const axis of axesQ.data ?? []) {
    axisOptions.push({ id: axis.id, label: axis.name });
    for (const child of axis.children ?? []) {
      axisOptions.push({ id: child.id, label: `  ↳ ${child.name}` });
    }
  }

  const createM = useMutation({
    mutationFn: (data: FormData) =>
      processesService.create({
        name:            data.name,
        description:     data.description || undefined,
        type:            data.type,
        workPlanTaskId:  data.workPlanTaskId || undefined,
        strategyId:      data.strategyId || undefined,
        missionAxisId:   data.missionAxisId || undefined,
        sessionTemplate: data.sessionTemplate,
        participants:    pending.length ? pending : undefined,
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['processes'] });
      navigate(`/procesos/${created.id}`);
    },
  });

  const updateM = useMutation({
    mutationFn: (data: FormData) =>
      processesService.update(id!, {
        name:            data.name,
        description:     data.description || undefined,
        type:            data.type,
        status:          data.status,
        workPlanTaskId:  data.workPlanTaskId || undefined,
        strategyId:      data.strategyId || undefined,
        missionAxisId:   data.missionAxisId || undefined,
        sessionTemplate: data.sessionTemplate,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['processes'] });
      qc.invalidateQueries({ queryKey: ['process', id] });
      navigate(`/procesos/${id}`);
    },
  });

  const onSubmit = (data: FormData) => {
    if (isEdit) updateM.mutate(data);
    else        createM.mutate(data);
  };

  const error = createM.error ?? updateM.error;
  const busy  = isSubmitting || createM.isPending || updateM.isPending;

  if (isEdit && existing.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-[#FF6B2B]" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(isEdit ? `/procesos/${id}` : '/procesos')}
          className="p-2 text-[#555] hover:text-white transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-white font-bold text-lg">
            {isEdit ? 'Editar proceso' : 'Nuevo proceso'}
          </h1>
          <p className="text-[#555] text-xs mt-0.5">
            {isEdit ? 'Modifica los datos del proceso' : 'Crea un curso, club, taller o proceso formativo'}
          </p>
        </div>
      </div>

      {/* Formulario */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="bg-[#111] border border-[#2A2A2A] rounded-xl p-6 space-y-5">

          {/* Nombre */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Nombre <span className="text-red-400">*</span>
            </label>
            <input
              {...register('name')}
              placeholder="Ej: Club de Robótica Educativa"
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm placeholder-[#444] focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
            />
            {errors.name && (
              <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Descripción
            </label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="Descripción breve del proceso o iniciativa formativa"
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm placeholder-[#444] focus:outline-none focus:border-[#FF6B2B]/50 transition-colors resize-none"
            />
          </div>

          {/* Tipo + Estado */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
                Tipo <span className="text-red-400">*</span>
              </label>
              <select
                {...register('type')}
                className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
              >
                <option value="proceso">Proceso</option>
                <option value="curso">Curso</option>
                <option value="club">Club</option>
                <option value="taller">Taller</option>
              </select>
            </div>

            {isEdit && (
              <div>
                <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
                  Estado
                </label>
                <select
                  {...register('status')}
                  className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
                >
                  <option value="activo">Activo</option>
                  <option value="finalizado">Finalizado</option>
                </select>
              </div>
            )}
          </div>

          {/* Plantilla de sesión */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Plantilla de sesión <span className="text-red-400">*</span>
            </label>
            <select
              {...register('sessionTemplate')}
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
            >
              {Object.entries(SESSION_TEMPLATE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
            <p className="text-[#444] text-xs mt-1">
              Define qué campos aparecerán al registrar cada sesión
            </p>
          </div>

          {/* Estrategia */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Estrategia
              <span className="text-[#444] normal-case ml-1">(opcional)</span>
            </label>
            <select
              {...register('strategyId')}
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
            >
              <option value="">Sin estrategia</option>
              {(strategiesQ.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {/* Eje misional */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Eje misional
              <span className="text-[#444] normal-case ml-1">(opcional)</span>
            </label>
            <select
              {...register('missionAxisId')}
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
            >
              <option value="">Sin eje misional</option>
              {axisOptions.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>

          {/* Tarea del plan de trabajo */}
          <div>
            <label className="block text-xs text-[#888] mb-1.5 font-medium uppercase tracking-wide">
              Vincular a tarea del plan de trabajo
              <span className="text-[#444] normal-case ml-1">(opcional)</span>
            </label>
            <select
              {...register('workPlanTaskId')}
              className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#FF6B2B]/50 transition-colors"
            >
              <option value="">Sin vincular</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            {errors.workPlanTaskId && (
              <p className="text-red-400 text-xs mt-1">{errors.workPlanTaskId.message}</p>
            )}
          </div>
        </div>

        {!isEdit && (
          <div className="bg-[#111] border border-[#2A2A2A] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1E1E1E] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={15} className="text-[#FF6B2B]" />
                <span className="text-sm font-semibold text-white">Participantes</span>
                <span className="text-xs text-[#555] bg-[#1A1A1A] px-2 py-0.5 rounded-full">{pending.length}</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingModal({ index: null })}
                className="flex items-center gap-1.5 text-xs bg-[#FF6B2B]/10 border border-[#FF6B2B]/30 text-[#FF6B2B] hover:bg-[#FF6B2B]/20 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Plus size={12} /> Agregar
              </button>
            </div>
            {pending.length === 0 ? (
              <p className="py-6 text-center text-[#555] text-xs">
                Puedes agregar los participantes ahora o más adelante desde el proceso o desde cualquier sesión.
              </p>
            ) : (
              <div className="divide-y divide-[#1A1A1A]">
                {pending.map((p, i) => (
                  <div key={`${p.documentNumber}-${i}`} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{p.firstNames} {p.lastNames}</p>
                      <p className="text-xs text-[#666]">
                        {p.documentType} {p.documentNumber}
                        {p.phone ? ` · ${p.phone}` : ''}
                        {p.email ? ` · ${p.email}` : ''}
                      </p>
                    </div>
                    <button type="button" onClick={() => setPendingModal({ index: i })} className="text-[#555] hover:text-white">
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPending((list) => list.filter((_, k) => k !== i))}
                      className="text-[#444] hover:text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-red-400 text-sm">
            {(error as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Error al guardar el proceso'}
          </div>
        )}

        {/* Botones */}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-2 bg-[#FF6B2B] hover:bg-[#e55a1f] disabled:opacity-50 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {isEdit ? 'Guardar cambios' : 'Crear proceso'}
          </button>
          <button
            type="button"
            onClick={() => navigate(isEdit ? `/procesos/${id}` : '/procesos')}
            className="text-[#555] hover:text-white text-sm transition-colors px-3 py-2.5"
          >
            Cancelar
          </button>
        </div>
      </form>

      {isEdit && existing.data && (
        <ParticipantsManager
          processId={id!}
          processName={existing.data.name}
          canEdit={isAdmin || existing.data.createdBy === user?.id}
        />
      )}

      {pendingModal && (
        <ParticipantFormModal
          title={pendingModal.index === null ? 'Agregar participante' : 'Editar participante'}
          initial={pendingModal.index === null ? null : pending[pendingModal.index]}
          submitLabel={pendingModal.index === null ? 'Agregar' : 'Guardar'}
          onSubmit={(data) => {
            const key = data.documentNumber.replace(/\s+/g, '').toLowerCase();
            const dup = pending.some((p, k) =>
              k !== pendingModal.index && p.documentNumber.replace(/\s+/g, '').toLowerCase() === key);
            if (dup) throw new Error('Ese documento ya está en la lista');
            setPending((list) =>
              pendingModal.index === null
                ? [...list, data]
                : list.map((p, k) => (k === pendingModal.index ? data : p)));
          }}
          onClose={() => setPendingModal(null)}
        />
      )}
    </div>
  );
}
