import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, Eye } from 'lucide-react';
import { get } from '@/lib/api';
import { tpv } from '@/i18n/preview';
import { Card, CardTitle, Panel, StatusChip } from '@/components/ui';
import { qk, type Question, type Training, type TrainingVersion } from '@/features/admin/api';
import { latestVersion } from '@/features/admin/wizard';
import { formatDuration } from '@/features/admin/format';
import { ErrorPanel, Loading } from '@/features/admin/components/common';
import { PdfPage } from '@/features/participant/PdfPage';

/** Vorschau als Teilnehmer: alle Seiten frei, Ablauf, Fragen und Bestätigungstext – ohne Erfassung. */
export default function TrainingPreviewPage() {
  const { id = '' } = useParams();
  const training = useQuery({ queryKey: qk.training(id), queryFn: () => get<Training>(`/trainings/${id}`) });
  const latest = training.data ? latestVersion(training.data.versions) : null;
  const version = useQuery({
    queryKey: qk.version(id, latest?.id ?? ''),
    queryFn: () => get<TrainingVersion>(`/trainings/${id}/versions/${latest!.id}`),
    enabled: !!latest,
    refetchInterval: (q) =>
      q.state.data && ['hochgeladen', 'analyse'].includes(q.state.data.status) ? 1500 : false,
  });
  const questions = useQuery({
    queryKey: qk.questions(id),
    queryFn: () => get<Question[]>(`/trainings/${id}/questions`),
  });

  if (training.isPending || (latest && version.isPending)) return <Loading />;
  if (training.isError) return <ErrorPanel error={training.error} onRetry={() => void training.refetch()} />;
  const t = training.data;
  const v = version.data;
  const s = t.settings;
  const active = (questions.data ?? []).filter((q) => q.active);
  const ready = v && !['hochgeladen', 'analyse'].includes(v.status) && v.pages.length > 0;
  const chapterAt = new Map((v?.chapters ?? []).map((c) => [c.from_page, c]));

  return (
    <>
      <div className="mb-5 flex flex-col gap-1">
        <Link
          to={`/verwaltung/schulungen/${id}`}
          className="-ml-2 inline-flex min-h-11 w-fit items-center gap-1 rounded-pill px-2 text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {tpv.back}
        </Link>
        <p className="text-[12.5px] font-bold tracking-[0.06em] text-muted uppercase">{tpv.eyebrow}</p>
        <h1 className="font-heading text-[24px] leading-tight font-bold text-ink md:text-[28px]">
          {t.titel}
        </h1>
      </div>
      <Panel tone="accent" className="mb-5 flex items-start gap-2.5" data-testid="preview-banner">
        <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {tpv.banner}
      </Panel>

      {!latest ? (
        <Panel tone="warn">{tpv.noVersion}</Panel>
      ) : version.isError ? (
        <ErrorPanel error={version.error} onRetry={() => void version.refetch()} />
      ) : !ready ? (
        <Panel tone="warn">{tpv.notReady}</Panel>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <ol className="flex flex-col gap-5" aria-label={tpv.eyebrow}>
            {v.pages.map((p) => {
              const ch = chapterAt.get(p.page_no);
              return (
                <li key={p.page_no} id={`seite-${p.page_no}`} className="flex flex-col gap-2 scroll-mt-4">
                  {ch && <h2 className="font-heading text-[18px] font-bold text-ink">{ch.title}</h2>}
                  <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
                    <span className="font-semibold">{tpv.page(p.page_no, v.pages.length)}</span>
                    <StatusChip tone={p.has_text ? 'neutral' : 'warn'}>
                      {tpv.minTime(formatDuration(p.t_min_effective))}
                    </StatusChip>
                  </div>
                  <Card padding="sm" className="overflow-hidden">
                    <PdfPage
                      invitationId=""
                      pageNo={p.page_no}
                      zoom={1}
                      urlPath={`/trainings/${id}/versions/${v.id}/pages/${p.page_no}/preview`}
                    />
                  </Card>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-col gap-4 lg:sticky lg:top-5 lg:self-start">
            <Card radius="lg" padding="lg" className="flex flex-col gap-3">
              <CardTitle>{tpv.summary}</CardTitle>
              <ol className="flex flex-col gap-2 text-[14px] text-ink-2">
                <Step n={1}>{tpv.stepRead(v.pages.length, formatDuration(v.totals.minReadingSeconds))}</Step>
                {s.strictMode && <Step n={null}>{tpv.stepStrict}</Step>}
                <Step n={2}>
                  {t.quizRequired
                    ? tpv.stepQuiz(
                        Math.min(s.quizQuestionCount, active.length || s.quizQuestionCount),
                        s.passPct,
                        s.maxAttempts,
                      )
                    : tpv.stepNoQuiz}
                </Step>
                <Step n={3}>{tpv.stepConfirm}</Step>
              </ol>
            </Card>
            {v.chapters.length > 0 && (
              <Card radius="lg" padding="lg" className="flex flex-col gap-2">
                <CardTitle>{tpv.chapters}</CardTitle>
                <ul className="flex flex-col gap-1 text-[14px]">
                  {v.chapters.map((c) => (
                    <li key={c.idx}>
                      <a
                        href={`#seite-${c.from_page}`}
                        className="font-semibold text-accent-text hover:underline"
                      >
                        {c.title}
                      </a>{' '}
                      <span className="text-muted">
                        S. {c.from_page}–{c.to_page}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {t.quizRequired && active.length > 0 && (
              <Card radius="lg" padding="lg" className="flex flex-col gap-3" data-testid="preview-quiz">
                <div>
                  <CardTitle>{tpv.quiz}</CardTitle>
                  <p className="text-[12.5px] text-muted">{tpv.quizHint}</p>
                </div>
                <ol className="flex flex-col gap-3 text-[14px]">
                  {active.map((q, i) => (
                    <li key={q.id} className="flex flex-col gap-1">
                      <p className="font-semibold text-ink">
                        {i + 1}. {q.text}
                      </p>
                      <ul className="flex flex-col gap-0.5 pl-4">
                        {q.options.map((o, k) => (
                          <li
                            key={k}
                            className={k === q.correct ? 'font-semibold text-success-text' : 'text-ink-2'}
                          >
                            {k === q.correct && <Check aria-hidden="true" className="mr-1 inline size-3.5" />}
                            {o}
                            {k === q.correct && <span className="sr-only"> ({tpv.correct})</span>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
            {t.confirmText && (
              <Card radius="lg" padding="lg" className="flex flex-col gap-2">
                <CardTitle>{tpv.confirmText}</CardTitle>
                <p className="text-[14px] text-ink-2">{t.confirmText}</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Step({ n, children }: { n: number | null; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className={
          n
            ? 'flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-bold text-accent-text'
            : 'size-6 shrink-0'
        }
      >
        {n}
      </span>
      <span className={n ? '' : 'text-[13px] text-muted'}>{children}</span>
    </li>
  );
}
