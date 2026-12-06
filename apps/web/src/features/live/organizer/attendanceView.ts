/**
 * Anwesenheitsliste für die Trainer-Ansicht: Suche, Filter „nur offen“ und offene Fälle zuerst
 * (getestet in __tests__/attendanceView.test.ts).
 */
import type { AttendanceRow, RunStatus } from '../api';
import { needsRelease } from './model';

export type AttendanceFilter = 'alle' | 'offen';

/** Braucht die Zeile jetzt eine Handlung des Trainers? */
export function needsAttention(r: AttendanceRow, ended: boolean): boolean {
  if (!ended && r.status === 'nicht_eingecheckt') return true;
  if (r.noteReview === 'offen') return true;
  return needsRelease(r);
}

// „ı“ (türkisch, ohne Punkt) zerfällt nicht per NFD – sonst findet „Aydin“ nicht „Aydın“
const norm = (s: string) =>
  s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/ı/g, 'i').replace(/ß/g, 'ss');

export interface AttendanceGroups {
  /** Offene Fälle in Server-Reihenfolge */
  attention: AttendanceRow[];
  /** Alle übrigen (leer bei Filter „offen“) */
  rest: AttendanceRow[];
  /** Offene Fälle ohne Suche – für den Zähler am Filter */
  attentionTotal: number;
  total: number;
}

export function groupAttendance(
  rows: AttendanceRow[],
  opts: { query: string; filter: AttendanceFilter; ended: boolean },
): AttendanceGroups {
  const q = norm(opts.query.trim());
  const hit = q ? rows.filter((r) => norm(r.personName).includes(q)) : rows;
  const attention = hit.filter((r) => needsAttention(r, opts.ended));
  const rest = opts.filter === 'offen' ? [] : hit.filter((r) => !needsAttention(r, opts.ended));
  return {
    attention,
    rest,
    attentionTotal: rows.filter((r) => needsAttention(r, opts.ended)).length,
    total: rows.length,
  };
}

/** Phase der Trainer-Ansicht: 0 Vorbereitung · 1 läuft · 2 Abschluss. */
export const phaseIndex = (status: RunStatus): 0 | 1 | 2 => (status === 'geplant' ? 0 : status === 'laeuft' ? 1 : 2);

/** Minuten bis/seit einem Zeitpunkt (gerundet, nie -0). */
export function minutesUntil(iso: string, nowMs: number): number {
  const m = Math.round((new Date(iso).getTime() - nowMs) / 60_000);
  return m === 0 ? 0 : m;
}
