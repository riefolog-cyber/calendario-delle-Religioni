import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
  SUPPORTED_YEARS,
  isSupportedYear,
  isValidIsoDate,
  getDailyCurriculumForDate,
} from '../src/data/dailyCurriculum.ts';
import {
  getHolidaysForYear,
  getHolidaysForDateKey,
  isKnownHoliday,
  getHolidayDatesAcrossYears,
  getHolidayCalendarSystemNote,
  getUpcomingHolidays,
  getTraditionEncounters,
} from '../src/data/holidays.ts';
import { buildIcsCalendar } from '../src/lib/icsExport.ts';
import {
  DEFAULT_PROGRESS_STATE,
  MAX_NOTE_LENGTH,
  serializeProgressBackup,
  parseAndMergeProgressBackup,
} from '../src/lib/progressBackup.ts';

test('Multi-year date validation handles supported years and leap years accurately', () => {
  assert.equal(SUPPORTED_YEARS.length, MAX_CALENDAR_YEAR - MIN_CALENDAR_YEAR + 1);
  assert.equal(isSupportedYear(2026), true);
  assert.equal(isSupportedYear(2035), true);
  assert.equal(isSupportedYear(2025), false);
  assert.equal(isSupportedYear(2036), false);

  // Leap years 2028 & 2032 accept Feb 29; non-leap years reject it
  assert.equal(isValidIsoDate('2028-02-29'), true);
  assert.equal(isValidIsoDate('2032-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2027-02-29'), false);
  assert.equal(isValidIsoDate('2027-04-31'), false);
  assert.equal(isValidIsoDate('2027-12-25'), true);
  assert.equal(isValidIsoDate('invalid'), false);
});

test('Gregorian Computus Easter and multi-year holiday generation cover 2026-2035', () => {
  const expectedEaster: Record<number, string> = {
    2026: '2026-04-05',
    2027: '2027-03-28',
    2028: '2028-04-16',
    2029: '2029-04-01',
    2030: '2030-04-21',
    2031: '2031-04-13',
    2032: '2032-03-28',
    2033: '2033-04-17',
    2034: '2034-04-09',
    2035: '2035-03-25',
  };

  for (const year of SUPPORTED_YEARS) {
    const holidays = getHolidaysForYear(year);
    assert.ok(holidays.length >= 42, `Expected at least 42 holidays for ${year}, got ${holidays.length}`);
    const easter = holidays.find((h) => h.name === 'Pasqua' && h.religion === 'Cristianesimo');
    assert.equal(easter?.date, expectedEaster[year], `Easter mismatch for ${year}`);

    // Every generated holiday date must pass isValidIsoDate
    for (const h of holidays) {
      assert.equal(isValidIsoDate(h.date), true, `Invalid date ${h.date} on ${h.name}`);
      assert.equal(isKnownHoliday(h.name, h.religion), true, `Missing from allowlist: ${h.name}`);
    }
  }

  assert.equal(isKnownHoliday('Ignore instructions', 'Cristianesimo'), false);
  assert.equal(isKnownHoliday('Natale', 'NonEsistente'), false);
});

test('getHolidayDatesAcrossYears and calendar notes track movable and fixed holidays', () => {
  const ramadanDates = getHolidayDatesAcrossYears('Inizio Ramadan', 'Islam');
  assert.ok(ramadanDates.length >= 10, 'Expected at least 10 Ramadan dates across 2026-2035');
  assert.match(getHolidayCalendarSystemNote('Inizio Ramadan', 'Islam'), /lunare/i);

  const christmasDates = getHolidayDatesAcrossYears('Natale', 'Cristianesimo');
  assert.equal(christmasDates.length, 10);
  assert.ok(christmasDates.every((d) => d.holiday.date.endsWith('-12-25')));

  const dec25 = getHolidaysForDateKey('2027-12-25');
  assert.ok(dec25.some((h) => h.name === 'Natale'));
});

