import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import type { Me } from '@/features/auth/session';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PLATFORMS, PLATFORM_LABELS, type Platform } from '@sn/shared';
import { get, post } from '@/lib/api';
import { Button, CheckboxField, Field, Input, Panel, SegmentedControl, Select, Sheet } from '@/components/ui';
import { tl } from '@/i18n/live';
import { qk, type TrainingListItem } from '@/features/admin/api';
import { errorMessage } from '@/features/admin/components/common';
import { fieldErrors } from '@/features/auth/session';
import { livePath, liveKeys, type RunTyp } from '@/features/live/api';
import { PersonPicker, usePersonsAndUnits } from './PersonPicker';
import { applyTrainingDefaults, buildTerminPayload, defaultTerminValues, type TerminErrors, type TerminFormValues } from './terminForm';

const f = tl.form;

/**
 * „Termin anlegen“: Art, Schulung oder freier Titel + Anbieter, Durchführung (Präsenz/Live-Online), Datum/Zeit, Ort bzw.
 * Plattform und Link, Trainer, Teilnehmende, Vollständigkeit. Danach öffnet die Trainer-Ansicht mit den QR-Codes.
 */
export type TerminPreset = 'praesenz' | 'online' | 'extern';

/** Startwerte je Einstieg („Neu“ → Präsenztermin / Live-Online / externe Live-Schulung). */
export function presetValues(preset: TerminPreset | null): TerminFormValues {
  const v = defaultTerminValues();
  if (preset === 'praesenz') return { ...v, typ: 'termin', delivery: 'praesenz' };
  if (preset === 'online') return { ...v, typ: 'termin', delivery: 'live_online', platform: 'teams' };
  return v;
}

const LAST_TRAINER = 'sn:letzter-trainer';

/** Vorbelegung „Trainer“: zuletzt gewählter Trainer, sonst die eigene Person (gleiche E-Mail), sonst leer. */
export function defaultTrainer(persons: Array<{ id: string; email?: string | null }>, ownEmail: string | null | undefined, lastId: string | null): string {
  if (lastId && persons.some((p) => p.id === lastId)) return lastId;
  const own = ownEmail ? persons.find((p) => p.email?.toLowerCase() === ownEmail.toLowerCase()) : undefined;
  return own?.id ?? '';
}

function readLastTrainer(): string | null {
  try {
    return localStorage.getItem(LAST_TRAINER);
  } catch {
    return null;
  }
}

