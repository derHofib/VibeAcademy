import type { ReactNode } from 'react';
import { Check, CloudOff, Search, UserPlus } from 'lucide-react';
import { Button, Input, Panel, SegmentedControl, StatusChip } from '@/components/ui';
import { cn } from '@/lib/cn';
import { tl } from '@/i18n/live';
import { useOnline } from '@/hooks/useOnline';
import type { useNotice } from '@/features/admin/components/common';
import type { RunView } from '../api';
import { dateDe, hm } from '../time';
import { minutesUntil, phaseIndex, type AttendanceFilter } from './attendanceView';

const tp = tl.org.phases;
const tb = tl.org.bar;
const tf = tl.org.filter;

/** Ablauf „Vorbereitung · Läuft · Abschluss“ – zeigt, wo der Termin steht (nicht klickbar). */
export function PhaseSteps({ status, complete = false, className }: { status: RunView['status']; complete?: boolean; className?: string }) {
  const current = phaseIndex(status);
  return (
    <ol aria-label={tp.label} className={cn('flex flex-wrap items-center gap-1.5', className)} data-testid="phase-steps">
      {tp.steps.map((label, i) => {
        const done = i < current || (complete && i === current);
        const isCurrent = i === current && !done;
        return (
          <li
            key={label}
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-pill px-3.5 text-[13.5px] font-semibold whitespace-nowrap',
              done
                ? 'bg-success-soft text-success-text'
                : isCurrent
                  ? 'bg-accent text-white shadow-primary'
                  : 'bg-surface text-muted shadow-soft',
            )}
          >
            {done ? <Check aria-hidden="true" className="size-4" strokeWidth={2.75} /> : <span aria-hidden="true">{i + 1}</span>}
            {label}
            <span className="sr-only">{done ? ` – ${tp.done}` : isCurrent ? ` – ${tp.current}` : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Verbindungsstatus: live, verzögert (Abfrage alle paar Sekunden) oder offline. */
export function ConnectionChip({ mode }: { mode: string }) {
  const online = useOnline();
  const c = tl.org.liveConnection;
  if (!online)
    return (
      <StatusChip tone="danger" size="md" icon={<CloudOff aria-hidden="true" />}>
        {c.offline}
      </StatusChip>
    );
  if (mode === 'sse')
    return (
      <StatusChip tone="success" size="md">
        <span aria-hidden="true" className="size-2 rounded-full bg-success" />
        {c.sse}
      </StatusChip>
    );
  return (
    <StatusChip tone={mode === 'polling' ? 'warn' : 'neutral'} size="md">
      {mode === 'polling' ? c.polling : c.connecting}
    </StatusChip>
  );
}

/** Zeitangabe der Leiste: bis zum Beginn, bis zum geplanten Ende oder „Beendet um …“. */
export function runTimeLabel(run: RunView, nowMs: number): string {
  if (run.status === 'beendet') return tl.org.statusEnded(hm(run.endedAt));
  if (run.status === 'geplant') {
    const m = minutesUntil(run.startAt, nowMs);
    return m > 12 * 60 ? tb.startsOn(dateDe(run.startAt), hm(run.startAt)) : tb.startsIn(hm(run.startAt), m);
  }
  return tb.endsIn(hm(run.endAt), minutesUntil(run.endAt, nowMs));
}

/**
 * Feste Leiste am unteren Rand: Zähler, Verbindung, Zeit und die Hauptaktion des Abschnitts
 * (starten · beenden · gegenzeichnen). Bleibt bei langen Listen sichtbar.
 */
export function OrganizerActionBar({
  run,
  nowMs,
  mode,
  count,
  of,
  onAdd,
  primary,
}: {
  run: RunView;
  nowMs: number;
  mode: string;
  count: number;
  of: number;
  onAdd?: () => void;
  primary: ReactNode;
}) {
  const ended = run.status === 'beendet';
  return (
    <>
      {/* Platzhalter, damit die Leiste nichts verdeckt */}
      <div aria-hidden="true" className="h-28 md:h-24" />
      <section
        aria-label={tb.label}
        className="fixed inset-x-2.5 bottom-2.5 z-30 flex items-center gap-3 rounded-[26px] bg-surface py-2.5 pr-2.5 pl-5 shadow-float md:inset-x-7 md:bottom-5 md:gap-4 md:rounded-card-lg md:py-3 md:pr-3 md:pl-6"
        data-testid="action-bar"
      >
        <p className="shrink-0 font-heading text-ink">
          <span className="sr-only">{tb.countAria(count, of, ended)}</span>
          <span aria-hidden="true" className="text-[22px] font-bold tabular-nums md:text-[26px]">
            {count}
          </span>
          <span aria-hidden="true" className="ml-1 text-[14px] font-semibold text-muted md:text-[16px]">
            <span className="md:hidden">/ {of}</span>
            <span className="hidden md:inline">{ended ? tb.participatedRest(of) : tb.presentRest(of)}</span>
          </span>
        </p>
        <div className="hidden min-w-0 items-center gap-3 md:flex" data-live-mode={mode}>
          {!ended && <ConnectionChip mode={mode} />}
          <span className="truncate text-[14px] text-muted tabular-nums">{runTimeLabel(run, nowMs)}</span>
        </div>
        <span className="flex-1" />
        {onAdd && !ended && (
          <Button variant="secondary" className="px-3.5 md:px-5" onClick={onAdd} aria-label={tb.addAria}>
            <UserPlus aria-hidden="true" className="size-4" />
            <span className="hidden md:inline">{tb.add}</span>
          </Button>
        )}
        {primary}
      </section>
    </>
  );
}

/** Kurzmeldung über der Leiste (z. B. „Lea Wagner eingecheckt“) – dort, wo der Blick gerade ist. */
export function FloatingNotice({ notice }: { notice: ReturnType<typeof useNotice>['notice'] }) {
  return (
    <div
      role={notice?.tone === 'danger' ? 'alert' : 'status'}
      aria-live={notice?.tone === 'danger' ? 'assertive' : 'polite'}
      className="pointer-events-none fixed inset-x-4 bottom-[100px] z-40 flex justify-center md:bottom-[112px]"
    >
      {notice &&
        (notice.tone === 'danger' || notice.tone === 'warn' ? (
          <Panel tone={notice.tone} className="pointer-events-auto max-w-xl font-medium shadow-float">
            {notice.text}
          </Panel>
        ) : (
          <p className="pointer-events-auto inline-flex max-w-xl items-center gap-2 rounded-pill bg-ink px-5 py-3 text-[14.5px] font-semibold text-white shadow-float">
            <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.75} />
            {notice.text}
          </p>
        ))}
    </div>
  );
}

/** Suche und Filter über der Anwesenheitsliste. */
export function AttendanceToolbar({
  query,
  onQuery,
  filter,
  onFilter,
  attentionTotal,
  total,
}: {
  query: string;
  onQuery: (q: string) => void;
  filter: AttendanceFilter;
  onFilter: (f: AttendanceFilter) => void;
  attentionTotal: number;
  total: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-0 flex-1 basis-52">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
        <Input type="search" aria-label={tf.search} placeholder={`${tf.search} …`} value={query} onChange={(e) => onQuery(e.target.value)} className="pl-10" />
      </div>
      <SegmentedControl<AttendanceFilter>
        aria-label={tf.label}
        size="sm"
        value={filter}
        onValueChange={onFilter}
        options={[
          { value: 'alle', label: tf.all, count: total },
          { value: 'offen', label: tf.open, count: attentionTotal, countTone: attentionTotal ? 'live' : 'soft' },
        ]}
      />
    </div>
  );
}

export function GroupHeading({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'muted' }) {
  return (
    <h3
      className={cn(
        'px-1 pt-1 font-heading text-[12px] font-bold tracking-[0.06em] uppercase',
        tone === 'accent' ? 'text-accent-text' : 'text-muted',
      )}
    >
      {children}
    </h3>
  );
}
