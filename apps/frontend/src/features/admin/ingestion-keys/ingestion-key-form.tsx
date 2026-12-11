import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { AdminFormActions } from '../admin-layout';
import { LABEL } from '../presentation';

const DEFAULT_VALIDITY_DAYS = 30;

interface IngestionKeyFormProps {
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function IngestionKeyForm({ busy, onSubmit, onClose }: IngestionKeyFormProps) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit}>
      <fieldset className="grid min-w-0 gap-4" disabled={busy}>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.keyName')}</span>
          <Input name="name" required pattern=".*\S.*" maxLength={100} placeholder="orders-api" />
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.validityDays')}</span>
          <Input
            name="expiresInDays"
            type="number"
            min={1}
            max={3650}
            defaultValue={DEFAULT_VALIDITY_DAYS}
            required
          />
        </label>
        <AdminFormActions label={t('admin.generateKey')} busy={busy} onClose={onClose} />
      </fieldset>
    </form>
  );
}
