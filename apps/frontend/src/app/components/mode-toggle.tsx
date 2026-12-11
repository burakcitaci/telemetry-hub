import { Moon, Sun, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/app/components/theme-provider';

export function ModeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  if (compact) {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    return (
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setTheme(nextTheme)}
        title={`Switch to ${nextTheme} mode`}
        aria-label="Toggle color theme"
        className="size-8 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        {resolvedTheme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
    );
  }

  const modes = [
    { value: 'light', label: 'Use light theme', icon: Sun },
    { value: 'dark', label: 'Use dark theme', icon: Moon },
    { value: 'system', label: 'Use system theme, currently ' + resolvedTheme, icon: Monitor },
  ] as const;

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="flex items-center gap-1 rounded-lg border bg-muted p-1"
    >
      {modes.map(({ value, label, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          variant="ghost"
          size="icon-compact"
          aria-pressed={theme === value}
          aria-label={label}
          title={label}
          className="text-muted-foreground aria-pressed:bg-selected aria-pressed:text-foreground"
          onClick={() => setTheme(value)}
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
