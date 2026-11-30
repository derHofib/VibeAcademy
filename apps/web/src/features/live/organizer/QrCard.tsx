import { useState } from 'react';
import { Link } from 'react-router';
import { Maximize2, Presentation, Printer, TabletSmartphone } from 'lucide-react';
import { Button, SegmentedControl, Sheet } from '@/components/ui';
import { cn } from '@/lib/cn';
import { tl } from '@/i18n/live';
import { livePath, type RunView } from '../api';
import { formatCountdown, secondsLeft, validWindowLabel } from '../qrSchedule';
import { PresentationQr } from './PresentationQr';
import { QrFrame, QrLocked } from './QrFrame';
import { useRotatingQr } from './useOrganizerLive';

export { QrFrame, QrLocked, svgDataUrl } from './QrFrame';

const q = tl.org.qr;

/** Countdown-Ring „Code wechselt in 0:21 · Foto weiterleiten zwecklos“ (Screen 7). */
export function QrCountdown({ seconds, className }: { seconds: number; className?: string }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, Math.max(0, seconds / 30));
  return (
    <div className={cn('flex items-center justify-center gap-3 text-[14.5px] text-ink-2', className)}>
      <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
        <circle cx="17" cy="17" r={r} fill="none" stroke="var(--color-line)" strokeWidth="4" />
        <circle
          cx="17"
          cy="17"
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="4"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 17 17)"
          strokeLinecap="round"
        />
      </svg>
      <span>
        {q.changesIn} <strong className="text-ink tabular-nums">{formatCountdown(seconds)}</strong> · {q.forwardUseless}
      </span>
    </div>
  );
}

/**
 * Linke QR-Karte (12a/12b): Umschalter Start/Ende, rotierender Code, Gültigkeit, „Vollbild für Beamer“,
 * „Aushang drucken“ und Tablet-Modus. `variant="presence"` zeigt zusätzlich den Countdown (Screen 7).
 */
export function QrCard({
  run,
  kind,
  onKindChange,
  onBeamer,
  nowMs,
  variant = 'live',
}: {
  run: RunView;
  kind: 'start' | 'end';
  onKindChange: (k: 'start' | 'end') => void;
  onBeamer: () => void;
  nowMs: number;
  variant?: 'live' | 'presence';
}) {
  const ended = run.status === 'beendet';
  const qr = useRotatingQr(run.id, kind, !ended);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const left = qr.data ? secondsLeft(qr.dataUpdatedAt, qr.data.expiresInSeconds, Date.now()) : 0;
  return (
    <section aria-label={q.label} className="flex flex-col gap-5">
      <SegmentedControl
        aria-label={q.segLabel}
        fullWidth
        size="sm"
        value={kind}
        onValueChange={onKindChange}
        options={[
          { value: 'start', label: q.start },
          { value: 'end', label: q.end },
        ]}
      />
      {ended ? (
        <QrLocked run={run} />
      ) : (
        <>
          <div className={cn('w-full px-3', variant === 'presence' && 'mx-auto max-w-[400px]')}>
            <QrFrame data={qr.data} kind={kind} loading={qr.isPending} error={qr.isError} />
          </div>
          <div className="text-center">
            <p className="font-heading text-[18px] font-bold text-ink">{kind === 'start' ? q.titleStart : q.titleEnd}</p>
            {qr.data && (
              <p className="mt-0.5 text-[13.5px] text-muted">
                {q.hint(validWindowLabel(qr.data.validWindow.from, qr.data.validWindow.until, nowMs))}
              </p>
            )}
          </div>
          {variant === 'presence' && qr.data && <QrCountdown seconds={left} />}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="tonal" onClick={onBeamer} className="px-3">
              <Maximize2 aria-hidden="true" className="size-4" />
              {q.beamer}
            </Button>
            <Button asChild variant="tonal" className="px-3">
              <a href={livePath.print(run.id, kind)} target="_blank" rel="noopener noreferrer">
                <Printer aria-hidden="true" className="size-4" />
                {q.print}
              </a>
            </Button>
          </div>
          <div className="-mt-2 flex flex-wrap justify-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setSlidesOpen(true)}>
              <Presentation aria-hidden="true" className="size-4" />
              {tl.org.present.open}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to={livePath.kiosk(run.id)}>
                <TabletSmartphone aria-hidden="true" className="size-4" />
                {q.kiosk}
              </Link>
            </Button>
          </div>
          <Sheet
            open={slidesOpen}
            onOpenChange={setSlidesOpen}
            title={tl.org.present.title}
            description={tl.org.present.sub}
            desktopPlacement="right"
            className="md:w-[min(620px,calc(100vw-32px))]"
          >
            {slidesOpen && <PresentationQr run={run} showIntro={false} />}
          </Sheet>
        </>
      )}
    </section>
  );
}
