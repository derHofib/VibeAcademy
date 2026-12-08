import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Copy } from 'lucide-react';
import { post } from '@/lib/api';
import { adm } from '@/i18n/admin';
import { Button } from '@/components/ui';
import { qk } from '@/features/admin/api';

const t = adm.trainings;

/**
 * Schulung duplizieren: legt eine Kopie (Grunddaten, Regeln, Fragen, PDF) als Entwurf an
 * und öffnet sie in Schritt 1, damit der Titel angepasst werden kann.
 */
export function DuplicateButton({
  trainingId,
  titel,
  compact = false,
  onError,
}: {
  trainingId: string;
  titel: string;
  /** Nur Symbol + Text klein (Tabellenzeile) */
  compact?: boolean;
  onError?: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const dup = useMutation({
    mutationFn: () => post<{ id: string }>(`/trainings/${trainingId}/duplicate`),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.trainings });
      navigate(`/verwaltung/schulungen/${r.id}?schritt=1`, { state: { notice: t.duplicated } });
    },
    onError: () => onError?.(t.duplicateFailed),
  });
  const label = dup.isPending ? t.duplicating : t.duplicate;
  if (compact) {
    return (
      <button
        type="button"
        onClick={() => dup.mutate()}
        disabled={dup.isPending}
        aria-label={t.duplicateAria(titel)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-pill px-3 text-[13px] font-semibold text-accent-text hover:bg-accent-soft disabled:opacity-60"
      >
        <Copy aria-hidden="true" className="size-4" />
        {label}
      </button>
    );
  }
  return (
    <Button variant="secondary" size="sm" onClick={() => dup.mutate()} disabled={dup.isPending}>
      <Copy aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
