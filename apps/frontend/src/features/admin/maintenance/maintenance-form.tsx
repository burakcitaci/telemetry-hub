import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { AdminFormActions } from '../admin-layout';
import { FIELD, LABEL, type Team } from '../presentation';

interface MaintenanceFormProps {
  teams: Team[];
  initialTeam: string;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function MaintenanceForm({
  teams,
  initialTeam,
  busy,
  onSubmit,
  onClose,
}: MaintenanceFormProps) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.maintenanceName')}</span>
          <Input name="name" required maxLength={120} />
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.team')}</span>
          <select name="team_id" defaultValue={initialTeam} className={FIELD + ' block h-9 px-2'}>
            <option value="">{t('admin.anyMaintenanceTeam')}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.maintenanceService')}</span>
          <Input name="service" maxLength={255} placeholder={t('admin.anyMaintenanceService')} />
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.maintenanceStartLocal')}</span>
          <Input name="starts_at" type="datetime-local" required />
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.maintenanceEndLocal')}</span>
          <Input name="ends_at" type="datetime-local" required />
        </label>
        <AdminFormActions label={t('admin.scheduleMaintenance')} busy={busy} onClose={onClose} />
      </fieldset>
    </form>
  );
}
