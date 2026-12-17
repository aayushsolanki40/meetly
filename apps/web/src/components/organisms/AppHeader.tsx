import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { Link } from 'react-router';
import { IconButton, Logo, Tooltip } from '@/components/atoms';
import { Dialog } from '@/components/molecules';
import { useClock } from '@/hooks/useClock';
import { MOD_LABEL } from '@/hooks/useKeyboardShortcuts';
import { formatClock, formatDateLong } from '@/lib/format';

const SHORTCUTS: [string, string][] = [
  [`${MOD_LABEL} + D`, 'Turn microphone on / off'],
  [`${MOD_LABEL} + E`, 'Turn camera on / off'],
  ['Enter', 'Send chat message'],
  ['Shift + Enter', 'New line in chat'],
  ['Esc', 'Close menus and dialogs'],
];

export function AppHeader() {
  const now = useClock(10_000);
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <header className="flex h-16 items-center justify-between px-4 sm:px-6">
      <Link to="/" className="rounded-lg" aria-label="Meetly home">
        <Logo />
      </Link>
      <div className="text-muted flex items-center gap-2">
        <span className="hidden text-lg sm:inline" data-testid="header-clock">
          {formatClock(now)} • {formatDateLong(now)}
        </span>
        <Tooltip content="Help" side="bottom">
          <IconButton
            label="Help and keyboard shortcuts"
            icon={<CircleHelp />}
            onClick={() => setHelpOpen(true)}
          />
        </Tooltip>
      </div>
      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts">
        <dl className="divide-line divide-y">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between py-3 text-sm">
              <dt className="text-ink-2">{desc}</dt>
              <dd>
                <kbd className="border-line bg-canvas rounded border px-2 py-1 font-sans text-xs">
                  {keys}
                </kbd>
              </dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </header>
  );
}
