import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/shared/api/client';
import { useConfirmAction } from '@/shared/components/confirm-action';
import { FeatureContent } from '@/shared/components/feature-layout';
import { QueryError } from '@/shared/components/view-skeleton';
import { ActionFeedback, AdminFormSheet, AdminHeader } from '../admin-layout';
import { AdminTable } from '../admin-table';
import { FIELD, type Team, type User } from '../presentation';
import { useAdminAction, useAdminList } from '../use-admin-data';
import { userColumns } from './user-columns';
import { AssignUserForm, UserForm } from './user-forms';

export default function UsersPage() {
  const { t } = useTranslation();
  const { refreshSession } = useAuth();
  const [params, setParams] = useSearchParams();
  const users = useAdminList<User>('/admin/users');
  const teams = useAdminList<Team>('/admin/teams');
  const action = useAdminAction(t('admin.actionFailed'));
  const { confirmAction, confirmation } = useConfirmAction();
  const [editor, setEditor] = useState<{
    user?: User;
    assignTo?: Team;
    trigger: HTMLButtonElement;
  }>();
  const teamId = params.get('teamId') ?? '';
  const selectedTeam = teams.rows?.find((team) => team.id === teamId);
  const activeFilter = teamId === '_unassigned' || selectedTeam ? teamId : '';
  const members = activeFilter
    ? users.rows?.filter((user) => (user.teamId ?? '_unassigned') === activeFilter)
    : users.rows;
  const eligible = users.rows?.filter((user) => user.teamId !== teamId) ?? [];
  const title = t(
    editor?.assignTo
      ? 'admin.assignExisting'
      : editor?.user
        ? 'admin.editUser'
        : 'admin.createUser',
  );
  const closeEditor = () => {
    setEditor(undefined);
    action.clearError();
  };

  function openEditor(trigger: HTMLButtonElement, user?: User) {
    action.clearError();
    setEditor({ trigger, user });
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const teamId = String(data.get('teamId') || '');
    const password = String(data.get('password') || '');
    const role = String(data.get('role'));
    const user = editor?.user;
    await action.execute(async () => {
      if (user) {
        await api.patch(`/admin/users/${encodeURIComponent(user.id)}`, {
          role,
          teamId,
          password: password || undefined,
        });
      } else {
        await api.post('/admin/users', {
          email: String(data.get('email')),
          role,
          teamId: teamId || undefined,
          password,
        });
      }
      closeEditor();
      await Promise.allSettled([users.reload(), refreshSession()]);
    });
  }

  async function assignUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = String(new FormData(event.currentTarget).get('userId') ?? '');
    const team = editor?.assignTo;
    if (!team || !id) return;
    await action.execute(async () => {
      await api.patch('/admin/users/' + encodeURIComponent(id), { teamId: team.id });
      closeEditor();
      await Promise.allSettled([users.reload(), refreshSession()]);
    });
  }

  async function removeUser(user: User) {
    if (!(await confirmAction(t('admin.confirmDeleteUser', { email: user.email })))) return;
    await action.execute(async () => {
      await api.delete(`/admin/users/${encodeURIComponent(user.id)}`);
      await Promise.allSettled([users.reload(), refreshSession()]);
    });
  }

  const columns = userColumns({
    t,
    teams: teams.rows,
    busy: action.busy,
    onEdit: openEditor,
    onDelete: (user) => void removeUser(user),
  });

  return (
    <>
      <AdminHeader
        title={t('admin.users')}
        description={t('admin.manageUsersHelp')}
        action={t('admin.createUser')}
        disabled={action.busy || !users.rows || !teams.rows}
        onAction={openEditor}
      >
        <label className="grid w-full min-w-0 gap-1.5 text-sm @2xl/admin:inline-flex @2xl/admin:w-auto @2xl/admin:items-center">
          <span>{t('admin.filterTeam')}</span>
          <select
            className={FIELD + ' h-11 px-2 @2xl/admin:h-9'}
            value={activeFilter}
            disabled={!teams.rows}
            onChange={(event) => {
              const next = new URLSearchParams(params);
              if (event.target.value) next.set('teamId', event.target.value);
              else next.delete('teamId');
              setParams(next);
            }}
          >
            <option value="">{t('admin.allTeams')}</option>
            <option value="_unassigned">{t('admin.noTeam')}</option>
            {teams.rows?.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        {selectedTeam && (
          <Button
            size="sm"
            variant="outline"
            className="h-auto min-h-11 whitespace-normal @max-2xl/admin:w-full @2xl/admin:min-h-9"
            disabled={action.busy || !eligible.length}
            onClick={(event) => {
              action.clearError();
              setEditor({ trigger: event.currentTarget, assignTo: selectedTeam });
            }}
          >
            {t('admin.assignExisting')}
          </Button>
        )}
      </AdminHeader>
      <FeatureContent>
        {!editor && <ActionFeedback error={action.error} saved={action.saved} />}
        {teams.error && (
          <QueryError
            title={t('admin.loadTeamsFailed')}
            message={teams.error}
            onRetry={teams.reload}
            isRetrying={teams.loading}
          />
        )}
        <AdminTable
          {...users}
          rows={members}
          columns={columns}
          titleColumn="email"
          searchPlaceholder={t('admin.searchUsers')}
          emptyLabel={t(activeFilter ? 'admin.noMatchingMembers' : 'admin.noUsers')}
        />
      </FeatureContent>
      <AdminFormSheet
        title={title}
        description={t('admin.manageUsersHelp')}
        open={!!editor}
        busy={action.busy}
        error={action.error}
        onClose={closeEditor}
        returnFocus={editor?.trigger ?? null}
      >
        {editor?.assignTo ? (
          <AssignUserForm
            team={editor.assignTo}
            users={eligible}
            busy={action.busy}
            onSubmit={(event) => void assignUser(event)}
            onClose={closeEditor}
          />
        ) : (
          editor && (
            <UserForm
              user={editor.user}
              defaultTeam={selectedTeam?.id}
              teams={teams.rows ?? []}
              busy={action.busy}
              onSubmit={(event) => void saveUser(event)}
              onClose={closeEditor}
            />
          )
        )}
      </AdminFormSheet>
      {confirmation}
    </>
  );
}
