import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { IconButton } from '@/components/atoms';
import { copyText } from '@/lib/clipboard';
import { toast } from '@/store/toastStore';

export function CopyField({
  value,
  label = 'Copy joining info',
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="bg-canvas flex items-center gap-2 rounded-lg py-1 pl-4 pr-1">
      <span className="text-ink-2 min-w-0 flex-1 truncate text-sm" data-testid="meeting-link">
        {value}
      </span>
      <IconButton
        label={label}
        icon={copied ? <Check /> : <Copy />}
        onClick={async () => {
          if (await copyText(value)) {
            setCopied(true);
            toast('Copied meeting link to clipboard');
            setTimeout(() => setCopied(false), 2000);
          }
        }}
      />
    </div>
  );
}
