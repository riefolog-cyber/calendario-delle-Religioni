import { addDays, format, parseISO } from 'date-fns';
import { Holiday } from '../data/holidays.ts';
import { downloadTextFile } from './download.ts';

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

function escapeIcsText(value: string): string {
  return stripControlChars(value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function sanitizeIcsUid(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '-');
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
    lines.push(`UID:edureligioni-${sanitizeIcsUid(holiday.id)}-${year}@edureligioni.local`);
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

export function downloadHolidaysIcs(holidays: Holiday[], year: number, suffix?: string): void {
  if (holidays.length === 0) return;
  const content = buildIcsCalendar(holidays, year);
  const safeSuffix = suffix ? `-${suffix.replace(/[^a-z0-9-]/gi, '')}` : '';
  downloadTextFile(
    `edureligioni-${year}${safeSuffix}.ics`,
    content,
    'text/calendar;charset=utf-8'
  );
}
