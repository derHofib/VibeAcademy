import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Check, ExternalLink, Maximize2, Printer, QrCode, ShieldCheck, TabletSmartphone, UserPlus } from 'lucide-react';
import { PLATFORM_LABELS, type Platform } from '@sn/shared';
import { Button, Card, Field, Input, Panel, Sheet, StatusChip } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useNotice } from '@/features/admin/components/common';
import { useHotkey } from '@/hooks/useHotkey';
import { tl } from '@/i18n/live';
import { livePath, type AttendanceRow, type OrganizerSnapshot, type RunView } from '@/features/live/api';
import { useServerNow } from '@/features/live/hooks';
import { dateDe, hm, weekdayDe } from '@/features/live/time';
import { LiveDialog } from '@/features/live/components/LiveDialog';
import { BeamerView } from '@/features/live/organizer/BeamerView';
import { AttendanceToolbar, FloatingNotice, GroupHeading, OrganizerActionBar } from '@/features/live/organizer/chrome';
import { groupAttendance, minutesUntil, type AttendanceFilter } from '@/features/live/organizer/attendanceView';
import { AddParticipantsSheet, EndDialog, OrganizerHeader, StartButton } from '@/features/live/organizer/common';
import { methodShort, needsRelease } from '@/features/live/organizer/model';
import { QrCard } from '@/features/live/organizer/QrCard';
import { PresentationQr } from '@/features/live/organizer/PresentationQr';
import { useRowActions } from '@/features/live/organizer/rowActions';
import { useOrganizerActions } from '@/features/live/organizer/useOrganizerLive';

const tp = tl.presence;
const tpr = tl.org.prep;
const tf = tl.org.filter;

type Actions = ReturnType<typeof useOrganizerActions>;
type Notify = (text: string, tone?: 'success' | 'danger') => void;

/** Zustandszeile je Person (Screen 7): „eingecheckt · QR 07:48“ / „offen · am Tablet unterschreiben“. */
export function presenceLine(r: AttendanceRow, ended: boolean, online = false): { text: string; tone: 'in' | 'done' | 'open' } {
  if (r.confirmedAt) return { text: tp.confirmed(r.confirmedVia === 'kiosk' ? tp.confirmedKiosk : tp.confirmedSelf), tone: 'done' };
  const open = [...r.intervals].reverse().find((iv) => !iv.out);
  if (open) return { text: tp.checkedIn(methodShort(open.inMethod), hm(open.in)), tone: 'in' };
  if (r.intervals.length) {
    const base = tp.checkedOut(methodShort(r.outMethod), hm(r.lastOut));
    return { text: r.canConfirm && ended && !online ? `${base} · ${tp.signOnTablet}` : base, tone: 'in' };
  }
  return { text: ended ? r.statusLabel : online ? tp.openOnline : tp.openKiosk, tone: 'open' };
}

/** Eine Zeile der Vorbereitungs-Checkliste. */
function CheckItem({ done, title, hint, action }: { done?: boolean; title: string; hint: string; action?: ReactNode }) {
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-2 rounded-box bg-[#F8F9FC] px-4 py-3">
      {done ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
          <Check aria-hidden="true" className="size-4" strokeWidth={3} />
          <span className="sr-only">{tpr.checked}</span>
        </span>
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0 rounded-full border-2 border-control" />
      )}
      <span className="min-w-[9rem] flex-1">
        <span className="block text-[15px] font-semibold text-ink">{title}</span>
        <span className="block text-[13px] text-muted">{hint}</span>
      </span>
      {action && <span className="w-full pl-[42px] sm:w-auto sm:pl-0">{action}</span>}
    </li>
  );
}

