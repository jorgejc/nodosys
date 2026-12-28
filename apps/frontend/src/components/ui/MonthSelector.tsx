import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { MESES } from '@/utils/weeks';

interface Props {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
  years?: number[];
}

const selectCls =
  'appearance-none rounded-md bg-transparent px-2 py-1.5 text-sm font-medium text-white outline-none cursor-pointer hover:bg-[#1A1A1A] focus:bg-[#1A1A1A]';

export default function MonthSelector({ year, month, onChange, years }: Props) {
  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;

  const yearOptions = Array.from(
    new Set([...(years ?? []), year, now.getFullYear()]),
  ).sort((a, b) => b - a);
  if (!years?.length) {
    for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 1; y++) {
      if (!yearOptions.includes(y)) yearOptions.push(y);
    }
    yearOptions.sort((a, b) => b - a);
  }

  const shift = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    onChange(d.getFullYear(), d.getMonth() + 1);
  };

  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <div className="flex flex-1 items-center justify-between gap-1 rounded-lg border border-[#2A2A2A] bg-[#141414] p-1 sm:flex-none">
        <button type="button" onClick={() => shift(-1)} title="Mes anterior"
          className="rounded-md p-2 text-[#666] transition-colors hover:bg-[#1A1A1A] hover:text-white">
          <ChevronLeft size={16} />
        </button>
        <div className="flex items-center">
          <CalendarDays size={14} className="mr-1 hidden text-[#FF6B2B] sm:block" />
          <select
            value={month}
            onChange={(e) => onChange(year, Number(e.target.value))}
            className={selectCls}
            aria-label="Mes"
          >
            {MESES.map((m, i) => (
              <option key={m} value={i + 1} className="bg-[#141414]">{m}</option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => onChange(Number(e.target.value), month)}
            className={`${selectCls} font-mono`}
            aria-label="Año"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y} className="bg-[#141414]">{y}</option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => shift(1)} title="Mes siguiente"
          className="rounded-md p-2 text-[#666] transition-colors hover:bg-[#1A1A1A] hover:text-white">
          <ChevronRight size={16} />
        </button>
      </div>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(now.getFullYear(), now.getMonth() + 1)}
          className="rounded-lg border border-[#2A2A2A] px-3 py-2.5 text-xs font-medium text-[#888] transition-colors hover:border-[#FF6B2B]/40 hover:text-[#FF6B2B]"
        >
          Hoy
        </button>
      )}
    </div>
  );
}
