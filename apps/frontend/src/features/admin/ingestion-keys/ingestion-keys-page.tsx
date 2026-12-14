import { Plug } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/shared/api/client';
import { useConfirmAction } from '@/shared/components/confirm-action';
import { FeatureContent } from '@/shared/components/feature-layout';
import { QueryError } from '@/shared/components/view-skeleton';
import { ActionFeedback, AdminPageHeader } from '../admin-layout';
import { AdminTable } from '../admin-table';
import type { Team } from '../presentation';
import { useAdminAction, useAdminList } from '../use-admin-data';
import { ingestionKeyColumns, type IngestionKey } from './ingestion-key-columns';

export default function IngestionKeysPage() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const { confirmAction, confirmation } = useConfirmAction();
  const keys = useAdminList<IngestionKey>('/admin/ingestion-keys');
  const teams = useAdminList<Team>('/admin/teams');
  const action = useAdminAction(t('admin.actionFailed'));
  const [params] = useSearchParams();
  const teamId = params.get('teamId');

  async function revoke(key: IngestionKey) {
    const team = teams.rows?.find((team) => team.id === key.teamId)?.name ?? key.teamId;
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
      <AdminPageHeader
        title={t('admin.keys')}
        description={t('admin.manageKeysHelp')}
        actions={
          session && (
            <Button asChild size="sm" className="h-auto min-h-control-small whitespace-normal">
              <Link
                to={{
                  pathname: `/org/${session.tenantSlug}/connect`,
                  search: teamId ? new URLSearchParams({ teamId }).toString() : '',
                }}
              >
                <Plug aria-hidden="true" /> {t('connect.title')}
              </Link>
            </Button>
          )
        }
      />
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
        <ActionFeedback error={action.error} saved={action.saved} />
        <AdminTable
          {...keys}
          columns={columns}
          searchPlaceholder={t('admin.searchKeys')}
          enableColumnVisibility={false}
          emptyLabel={t('admin.noKeys')}
        />
      </FeatureContent>
      {confirmation}
    </>
  );
}
