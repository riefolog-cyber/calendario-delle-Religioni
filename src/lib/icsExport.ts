import { addDays, format, parseISO } from 'date-fns';
import { Holiday } from '../data/holidays';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildIcsCalendar(holidays: Holiday[], year: number): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date));

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EduReligioni//Almanacco Interreligioso//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:EduReligioni ${year}`,
    'X-WR-CALDESC:Calendario interreligioso didattico delle principali festività.',
  ];

  for (const holiday of sorted) {
    const startDate = parseISO(holiday.date);
    const endDate = addDays(startDate, 1);
    const dtStart = format(startDate, 'yyyyMMdd');
    const dtEnd = format(endDate, 'yyyyMMdd');

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:edureligioni-${holiday.id}-${year}@edureligioni.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(`${holiday.name} (${holiday.religion})`)}`);
    lines.push(
      `DESCRIPTION:${escapeIcsText(
        `Ricorrenza della tradizione ${holiday.religion} · EduReligioni ${year}.`
      )}`
    );
    lines.push(`CATEGORIES:${escapeIcsText(holiday.religion)}`);
    lines.push('TRANSP:TRANSPARENT');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadHolidaysIcs(holidays: Holiday[], year: number): void {
  if (holidays.length === 0) return;
  const content = buildIcsCalendar(holidays, year);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `edureligioni-${year}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
