import { useState } from 'react';
import { CloudOff, TriangleAlert } from 'lucide-react';
import { Avatar, Button, Field, StatusChip, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';
import { tl } from '@/i18n/live';
import type { AttendanceRow, OrganizerAttendance, RunView } from '../api';
import { LiveDialog } from '../components/LiveDialog';
import { durShort, hm, liveDurationSeconds } from '../time';
import { groupAttendance, type AttendanceFilter } from './attendanceView';
import { AttendanceToolbar, GroupHeading } from './chrome';
import { kpiChips, methodShort, needsRelease, statusTone } from './model';
import { useRowActions } from './rowActions';
import type { useOrganizerActions } from './useOrganizerLive';

const tt = tl.org.table;
const tf = tl.org.filter;

type Actions = ReturnType<typeof useOrganizerActions>;
type Notify = (text: string, tone?: 'success' | 'danger') => void;

export function KpiChips({ attendance, ended }: { attendance: OrganizerAttendance; ended: boolean }) {
  return (
    <ul aria-label={tl.org.kpi.label} className="flex flex-wrap gap-2">
      {kpiChips(attendance.kpis, ended).map((c) => (
        <li key={c.key}>
          <StatusChip tone={c.tone} size="md" className="text-[13px]">
            {c.label}
          </StatusChip>
        </li>
      ))}
    </ul>
  );
}

/** Desktop: fünf Spalten; mobil: Name + Status oben, Zeiten in einer Zeile darunter. */
const GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.7fr)_minmax(0,1.35fr)]';

function TimeCell({ time, label, short, offline }: { time: string; label: string; short: string; offline?: boolean }) {
  return (
    <span className="tabular-nums">
      <span className="text-[13px] text-muted md:hidden">{short} </span>
      {time === '–' ? (
        <span className="text-ink-2">–</span>
      ) : (
        <>
          <span className="text-[14px] text-ink md:text-[15px]">{time}</span> <span className="text-[13px] text-muted">{label}</span>
        </>
      )}
      {offline && (
        <span title={tt.offline} className="ml-1 inline-flex align-[-2px] text-muted">
          <CloudOff aria-hidden="true" className="size-3.5" />
          <span className="sr-only">, {tt.offline}</span>
        </span>
      )}
    </span>
  );
}

/**
 * Anwesenheitsliste (12a/12d): offene Fälle zuerst, Suche und Filter, Ein/Aus mit Methode, Dauer (live), Status;
 * Vermerk mit „Nachfragen“/„akzeptieren“, Teilzeit-Freigabe, Ein- und Auschecken durch den Trainer.
 */
