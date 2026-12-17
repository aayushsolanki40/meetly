import { ShieldCheck } from 'lucide-react';
import { CopyField } from '@/components/molecules';
import { meetingUrl } from '@/lib/format';
import { useMeetingStore } from '@/store/meetingStore';
import { SidePanel } from './SidePanel';

export function InfoPanel({ onClose }: { onClose: () => void }) {
  const code = useMeetingStore((s) => s.code);
  return (
    <SidePanel title="Meeting details" onClose={onClose}>
      <div className="flex flex-col gap-6 px-6 pb-6">
        <section className="flex flex-col gap-3">
          <h3 className="text-ink text-sm font-medium">Joining info</h3>
          <CopyField value={meetingUrl(code)} />
          <p className="text-muted text-sm">
            Meeting code: <span className="text-ink-2 font-medium">{code}</span>
          </p>
        </section>
        <section className="bg-primary-soft/60 text-ink-2 flex gap-3 rounded-lg p-4 text-sm">
          <ShieldCheck className="text-primary size-5 shrink-0" aria-hidden />
          <p>
            Audio and video travel directly between participants over encrypted (DTLS-SRTP)
            peer-to-peer connections. The server only relays connection setup messages.
          </p>
        </section>
      </div>
    </SidePanel>
  );
}
