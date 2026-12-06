import { groupAttendance, minutesUntil, needsAttention, phaseIndex } from '../organizer/attendanceView';
import type { AttendanceRow } from '../api';

const row = (over: Partial<AttendanceRow>): AttendanceRow =>
  ({
    attendanceId: null,
    personId: over.personName ?? 'x',
    personName: 'x',
    intervals: [],
    checkedIn: false,
    belowThreshold: false,
    release: null,
    noteReview: null,
    status: 'anwesend',
    ...over,
  }) as unknown as AttendanceRow;

const lea = row({ personName: 'Lea Wagner', status: 'nicht_eingecheckt' });
const mehmet = row({ personName: 'Mehmet Aydın', status: 'nicht_eingecheckt' });
const anna = row({ personName: 'Anna Schulz', status: 'anwesend', checkedIn: true });
const kai = row({ personName: 'Kai Neumann', status: 'vermerk_pruefen', noteReview: 'offen', attendanceId: 'k' });
const rows = [anna, lea, kai, mehmet];

describe('Anwesenheitsliste der Trainer-Ansicht', () => {
  it('offene Fälle: nicht eingecheckt (nur vor dem Ende) und offene Vermerke', () => {
    expect(needsAttention(lea, false)).toBe(true);
    expect(needsAttention(lea, true)).toBe(false);
    expect(needsAttention(kai, true)).toBe(true);
    expect(needsAttention(anna, false)).toBe(false);
  });

  it('offene Fälle zuerst, Reihenfolge des Servers bleibt erhalten', () => {
    const g = groupAttendance(rows, { query: '', filter: 'alle', ended: false });
    expect(g.attention.map((r) => r.personName)).toEqual(['Lea Wagner', 'Kai Neumann', 'Mehmet Aydın']);
    expect(g.rest.map((r) => r.personName)).toEqual(['Anna Schulz']);
    expect(g.attentionTotal).toBe(3);
    expect(g.total).toBe(4);
  });

  it('Filter „offen“ blendet die übrigen aus', () => {
    const g = groupAttendance(rows, { query: '', filter: 'offen', ended: false });
    expect(g.rest).toEqual([]);
    expect(g.attention).toHaveLength(3);
  });

  it('Suche ohne Groß-/Kleinschreibung und Akzente, Zähler bleibt ungefiltert', () => {
    const g = groupAttendance(rows, { query: 'aydin', filter: 'alle', ended: false });
    expect(g.attention.map((r) => r.personName)).toEqual(['Mehmet Aydın']);
    expect(g.rest).toEqual([]);
    expect(g.attentionTotal).toBe(3);
    expect(groupAttendance(rows, { query: 'SCHULZ', filter: 'alle', ended: false }).rest).toEqual([anna]);
  });

  it('Phasen und Minuten bis zum Beginn', () => {
    expect(phaseIndex('geplant')).toBe(0);
    expect(phaseIndex('laeuft')).toBe(1);
    expect(phaseIndex('beendet')).toBe(2);
    const now = Date.parse('2026-12-07T08:48:00Z');
    expect(minutesUntil('2026-12-07T09:00:00Z', now)).toBe(12);
    expect(minutesUntil('2026-12-07T08:40:00Z', now)).toBe(-8);
    expect(Object.is(minutesUntil('2026-12-07T08:48:10Z', now), 0)).toBe(true);
  });
});
