import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { FeatureHeader, type FeatureHeaderProps } from '@/shared/components/feature-header';

export function AdminPageHeader({ className, ...props }: FeatureHeaderProps) {
  return (
    <FeatureHeader
      {...props}
      className={cn(
        'items-start wrap-anywhere',
        '@max-sm/admin:[&>[data-slot=feature-header-actions]]:ml-0',
        '@max-sm/admin:[&>[data-slot=feature-header-actions]]:w-full',
        '@max-sm/admin:[&>[data-slot=feature-header-actions]]:justify-start',
        '[&>[data-slot=feature-header-actions]:empty]:hidden',
        className,
      )}
    />
  );
}

interface AdminHeaderProps {
  title: string;
  titleActions?: ReactNode;
  description: string;
  action: string;
  children?: ReactNode;
  disabled?: boolean;
  onAction: (trigger: HTMLButtonElement) => void;
}

export function AdminHeader({
  title,
  titleActions,
  description,
  action,
  children,
  disabled,
  onAction,
}: AdminHeaderProps) {
  return (
    <AdminPageHeader
      title={title}
      titleActions={titleActions}
      description={description}
      actions={
        <Button
          size="sm"
          className="h-auto min-h-control-small whitespace-normal"
          disabled={disabled}
          onClick={(event) => onAction(event.currentTarget)}
        >
          <Plus aria-hidden="true" /> {action}
        </Button>
      }
    >
      {children}
    </AdminPageHeader>
  );
}

export function ActionFeedback({ error, saved = false }: { error: string; saved?: boolean }) {
  const { t } = useTranslation();
  if (error)
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  if (saved)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('admin.saved')}
      </p>
    );
  return null;
}

interface AdminFormSheetProps {
  title: string;
  description: string;
  open: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  returnFocus: HTMLButtonElement | null;
  children: ReactNode;
}

export function AdminFormSheet({
  title,
  description,
  open,
  busy,
  error,
  onClose,
  returnFocus,
  children,
}: AdminFormSheetProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <SheetContent
        className="h-dvh w-full max-w-full overflow-x-hidden overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-md sm:p-6"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current = returnFocus;
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          const trigger = triggerRef.current;
          if (!trigger) return;
          event.preventDefault();
          const target = trigger.isConnected ? trigger : document.getElementById(trigger.id);
          target?.focus();
        }}
      >
        <SheetHeader className="mb-4 pr-8 text-left wrap-anywhere sm:mb-6">
          <SheetTitle ref={titleRef} tabIndex={-1}>
            {title}
          </SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 [&_input]:min-w-0 [&_input]:max-w-full">
          <ActionFeedback error={error} />
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AdminFormActions({
  label,
  busy,
  onClose,
}: {
  label: string;
  busy: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-2 border-t border-border pt-4 sm:flex sm:flex-wrap sm:justify-end [&>button]:h-auto [&>button]:min-h-11 [&>button]:min-w-0 [&>button]:whitespace-normal sm:[&>button]:min-h-9">
      <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
        {t('admin.cancel')}
      </Button>
      <Button type="submit" disabled={busy}>
        {label}
      </Button>
    </div>
  );
}
