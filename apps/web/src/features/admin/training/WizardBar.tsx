import { ArrowRight, ChevronLeft } from 'lucide-react';
import { adm } from '@/i18n/admin';
import { Button } from '@/components/ui';
import type { OpenItem, WizardStep } from '@/features/admin/wizard';

const w = adm.wizard;

/**
 * Schwebende Leiste am Seitenende des Assistenten: Zurück · „Noch offen“ · Weiter.
 * Sticky statt fixed, damit sie in der Inhaltsspalte bleibt (Seitenleiste wird nicht verdeckt).
 */
export function WizardBar({
  step,
  open,
  onBack,
  onNext,
  onJump,
}: {
  step: WizardStep;
  open: OpenItem[];
  onBack: () => void;
  /** Fehlt im letzten Schritt – dort lädt die Karte „Einladen“ ein. */
  onNext?: () => void;
  onJump: (step: WizardStep) => void;
}) {
  const next = step < 5 ? w.steps[step] : null;
  return (
    <section
      aria-label={w.bar.label}
      data-testid="wizard-bar"
      className="sticky bottom-2.5 z-20 mt-6 flex flex-wrap items-center gap-2.5 rounded-[26px] bg-surface py-2.5 pr-2.5 pl-2.5 shadow-float md:bottom-5 md:flex-nowrap md:gap-3 md:rounded-card-lg md:py-3 md:pr-3"
    >
      <Button variant="ghost" onClick={onBack} className="px-3">
        <ChevronLeft aria-hidden="true" className="size-4" />
        {adm.common.back}
      </Button>
      <div className="order-last flex min-w-0 basis-full flex-wrap items-center gap-1.5 px-2 md:order-none md:basis-auto md:flex-1 md:flex-nowrap md:overflow-hidden">
        {open.length === 0 ? (
          <span className="text-[14px] font-semibold text-success-text">{w.bar.allDone}</span>
        ) : (
          <>
            <span className="shrink-0 text-[13px] font-semibold text-muted">{w.bar.open}</span>
            {open.map((item) => (
              <button
                key={item.text}
                type="button"
                onClick={() => onJump(item.step)}
                title={item.text}
                className="min-h-8 max-w-full truncate rounded-pill bg-warn-soft px-3 text-[13px] font-semibold text-warn-text hover:underline"
              >
                {w.bar.short[item.text] ?? item.text}
              </button>
            ))}
          </>
        )}
      </div>
      <span className="flex-1 md:hidden" />
      {onNext && next && (
        <Button onClick={onNext}>
          {w.next(next)}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      )}
    </section>
  );
}
