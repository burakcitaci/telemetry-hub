import { Link, useSearchParams } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/auth-context';
import { api, unwrap } from '@/shared/api/client';
import { useConfirmAction } from '@/shared/components/confirm-action';
import { FeatureContent } from '@/shared/components/feature-layout';
import { QueryError } from '@/shared/components/view-skeleton';
import { ActionFeedback, AdminFormSheet, AdminHeader } from '../admin-layout';
import { AdminTable } from '../admin-table';
import { FIELD, type Team } from '../presentation';
import { useAdminAction, useAdminList } from '../use-admin-data';
import { ingestionKeyColumns, type IngestionKey } from './ingestion-key-columns';
import { GeneratedKey } from './generated-key';
import { IngestionKeyForm } from './ingestion-key-form';

export default function IngestionKeysPage({
  createdKey,
  setCreatedKey,
}: {
  createdKey: string;
  setCreatedKey: (key: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const { confirmAction, confirmation } = useConfirmAction();
  const keys = useAdminList<IngestionKey>('/admin/ingestion-keys');
  const teams = useAdminList<Team>('/admin/teams');
  const action = useAdminAction(t('admin.actionFailed'));
  const [params] = useSearchParams();
  const [selectedTeam, setSelectedTeam] = useState(params.get('teamId') ?? '');
  const availableTeams = teams.rows ?? [];
  const defaultTeam =
    availableTeams.length === 1
      ? availableTeams[0]
      : availableTeams.find((team) => team.id === session?.teamId);
  const teamId = availableTeams.find((team) => team.id === selectedTeam)?.id ?? defaultTeam?.id;
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const closeForm = () => {
    setTrigger(null);
    action.clearError();
  };

  async function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId) return;
    const data = new FormData(event.currentTarget);
    await action.execute(async () => {
      const response = await api.post('/admin/ingestion-keys', {
        name: String(data.get('name')).trim(),
        teamId,
        expiresInDays: Number(data.get('expiresInDays')),
      });
      setCreatedKey(unwrap<{ key: string }>(response.data).key);
      await keys.reload();
      closeForm();
    });
  }

  async function revoke(key: IngestionKey) {
    const team = availableTeams.find((team) => team.id === key.teamId)?.name ?? key.teamId;
    if (!(await confirmAction(t('admin.confirmRevokeKey', { name: key.name, team })))) return;
    await action.execute(async () => {
      await api.delete(`/admin/ingestion-keys/${encodeURIComponent(key.id)}`);
      await keys.reload();
    });
  }

  const columns = ingestionKeyColumns({
    t,
    language: i18n.language,
    busy: action.busy,
    onRevoke: (key) => void revoke(key),
  });

  return (
    <>
      <AdminHeader
        title={t('admin.keys')}
        description={t('admin.manageKeysHelp')}
        action={t('admin.generateKey')}
        disabled={action.busy || !keys.rows || !teamId}
        onAction={(button) => {
          action.clearError();
          setTrigger(button);
        }}
      >
        {availableTeams.length > 1 && (
          <label className="grid w-full min-w-0 gap-1.5 text-sm @2xl/admin:inline-flex @2xl/admin:w-auto @2xl/admin:items-center">
            <span>{t('admin.newKeyTeam')}</span>
            <select
              name="keyOwner"
              className={`${FIELD} h-11 px-2 @2xl/admin:h-9`}
              value={teamId ?? ''}
              disabled={action.busy}
              onChange={(event) => setSelectedTeam(event.target.value)}
            >
              <option value="" disabled>
                {t('admin.chooseTeam')}
              </option>
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </AdminHeader>
      <FeatureContent>
        {teams.error && (
          <QueryError
            title={t('admin.loadTeamsFailed')}
            message={teams.error}
            onRetry={teams.reload}
            isRetrying={teams.loading}
          />
        )}
        {teams.rows?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('admin.teamRequiredForKey')}</p>
        )}
        {!trigger && <ActionFeedback error={action.error} saved={action.saved && !createdKey} />}
        {session && (
          <Link className="text-sm underline" to={'/org/' + session.tenantSlug + '/connect'}>
            {t('connect.title')}
          </Link>
        )}
        {createdKey && (
          <GeneratedKey key={createdKey} value={createdKey} onDismiss={() => setCreatedKey('')} />
        )}
        <AdminTable
          {...keys}
          columns={columns}
          searchPlaceholder={t('admin.searchKeys')}
          enableColumnVisibility={false}
          emptyLabel={t('admin.noKeys')}
        />
      </FeatureContent>
      <AdminFormSheet
        title={t('admin.generateKey')}
        description={t('admin.keyFormHelp')}
        open={!!trigger}
        busy={action.busy}
        error={action.error}
        onClose={closeForm}
        returnFocus={trigger}
      >
        <IngestionKeyForm
          busy={action.busy}
          onSubmit={(event) => void createKey(event)}
          onClose={closeForm}
        />
      </AdminFormSheet>
      {confirmation}
    </>
  );
}
