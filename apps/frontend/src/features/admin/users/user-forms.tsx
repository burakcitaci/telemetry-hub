import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { AdminFormActions } from '../admin-layout';
import { FIELD, LABEL, type Team, type User } from '../presentation';

interface UserFormProps {
  user?: User;
  defaultTeam?: string;
  teams: Team[];
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function UserForm({ user, defaultTeam, teams, busy, onSubmit, onClose }: UserFormProps) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit}>
      <fieldset className="grid min-w-0 gap-4" disabled={busy}>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('auth.email')}</span>
          <Input
            name="email"
            type="email"
            required
            readOnly={!!user}
            defaultValue={user?.email}
            maxLength={254}
            autoComplete="off"
          />
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t(user ? 'admin.newPassword' : 'admin.password')}</span>
          <Input
            name="password"
            type="password"
            required={!user}
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
          />
          <span className="text-xs text-muted-foreground">{t('admin.passwordHelp')}</span>
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.role')}</span>
          <select name="role" defaultValue={user?.role ?? 'user'} className={`${FIELD} h-9 px-2`}>
            <option value="user">{t('admin.member')}</option>
            <option value="admin">{t('admin.orgAdmin')}</option>
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.teamMembership')}</span>
          <select
            name="teamId"
            defaultValue={user ? (user.teamId ?? '') : (defaultTeam ?? '')}
            className={`${FIELD} h-9 px-2`}
          >
            <option value="">{t('admin.noTeam')}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <AdminFormActions
          label={t(user ? 'admin.save' : 'admin.createUser')}
          busy={busy}
          onClose={onClose}
        />
      </fieldset>
    </form>
  );
}

export function AssignUserForm({
  team,
  users,
  busy,
  onSubmit,
  onClose,
}: Pick<UserFormProps, 'busy' | 'onSubmit' | 'onClose'> & { team: Team; users: User[] }) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy} className="grid gap-4">
        <p className="text-sm">{t('admin.assignHelp', { team: team.name })}</p>
        <label className="grid gap-1.5">
          <span className={LABEL}>{t('admin.users')}</span>
          <select required name="userId" defaultValue="" className={FIELD + ' h-9 px-2'}>
            <option value="" disabled>
              {t('admin.selectUser')}
            </option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.email}
              </option>
            ))}
          </select>
        </label>
        <AdminFormActions label={t('admin.assignExisting')} busy={busy} onClose={onClose} />
      </fieldset>
    </form>
  );
}
