import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/shared/api/client';
import { useConfirmAction } from '@/shared/components/confirm-action';
import { FeatureContent } from '@/shared/components/feature-layout';
import { platformFilterSearch } from '@/shared/lib/platform-filters';
import { ActionFeedback, AdminFormSheet, AdminHeader } from '../admin-layout';
import { AdminTable } from '../admin-table';
import type { Team, User } from '../presentation';
import { useAdminAction, useAdminList } from '../use-admin-data';
import { teamColumns } from './team-columns';
import { TeamForm } from './team-form';

export default function TeamsPage() {
  const { t } = useTranslation();
  const { refreshSession, session } = useAuth();
  const { search } = useLocation();
  const base = '/org/' + session?.tenantSlug;
  const users = useAdminList<User>('/admin/users');
  const teams = useAdminList<Team>('/admin/teams');
  const action = useAdminAction(t('admin.actionFailed'));
  const { confirmAction, confirmation } = useConfirmAction();
  const [editor, setEditor] = useState<{ trigger: HTMLButtonElement; team?: Team }>();
  const trigger = editor?.trigger ?? null;
  const closeForm = () => {
    setEditor(undefined);
    action.clearError();
  };

  function openEditor(trigger: HTMLButtonElement, team?: Team) {
    action.clearError();
    setEditor({ trigger, team });
  }

  async function saveTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await action.execute(async () => {
      const name = String(data.get('name') ?? '').trim();
      if (editor?.team)
        await api.patch('/admin/teams/' + encodeURIComponent(editor.team.id), { name });
      else await api.post('/admin/teams', { id: data.get('id'), name });
      closeForm();
      await Promise.allSettled([teams.reload(), refreshSession()]);
    });
  }

  async function removeTeam(team: Team) {
    if (!(await confirmAction(t('admin.confirmDeleteTeam', { name: team.name })))) return;
    await action.execute(async () => {
      await api.delete(`/admin/teams/${encodeURIComponent(team.id)}`);
      await Promise.allSettled([teams.reload(), refreshSession()]);
    });
  }

  const columns = teamColumns({
    t,
    base,
    search,
    users: users.rows,
    busy: action.busy,
    onEdit: openEditor,
    onDelete: (team) => void removeTeam(team),
  });

  return (
    <>
      <AdminHeader
        title={t('admin.teams')}
        titleActions={
          <Button size="sm" variant="outline" asChild>
            <Link
              to={{ pathname: base + '/admin/maintenance', search: platformFilterSearch(search) }}
            >
              {t('admin.maintenance')}
            </Link>
          </Button>
        }
        description={t('admin.manageTeamsHelp')}
        action={t('admin.createTeam')}
        disabled={action.busy || !teams.rows}
        onAction={openEditor}
      />
      <FeatureContent>
        {!trigger && <ActionFeedback error={action.error} saved={action.saved} />}
        <AdminTable
          {...teams}
          columns={columns}
          searchPlaceholder={t('admin.searchTeams')}
          emptyLabel={t('admin.noTeams')}
        />
      </FeatureContent>
      <AdminFormSheet
        title={t(editor?.team ? 'admin.editTeam' : 'admin.createTeam')}
        description={t('admin.manageTeamsHelp')}
        open={!!trigger}
        busy={action.busy}
        error={action.error}
        onClose={closeForm}
        returnFocus={trigger}
      >
        {editor && (
          <TeamForm
            key={editor.team?.id ?? 'new'}
            team={editor.team}
            busy={action.busy}
            onSubmit={(event) => void saveTeam(event)}
            onClose={closeForm}
          />
        )}
      </AdminFormSheet>
      {confirmation}
    </>
  );
}
