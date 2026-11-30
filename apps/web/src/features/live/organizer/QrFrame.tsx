import { LoaderCircle, Lock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { tl } from '@/i18n/live';
import type { QrCodeResponse, RunView } from '../api';
import { hm } from '../time';

const q = tl.org.qr;

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** QR-Bild im farbigen Rahmen (blau = Start, orange = Ende). */
export function QrFrame({
  data,
  kind,
  loading,
  error,
  className,
  imgClassName,
}: {
  data: QrCodeResponse | undefined;
  kind: 'start' | 'end';
  loading: boolean;
  error: boolean;
  className?: string;
  imgClassName?: string;
}) {
  return (
    <div
      className={cn(
        'flex aspect-square w-full items-center justify-center rounded-[30px] p-4',
        kind === 'start' ? 'bg-[#DCE5FC]' : 'bg-[#FDE7C2]',
        className,
      )}
    >
      <div className="flex size-full items-center justify-center rounded-[22px] bg-surface p-3">
        {data ? (
          <img
            src={svgDataUrl(data.svg)}
            alt={kind === 'start' ? q.altStart : q.altEnd}
            data-qr-url={data.url}
            data-testid={`qr-${kind}`}
            className={cn('size-full [image-rendering:pixelated]', imgClassName)}
          />
        ) : error ? (
          <p role="alert" className="px-4 text-center text-[14px] text-danger-text">
            {q.error}
          </p>
        ) : loading ? (
          <span role="status" className="flex items-center gap-2 text-[14px] text-muted">
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-accent" />
            {q.loading}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Gesperrt nach dem offiziellen Ende (12d). */
export function QrLocked({ run }: { run: RunView }) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center gap-2.5 rounded-[26px] bg-bg px-8 py-10 text-center">
      <Lock aria-hidden="true" className="size-11 text-ink-2" strokeWidth={1.8} />
      <p className="font-heading text-[16px] font-bold text-ink">{q.lockedTitle}</p>
      <p className="text-[13.5px] leading-[1.5] text-muted">{q.lockedText(hm(run.endedAt))}</p>
    </div>
  );
}
