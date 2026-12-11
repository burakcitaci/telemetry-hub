import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { QueryError } from '@/shared/components/view-skeleton';
import { platformFilterSearch } from '@/shared/lib/platform-filters';
import { useAdminResource } from '../use-admin-data';
import type { Team, User } from '../presentation';
import { AdminPageHeader } from '../admin-layout';

interface Overview {
  team: Team;
  members: User[];
  services: string[];
  monitors: { id: string; name: string; enabled: boolean; state?: string; firing: boolean }[];
  ingestion_keys: {
    id: string;
    name: string;
    env?: string;
    expiresAt: number;
    revokedAt?: number;
  }[];
}
const blockStyle =
  'min-w-0 space-y-3 rounded-lg border border-border bg-card p-4 text-card-foreground';
const linkStyle = 'text-sm wrap-anywhere underline underline-offset-4';

export default function TeamOverview() {
  const { teamId = '' } = useParams();
  return <TeamResource key={teamId} teamId={teamId} />;
}

function TeamResource({ teamId }: { teamId: string }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const base = '/org/' + session?.tenantSlug;
  const path = '/admin/teams/' + encodeURIComponent(teamId);
  const overview = useAdminResource<Overview>(path + '/overview');
  if (overview.error)
    return (
      <QueryError
        title="Team overview could not be loaded"
        message={overview.error}
        onRetry={overview.reload}
        isRetrying={overview.loading}
      />
    );
  if (!overview.data) return <p role="status">{t('admin.loading')}</p>;
  return <TeamSummary key={teamId} overview={overview.data} base={base} />;
}

function TeamSummary({ overview, base }: { overview: Overview; base: string }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { team, members, services, monitors, ingestion_keys } = overview;
  const teamQuery = new URLSearchParams({ team: team.id });
  const memberQuery = new URLSearchParams({ teamId: team.id });
  const createQuery = new URLSearchParams({ team: team.id, new: '1' });
  const active = monitors.filter((monitor) => monitor.firing);
  const monitorLink = (monitor: { id: string; name: string }) => (
    <Link
      className={linkStyle}
      to={base + '/monitors?' + new URLSearchParams({ team: team.id, id: monitor.id })}
    >
      {monitor.name}
    </Link>
  );
  return (
    <>
      <AdminPageHeader
        title={team.name}
        description={team.id}
        actions={
          <Button className="h-auto min-h-11 whitespace-normal @2xl/admin:min-h-9" asChild>
            <Link to={base + '/monitors?' + createQuery}>New monitor</Link>
          </Button>
        }
      >
        <nav
          aria-label={t('admin.team')}
          className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 @max-2xl/admin:w-full [&>a]:inline-flex [&>a]:min-h-9 [&>a]:items-center"
        >
          <Link className={linkStyle} to={base + '/admin/teams'}>
            All teams
          </Link>
          <Link className={linkStyle} to={base + '/admin/users?' + memberQuery}>
            Manage members
          </Link>
          <Link className={linkStyle} to={base + '/admin/maintenance?' + memberQuery}>
            {t('admin.scheduleMaintenance')}
          </Link>
          <Link
            className={linkStyle}
            to={{
              pathname: base + '/admin/teams/' + encodeURIComponent(team.id) + '/notifications',
              search: platformFilterSearch(search),
            }}
          >
            {t('admin.teamNotifications')}
          </Link>
        </nav>
      </AdminPageHeader>
      <div className="grid items-start gap-3 @2xl/admin:grid-cols-2">
        <Entries
          title="Members"
          entries={members.map((member) => ({
            id: member.id,
            content: member.email + ' · ' + member.role,
          }))}
        />
        <Entries
          title="Owned services"
          entries={services.map((service) => ({
            id: service,
            content: (
              <Link
                className={linkStyle}
                to={base + '/services/' + encodeURIComponent(service) + '?' + teamQuery}
              >
                {service}
              </Link>
            ),
          }))}
        />
        <Entries
          title="Monitors"
          entries={monitors.map((monitor) => ({
            id: monitor.id,
            content: (
              <>
                {monitorLink(monitor)}{' '}
                <span className="text-muted-foreground">
                  · {monitor.enabled ? (monitor.state ?? 'Pending') : 'Disabled'}
                </span>
              </>
            ),
          }))}
        />
        <Entries
          title="Active alerts"
          entries={active.map((monitor) => ({
            id: monitor.id,
            content: (
              <Link
                className={linkStyle}
                to={base + '/alerts?' + new URLSearchParams({ team: team.id, monitor: monitor.id })}
              >
                {monitor.name}
              </Link>
            ),
          }))}
          footer={
            <Link className={linkStyle} to={base + '/alerts?' + teamQuery}>
              Open team alert history
            </Link>
          }
        />
        <Entries
          title="Ingestion keys"
          entries={ingestion_keys.map((key) => ({
            id: key.id,
            content: (
              <>
                {key.name}{' '}
                <span className="text-muted-foreground">
                  · {key.revokedAt ? 'Revoked' : key.expiresAt <= Date.now() ? 'Expired' : 'Active'}
                  {key.env && ' · ' + key.env}
                </span>
              </>
            ),
          }))}
          footer={
            <Link className={linkStyle} to={base + '/admin/ingestion-keys?' + memberQuery}>
              Manage ingestion keys
            </Link>
          }
        />
      </div>
    </>
  );
}

function Entries({
  title,
  entries,
  footer,
}: {
  title: string;
  entries: { id: string; content: React.ReactNode }[];
  footer?: React.ReactNode;
}) {
  return (
    <section className={blockStyle}>
      <h2 className="font-semibold">{title}</h2>
      {entries.length ? (
        <ul className="space-y-2 text-sm">
          {entries.map((item) => (
            <li key={item.id} className="wrap-anywhere">
              {item.content}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None</p>
      )}
      {footer}
    </section>
  );
}
