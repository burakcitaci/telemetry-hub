import { CalendarClock, ChevronRight, KeyRound, Users, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AdminPageHeader } from './admin-layout';

const sections = [
  { path: 'users', title: 'admin.users', description: 'admin.manageUsersHelp', icon: Users },
  { path: 'teams', title: 'admin.teams', description: 'admin.manageTeamsHelp', icon: UsersRound },
  {
    path: 'ingestion-keys',
    title: 'admin.keys',
    description: 'admin.manageKeysHelp',
    icon: KeyRound,
  },
  {
    path: 'maintenance',
    title: 'admin.maintenance',
    description: 'admin.maintenanceHelp',
    icon: CalendarClock,
  },
] as const;

export function AdminOverview({ basePath, search }: { basePath: string; search: string }) {
  const { t } = useTranslation();
  return (
    <>
      <AdminPageHeader title={t('admin.title')} description={t('admin.subtitle')} />
      <nav
        aria-label={t('admin.title')}
        className="grid gap-3 @lg/admin:grid-cols-2 @min-[64rem]/admin:grid-cols-4"
      >
        {sections.map(({ path, title, description, icon: Icon }) => (
          <Link
            key={path}
            to={{ pathname: `${basePath}/${path}`, search }}
            className="group flex min-w-0 items-start gap-3 rounded-lg border border-border bg-card p-3 text-card-foreground transition-colors hover:border-primary/50 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @lg/admin:flex-col @lg/admin:p-4"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-semibold">
                {t(title)}
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                {t(description)}
              </span>
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}
