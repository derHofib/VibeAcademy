/** Texte „Vorschau als Teilnehmer“ (`/verwaltung/schulungen/:id/vorschau`). */
export const tpv = {
  open: 'Vorschau als Teilnehmer',
  back: 'Zurück zur Schulung',
  eyebrow: 'Vorschau',
  banner:
    'So sehen Teilnehmende die Unterweisung. In der Vorschau sind alle Seiten frei, es wird nichts gespeichert und keine Lesezeit erfasst.',
  noVersion: 'Noch kein Dokument – lade zuerst ein PDF hoch.',
  notReady: 'Die Seitenanalyse läuft noch. Die Vorschau ist gleich verfügbar.',
  page: (n: number, of: number) => `Seite ${n} von ${of}`,
  minTime: (d: string) => `mindestens ${d}`,
  summary: 'Ablauf für Teilnehmende',
  stepRead: (pages: number, d: string) => `${pages} Seiten lesen · mindestens ${d}`,
  stepStrict: 'Seiten nacheinander (strenger Modus)',
  stepQuiz: (n: number, pct: number, tries: number) => `Wissenscheck: ${n} Fragen, bestanden ab ${pct} %, ${tries} Versuche`,
  stepNoQuiz: 'Kein Wissenscheck',
  stepConfirm: 'Bestätigen und unterschreiben',
  chapters: 'Kapitel',
  quiz: 'Fragen im Wissenscheck',
  quizHint: 'Teilnehmende sehen eine zufällige Auswahl; die richtige Antwort ist nur hier markiert.',
  correct: 'richtig',
  confirmText: 'Bestätigungstext',
};
