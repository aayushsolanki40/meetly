import { Hand, Mic, MicOff, MoreVertical, UserMinus, VolumeX } from 'lucide-react';
import type { ParticipantDTO } from '@meetly/shared';
import { Avatar, IconButton } from '@/components/atoms';
import { Menu } from './Menu';

export interface ParticipantRowProps {
  participant: ParticipantDTO;
  isSelf: boolean;
  canModerate: boolean;
  onMute?: () => void;
  onRemove?: () => void;
}

export function ParticipantRow({
  participant,
  isSelf,
  canModerate,
  onMute,
  onRemove,
}: ParticipantRowProps) {
  const { name, isHost, media, handRaised } = participant;
  return (
    <li
      className="hover:bg-ink/[0.04] flex items-center gap-3 rounded-lg px-2 py-2"
      data-testid="participant-row"
    >
      <Avatar name={name} size="md" />
      <div className="min-w-0 flex-1">
        <p className="text-ink truncate text-sm font-medium">
          {name}
          {isSelf && <span className="text-muted font-normal"> (You)</span>}
        </p>
        {isHost && <p className="text-muted text-xs">Meeting host</p>}
      </div>
      {handRaised && <Hand className="text-warning size-5" aria-label="Hand raised" />}
      <span className="text-muted flex size-9 items-center justify-center">
        {media.audio ? (
          <Mic className="size-5" aria-label="Microphone on" />
        ) : (
          <MicOff className="size-5" aria-label="Microphone off" />
        )}
      </span>
      {canModerate && !isSelf && (
        <Menu
          align="end"
          items={[
            ...(media.audio
              ? [
                  {
                    id: 'mute',
                    label: 'Mute for everyone',
                    icon: <VolumeX />,
                    onSelect: () => onMute?.(),
                  },
                ]
              : []),
            {
              id: 'remove',
              label: 'Remove from the call',
              icon: <UserMinus />,
              onSelect: () => onRemove?.(),
              danger: true,
            },
          ]}
          trigger={(props) => (
            <IconButton
              label={`More actions for ${name}`}
              icon={<MoreVertical />}
              size="sm"
              {...props}
            />
          )}
        />
      )}
    </li>
  );
}
