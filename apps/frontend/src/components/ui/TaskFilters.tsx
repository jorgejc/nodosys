import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { monthBounds } from '@/utils/weeks';

export interface TaskFilterValue {
  search: string;
  from: string;
  to: string;
}

export const EMPTY_FILTERS: TaskFilterValue = { search: '', from: '', to: '' };

interface Props {
  value: TaskFilterValue;
  onChange: (f: TaskFilterValue) => void;
  year: number;
  month: number;
  placeholder?: string;
  resultLabel?: string;
}

const dateCls =
  'min-w-0 flex-1 rounded-lg border border-[#2A2A2A] bg-[#141414] px-2.5 py-2 text-xs text-white outline-none focus:border-[#FF6B2B] sm:w-36 sm:flex-none [color-scheme:dark]';

export function hasFilters(f: TaskFilterValue): boolean {
  return !!(f.search.trim() || f.from || f.to);
}

export default function TaskFilters({
  value, onChange, year, month, placeholder = 'Buscar actividad…', resultLabel,
}: Props) {
  const [text, setText] = useState(value.search);
  const { min, max } = monthBounds(year, month);

  useEffect(() => setText(value.search), [value.search]);

  useEffect(() => {
    if (text === value.search) return;
    const t = setTimeout(() => onChange({ ...value, search: text }), 350);
    return () => clearTimeout(t);
  }, [text]);

  const active = hasFilters(value) || !!text;

  return (
    <div className="rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] p-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#555]" />
          <input
            type="search"
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-[#2A2A2A] bg-[#141414] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#444] outline-none focus:border-[#FF6B2B]"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={value.from}
            min={min}
            max={value.to || max}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            title="Desde"
            aria-label="Desde"
            className={dateCls}
          />
          <span className="text-xs text-[#555]">a</span>
          <input
            type="date"
            value={value.to}
            min={value.from || min}
            max={max}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            title="Hasta"
            aria-label="Hasta"
            className={dateCls}
          />
          {active && (
            <button
              type="button"
              onClick={() => { setText(''); onChange(EMPTY_FILTERS); }}
              title="Limpiar filtros"
              className="flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-[#2A2A2A] px-3 py-2 text-xs text-[#888] transition-colors hover:border-[#FF6B2B]/40 hover:text-[#FF6B2B]"
            >
              <X size={12} /> <span className="hidden sm:inline">Limpiar</span>
            </button>
          )}
        </div>
      </div>
      {active && resultLabel && (
        <p className="mt-2 px-1 text-xs text-[#666]">{resultLabel}</p>
      )}
    </div>
  );
}
