import { canonicalMonitor } from '../canonical';
import { CanonicalMonitorEditor } from './canonical-monitor-editor';
import { CanonicalMonitorDetail } from './canonical-monitor-detail';
import { Alert,AlertDescription } from '@/components/ui/alert';
import {
AlertDialog,
AlertDialogAction,
AlertDialogCancel,
AlertDialogContent,
AlertDialogDescription,
AlertDialogFooter,
AlertDialogHeader,
AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { AppFilterSidebar } from '@/shared/components/app-filter-sidebar';
import { FeatureRefreshButton } from '@/shared/components/feature-actions';
import { FeatureHeader } from '@/shared/components/feature-header';
import {
FeatureBody,
FeatureContent,
FeatureEmptyState,
FeatureLoading,
FeaturePage,
FeaturePanel
} from '@/shared/components/feature-layout';
import {
AlertCircle,
Bell,
Plus,
X,
} from 'lucide-react';
import { useState } from 'react';
import type { useMonitors } from '../hooks/use-monitors';

import {
Sheet,
SheetContent,
SheetDescription,
SheetTitle,
} from '@/components/ui/sheet';
import {
MonitorDetail,
MonitorForm,
MonitorRow
} from '@/features/monitors/components/monitors-components';

type MonitorsViewProps = ReturnType<typeof useMonitors>;

export function MonitorsView({
  monitors,
  setMonitors,
  loading,
  saving,
  evaluatingId,
  handleEvaluate,
  refresh,
  error,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  typeFilter,
  setTypeFilter,
  sidebarOpen,
  setSidebarOpen,
  setOpenId,
  creating,
  initialTeam,
  setInitialTeam,
  handleCanonicalSaved,
  setCreating,
  events,
  seriesById,
  filtered,
  statusCounts,
  toggleStatusFilter,
  toggleTypeFilter,
  handleToggleMute,
  handleDelete,
  handleSave,
  openMonitor,
  datadogForOpen,
  detailVisible,
}: MonitorsViewProps) {
  const canonical = canonicalMonitor(openMonitor);
  const [legacyEditor, setLegacyEditor] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chartTimeRange, setChartTimeRange] = useState('30m');
  const [editorPending, setEditorPending] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const forceCloseDetail = () => {
    setDiscardOpen(false);
    setFormDirty(false);
    setOpenId(null);
    setCreating(false);
  };
  const closeDetail = () => {
    if (editorPending || saving) return;
    if (creating && formDirty) {
      setDiscardOpen(true);
      return;
    }
    forceCloseDetail();
  };
  return (
    <FeaturePage>
      {/* Header */}
      <FeatureHeader
        title="Monitors"
        onFiltersOpen={() => setFiltersOpen(true)}
        description={
          <>
            {filtered.length} of {monitors.length} shown
            {statusCounts.Alert > 0 && (
              <span className="ml-2 text-destructive">
                · {statusCounts.Alert} alerting
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button
              variant="default"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setFormDirty(false);
                setLegacyEditor(false);
                setInitialTeam(undefined);
                setCreating(true);
                setOpenId(null);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only">New monitor</span>
            </Button>
            <FeatureRefreshButton
              loading={loading}
              onRefresh={refresh}
              label="Refresh monitors"
            />
          </>
        }
      />

      <FeatureBody>
        {/* Sidebar */}
        <AppFilterSidebar
          title="Filters"
          mobileOpen={filtersOpen}
          onMobileOpenChange={setFiltersOpen}
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
        >
        </AppFilterSidebar>

        {/* List (full width) + Sheet */}
        <FeatureContent>
          <FeaturePanel>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-xs text-muted-foreground">
                {(statusFilter.size > 0 || typeFilter.size > 0 || search) && (
                  <button
                    className="text-primary hover:underline"
                    onClick={() => {
                      setStatusFilter(new Set());
                      setTypeFilter(new Set());
                      setSearch('');
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading && monitors.length === 0 ? (
                <FeatureLoading />
              ) : filtered.length === 0 ? (
                <FeatureEmptyState>
                  <Bell className="h-8 w-8 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">
                    {monitors.length === 0
                      ? 'No monitor configurations yet. Create one to define a rule.'
                      : 'No monitors match the current filters.'}
                  </p>
                </FeatureEmptyState>
              ) : (
                filtered.map((m) => (
                  <MonitorRow
                    key={m.id}
                    monitor={m}
                    series={seriesById[m.id] ?? { points: [], threshold: 0 }}
                    onToggleMute={handleToggleMute}
                    onOpen={(id) => {
                      setFormDirty(false);
                      setOpenId(id);
                      setCreating(false);
                    }}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>
          </FeaturePanel>

          {/* Detail / form as a right-side sheet */}
          <Sheet
            open={detailVisible}
            onOpenChange={(open) => {
              if (!open) closeDetail();
            }}
          >
            <SheetContent
              side="right"
              showCloseButton={false}
              className="flex w-[min(96vw,1080px)] flex-col p-0 sm:max-w-[1080px]"
            >
              <SheetTitle className="sr-only">
                {creating ? (openMonitor ? 'Edit monitor' : 'New monitor') : (openMonitor?.name ?? 'Monitor')}
              </SheetTitle>
              <SheetDescription className="sr-only">
                {creating ? 'Define and save a monitor rule.' : 'Monitor detail and state history.'}
              </SheetDescription>

              {creating ? (
                <>
                  <header className="flex items-start justify-between gap-3 border-b border-border bg-muted/20 px-5 py-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-background">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold">
                          {openMonitor ? 'Edit monitor' : 'New monitor'}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {openMonitor ? `Update ${openMonitor.name}.` : 'Configure a query and alert condition.'}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="size-8 shrink-0" disabled={editorPending || saving} onClick={closeDetail} aria-label="Close monitor editor">
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </header>
                  {!openMonitor && !formDirty && <Button type="button" variant="ghost" size="sm" className="self-start mx-5 mt-2"
                    onClick={() => setLegacyEditor(value => !value)}>{legacyEditor ? 'Use current editor' : 'Use legacy editor'}</Button>}
                  {!legacyEditor || canonical ? <CanonicalMonitorEditor key={canonical?.id ?? 'new'} initial={canonical} team={initialTeam}
                    onCancel={closeDetail} onDirtyChange={setFormDirty} onPendingChange={setEditorPending} onSaved={monitor => {
                      setFormDirty(false); handleCanonicalSaved(monitor);
                    }} /> : <MonitorForm
                    initial={openMonitor}
                    pending={saving}
                    error={error}
                    onCancel={closeDetail}
                    onDirtyChange={setFormDirty}
                    onSave={handleSave}
                  />}
                </>
              ) : canonical ? (
                <CanonicalMonitorDetail monitor={canonical} muted={openMonitor?.isMuted ?? false}
                  evaluating={evaluatingId === canonical.id} onClose={closeDetail}
                  onMute={() => void handleToggleMute(canonical.id)} onEvaluate={() => void handleEvaluate(canonical.id)}
                  onEdit={() => { setFormDirty(false); setLegacyEditor(false); setCreating(true); }} />
              ) : openMonitor ? (
                <MonitorDetail
                  chartTimeRange={chartTimeRange}
                  onChartTimeRangeChange={setChartTimeRange}
                  monitor={openMonitor}
                  datadogMonitor={datadogForOpen}
                  events={events[openMonitor.id] ?? []}
                  onEvaluate={() => void handleEvaluate(openMonitor.id)}
                  evaluating={evaluatingId === openMonitor.id}
                  onClose={closeDetail}
                  onToggleMute={handleToggleMute}
                  onEdit={() => {
                    setFormDirty(false);
                    setLegacyEditor(true);
                    setCreating(true);
                  }}
                />
              ) : null}
            </SheetContent>
          </Sheet>
          <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-lg font-semibold">
                  Discard unsaved monitor changes?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-sm text-muted-foreground">
                  Your changes have not been saved. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep editing</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={forceCloseDetail}>
                  Discard changes
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </FeatureContent>
      </FeatureBody>
    </FeaturePage>
  );
}
