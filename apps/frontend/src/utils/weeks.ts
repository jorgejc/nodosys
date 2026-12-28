export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function monthBounds(year: number, month: number): { min: string; max: string } {
  const last = new Date(year, month, 0).getDate();
  return { min: `${year}-${pad(month)}-01`, max: `${year}-${pad(month)}-${pad(last)}` };
}

export function monthKey(year: number, month: number): string {
  return `${year}-${pad(month)}`;
}

export function isoMonthKey(iso: string): string {
  return iso.slice(0, 7);
}

export interface WeekSlot {
  key: string;
  start: string;
  end: string;
}

export function weeksOfMonth(year: number, month: number): WeekSlot[] {
  const { min, max } = monthBounds(year, month);
  const first = parseISO(min);
  const offset = (first.getDay() + 6) % 7;
  const cursor = new Date(first);
  cursor.setDate(first.getDate() - offset);
  const slots: WeekSlot[] = [];
  while (toISO(cursor) <= max) {
    const weekStart = toISO(cursor);
    const sunday = new Date(cursor);
    sunday.setDate(cursor.getDate() + 6);
    const weekEnd = toISO(sunday);
    slots.push({
      key: weekStart,
      start: weekStart < min ? min : weekStart,
      end: weekEnd > max ? max : weekEnd,
    });
    cursor.setDate(cursor.getDate() + 7);
  }
  return slots;
}

export function fmtShort(iso: string): string {
  return parseISO(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

export function fmtRange(start: string | null, end: string | null): string {
  if (start && end) return start === end ? fmtShort(start) : `${fmtShort(start)} – ${fmtShort(end)}`;
  if (start || end) return fmtShort((start || end)!);
  return 'Sin fechas';
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
