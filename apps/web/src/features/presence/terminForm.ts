/** Formular „Termin anlegen“ → Anfrage für POST /api/runs/termin (getestet in __tests__/terminForm.test.ts). */
import type { Platform } from '@sn/shared';
import { tl } from '@/i18n/live';
import type { RunTyp } from '@/features/live/api';
import { localDateTimeIso } from '@/features/live/time';

export interface TerminFormValues {
  typ: RunTyp;
  trainingId: string;
  titel: string;
  provider: string;
  date: string;
  start: string;
  end: string;
  ort: string;
  trainerPersonId: string;
  completenessPct: string;
  allowWalkIn: boolean;
  sendMail: boolean;
  personIds: string[];
  orgUnitIds: string[];
  /** nur interne Termine (E-57) */
  delivery: 'praesenz' | 'live_online';
  platform: Platform | '';
  meetingUrl: string;
}

export interface TerminPayload {
  typ: RunTyp;
  trainingId?: string;
  titel?: string;
  provider?: string;
  startAt: string;
  endAt: string;
  ort?: string;
  trainerPersonId?: string;
  completenessPct?: number;
  allowWalkIn: boolean;
  personIds: string[];
  orgUnitIds: string[];
  sendMail: boolean;
  delivery?: 'praesenz' | 'live_online';
  platform?: Platform;
  meetingUrl?: string;
}

export function defaultTerminValues(now = new Date()): TerminFormValues {
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return {
    typ: 'live_extern',
    trainingId: '',
    titel: '',
    provider: '',
    date,
    start: '08:00',
    end: '15:30',
    ort: '',
    trainerPersonId: '',
    completenessPct: '90',
    allowWalkIn: true,
    sendMail: true,
    personIds: [],
    orgUnitIds: [],
    delivery: 'praesenz',
    platform: '',
    meetingUrl: '',
  };
}

/** Vorgaben der gewählten Schulung übernehmen (Durchführung, Plattform, Link – E-49/E-57). */
export function applyTrainingDefaults(
  v: TerminFormValues,
  t: { default_delivery?: string | null; default_platform?: string | null; default_meeting_url?: string | null } | undefined,
): TerminFormValues {
  if (!t || v.typ !== 'termin') return v;
  const live = t.default_delivery === 'live_online';
  return {
    ...v,
    delivery: live ? 'live_online' : 'praesenz',
    platform: live ? ((t.default_platform as Platform | null) ?? 'teams') : v.platform,
    meetingUrl: live ? (t.default_meeting_url ?? '') : v.meetingUrl,
  };
}

export type TerminErrors = Partial<Record<'trainingId' | 'titel' | 'date' | 'end' | 'completenessPct' | 'meetingUrl', string>>;

/** Prüft die Eingaben und baut die Anfrage; bei Fehlern `{ errors }`. */
export function buildTerminPayload(v: TerminFormValues): { payload: TerminPayload } | { errors: TerminErrors } {
  const f = tl.form;
  const errors: TerminErrors = {};
  const startAt = localDateTimeIso(v.date, v.start);
  const endAt = localDateTimeIso(v.date, v.end);
  if (!startAt || !endAt) errors.date = f.errDate;
  else if (Date.parse(endAt) <= Date.parse(startAt)) errors.end = f.errEnd;
  if (v.typ === 'termin' && !v.trainingId) errors.trainingId = f.errTraining;
  if (v.typ === 'live_extern' && !v.trainingId && v.titel.trim().length < 2) errors.titel = f.errTitle;
  const pct = Number(v.completenessPct);
  if (v.completenessPct.trim() && (!Number.isInteger(pct) || pct < 1 || pct > 100)) errors.completenessPct = '1–100';
  const online = v.typ === 'termin' && v.delivery === 'live_online';
  if (online && v.meetingUrl.trim() && !v.meetingUrl.trim().startsWith('https://')) errors.meetingUrl = f.errUrl;
  if (Object.keys(errors).length) return { errors };
  return {
    payload: {
      typ: v.typ,
      ...(v.trainingId ? { trainingId: v.trainingId } : {}),
      ...(v.titel.trim() ? { titel: v.titel.trim() } : {}),
      ...(v.typ === 'live_extern' && v.provider.trim() ? { provider: v.provider.trim() } : {}),
      startAt: startAt!,
      endAt: endAt!,
      ...(v.ort.trim() && !online ? { ort: v.ort.trim() } : {}),
      ...(v.typ === 'termin' ? { delivery: v.delivery } : {}),
      ...(online && v.platform ? { platform: v.platform } : {}),
      ...(online ? { meetingUrl: v.meetingUrl.trim() } : {}),
      ...(v.trainerPersonId ? { trainerPersonId: v.trainerPersonId } : {}),
      ...(v.completenessPct.trim() ? { completenessPct: pct } : {}),
      allowWalkIn: v.allowWalkIn,
      personIds: v.personIds,
      orgUnitIds: v.orgUnitIds,
      sendMail: v.sendMail,
    },
  };
}
