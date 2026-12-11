import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function GeneratedKey({ value, onDismiss }: { value: string; onDismiss: () => void }) {
  const { t } = useTranslation();
  const [notice, setNotice] = useState('');

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(t('admin.keyCopied'));
    } catch {
      setNotice(t('admin.keyCopyFailed'));
    }
  }

  return (
    <section
      aria-labelledby="generated-key-title"
      className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4"
    >
      <h2 id="generated-key-title" className="font-semibold">
        {t('admin.generatedKey')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('admin.generatedKeyHelp')}</p>
      <Input
        readOnly
        value={value}
        aria-label={t('admin.generatedKey')}
        className="min-w-0 font-mono"
      />
      <div className="flex flex-wrap gap-2 [&>button]:h-auto [&>button]:min-h-11 [&>button]:whitespace-normal @2xl/admin:[&>button]:min-h-9">
        <Button type="button" size="sm" onClick={() => void copyKey()}>
          {t('admin.copyKey')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onDismiss}>
          {t('admin.dismissKey')}
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
    </section>
  );
}
