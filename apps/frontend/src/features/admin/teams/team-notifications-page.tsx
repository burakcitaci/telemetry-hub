import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { api } from '@/shared/api/client';
import { FeaturePanel } from '@/shared/components/feature-layout';
import { QueryError, ViewSkeleton } from '@/shared/components/view-skeleton';
import { platformFilterSearch } from '@/shared/lib/platform-filters';
import { ActionFeedback, AdminPageHeader } from '../admin-layout';
import { FIELD } from '../presentation';
import { useAdminAction, useAdminResource } from '../use-admin-data';

interface Routing {
  destination: string | null;
  options: string[];
  tests: { id: string; destination: string; at: string; status: string }[];
}

export default function TeamNotificationsPage() {
  const { teamId = '', tenant } = useParams();
  const { search } = useLocation();
  const { t } = useTranslation();
  const teamPath = '/teams/' + encodeURIComponent(teamId);
  return (
    <>
      <AdminPageHeader title={t('admin.teamNotifications')} description={teamId}>
        <Link
          className="inline-flex min-h-9 items-center text-sm underline underline-offset-4"
          to={{
            pathname: '/org/' + tenant + '/admin' + teamPath,
            search: platformFilterSearch(search),
          }}
        >
          {t('admin.backToTeam')}
        </Link>
      </AdminPageHeader>
      <NotificationSettings key={teamId} endpoint={'/admin' + teamPath + '/notifications'} />
    </>
  );
}

function NotificationSettings({ endpoint }: { endpoint: string }) {
  const { t } = useTranslation();
  const routing = useAdminResource<Routing>(endpoint);
  const action = useAdminAction('Notification settings could not be updated.');

  async function save(destination: string | null) {
    await action.execute(async () => {
      await api.patch(endpoint, { destination });
      await routing.reload();
    });
  }

  async function sendTest() {
    await action.execute(async () => {
      await api.post(endpoint + '/test');
      await routing.reload();
    });
  }

  if (routing.error) {
    return (
      <QueryError message={routing.error} onRetry={routing.reload} isRetrying={routing.loading} />
    );
  }
  if (!routing.data) {
    return <ViewSkeleton showHeader={false} variant="list" label={t('admin.loading')} />;
  }

  return (
    <FeaturePanel className="max-w-2xl space-y-4 rounded-lg border border-border p-3 @sm/admin:p-4">
      <RoutingForm
        key={routing.data.destination ?? ''}
        routing={routing.data}
        busy={action.busy}
        onSave={(destination) => void save(destination)}
        onTest={() => void sendTest()}
      />
      <ActionFeedback error={action.error} />
    </FeaturePanel>
  );
}

function RoutingForm({
  routing,
  busy,
  onSave,
  onTest,
}: {
  routing: Routing;
  busy: boolean;
  onSave: (value: string | null) => void;
  onTest: () => void;
}) {
  const [selected, setSelected] = useState(routing.destination ?? '');
  const available = !selected || routing.options.includes(selected);
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (available) onSave(selected || null);
        }}
        className="space-y-2"
      >
        <label className="block text-sm">
          Default destination
          <select
            name="destination"
            value={selected}
            disabled={busy}
            onChange={(event) => setSelected(event.target.value)}
            className={FIELD + ' mt-1 block h-11 px-2 @md:h-9'}
          >
            <option value="">Deployment default</option>
            {routing.destination && !routing.options.includes(routing.destination) && (
              <option value={routing.destination} disabled>
                {routing.destination} (unavailable)
              </option>
            )}
            {routing.options.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {!routing.options.length && (
          <p className="text-xs text-muted-foreground">
            No named webhook destinations are configured for this organization.
          </p>
        )}
        <div className="grid gap-2 @md:flex @md:flex-wrap [&>button]:h-auto [&>button]:min-h-11 [&>button]:whitespace-normal @md:[&>button]:min-h-9">
          <Button type="submit" size="sm" disabled={busy || !available}>
            Save routing
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={
              busy || !routing.destination || !routing.options.includes(routing.destination)
            }
            onClick={onTest}
          >
            Send test to saved destination
          </Button>
        </div>
      </form>
      {!!routing.tests.length && (
        <ul className="space-y-1 text-xs wrap-anywhere" aria-label="Test delivery history">
          {routing.tests.map((receipt) => (
            <li key={receipt.id}>
              {new Date(receipt.at).toLocaleString()} · {receipt.destination} · {receipt.status}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
