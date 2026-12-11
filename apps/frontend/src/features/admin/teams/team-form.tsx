import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { AdminFormActions } from '../admin-layout';
import { LABEL, type Team } from '../presentation';

interface TeamFormProps {
  team?: Team;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function TeamForm({ team, busy, onSubmit, onClose }: TeamFormProps) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <TeamFields team={team} />
        <AdminFormActions
          label={t(team ? 'admin.save' : 'admin.createTeam')}
          busy={busy}
          onClose={onClose}
        />
      </fieldset>
    </form>
  );
}

function teamSlug(name: string) {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');
}

function TeamFields({ team }: { team?: Team }) {
  const { t } = useTranslation();
  const [name, setName] = useState(team?.name ?? '');
  const [manualSlug, setManualSlug] = useState<string>();
  return (
    <>
      <label className="grid gap-1.5">
        <span className={LABEL}>{t('admin.teamName')}</span>
        <Input
          name="name"
          required
          maxLength={100}
          placeholder="Platform Engineering"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="grid gap-1.5">
        <span className={LABEL}>{t('admin.teamSlug')}</span>
        <Input
          name="id"
          required
          readOnly={!!team}
          maxLength={64}
          pattern="(?!all$)[a-z0-9][a-z0-9._\-]{0,63}"
          value={team?.id ?? manualSlug ?? teamSlug(name)}
          onChange={(event) => setManualSlug(event.target.value)}
        />
        <span className="text-xs text-muted-foreground">{t('admin.teamSlugHelp')}</span>
      </label>
    </>
  );
}
