import type { ReactNode } from 'react';
import { ChevronDown, CalendarRange } from 'lucide-react';

interface Props {
  badge: ReactNode;
  title: string;
  range: string;
  count: number;
  countLabel: [string, string];
  hours: ReactNode;
  open: boolean;
  onToggle: () => void;
  highlight?: boolean;
  isCurrent?: boolean;
  headerExtra?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export default function WeekAccordion({
  badge, title, range, count, countLabel, hours, open, onToggle,
  highlight, isCurrent, headerExtra, actions, children,
}: Props) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-[#0D0D0D] transition-colors ${
        highlight
          ? 'border-amber-500/40'
          : open ? 'border-[#2A2A2A]' : 'border-[#1E1E1E] hover:border-[#2A2A2A]'
      }`}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 text-left sm:px-5"
        >
          <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-bold ${
            isCurrent
              ? 'border-[#FF6B2B] bg-[#FF6B2B] text-white'
              : 'border-[#FF6B2B]/20 bg-[#FF6B2B]/10 text-[#FF6B2B]'
          }`}>
            {badge}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-white">{title}</span>
              {isCurrent && (
                <span className="flex-shrink-0 rounded-full bg-[#FF6B2B]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#FF6B2B]">
                  Esta semana
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#666]">
              <CalendarRange size={11} className="flex-shrink-0" />
              <span className="truncate">{range}</span>
            </div>
          </div>
          <div className="flex-shrink-0 text-right">
            <div className="font-mono text-sm font-semibold">{hours}</div>
            <div className="text-[11px] text-[#555]">
              {count} {count === 1 ? countLabel[0] : countLabel[1]}
            </div>
          </div>
          <ChevronDown
            size={16}
            className={`flex-shrink-0 text-[#555] transition-transform duration-200 ${open ? 'rotate-180 text-[#FF6B2B]' : ''}`}
          />
        </button>
      </div>

      {headerExtra && <div className="px-4 pb-3 sm:px-5">{headerExtra}</div>}

      <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          {actions && (
            <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[#1E1E1E] px-4 py-2 sm:px-5">
              {actions}
            </div>
          )}
          <div className="border-t border-[#1E1E1E]">{children}</div>
        </div>
      </div>
    </section>
  );
}
