import type { ComponentType } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, ChevronLeft, FileText, MonitorPlay, Users } from 'lucide-react';
import { get } from '@/lib/api';
import { Button, Card, CardDescription, CardHeader, CardTitle, StatusChip } from '@/components/ui';
import { qk, type TrainingListItem } from '@/features/admin/api';
import { formatDate } from '@/features/admin/format';
import { ErrorPanel, Loading } from '@/features/admin/components/common';
import { adm } from '@/i18n/admin';
import { tcr } from '@/i18n/create';

type KindKey = keyof typeof tcr.kinds;

const KINDS: { key: KindKey; to: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: 'true' }> }[] = [
  { key: 'online', to: '/verwaltung/schulungen/neu', icon: FileText },
  { key: 'praesenz', to: '/verwaltung/termine?neu=praesenz', icon: Users },
  { key: 'online_live', to: '/verwaltung/termine?neu=online', icon: MonitorPlay },
  { key: 'extern', to: '/verwaltung/externe-schulungen/neu', icon: Building2 },
];

/** Offene Entwürfe: aktuelle Version (noch) nicht veröffentlicht. */
function draftTrainings(list: TrainingListItem[]): TrainingListItem[] {
  return list.filter((t) => !t.archived_at && t.latest_version_status !== 'veroeffentlicht').slice(0, 5);
}

function KindCard({ kind, to, icon: Icon, primary }: { kind: KindKey; to: string; icon: (typeof KINDS)[number]['icon']; primary: boolean }) {
  const k = tcr.kinds[kind];
  const navigate = useNavigate();
  return (
    <Card
      radius="lg"
      padding="lg"
      className={primary ? 'flex flex-col ring-3 ring-accent' : 'flex flex-col'}
      data-testid={`neu-${kind}`}
    >
      <span aria-hidden="true" className="mb-4 flex size-12 items-center justify-center rounded-[16px] bg-accent-soft text-accent-text">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="font-heading text-[19px] font-bold text-ink">{k.title}</h2>
      <p className="mt-1 text-[14px] text-muted">{k.sub}</p>
      <ul className="mt-4 mb-5 flex flex-col gap-1.5 text-[14px] text-ink-2">
        {k.points.map((p) => (
          <li key={p} className="flex items-start gap-2">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={2.75} />
            {p}
          </li>
        ))}
      </ul>
      <Button className="mt-auto" variant={primary ? 'primary' : 'tonal'} onClick={() => navigate(to)} aria-label={`${k.title} ${tcr.choose.toLowerCase()}`}>
        {tcr.choose}
      </Button>
    </Card>
  );
}

/** `/verwaltung/neu` – ein Einstieg für alle Arten: Online-Unterweisung, Präsenz, Live-Online, externe Schulung. */
export default function NewChoicePage() {
  const trainings = useQuery({ queryKey: qk.trainings, queryFn: () => get<TrainingListItem[]>('/trainings') });
  const drafts = trainings.data ? draftTrainings(trainings.data) : [];
  return (
    <>
      <Link
        to="/verwaltung/schulungen"
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-pill px-2 text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {tcr.back}
      </Link>
      <h1 className="font-heading text-[24px] leading-tight font-bold text-ink md:text-[28px]">{tcr.title}</h1>
      <p className="mt-1 mb-6 text-[14.5px] text-muted">{tcr.sub}</p>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {KINDS.map((k, i) => (
          <KindCard key={k.key} kind={k.key} to={k.to} icon={k.icon} primary={i === 0} />
        ))}
      </div>
      <p className="mt-4 text-[14px] text-muted">
        {tcr.liveExtern}{' '}
        <Link to="/verwaltung/termine?neu=extern" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          {tcr.liveExternLink}
        </Link>
      </p>

      <Card radius="lg" padding="lg" className="mt-6">
        <CardHeader>
          <div>
            <CardTitle>{tcr.drafts}</CardTitle>
            <CardDescription>{tcr.draftsSub}</CardDescription>
          </div>
        </CardHeader>
        {trainings.isPending ? (
          <Loading />
        ) : trainings.isError ? (
          <ErrorPanel error={trainings.error} onRetry={() => trainings.refetch()} />
        ) : drafts.length === 0 ? (
          <p className="text-[14px] text-muted">{tcr.noDrafts}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-box bg-[#F8F9FC] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink">{d.titel}</p>
                  <p className="text-[13px] text-muted">
                    {tcr.draftMeta(
                      d.latest_version_status ? `${adm.status.version[d.latest_version_status] ?? d.latest_version_status} v${d.latest_version_no}` : adm.trainings.noVersion,
                      formatDate(d.created_at),
                    )}
                  </p>
                </div>
                {d.published_version_no && <StatusChip tone="success">{`v${d.published_version_no} veröffentlicht`}</StatusChip>}
                <Button asChild variant="tonal" size="sm">
                  <Link to={`/verwaltung/schulungen/${d.id}`}>{tcr.resume}</Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
