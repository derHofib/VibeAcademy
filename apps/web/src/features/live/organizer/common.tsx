import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, Play } from 'lucide-react';
import { PhaseSteps } from './chrome';
import { Button, IconButton, Panel, Sheet, StatusPill } from '@/components/ui';
import { tl } from '@/i18n/live';
import { livePath, type OrganizerSnapshot, type RunView } from '../api';
import { LiveDialog } from '../components/LiveDialog';
import { dateDe, hm } from '../time';
import { PersonPicker, usePersonsAndUnits, type PersonSelection } from '@/features/presence/PersonPicker';
import type { useOrganizerActions } from './useOrganizerLive';

type Actions = ReturnType<typeof useOrganizerActions>;

/** Statuspille oben rechts: „Läuft · 15:28 Uhr“ / „Beendet um 15:30“ / „Geplant · Beginn 08:00 Uhr“. */
export function RunStatusPill({ run, nowMs }: { run: RunView; nowMs: number }) {
  if (run.status === 'beendet')
    return (
      <StatusPill tone="muted" appearance="soft" className="bg-transparent text-ink-2" data-testid="run-status">
        {tl.org.statusEnded(hm(run.endedAt))}
      </StatusPill>
    );
  if (run.status === 'laeuft')
    return (
      <StatusPill tone="success" appearance="soft" pulse data-testid="run-status">
        {tl.org.statusRunning(hm(nowMs))}
      </StatusPill>
    );
  return (
    <StatusPill tone="accent" appearance="soft" data-testid="run-status">
      {tl.org.statusPlanned(hm(run.startAt))}
    </StatusPill>
  );
}

/** Kopf der Trainer-Ansicht: Zurück-Kreis, Kopfzeile („Anbieter · Datum · Zeit · Ort“), Titel, Ablauf und Status rechts. */
export function OrganizerHeader({
  run,
  nowMs,
  title,
  eyebrow,
  sub,
  mode,
  complete = false,
}: {
  run: RunView;
  nowMs: number;
  title: ReactNode;
  eyebrow?: string;
  sub?: string;
  mode: string;
  /** Abschluss erledigt (z. B. gegengezeichnet) */
  complete?: boolean;
}) {
  const line =
    eyebrow ?? [run.provider ?? run.tenantName, dateDe(run.startAt), `${hm(run.startAt)}–${hm(run.endAt)}`, run.ort].filter(Boolean).join(' · ');
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <IconButton asChild aria-label={tl.org.backToList} size="md">
          <Link to={livePath.list}>
            <ChevronLeft aria-hidden="true" />
          </Link>
        </IconButton>
        <div className="min-w-0">
          <p className="truncate text-[13px] text-muted">{line}</p>
          <h1 className="font-heading text-[24px] leading-tight font-bold text-ink md:text-[30px]">{title}</h1>
          {sub && <p className="mt-0.5 text-[14.5px] text-ink-2">{sub}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3" data-live-mode={mode}>
        <PhaseSteps status={run.status} complete={complete} className="hidden sm:flex" />
        <RunStatusPill run={run} nowMs={nowMs} />
      </div>
    </header>
  );
}

/** Hauptaktion „Schulung starten“ mit Fehlermeldung (vorher ohne Rückmeldung). */
export function StartButton({
  actions,
  onError,
  size = 'lg',
  className,
  label = tl.org.start,
}: {
  actions: Actions;
  onError: (text: string) => void;
  size?: 'lg' | 'md';
  className?: string;
  label?: string;
}) {
  return (
    <Button
      size={size}
      className={className}
      disabled={actions.start.isPending}
      onClick={() => actions.start.mutate(undefined, { onError: (e) => onError(tl.org.startFailed((e as Error).message)) })}
    >
      <Play aria-hidden="true" className="size-[18px] fill-current" />
      {actions.start.isPending ? tl.org.starting : label}
    </Button>
  );
}

/** Bestätigungsdialog „Schulung jetzt offiziell beenden?“ (12c). */
export function EndDialog({
  open,
  onOpenChange,
  stillIn,
  nowLabel,
  onConfirm,
  pending,
  title = tl.org.endDialog.title,
  text,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stillIn: number;
  nowLabel: string;
  onConfirm: () => void;
  pending: boolean;
  title?: string;
  text?: ReactNode;
}) {
  const d = tl.org.endDialog;
  return (
    <LiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={
        text ??
        (stillIn > 0 ? (
          <>
            <strong className="text-ink">{d.textBefore(stillIn)}</strong>
            {d.textMid}
            <strong className="text-ink">{nowLabel}</strong>
            {d.textAfter}
          </>
        ) : (
          d.none
        ))
      }
      actions={
        <>
          <Button variant="tonal" size="lg" onClick={() => onOpenChange(false)}>
            {tl.common.cancel}
          </Button>
          <Button size="lg" disabled={pending} onClick={onConfirm}>
            {pending ? d.pending : d.confirm}
          </Button>
        </>
      }
    />
  );
}

/** Teilnehmende nachträglich einladen. */
export function AddParticipantsSheet({
  open,
  onOpenChange,
  snapshot,
  actions,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  snapshot: OrganizerSnapshot;
  actions: Actions;
  onDone: (text: string) => void;
}) {
  const [sel, setSel] = useState<PersonSelection>({ personIds: [], orgUnitIds: [] });
  const [error, setError] = useState<string | null>(null);
  const { persons, units } = usePersonsAndUnits();
  const n = sel.personIds.length;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={tl.org.addSheet.title}
      className="md:w-[min(560px,calc(100vw-48px))]"
      footer={
        <Button
          disabled={(!n && !sel.orgUnitIds.length) || actions.addParticipants.isPending}
          onClick={async () => {
            try {
              const r = await actions.addParticipants.mutateAsync({ ...sel, sendMail: true });
              onDone(tl.org.addSheet.done(r.created));
              setSel({ personIds: [], orgUnitIds: [] });
              onOpenChange(false);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          {tl.org.addSheet.submit(n)}
        </Button>
      }
    >
      <PersonPicker value={sel} onChange={setSel} persons={persons} units={units} exclude={snapshot.attendance.rows.map((r) => r.personId)} />
      {error && (
        <Panel tone="danger" role="alert" className="mt-3">
          {error}
        </Panel>
      )}
    </Sheet>
  );
}
