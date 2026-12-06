/**
 * Schritt-Logik des Assistenten „Schulung anlegen“ (Screen 2) – reine Funktionen.
 * Schritte: 1 Grunddaten · 2 Dokument · 3 Regeln & Quiz · 4 Zielgruppe · 5 Prüfen & einladen.
 */
import type { ChangeKind, OrgUnit, Person, Training, TrainingVersion, TrainingVersionSummary } from './api';
import { adm } from '@/i18n/admin';

export type WizardStep = 1 | 2 | 3 | 4 | 5;
export const WIZARD_STEPS: WizardStep[] = [1, 2, 3, 4, 5];

export interface WizardState {
  training: Pick<Training, 'id' | 'quizRequired'> | null;
  /** Neueste Version (Entwurf oder veröffentlicht) */
  version: Pick<TrainingVersion, 'status' | 'versionNo' | 'publishedAt'> | null;
  /** Hat die Schulung bereits eine veröffentlichte Version? */
  hasPublished: boolean;
  activeQuestions: number;
  changeKind: ChangeKind | null;
  selectedPersons: number;
  selectedOrgUnits: number;
}

/** Was fehlt noch bis zum Einladen – je Eintrag der Schritt, in dem es sich erledigen lässt. */
export interface OpenItem {
  text: string;
  step: WizardStep;
}

/** Alle offenen Punkte in Reihenfolge der Schritte (für „Noch offen“ in der Leiste). */
export function openItems(s: WizardState): OpenItem[] {
  const g = adm.wizard.guards;
  if (!s.training) return [{ text: g.saveBasics, step: 1 }];
  const out: OpenItem[] = [];
  const v = s.version;
  if (!v) out.push({ text: g.uploadPdf, step: 2 });
  else if (v.status === 'hochgeladen' || v.status === 'analyse') out.push({ text: g.analysisRunning, step: 2 });
  else if (v.status === 'fehler' && !s.hasPublished) out.push({ text: g.analysisFailed, step: 2 });
  if (v && !v.publishedAt && v.versionNo >= 2 && !s.changeKind) out.push({ text: g.changeKind, step: 2 });
  if (s.training.quizRequired && s.activeQuestions < 1) out.push({ text: g.questions, step: 3 });
  if (s.selectedPersons + s.selectedOrgUnits === 0) out.push({ text: g.audience, step: 4 });
  return out;
}

/** Warum der Schritt (noch) nicht erreichbar ist, und wo es sich beheben lässt – sonst null. */
export function blockerInfo(step: WizardStep, s: WizardState): OpenItem | null {
  if (step === 1) return null;
  // Schritt 2/3 brauchen nur gespeicherte Grunddaten, Zielgruppe zusätzlich ein Dokument (+ Quiz/Änderungsart),
  // Einladen zusätzlich eine Zielgruppe
  const needed = (i: OpenItem) => i.step === 1 || (step >= 4 && i.step < 4) || (step >= 5 && i.step === 4);
  return openItems(s).find(needed) ?? null;
}

/** Liefert den deutschen Grund, warum der Schritt (noch) nicht erreichbar ist, sonst null. */
export function stepBlocker(step: WizardStep, s: WizardState): string | null {
  return blockerInfo(step, s)?.text ?? null;
}

/** Höchster Schritt, der erreichbar ist. */
export function maxReachableStep(s: WizardState): WizardStep {
  let max: WizardStep = 1;
  for (const step of WIZARD_STEPS) {
    if (stepBlocker(step, s) === null) max = step;
    else break;
  }
  return max;
}

export function parseStep(raw: string | null): WizardStep {
  const n = Number(raw);
  return n === 2 || n === 3 || n === 4 || n === 5 ? n : 1;
}

/** Neueste Version, an der gearbeitet wird. */
export function latestVersion(versions: TrainingVersionSummary[]): TrainingVersionSummary | null {
  // Sprachfassungen (E-39) teilen die Versionsnummer – maßgeblich ist die deutsche Linie
  return [...versions].filter((v) => (v.sprache ?? 'de') === 'de').sort((a, b) => b.version_no - a.version_no)[0] ?? null;
}

/** Muss beim Einladen noch veröffentlicht werden? */
export function needsPublish(v: Pick<TrainingVersion, 'status' | 'publishedAt'> | null): boolean {
  return !!v && v.status === 'bereit' && !v.publishedAt;
}

/** Vorschlag für den Bestätigungstext (Screen 2). */
export function defaultConfirmText(titel: string, ansprechpartner?: string | null, versionNo = 1): string {
  const t = titel.trim() || adm.wizard.basics.untitled;
  const base = `Ich habe die Unterweisung „${t}, Version ${versionNo}“ vollständig gelesen und verstanden.`;
  const who = ansprechpartner?.split(',')[0]?.trim();
  return who ? `${base} Rückfragen konnte ich an ${who} richten.` : base;
}

/** Alle Org-Einheiten inkl. Unter-Einheiten (wie die API beim Einladen). */
export function expandOrgUnits(
  selected: Iterable<string>,
  units: Pick<OrgUnit, 'id' | 'parent_id'>[],
): Set<string> {
  const out = new Set(selected);
  let grew = true;
  while (grew) {
    grew = false;
    for (const u of units) {
      if (u.parent_id && out.has(u.parent_id) && !out.has(u.id)) {
        out.add(u.id);
        grew = true;
      }
    }
  }
  return out;
}

/** Vorschau der Zielgruppe: Personen direkt + aus Org-Einheiten (ohne Ausgetretene). */
export function audiencePreview(
  persons: Pick<Person, 'id' | 'org_unit_id' | 'email' | 'austritt_am'>[],
  units: Pick<OrgUnit, 'id' | 'parent_id'>[],
  personIds: Iterable<string>,
  orgUnitIds: Iterable<string>,
  today = new Date().toISOString().slice(0, 10),
) {
  const pick = new Set(personIds);
  const orgs = expandOrgUnits(orgUnitIds, units);
  const hit = persons.filter(
    (p) =>
      (pick.has(p.id) || (p.org_unit_id && orgs.has(p.org_unit_id))) &&
      (!p.austritt_am || p.austritt_am > today),
  );
  return { total: hit.length, withoutEmail: hit.filter((p) => !p.email).length, ids: hit.map((p) => p.id) };
}

export interface ChapterDraft {
  title: string;
  shortName: string;
  fromPage: number;
  toPage: number;
}

/** Prüft Kapitel wie die API: lückenlos, ohne Überschneidung, bis zur letzten Seite. */
export function chapterError(list: ChapterDraft[], pageCount: number): string | null {
  const c = adm.wizard.chapters;
  if (!list.length) return null;
  if (list.some((ch) => !ch.title.trim() || !ch.shortName.trim())) return c.errorNames;
  const sorted = [...list].sort((a, b) => a.fromPage - b.fromPage);
  let expected = 1;
  for (const ch of sorted) {
    if (ch.fromPage !== expected || ch.toPage < ch.fromPage) return c.errorGaps;
    expected = ch.toPage + 1;
  }
  if (expected - 1 !== pageCount) return c.errorEnd(pageCount);
  return null;
}
