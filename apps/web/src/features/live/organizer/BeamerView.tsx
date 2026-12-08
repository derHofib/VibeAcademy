import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Triangle, X } from 'lucide-react';
import { IconButton, SegmentedControl } from '@/components/ui';
import { cn } from '@/lib/cn';
import { tl } from '@/i18n/live';
import { useWakeLock } from '@/hooks/useWakeLock';
import type { OrganizerSnapshot, PollResult, RunView } from '../api';
import { formatCountdown, secondsLeft } from '../qrSchedule';
import { hm } from '../time';
import { barPct, sortQuestions } from './model';
import { QrFrame } from './QrCard';
import { useRotatingQr } from './useOrganizerLive';

const q = tl.org.qr;
const tb = tl.org.beamer;

/** Laufende oder zuletzt geschlossene Kontrollfrage – die zeigt der Beamer. */
export function beamerPoll(polls: OrganizerSnapshot['polls'] | undefined): PollResult | null {
  if (!polls) return null;
  if (polls.active) return polls.active;
  const closed = polls.list.filter((p) => !p.open);
  return closed[closed.length - 1] ?? null;
}

function PollStage({ poll, reveal }: { poll: PollResult; reveal: boolean }) {
  const total = poll.distribution.reduce((a, b) => a + b, 0);
  const showCorrect = reveal && poll.mode === 'wissenscheck' && poll.correct !== null;
  return (
    <div className="flex min-w-0 flex-col" data-testid="beamer-poll">
      <p className="font-heading text-[clamp(13px,1.2vw,17px)] font-bold tracking-[0.06em] text-accent-text uppercase">
        {poll.mode === 'wissenscheck' ? tl.org.polls.wissenscheck : tl.org.polls.stimmungsbild}
        {!poll.open && ` · ${tb.pollClosed}`}
      </p>
      <h2 className="mt-2 font-heading text-[clamp(28px,3.4vw,52px)] leading-[1.12] font-bold">{poll.question}</h2>
      <ul className="mt-[clamp(16px,2.5vh,32px)] flex flex-col gap-[clamp(14px,2.4vh,28px)]">
        {poll.options.map((o, k) => {
          const n = poll.distribution[k] ?? 0;
          const right = showCorrect && poll.correct === k;
          return (
            <li key={k}>
              <div className="flex items-baseline justify-between gap-4 text-[clamp(18px,1.9vw,28px)]">
                <span className={cn(right && 'font-semibold text-success-text')}>
                  {o}
                  {right && <Check aria-label={tl.org.polls.correctMark} className="ml-2 inline size-[1em] align-[-0.12em]" strokeWidth={3} />}
                </span>
                <span className="font-bold tabular-nums">{n}</span>
              </div>
              <div className="mt-2 h-[clamp(12px,1.6vh,20px)] overflow-hidden rounded-pill bg-bg">
                <div
                  className={cn('h-full rounded-pill transition-[width] duration-500', right ? 'bg-success' : 'bg-[#AFC0EE]')}
                  style={{ width: `${barPct(n, total)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-[clamp(18px,3vh,36px)] flex flex-wrap gap-3 text-[clamp(15px,1.4vw,20px)] font-semibold">
        <span className="rounded-pill bg-accent-soft px-4 py-2 text-accent-text">{tb.pollAnswered(poll.answered, poll.eligible)}</span>
        {showCorrect && poll.rightPct !== null && (
          <span className="rounded-pill bg-success-soft px-4 py-2 text-success-text">{tl.org.polls.rightPct(poll.rightPct)}</span>
        )}
      </p>
    </div>
  );
}

/**
 * „Vollbild für Beamer“: großer rotierender Code mit Zähler „x von y eingecheckt“, Browser-Vollbild (falls erlaubt),
 * Escape schließt. Mit Live-Daten zeigt er auch die Kontrollfrage samt Ergebnis und die meistunterstützten Fragen.
 */
export function BeamerView({
  run,
  kind,
  open,
  onOpenChange,
  snapshot,
}: {
  run: RunView;
  kind: 'start' | 'end';
  open: boolean;
  onOpenChange: (o: boolean) => void;
  snapshot?: OrganizerSnapshot;
}) {
  const qr = useRotatingQr(run.id, kind, open && run.status !== 'beendet');
  const poll = beamerPoll(snapshot?.polls);
  const [view, setView] = useState<'qr' | 'poll'>('qr');
  const [reveal, setReveal] = useState(false);
  useWakeLock(open);

  // Neue Kontrollfrage: Beamer wechselt zur Frage, Lösung zunächst verdeckt
  const activeId = snapshot?.polls.active?.id ?? null;
  useEffect(() => {
    if (activeId) {
      setView('poll');
      setReveal(false);
    }
  }, [activeId]);

  useEffect(() => {
    if (!open) return;
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => undefined);
    const onFs = () => {
      if (!document.fullscreenElement) onOpenChange(false);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [open, onOpenChange]);

  const left = qr.data ? secondsLeft(qr.dataUpdatedAt, qr.data.expiresInSeconds, Date.now()) : 0;
  const k = snapshot?.attendance.kpis;
  const top = snapshot ? sortQuestions(snapshot.questions.filter((x) => x.status === 'offen')).slice(0, 3) : [];
  const showPoll = view === 'poll' && !!poll;
  const counter = k && run.status !== 'beendet' && (
    <p className="text-center font-heading text-[clamp(18px,2vw,28px)] font-bold tabular-nums" data-testid="beamer-counter">
      {tb.present(k.present, k.invited)}
    </p>
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-surface p-[clamp(20px,4vw,64px)] text-ink outline-none"
        >
          <div className="absolute top-5 right-5 flex items-center gap-2">
            {poll && (
              <SegmentedControl<'qr' | 'poll'>
                aria-label={tb.viewLabel}
                size="sm"
                value={view}
                onValueChange={setView}
                options={[
                  { value: 'qr', label: tb.showQr },
                  { value: 'poll', label: tb.showPoll },
                ]}
              />
            )}
            {showPoll && poll.mode === 'wissenscheck' && poll.correct !== null && (
              <button
                type="button"
                onClick={() => setReveal((r) => !r)}
                className="inline-flex min-h-11 items-center rounded-pill bg-bg px-4 text-[14px] font-semibold text-ink-2 hover:text-ink"
              >
                {reveal ? tb.hide : tb.reveal}
              </button>
            )}
            <Dialog.Close asChild>
              <IconButton aria-label={q.closeBeamer} variant="tonal" size="md">
                <X aria-hidden="true" />
              </IconButton>
            </Dialog.Close>
          </div>

          {showPoll ? (
            <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-[clamp(24px,4vw,64px)] pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(240px,24vw)]">
              <Dialog.Title className="sr-only">{run.titel}</Dialog.Title>
              <PollStage poll={poll} reveal={reveal} />
              <aside className="hidden flex-col gap-4 lg:flex">
                <QrFrame data={qr.data} kind={kind} loading={qr.isPending} error={qr.isError} className="rounded-[28px] p-4" />
                <p className="text-center font-heading text-[clamp(16px,1.4vw,20px)] font-bold">{tb.join}</p>
                {top.length > 0 && (
                  <section aria-label={tb.topQuestions} className="rounded-[24px] bg-bg p-5">
                    <h3 className="font-heading text-[12px] font-bold tracking-[0.06em] text-accent-text uppercase">{tb.topQuestions}</h3>
                    <ul className="mt-2 flex flex-col gap-2.5">
                      {top.map((x) => (
                        <li key={x.id} className="flex gap-2.5 text-[clamp(14px,1.1vw,17px)] leading-snug">
                          <span className="inline-flex shrink-0 items-center gap-1 font-bold tabular-nums">
                            <Triangle aria-hidden="true" className="size-2.5 fill-current" strokeWidth={0} />
                            {x.votes}
                          </span>
                          <span className="min-w-0 break-words">{x.text}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </aside>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-[clamp(12px,2.4vh,24px)]">
              <Dialog.Title className="text-center font-heading text-[clamp(24px,3.2vw,44px)] leading-tight font-bold">{run.titel}</Dialog.Title>
              <div className="w-[min(60vh,80vw)]">
                <QrFrame data={qr.data} kind={kind} loading={qr.isPending} error={qr.isError} className="rounded-[40px] p-6" />
              </div>
              <p className="text-center font-heading text-[clamp(20px,2.4vw,32px)] font-bold">
                {kind === 'start' ? q.beamerHintStart : q.beamerHintEnd}
              </p>
              {counter}
              <p className="text-center text-[clamp(15px,1.4vw,20px)] text-muted tabular-nums">
                {q.changesIn} {formatCountdown(left)} · {hm(run.startAt)}–{hm(run.endAt)}
                {run.ort ? ` · ${run.ort}` : ''}
              </p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
