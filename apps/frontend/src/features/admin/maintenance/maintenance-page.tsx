import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/shared/api/client';
import { useConfirmAction } from '@/shared/components/confirm-action';
import { FeatureContent } from '@/shared/components/feature-layout';
import { QueryError } from '@/shared/components/view-skeleton';
import { ActionFeedback, AdminFormSheet, AdminHeader } from '../admin-layout';
import { AdminTable } from '../admin-table';
import type { Team } from '../presentation';
import { useAdminAction, useAdminList } from '../use-admin-data';
import { maintenanceColumns, type MaintenanceWindow } from './maintenance-columns';
import { MaintenanceForm } from './maintenance-form';

const endpoint = '/admin/maintenance';

export default function MaintenancePage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const windows = useAdminList<MaintenanceWindow>(endpoint);
  const teams = useAdminList<Team>('/admin/teams');
  const action = useAdminAction(t('admin.maintenanceActionFailed'));
  const { confirmAction, confirmation } = useConfirmAction();
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  function closeForm() {
    setTrigger(null);
    action.clearError();
  }

  async function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await action.execute(async () => {
      await api.post(endpoint, {
        name: fields.get('name'),
        team_id: fields.get('team_id') || undefined,
        service: fields.get('service') || undefined,
        starts_at: new Date(String(fields.get('starts_at'))).toISOString(),
        ends_at: new Date(String(fields.get('ends_at'))).toISOString(),
      });
      await windows.reload();
      closeForm();
    });
  }

  async function cancel(item: MaintenanceWindow) {
    if (!(await confirmAction(t('admin.confirmCancelWindow', { name: item.name })))) return;
    await action.execute(async () => {
      await api.post(endpoint + '/' + encodeURIComponent(item.id) + '/cancel');
      await windows.reload();
    });
  }

  const columns = maintenanceColumns({
    t,
    language: i18n.language,
    now,
    busy: action.busy,
    onCancel: (item) => void cancel(item),
  });

  return (
    <>
      <AdminHeader
        title={t('admin.maintenance')}
        description={t('admin.maintenanceHelp')}
        action={t('admin.scheduleMaintenance')}
        disabled={!teams.rows || action.busy}
        onAction={(button) => {
          action.clearError();
          setTrigger(button);
        }}
      />
      <FeatureContent>
        {!trigger && <ActionFeedback error={action.error} saved={action.saved} />}
        {teams.error && (
          <QueryError
            title={t('admin.loadTeamsFailed')}
            message={teams.error}
            onRetry={teams.reload}
            isRetrying={teams.loading}
          />
        )}
        <AdminTable
          {...windows}
          columns={columns}
          searchPlaceholder={t('admin.searchWindows')}
          emptyLabel={t('admin.noMaintenanceWindows')}
        />
      </FeatureContent>
      <AdminFormSheet
        title={t('admin.scheduleMaintenance')}
        description={t('admin.scheduleMaintenanceHelp')}
        open={!!trigger}
        busy={action.busy}
        error={action.error}
        onClose={closeForm}
        returnFocus={trigger}
      >
        {trigger && teams.rows && (
          <MaintenanceForm
            teams={teams.rows}
            initialTeam={params.get('teamId') ?? ''}
            busy={action.busy}
            onSubmit={(event) => void schedule(event)}
            onClose={closeForm}
          />
        )}
      </AdminFormSheet>
      {confirmation}
    </>
  );
}
