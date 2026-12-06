import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Copy, Download, Presentation } from 'lucide-react';
import { PLATFORM_LABELS, type Platform } from '@sn/shared';
import { get } from '@/lib/api';
import { Button, Panel } from '@/components/ui';
import { tl } from '@/i18n/live';
import { liveKeys, retryUnlessClientError, type QrCodeResponse, type RunView } from '../api';
import { downloadBlob, qrFileBase, qrPng, qrSvgBlob, slidePng, type QrKind, type SlideRun } from '../qrExport';
import { dateDe, hm } from '../time';
import { QrFrame, QrLocked } from './QrFrame';

const t = tl.org.present;
const q = tl.org.qr;

/** Wo findet der Termin statt – für die Kopfzeile der Folie. */
export function runWhere(run: Pick<RunView, 'delivery' | 'platform' | 'ort'>): string | null {
  if (run.delivery === 'live_online') return `Live-Online · ${run.platform ? PLATFORM_LABELS[run.platform as Platform] : tl.presence.onlineMeeting}`;
  return run.ort;
}

function usePrintedQr(runId: string, kind: QrKind, enabled: boolean) {
  return useQuery({
    queryKey: liveKeys.qrPrint(runId, kind),
    queryFn: () => get<QrCodeResponse>(`/runs/${runId}/qr/print?kind=${kind}`),
    retry: retryUnlessClientError,
    staleTime: Infinity,
    enabled,
  });
}

function KindColumn({ run, kind, onNotice }: { run: RunView; kind: QrKind; onNotice: (text: string, tone?: 'success' | 'danger') => void }) {
  const qr = usePrintedQr(run.id, kind, run.status !== 'beendet');
  const [busy, setBusy] = useState<string | null>(null);
  const base = qrFileBase(run.titel, kind, run.startAt);
  const slideRun: SlideRun = { titel: run.titel, startAt: run.startAt, endAt: run.endAt, where: runWhere(run), tenantName: run.tenantName };
  const label = kind === 'start' ? q.start : q.end;

  const save = async (what: 'slide' | 'png' | 'svg') => {
    if (!qr.data) return;
    setBusy(what);
    try {
      const name = what === 'slide' ? `${base}-folie.png` : what === 'png' ? `${base}.png` : `${base}.svg`;
      const blob = what === 'slide' ? await slidePng(slideRun, kind, qr.data) : what === 'png' ? await qrPng(qr.data.url) : qrSvgBlob(qr.data.svg);
      downloadBlob(blob, name);
      onNotice(t.downloaded(name));
    } catch {
      onNotice(t.failed, 'danger');
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    if (!qr.data) return;
    try {
      await navigator.clipboard.writeText(qr.data.url);
      onNotice(t.copied);
    } catch {
      onNotice(qr.data.url);
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid={`praesentation-${kind}`}>
      <p className="text-center font-heading text-[15.5px] font-bold text-ink">{label}</p>
      <div className="mx-auto w-full max-w-[260px]">
        <QrFrame data={qr.data} kind={kind} loading={qr.isPending} error={qr.isError} className="rounded-[24px] p-3" />
      </div>
      {qr.data && (
        <p className="text-center text-[12.5px] text-muted">
          {t.valid(`${dateDe(qr.data.validWindow.from)} ${hm(qr.data.validWindow.from)}`, `${hm(qr.data.validWindow.until)}`)}
        </p>
      )}
      <Button variant="tonal" disabled={!qr.data || busy !== null} onClick={() => void save('slide')} aria-label={`${t.slide} – ${label}`}>
        <Presentation aria-hidden="true" className="size-4" />
        {t.slide}
      </Button>
      <details className="group rounded-box bg-bg px-3 py-1 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-center gap-1.5 text-[13.5px] font-semibold text-ink-2 hover:text-ink">
          {t.moreFormats}
          <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-2 pt-1 pb-2">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Button variant="secondary" size="sm" disabled={!qr.data || busy !== null} onClick={() => void save('png')} aria-label={`${t.png} – ${label}`}>
              <Download aria-hidden="true" className="size-4" />
              {t.png}
            </Button>
            <Button variant="secondary" size="sm" disabled={!qr.data || busy !== null} onClick={() => void save('svg')} aria-label={`${t.svg} – ${label}`}>
              {t.svg}
            </Button>
          </div>
          <Button variant="ghost" size="sm" disabled={!qr.data} onClick={() => void copy()} aria-label={`${t.copy} – ${label}`}>
            <Copy aria-hidden="true" className="size-4" />
            {t.copy}
          </Button>
        </div>
      </details>
    </div>
  );
}

/**
 * Feste Start-/Ende-Codes zum Einbinden in Folien (E-57): Vorschau, Folie 16:9, QR als PNG/SVG, Link für den Chat.
 * Die Codes sind die des Aushangs (30 min vor Beginn bis 60 min nach dem geplanten Ende gültig).
 */
export function PresentationQr({ run, showIntro = true }: { run: RunView; showIntro?: boolean }) {
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);
  const onNotice = (text: string, tone: 'success' | 'danger' = 'success') => setNotice({ text, tone });
  if (run.status === 'beendet') return <QrLocked run={run} />;
  return (
    <section aria-label={t.title} className="flex flex-col gap-4">
      {showIntro && (
        <div>
          <h2 className="font-heading text-[18px] font-bold text-ink">{t.title}</h2>
          <p className="mt-1 text-[13.5px] leading-[1.5] text-muted">{t.sub}</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <KindColumn run={run} kind="start" onNotice={onNotice} />
        <KindColumn run={run} kind="end" onNotice={onNotice} />
      </div>
      <div aria-live="polite">
        {notice && (
          <Panel tone={notice.tone} role={notice.tone === 'danger' ? 'alert' : 'status'} className="[overflow-wrap:anywhere]">
            {notice.text}
          </Panel>
        )}
      </div>
      <p className="text-[12.5px] leading-[1.5] text-muted">{t.chatHint}</p>
    </section>
  );
}