export function TerminCreateSheet({
  open,
  onOpenChange,
  preset = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  preset?: TerminPreset | null;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [v, setV] = useState<TerminFormValues>(() => presetValues(preset));
  // Neuer Einstieg mit anderer Vorauswahl (z. B. über „Neu“): Formular darauf zurücksetzen
  const [lastPreset, setLastPreset] = useState(preset);
  if (preset !== lastPreset) {
    setLastPreset(preset);
    setV(presetValues(preset));
  }
  const [errors, setErrors] = useState<TerminErrors & Record<string, string | undefined>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const trainings = useQuery({ queryKey: qk.trainings, queryFn: () => get<TrainingListItem[]>('/trainings'), enabled: open });
  const { persons, units } = usePersonsAndUnits();
  const me = useOutletContext<Me | undefined>();
  // Trainer einmal je Öffnen vorbelegen, solange niemand gewählt ist
  const [trainerSeeded, setTrainerSeeded] = useState(false);
  useEffect(() => {
    if (!open) {
      setTrainerSeeded(false);
      return;
    }
    if (trainerSeeded || !persons.length) return;
    setTrainerSeeded(true);
    const id = defaultTrainer(persons, me?.account.email, readLastTrainer());
    if (id) setV((x) => (x.trainerPersonId ? x : { ...x, trainerPersonId: id }));
  }, [open, persons, me, trainerSeeded]);
  const set = <K extends keyof TerminFormValues>(k: K, val: TerminFormValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const pickTraining = (id: string) =>
    setV((x) => applyTrainingDefaults({ ...x, trainingId: id }, (trainings.data ?? []).find((t) => t.id === id)));
  const online = v.typ === 'termin' && v.delivery === 'live_online';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = buildTerminPayload(v);
    if ('errors' in r) {
      setErrors(r.errors);
      return;
    }
    setErrors({});
    setApiError(null);
    setPending(true);
    try {
      const res = await post<{ id: string }>('/runs/termin', r.payload);
      try {
        if (v.trainerPersonId) localStorage.setItem(LAST_TRAINER, v.trainerPersonId);
      } catch {
        /* Speicher nicht verfügbar */
      }
      await qc.invalidateQueries({ queryKey: liveKeys.termine });
      onOpenChange(false);
      setV(presetValues(preset));
      navigate(livePath.organizer(res.id));
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors({ ...fe, end: fe.endAt, date: fe.startAt, meetingUrl: fe.meetingUrl });
      setApiError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const activeTrainings = (trainings.data ?? []).filter((t) => !t.archived_at);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={f.title}
      description={f.description}
      desktopPlacement="right"
      className="md:w-[min(560px,calc(100vw-32px))]"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {tl.common.cancel}
          </Button>
          <Button type="submit" form="termin-anlegen" disabled={pending}>
            {pending ? f.submitting : f.submit}
          </Button>
        </>
      }
    >
      <form id="termin-anlegen" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <span aria-hidden="true" className="text-[13px] font-medium text-muted">
            {f.typ}
          </span>
          <SegmentedControl<RunTyp>
            aria-label={f.typ}
            fullWidth
            value={v.typ}
            onValueChange={(typ) => setV((x) => applyTrainingDefaults({ ...x, typ }, (trainings.data ?? []).find((t) => t.id === x.trainingId)))}
            options={[
              { value: 'live_extern', label: tl.typ.live_extern },
              { value: 'termin', label: tl.typ.termin },
            ]}
          />
        </div>
        <Field label={f.training} hint={f.trainingHint} error={errors.trainingId} required={v.typ === 'termin'}>
          <Select value={v.trainingId} onChange={(e) => pickTraining(e.target.value)}>
            <option value="">{v.typ === 'termin' ? '–' : f.trainingNone}</option>
            {activeTrainings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titel}
              </option>
            ))}
          </Select>
        </Field>
        {(v.typ === 'live_extern' || !v.trainingId) && (
          <Field label={f.titel} error={errors.titel}>
            <Input value={v.titel} onChange={(e) => set('titel', e.target.value)} placeholder={f.titelPlaceholder} maxLength={300} />
          </Field>
        )}
        {v.typ === 'live_extern' && (
          <Field label={f.provider}>
            <Input value={v.provider} onChange={(e) => set('provider', e.target.value)} placeholder={f.providerPlaceholder} maxLength={300} />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
          <Field label={f.date} error={errors.date} required>
            <Input type="date" value={v.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label={f.start} required>
            <Input type="time" value={v.start} onChange={(e) => set('start', e.target.value)} />
          </Field>
          <Field label={f.end} error={errors.end} required>
            <Input type="time" value={v.end} onChange={(e) => set('end', e.target.value)} />
          </Field>
        </div>
        {v.typ === 'termin' && (
          <div className="flex flex-col gap-1.5">
            <span aria-hidden="true" className="text-[13px] font-medium text-muted">
              {f.delivery}
            </span>
            <SegmentedControl<'praesenz' | 'live_online'>
              aria-label={f.delivery}
              fullWidth
              value={v.delivery}
              onValueChange={(d) => setV((x) => ({ ...x, delivery: d, platform: d === 'live_online' && !x.platform ? 'teams' : x.platform }))}
              options={[
                { value: 'praesenz', label: f.praesenz },
                { value: 'live_online', label: f.liveOnline },
              ]}
            />
          </div>
        )}
        {online ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1.6fr]">
              <Field label={f.platform}>
                <Select value={v.platform} onChange={(e) => set('platform', e.target.value as Platform | '')}>
                  <option value="">{f.noPlatform}</option>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_LABELS[p]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={f.meetingUrl} hint={f.meetingUrlHint} error={errors.meetingUrl}>
                <Input type="url" inputMode="url" value={v.meetingUrl} onChange={(e) => set('meetingUrl', e.target.value)} placeholder="https://teams.microsoft.com/…" maxLength={1000} />
              </Field>
            </div>
            <Panel tone="accent" className="text-[13.5px]" data-testid="qr-vorab-hinweis">
              {f.onlineHint}
            </Panel>
          </>
        ) : (
          <Field label={f.ort}>
            <Input value={v.ort} onChange={(e) => set('ort', e.target.value)} placeholder={f.ortPlaceholder} maxLength={300} />
          </Field>
        )}
        <Field label={f.trainer}>
          <Select value={v.trainerPersonId} onChange={(e) => set('trainerPersonId', e.target.value)}>
            <option value="">{f.trainerNone}</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={f.completeness} hint={f.completenessHint} error={errors.completenessPct}>
          <Input type="number" inputMode="numeric" min={1} max={100} value={v.completenessPct} onChange={(e) => set('completenessPct', e.target.value)} />
        </Field>
        <CheckboxField checked={v.allowWalkIn} onCheckedChange={(c) => set('allowWalkIn', c === true)} label={f.walkIn} />
        <div className="flex flex-col gap-2 pt-1">
          <h3 className="font-heading text-[15.5px] font-bold text-ink">{f.participants}</h3>
          <p className="text-[13px] text-muted">{f.participantsHint}</p>
          <PersonPicker
            value={{ personIds: v.personIds, orgUnitIds: v.orgUnitIds }}
            onChange={(sel) => setV((x) => ({ ...x, ...sel }))}
            persons={persons}
            units={units}
          />
          <CheckboxField checked={v.sendMail} onCheckedChange={(c) => set('sendMail', c === true)} label={f.sendMail} />
        </div>
        {apiError && (
          <Panel tone="danger" role="alert">
            {apiError}
          </Panel>
        )}
      </form>
    </Sheet>
  );
}