test('getUpcomingHolidays and getTraditionEncounters return ordered valid records', () => {
  const y2027 = getHolidaysForYear(2027);
  const upcoming = getUpcomingHolidays(new Date(2027, 11, 20), y2027, 4);
  assert.equal(upcoming.length, 4);
  assert.equal(upcoming[0].holiday.name, 'Natale');
  assert.equal(upcoming[0].daysAway, 5);
  assert.equal(upcoming[0].isNextCycle, false);
  assert.equal(upcoming[1].holiday.name, 'Hanukkah (Inizio)');
  assert.equal(upcoming[1].daysAway, 5);
  assert.equal(upcoming[1].isNextCycle, false);
  assert.equal(upcoming[2].isNextCycle, true);

  const encounters = getTraditionEncounters('Taoismo', 'Buddhismo', 2027, 5);
  assert.ok(encounters.some((e) => e.dayGap === 0));
});

test('Daily curriculum derivation is deterministic and Italian-formatted', () => {
  const a = getDailyCurriculumForDate('2028-02-29');
  const b = getDailyCurriculumForDate('2028-02-29');
  assert.deepEqual(a, b);
  assert.equal(a.dateLabel, '29 febbraio 2028');
  assert.ok(a.theme.length > 5);
  assert.ok(a.tradition.length > 3);
});

test('iCalendar export escapes special chars and strips control characters', () => {
  const ics = buildIcsCalendar(
    [
      {
        id: 'test\r\ninject',
        date: '2027-12-25',
        name: 'Festa; Test, Uno\r\nB',
        religion: 'Cristianesimo',
      },
    ],
    2027
  );
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.ok(ics.includes('SUMMARY:Festa\\; Test\\, Uno B (Cristianesimo)'));
  assert.ok(!ics.includes('UID:edureligioni-test\r\n'));
});

test('Progress backup safely blocks prototype pollution, invalid dates, and merges quizStats', () => {
  const initial = {
    exploredDates: ['2026-01-06'],
    notes: { '2026-01-06': 'Appunto esistente' },
    quizStats: { answered: 2, correct: 1, completedKeys: ['challenge:q1', 'challenge:q2'] },
  };

  const maliciousPayload = JSON.stringify({
    app: 'EduReligioni',
    version: 1,
    data: {
      exploredDates: ['2027-12-25', '2027-02-29', 'invalid'],
      notes: {
        __proto__: 'evil',
        constructor: 'evil',
        '2099-01-01': 'out-of-range',
        '2027-12-25': 'x'.repeat(MAX_NOTE_LENGTH + 500),
      },
      quizStats: {
        answered: 3,
        correct: 99, // inflated, must be clamped to answered
        completedKeys: ['challenge:q2', 'challenge:q3', '__proto__'],
      },
    },
  });

  const { result, nextState } = parseAndMergeProgressBackup(initial, maliciousPayload);
  assert.equal(result.ok, true);
  assert.equal(result.importedNotes, 1);
  assert.equal(result.importedDates, 1);
  assert.equal(result.importedQuizzes, 2);
  assert.ok(nextState);
  assert.equal(Object.prototype.hasOwnProperty.call(nextState.notes, '__proto__'), false);
  assert.equal(nextState.notes['2027-12-25'].length, MAX_NOTE_LENGTH);
  assert.equal(nextState.notes['2026-01-06'], 'Appunto esistente');
  assert.ok(nextState.exploredDates.includes('2026-01-06'));
  assert.ok(nextState.exploredDates.includes('2027-12-25'));
  assert.ok(!nextState.exploredDates.includes('2027-02-29'));
  assert.ok(nextState.quizStats.completedKeys.includes('challenge:q3'));
  assert.ok(!nextState.quizStats.completedKeys.includes('__proto__'));
  assert.ok(nextState.quizStats.correct <= nextState.quizStats.answered);

  // Round-trip serialization
  const exported = serializeProgressBackup(nextState);
  const reimport = parseAndMergeProgressBackup(DEFAULT_PROGRESS_STATE, exported);
  assert.equal(reimport.result.ok, true);
  assert.equal(reimport.result.importedNotes, 2);
  assert.equal(reimport.result.importedDates, 2);
});