/** Vorbereitung: Countdown, große Startaktion und kurze Checkliste. */
function PrepCard({
  run,
  nowMs,
  invited,
  actions,
  online,
  onBeamer,
  onAdd,
  onError,
}: {
  run: RunView;
  nowMs: number;
  invited: number;
  actions: Actions;
  online: boolean;
  onBeamer: () => void;
  onAdd: () => void;
  onError: (m: string) => void;
}) {
  const m = minutesUntil(run.startAt, nowMs);
  const [beamerTested, setBeamerTested] = useState(false);
  const farAway = m > 12 * 60;
  const big = farAway ? `${weekdayDe(run.startAt)} ${dateDe(run.startAt)}` : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.abs(m)} min`;
  return (
    <Card radius="lg" padding="none" className="flex flex-col gap-6 p-6 md:p-8" data-testid="prep-card">
      <div className="text-center">
        <p className="text-[14.5px] text-muted">{farAway ? tpr.startsOn : m >= 0 ? tpr.startsIn : tpr.startedAgo}</p>
        <p className="font-heading text-[44px] leading-tight font-bold text-ink tabular-nums md:text-[60px]">{big}</p>
        <p className="mt-1 text-[14.5px] text-ink-2">
          {farAway ? `${hm(run.startAt)}–${hm(run.endAt)} Uhr · ` : ''}
          {tpr.invited(invited)}
        </p>
        <StartButton actions={actions} onError={onError} className="mt-5 h-16 px-10 text-[18px]" />
        <p className="mx-auto mt-3 max-w-sm text-[13px] leading-[1.5] text-muted">{tpr.checkInOpen}</p>
      </div>
      <div className="border-t border-line pt-5">
        <h2 className="mb-3 font-heading text-[17px] font-bold text-ink">{tpr.checklist}</h2>
        <ul className="flex flex-col gap-2">
          <CheckItem
            done={invited > 0}
            title={invited > 0 ? tpr.invitations : tpr.invitationsNone}
            hint={tpr.invited(invited)}
            action={
              <Button variant="secondary" size="sm" onClick={onAdd}>
                <UserPlus aria-hidden="true" className="size-4" />
                {tpr.invitationsAdd}
              </Button>
            }
          />
          {online && run.meetingUrl && (
            <CheckItem
              title={tpr.meeting}
              hint={tpr.meetingHint}
              action={
                <Button asChild size="sm" variant="secondary">
                  <a href={run.meetingUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden="true" className="size-4" />
                    {tp.joinMeeting}
                  </a>
                </Button>
              }
            />
          )}
          <CheckItem
            done={beamerTested}
            title={tpr.beamer}
            hint={tpr.beamerHint}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setBeamerTested(true);
                  onBeamer();
                }}
              >
                <Maximize2 aria-hidden="true" className="size-4" />
                {tpr.beamerOpen}
              </Button>
            }
          />
          {!online && (
            <CheckItem
              title={tpr.tablet}
              hint={tpr.tabletHint}
              action={
                <Button asChild variant="secondary" size="sm">
                  <Link to={livePath.kiosk(run.id)}>
                    <TabletSmartphone aria-hidden="true" className="size-4" />
                    {tpr.tabletOpen}
                  </Link>
                </Button>
              }
            />
          )}
        </ul>
      </div>
    </Card>
  );
}

/** Material vor Beginn: feste Codes für Folien, Aushang drucken. */
function MaterialCard({ run, online }: { run: RunView; online: boolean }) {
  return (
    <Card radius="lg" padding="none" className="flex flex-col gap-4 p-6 md:p-7">
      <div>
        <h2 className="font-heading text-[19px] font-bold text-ink">{online ? tl.org.present.title : tpr.material}</h2>
        <p className="mt-1 text-[13.5px] leading-[1.5] text-muted">{online ? tl.org.present.sub : tpr.materialHint}</p>
      </div>
      <PresentationQr run={run} showIntro={false} />
      {!online && (
        <div className="flex flex-wrap justify-center gap-2">
          {(['start', 'end'] as const).map((k) => (
            <Button key={k} asChild variant="secondary" size="sm">
              <a href={livePath.print(run.id, k)} target="_blank" rel="noopener noreferrer">
                <Printer aria-hidden="true" className="size-4" />
                {`${tl.org.qr.print} · ${k === 'start' ? tl.print.title('start') : tl.print.title('end')}`}
              </a>
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

/** Live-Online während der Schulung: Besprechung, Code im Vollbild teilen, feste Codes im Seitenpanel. */
function OnlineRunningCard({ run, onBeamer }: { run: RunView; onBeamer: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Card radius="lg" padding="none" className="flex flex-col gap-3 p-6">
      <h2 className="font-heading text-[17px] font-bold text-ink">{tl.org.present.title}</h2>
      <p className="text-[14px] leading-[1.5] text-ink-2">{tp.hintOnline}</p>
      {run.meetingUrl && (
        <Button asChild variant="tonal">
          <a href={run.meetingUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" className="size-4" />
            {tp.joinMeeting}
          </a>
        </Button>
      )}
      <Button variant="tonal" onClick={onBeamer}>
        <Maximize2 aria-hidden="true" className="size-4" />
        {tl.org.present.rotating}
      </Button>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <QrCode aria-hidden="true" className="size-4" />
        {tp.qrSheet}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={tp.qrSheet} description={tp.qrSheetSub} desktopPlacement="right" className="md:w-[min(620px,calc(100vw-32px))]">
        {open && <PresentationQr run={run} showIntro={false} />}
      </Sheet>
    </Card>
  );
}

/** Anwesenheitsliste der Präsenz-Ansicht: offene Fälle oben, Suche/Filter, Ein- und Auschecken, Teilzeit-Freigabe. */
function PresenceList({
  rows,
  ended,
  online,
  actions,
  notify,
}: {
  rows: AttendanceRow[];
  ended: boolean;
  online: boolean;
  actions: Actions;
  notify: Notify;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AttendanceFilter>('alle');
  const rowActions = useRowActions(actions, notify);
  const g = groupAttendance(rows, { query, filter, ended });

  const renderRow = (r: AttendanceRow) => {
    const line = presenceLine(r, ended, online);
    const notIn = !ended && !r.checkedIn && r.intervals.length === 0;
    return (
      <li
        key={r.personId}
        className={cn(
          'flex min-h-[64px] flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[20px] px-4 py-2.5 md:px-5',
          notIn ? 'border-2 border-dashed border-accent-ring bg-surface' : 'bg-surface shadow-soft',
        )}
        data-testid="presence-row"
        data-person={r.personName}
      >
        <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-full', line.tone === 'open' ? 'bg-line' : 'bg-success')} />
        <span className="min-w-[7.5rem] flex-1 truncate text-[16px] font-semibold text-ink">{r.personName}</span>
        <span className={cn('text-right text-[14.5px] tabular-nums', line.tone === 'open' ? 'text-muted' : 'text-success-text')}>{line.text}</span>
        {needsRelease(r) && r.attendanceId && (
          <span className="flex shrink-0 gap-1.5">
            <Button
              variant="tonal"
              size="sm"
              className="h-9 px-3 text-[13px]"
              aria-label={`${tl.org.table.reject}: ${r.personName}`}
              disabled={actions.release.isPending}
              onClick={() =>
                void actions.release.mutateAsync({ attendanceId: r.attendanceId!, decision: 'abgelehnt' }).catch((e: Error) => notify(e.message, 'danger'))
              }
            >
              {tl.org.table.reject}
            </Button>
            <Button
              variant="soft"
              size="sm"
              className="h-9 px-3 text-[13px]"
              aria-label={`${tl.org.table.release}: ${r.personName} (${tl.org.table.releaseHint(r.completenessPct)})`}
              disabled={actions.release.isPending}
              onClick={() =>
                void actions.release.mutateAsync({ attendanceId: r.attendanceId!, decision: 'freigegeben' }).catch((e: Error) => notify(e.message, 'danger'))
              }
            >
              {tl.org.table.release}
            </Button>
          </span>
        )}
        {!ended && !r.checkedIn && (
          <Button
            variant={notIn ? 'primary' : 'tonal'}
            size="sm"
            className="h-9 px-3.5 text-[13px]"
            aria-label={tl.org.table.checkInAria(r.personName)}
            disabled={rowActions.busy}
            onClick={() => rowActions.checkIn(r)}
          >
            {tl.org.table.checkIn}
          </Button>
        )}
        {!ended && r.checkedIn && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 px-3 text-[13px]"
            aria-label={tl.org.table.checkOutAria(r.personName)}
            disabled={rowActions.busy}
            onClick={() => rowActions.askCheckOut(r)}
          >
            {tl.org.table.checkOut}
          </Button>
        )}
      </li>
    );
  };

  if (rows.length === 0) return <p className="rounded-card bg-surface px-6 py-8 text-center text-[14px] text-muted shadow-soft">{tl.org.table.empty}</p>;
  return (
    <div className="flex flex-col gap-3">
      <AttendanceToolbar query={query} onQuery={setQuery} filter={filter} onFilter={setFilter} attentionTotal={g.attentionTotal} total={g.total} />
      <div role="region" aria-label={tl.org.table.label} className="flex flex-col gap-2">
        {g.attention.length > 0 && (
          <section aria-label={tf.attention(g.attention.length)} className="flex flex-col gap-2">
            <GroupHeading>{tf.attention(g.attention.length)}</GroupHeading>
            <ul className="flex flex-col gap-2">{g.attention.map(renderRow)}</ul>
          </section>
        )}
        {g.rest.length > 0 && (
          <section aria-label={tf.rest(g.rest.length)} className="mt-2 flex flex-col gap-2">
            {g.attention.length > 0 && <GroupHeading tone="muted">{tf.rest(g.rest.length)}</GroupHeading>}
            <ul className="flex flex-col gap-2">{g.rest.map(renderRow)}</ul>
          </section>
        )}
        {g.attention.length === 0 && g.rest.length === 0 && (
          <p className="rounded-box bg-surface px-4 py-6 text-center text-[14px] text-muted">{query ? tf.noHits : tf.allDone}</p>
        )}
      </div>
      {rowActions.dialog}
    </div>
  );
}

/**
 * Trainer-Ansicht eines internen Termins (Screen 7) in drei Abschnitten:
 * Vorbereitung (Countdown, Start, Checkliste, Material) · Läuft (QR klein, Anwesenheit groß) · Abschluss (Gegenzeichnen).
 * Live-Online zeigt statt des rotierenden Codes die festen Codes für die Präsentation (E-57).
 */
export function PresenceOrganizerView({ snapshot, mode }: { snapshot: OrganizerSnapshot; mode: string }) {
  const { run, attendance } = snapshot;
  const nowMs = useServerNow(run.serverTime);
  const actions = useOrganizerActions(run.id);
  const { notice, show } = useNotice();
  const [kind, setKind] = useState<'start' | 'end'>('start');
  const [beamer, setBeamer] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [signErr, setSignErr] = useState<string | null>(null);
  const planned = run.status === 'geplant';
  const ended = run.status === 'beendet';
  const online = run.delivery === 'live_online';
  const platform = run.platform ? PLATFORM_LABELS[run.platform as Platform] : tp.onlineMeeting;
  const k = attendance.kpis;
  useHotkey('b', () => setBeamer(true), !ended);

  // Vor Beginn steht „Schulung starten“ groß in der Vorbereitungskarte – die Leiste wiederholt es nicht
  const primary = planned ? null : !ended ? (
    <Button variant="dark" size="lg" className="h-[54px] px-6 md:px-8" onClick={() => setEndOpen(true)}>
      {tp.end}
    </Button>
  ) : !run.countersign ? (
    <Button
      size="lg"
      className="h-auto min-h-[54px] px-5 py-2 whitespace-normal md:px-7"
      onClick={() => {
        setPassword('');
        setSignErr(null);
        setSignOpen(true);
      }}
    >
      {tp.countersign}
    </Button>
  ) : (
    <StatusChip tone="success" size="md" className="px-4 py-2.5 text-[14px]">
      <ShieldCheck aria-hidden="true" />
      {tl.org.bar.done}
    </StatusChip>
  );

  const attendanceBlock = (
    <section aria-labelledby="anwesenheit-titel" className="flex min-w-0 flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3 px-1 pt-1">
        <h2 id="anwesenheit-titel" className="font-heading text-[22px] font-bold text-ink md:text-[24px]">
          {tp.attendance}
        </h2>
      </div>
      <PresenceList rows={attendance.rows} ended={ended} online={online} actions={actions} notify={show} />
      {run.countersign && (
        <Panel tone="success" className="flex items-center gap-2.5" data-testid="countersigned">
          <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
          {tp.countersigned(run.countersign.name ?? '', `${dateDe(run.countersign.at)} ${hm(run.countersign.at)}`)}
        </Panel>
      )}
    </section>
  );

  return (
    <div className="min-h-dvh bg-bg px-4 py-5 md:px-7 lg:py-6" data-live-mode={mode}>
      <div className="mx-auto max-w-[1440px]">
        <OrganizerHeader
          run={run}
          nowMs={nowMs}
          mode={mode}
          title={run.titel}
          eyebrow={online ? tp.eyebrowOnline(platform) : tp.eyebrow}
          sub={[tp.when(weekdayDe(run.startAt), dateDe(run.startAt), hm(run.startAt), hm(run.endAt)), online ? null : run.ort].filter(Boolean).join(' · ')}
          complete={!!run.countersign}
        />

        {planned ? (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <PrepCard
              run={run}
              nowMs={nowMs}
              invited={k.invited}
              actions={actions}
              online={online}
              onBeamer={() => setBeamer(true)}
              onAdd={() => setAddOpen(true)}
              onError={(m) => show(m, 'danger')}
            />
            <div className="flex flex-col gap-5">
              <MaterialCard run={run} online={online} />
              {attendanceBlock}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
            <div className="flex flex-col gap-4 lg:sticky lg:top-6">
              {online && !ended ? (
                <OnlineRunningCard run={run} onBeamer={() => setBeamer(true)} />
              ) : (
                <Card radius="lg" padding="none" className="p-5 md:p-6">
                  <QrCard run={run} kind={kind} onKindChange={setKind} onBeamer={() => setBeamer(true)} nowMs={nowMs} variant="presence" />
                  {!ended && <p className="mt-4 text-center text-[14px] leading-[1.55] text-ink-2">{tp.hint}</p>}
                </Card>
              )}
            </div>
            {attendanceBlock}
          </div>
        )}
      </div>

      <OrganizerActionBar
        run={run}
        nowMs={nowMs}
        mode={mode}
        count={ended ? k.participated : k.present}
        of={k.invited}
        onAdd={() => setAddOpen(true)}
        primary={primary}
      />
      <FloatingNotice notice={notice} />

      <BeamerView run={run} kind={kind} open={beamer} onOpenChange={setBeamer} snapshot={snapshot} />
      <EndDialog
        open={endOpen}
        onOpenChange={setEndOpen}
        stillIn={k.present}
        nowLabel={hm(nowMs)}
        pending={actions.end.isPending}
        title={tp.endTitle}
        text={tp.endText(k.present)}
        onConfirm={async () => {
          try {
            await actions.end.mutateAsync(undefined);
            setEndOpen(false);
          } catch (e) {
            setEndOpen(false);
            show((e as Error).message, 'danger');
          }
        }}
      />
      <LiveDialog
        open={signOpen}
        onOpenChange={setSignOpen}
        title={tp.countersignTitle}
        description={tp.countersignText(k.confirmed, k.participated)}
        actions={
          <>
            <Button variant="tonal" size="lg" onClick={() => setSignOpen(false)}>
              {tl.common.cancel}
            </Button>
            <Button size="lg" type="submit" form="gegenzeichnen" disabled={!password || actions.countersign.isPending}>
              {tp.countersignSubmit}
            </Button>
          </>
        }
      >
        <form
          id="gegenzeichnen"
          onSubmit={async (e) => {
            e.preventDefault();
            setSignErr(null);
            try {
              const r = await actions.countersign.mutateAsync({ password });
              setSignOpen(false);
              show(`${tp.countersignedShort} · ${tp.evidenceQueued(r.evidenceQueued)}`);
            } catch (err) {
              setSignErr((err as Error).message);
            }
          }}
        >
          <Field label={tp.password} error={signErr ?? undefined}>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </form>
      </LiveDialog>
      <AddParticipantsSheet open={addOpen} onOpenChange={setAddOpen} snapshot={snapshot} actions={actions} onDone={(t) => show(t)} />
    </div>
  );
}