export function AttendancePanel({
  run,
  attendance,
  nowMs,
  actions,
  onNotice,
}: {
  run: RunView;
  attendance: OrganizerAttendance;
  nowMs: number;
  actions: Actions;
  onNotice: Notify;
}) {
  const ended = run.status === 'beendet';
  const [askRow, setAskRow] = useState<AttendanceRow | null>(null);
  const [askText, setAskText] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AttendanceFilter>('alle');
  const rowActions = useRowActions(actions, onNotice);
  const busy = actions.review.isPending || actions.release.isPending || rowActions.busy;
  const groups = groupAttendance(attendance.rows, { query, filter, ended });

  const run_ = async <T,>(p: Promise<T>) => {
    try {
      await p;
    } catch (e) {
      onNotice((e as Error).message, 'danger');
    }
  };

  const renderRow = (r: AttendanceRow) => {
    const dur = r.intervals.length ? liveDurationSeconds(r.intervals, run, nowMs) : null;
    const hasNote = !!r.manual || r.autoClosed;
    const release = needsRelease(r);
    const lastIv = r.intervals[r.intervals.length - 1];
    const notIn = !ended && r.status === 'nicht_eingecheckt';
    return (
      <li
        key={r.personId}
        className={cn(
          'rounded-[20px] px-4 py-3',
          notIn ? 'border-2 border-dashed border-accent-ring bg-surface' : hasNote ? 'bg-[#FFFAF0]' : 'bg-[#F8F9FC]',
        )}
        data-testid="attendance-row"
        data-person={r.personName}
        data-status={r.status}
      >
        <div className={GRID}>
          <span className="flex min-w-0 items-center gap-3 md:order-1">
            <Avatar name={r.personName} size="lg" />
            <span className="truncate text-[15px] font-semibold text-ink">{r.personName}</span>
          </span>
          <span className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 md:order-2 md:contents">
            <span className="md:order-2">
              <span className="sr-only">{tt.in}: </span>
              <TimeCell time={hm(r.firstIn)} label={methodShort(r.inMethod)} short={tt.inShort} offline={r.intervals[0]?.inOffline} />
            </span>
            <span className="md:order-2">
              <span className="sr-only">{tt.out}: </span>
              <TimeCell
                time={r.checkedIn ? '–' : hm(r.lastOut)}
                label={methodShort(r.outMethod)}
                short={tt.outShort}
                offline={!r.checkedIn && lastIv?.outOffline}
              />
            </span>
            <span className="text-[14px] text-ink tabular-nums md:order-2 md:text-[15px]">
              <span className="sr-only">{tt.duration}: </span>
              {dur === null ? '–' : durShort(dur)}
              {r.belowThreshold && !r.checkedIn && dur !== null && (
                <>
                  {' '}
                  <TriangleAlert aria-hidden="true" className="inline size-4 align-[-2px] text-ink" />
                  <span className="sr-only">({tt.belowThreshold})</span>
                </>
              )}
            </span>
          </span>
          <span className="col-start-2 row-start-1 flex flex-wrap items-center justify-end gap-2 md:order-3 md:col-start-auto md:row-start-auto md:justify-start">
            <StatusChip tone={statusTone(r.status)}>{r.statusLabel}</StatusChip>
            {notIn && (
              <Button
                size="sm"
                className="h-9 px-3.5 text-[13px]"
                aria-label={tt.checkInAria(r.personName)}
                disabled={busy}
                onClick={() => rowActions.checkIn(r)}
              >
                {tt.checkIn}
              </Button>
            )}
            {!ended && r.checkedIn && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 px-3 text-[13px]"
                aria-label={tt.checkOutAria(r.personName)}
                disabled={busy}
                onClick={() => rowActions.askCheckOut(r)}
              >
                {tt.checkOut}
              </Button>
            )}
          </span>
        </div>
        {hasNote && (
          <div className="mt-2 flex flex-wrap items-center gap-3 md:pl-[52px]">
            <span className="min-w-0 flex-1 basis-56 text-[14.5px] text-warn-text-strong">
              {r.manual ? (
                <>
                  <strong className="font-semibold">{r.manual.reasonLabel}:</strong> „{r.manual.note}“
                </>
              ) : (
                tt.autoClosed
              )}
              {r.noteReview === 'rueckfrage' && <span className="block text-[13px] text-muted">{tt.reviewMessage(r.noteReviewMessage ?? '')}</span>}
            </span>
            {r.noteReview === 'offen' && r.attendanceId && (
              <span className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setAskText('');
                    setAskRow(r);
                  }}
                >
                  {tt.ask}
                </Button>
                <Button size="sm" disabled={busy} onClick={() => void run_(actions.review.mutateAsync({ attendanceId: r.attendanceId!, decision: 'akzeptiert' }))}>
                  {tt.accept}
                </Button>
              </span>
            )}
          </div>
        )}
        {(release || r.release) && (
          <div className="mt-2 flex flex-wrap items-center gap-3 md:pl-[52px]">
            <span className="min-w-0 flex-1 basis-56 text-[13.5px] text-muted">
              {r.release === 'freigegeben' ? tt.released : r.release === 'abgelehnt' ? tt.rejected : tt.releaseHint(r.completenessPct)}
            </span>
            {release && (
              <span className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void run_(actions.release.mutateAsync({ attendanceId: r.attendanceId!, decision: 'abgelehnt' }))}
                >
                  {tt.reject}
                </Button>
                <Button
                  variant="soft"
                  size="sm"
                  disabled={busy}
                  onClick={() => void run_(actions.release.mutateAsync({ attendanceId: r.attendanceId!, decision: 'freigegeben' }))}
                >
                  {tt.release}
                </Button>
              </span>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {attendance.rows.length > 0 && (
        <AttendanceToolbar
          query={query}
          onQuery={setQuery}
          filter={filter}
          onFilter={setFilter}
          attentionTotal={groups.attentionTotal}
          total={groups.total}
        />
      )}
      <KpiChips attendance={attendance} ended={ended} />

      {attendance.rows.length === 0 ? (
        <p className="rounded-box bg-bg px-4 py-6 text-center text-[14px] text-muted">{tt.empty}</p>
      ) : (
        <div aria-label={tt.label} role="region" className="flex flex-col gap-2">
          <div aria-hidden="true" className={cn(GRID, 'hidden px-4 pb-1 text-[13px] font-medium text-muted md:grid')}>
            <span>{tt.person}</span>
            <span>{tt.in}</span>
            <span>{tt.out}</span>
            <span>{tt.duration}</span>
            <span>{tt.status}</span>
          </div>
          {groups.attention.length > 0 && (
            <section aria-label={tf.attention(groups.attention.length)} className="flex flex-col gap-2">
              <GroupHeading>{tf.attention(groups.attention.length)}</GroupHeading>
              <ul className="flex flex-col gap-2">{groups.attention.map(renderRow)}</ul>
            </section>
          )}
          {groups.rest.length > 0 && (
            <section aria-label={tf.rest(groups.rest.length)} className="mt-2 flex flex-col gap-2">
              {groups.attention.length > 0 && <GroupHeading tone="muted">{tf.rest(groups.rest.length)}</GroupHeading>}
              <ul className="flex flex-col gap-2">{groups.rest.map(renderRow)}</ul>
            </section>
          )}
          {groups.attention.length === 0 && groups.rest.length === 0 && (
            <p className="rounded-box bg-bg px-4 py-6 text-center text-[14px] text-muted">{query ? tf.noHits : tf.allDone}</p>
          )}
        </div>
      )}

      {rowActions.dialog}
      <LiveDialog
        open={!!askRow}
        onOpenChange={(o) => !o && setAskRow(null)}
        title={tl.org.askSheet.title}
        description={askRow ? tl.org.askSheet.description(askRow.personName) : undefined}
        actions={
          <>
            <Button variant="tonal" size="lg" onClick={() => setAskRow(null)}>
              {tl.common.cancel}
            </Button>
            <Button
              size="lg"
              disabled={askText.trim().length < 3 || actions.review.isPending}
              onClick={async () => {
                if (!askRow?.attendanceId) return;
                try {
                  await actions.review.mutateAsync({ attendanceId: askRow.attendanceId, decision: 'rueckfrage', message: askText.trim() });
                  setAskRow(null);
                } catch (e) {
                  onNotice((e as Error).message, 'danger');
                }
              }}
            >
              {tl.org.askSheet.send}
            </Button>
          </>
        }
      >
        <Field label={tl.org.askSheet.label}>
          <Textarea rows={3} value={askText} onChange={(e) => setAskText(e.target.value)} placeholder={tl.org.askSheet.placeholder} maxLength={1000} />
        </Field>
      </LiveDialog>
    </div>
  );
}
