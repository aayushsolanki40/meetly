import { useMemo, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { ParticipantDTO } from '@meetly/shared';
import { Button, Input } from '@/components/atoms';
import { ParticipantRow } from '@/components/molecules';
import { useMeetingClient } from '@/hooks/MeetingClientContext';
import { copyText } from '@/lib/clipboard';
import { meetingUrl } from '@/lib/format';
import { useMeetingStore } from '@/store/meetingStore';
import { toast } from '@/store/toastStore';
import { SidePanel } from './SidePanel';

export function ParticipantsPanel({ onClose }: { onClose: () => void }) {
  const client = useMeetingClient();
  const [query, setQuery] = useState('');
  const { self, peers, code } = useMeetingStore(
    useShallow((s) => ({ self: s.self, peers: s.peers, code: s.code })),
  );

  const everyone = useMemo<ParticipantDTO[]>(() => {
    const others = Object.values(peers)
      .map((p) => p.participant)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    return self ? [self, ...others] : others;
  }, [self, peers]);

  const filtered = everyone.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const raised = filtered
    .filter((p) => p.handRaised)
    .sort((a, b) => (a.handRaisedAt ?? 0) - (b.handRaisedAt ?? 0));
  const canModerate = !!self?.isHost;

  const row = (p: ParticipantDTO) => (
    <ParticipantRow
      key={p.id}
      participant={p}
      isSelf={p.id === self?.id}
      canModerate={canModerate}
      onMute={() => void client.muteParticipant(p.id)}
      onRemove={() => void client.removeParticipant(p.id)}
    />
  );

  return (
    <SidePanel title="People" onClose={onClose}>
      <div className="flex flex-col gap-4 px-6 pb-4">
        <Button
          variant="tonal"
          leadingIcon={<UserPlus />}
          className="self-start"
          onClick={async () => {
            if (await copyText(meetingUrl(code))) toast('Copied meeting link to clipboard');
          }}
        >
          Add people
        </Button>
        <Input
          label="Search for people"
          hideLabel
          placeholder="Search for people"
          leadingIcon={<Search />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {raised.length > 0 && (
          <section aria-label="Raised hands" className="mb-4">
            <h3 className="text-muted px-2 py-2 text-xs font-medium uppercase tracking-wide">
              Raised hands · {raised.length}
            </h3>
            <ul>{raised.map(row)}</ul>
          </section>
        )}
        <section aria-label="In the meeting">
          <h3 className="text-muted px-2 py-2 text-xs font-medium uppercase tracking-wide">
            In the meeting · {everyone.length}
          </h3>
          <ul>{filtered.map(row)}</ul>
          {filtered.length === 0 && (
            <p className="text-muted px-2 py-6 text-center text-sm">No one matches “{query}”.</p>
          )}
        </section>
      </div>
    </SidePanel>
  );
}
