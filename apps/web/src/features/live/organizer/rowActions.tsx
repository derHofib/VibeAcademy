import { useState } from 'react';
import { Button } from '@/components/ui';
import { tl } from '@/i18n/live';
import type { AttendanceRow } from '../api';
import { LiveDialog } from '../components/LiveDialog';
import type { useOrganizerActions } from './useOrganizerLive';

type Actions = ReturnType<typeof useOrganizerActions>;
type Notify = (text: string, tone?: 'success' | 'danger') => void;

const t = tl.org.row;

/**
 * Ein- und Auschecken durch den Trainer: Einchecken sofort mit Rückmeldung, Auschecken mit Rückfrage
 * (die Endzeit lässt sich nicht zurücknehmen, die Person kann aber wieder einchecken).
 */
export function useRowActions(actions: Actions, notify: Notify) {
  const [outRow, setOutRow] = useState<AttendanceRow | null>(null);
  const busy = actions.staffScan.isPending;

  const scan = async (r: AttendanceRow, direction: 'in' | 'out') => {
    try {
      await actions.staffScan.mutateAsync({ personId: r.personId, direction, method: 'trainer' });
      notify(direction === 'in' ? t.checkedIn(r.personName) : t.checkedOut(r.personName));
    } catch (e) {
      notify((e as Error).message, 'danger');
    }
  };

  const dialog = (
    <LiveDialog
      open={!!outRow}
      onOpenChange={(o) => !o && setOutRow(null)}
      title={outRow ? t.checkOutTitle(outRow.personName) : ''}
      description={t.checkOutText}
      actions={
        <>
          <Button variant="tonal" size="lg" onClick={() => setOutRow(null)}>
            {tl.common.cancel}
          </Button>
          <Button
            size="lg"
            disabled={busy}
            onClick={async () => {
              const r = outRow;
              setOutRow(null);
              if (r) await scan(r, 'out');
            }}
          >
            {t.checkOutConfirm}
          </Button>
        </>
      }
    />
  );

  return { busy, checkIn: (r: AttendanceRow) => void scan(r, 'in'), askCheckOut: setOutRow, dialog };
}
