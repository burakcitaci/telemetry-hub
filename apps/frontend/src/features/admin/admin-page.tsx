import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/auth-context';
import { FeaturePage } from '@/shared/components/feature-layout';
import { RouteErrorBoundary } from '@/shared/components/route-error-boundary';
import { ViewSkeleton } from '@/shared/components/view-skeleton';
import { platformFilterSearch } from '@/shared/lib/platform-filters';
import { AdminOverview } from './admin-overview';

const UsersPage = lazy(() => import('./users/users-page'));
const TeamsPage = lazy(() => import('./teams/teams-page'));
const TeamOverview = lazy(() => import('./teams/team-overview'));
const TeamNotificationsPage = lazy(() => import('./teams/team-notifications-page'));
const IngestionKeysPage = lazy(() => import('./ingestion-keys/ingestion-keys-page'));
const MaintenancePage = lazy(() => import('./maintenance/maintenance-page'));

export default function AdminPage() {
  const { session } = useAuth();
  if (session?.role !== 'admin')
    return <Navigate to={session ? `/org/${session.tenantSlug}/metrics` : '/login'} replace />;

  return <AdminRoutes key={session.tenantSlug} tenant={session.tenantSlug} />;
}

function AdminRoutes({ tenant }: { tenant: string }) {
  const { t } = useTranslation();
  const location = useLocation();
  const [createdKey, setCreatedKey] = useState('');
  const basePath = `/org/${tenant}/admin`;
  const search = platformFilterSearch(location.search);
  const overview = location.pathname.replace(/\/$/, '') === basePath;

  return (
    <main className="min-w-0">
      <FeaturePage className="@container/admin space-y-4 px-3 md:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground wrap-anywhere">
          {!overview && (
            <Link
              to={{ pathname: basePath, search }}
              className="inline-flex min-h-9 items-center gap-2 rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              {t('admin.title')}
            </Link>
          )}
          <span className="text-xs font-medium uppercase tracking-wide">
            {t('admin.organization', { name: tenant })}
          </span>
        </div>
        <RouteErrorBoundary>
          <Suspense fallback={<ViewSkeleton variant="list" label={t('admin.loading')} />}>
            <Routes>
              <Route index element={<AdminOverview basePath={basePath} search={search} />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="teams/:teamId" element={<TeamOverview />} />
              <Route path="teams/:teamId/notifications" element={<TeamNotificationsPage />} />
              <Route path="maintenance" element={<MaintenancePage />} />
              <Route
                path="ingestion-keys"
                element={
                  <IngestionKeysPage createdKey={createdKey} setCreatedKey={setCreatedKey} />
                }
              />
              <Route path="*" element={<Navigate to={{ pathname: basePath, search }} replace />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </FeaturePage>
    </main>
  );
}
