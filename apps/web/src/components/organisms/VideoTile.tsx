import type { CSSProperties } from 'react';
import { Hand, Loader2, Pin, PinOff } from 'lucide-react';
import { Avatar, IconButton, VideoElement } from '@/components/atoms';
import { AudioIndicator, NameTag } from '@/components/molecules';
import { SPEAKING_THRESHOLD, useAudioLevel } from '@/hooks/useAudioLevel';
import { useTrackLive } from '@/hooks/useTrackLive';
import { cn } from '@/lib/cn';

export interface VideoTileProps {
  participantId: string;
  name: string;
  stream: MediaStream | null;
  audioTrack?: MediaStreamTrack | null;
  audioOn: boolean;
  videoOn: boolean;
  isLocal?: boolean;
  isPresentation?: boolean;
  handRaised?: boolean;
  pinned?: boolean;
  onTogglePin?: () => void;
  connection?: RTCPeerConnectionState;
  variant?: 'grid' | 'spotlight' | 'filmstrip' | 'floating';
  className?: string;
  style?: CSSProperties;
}

export function VideoTile({
  participantId,
  name,
  stream,
  audioTrack,
  audioOn,
  videoOn,
  isLocal,
  isPresentation,
  handRaised,
  pinned,
  onTogglePin,
  connection,
  variant = 'grid',
  className,
  style,
}: VideoTileProps) {
  const videoTrack = stream?.getVideoTracks()[0] ?? null;
  const live = useTrackLive(videoTrack);
  const level = useAudioLevel(audioTrack, audioOn && !isPresentation);
  const speaking = audioOn && level > SPEAKING_THRESHOLD;
  const showVideo = (videoOn || isPresentation) && !!stream && live;
  const connecting = !isLocal && connection !== undefined && connection !== 'connected';
  const small = variant === 'filmstrip' || variant === 'floating';
  const label = isPresentation ? `${name} (Presentation)` : isLocal ? `${name} (You)` : name;

  return (
    <figure
      data-testid="participant-tile"
      data-participant-id={participantId}
      data-name={name}
      data-local={isLocal ? 'true' : 'false'}
      data-presentation={isPresentation ? 'true' : 'false'}
      data-video-active={showVideo ? 'true' : 'false'}
      data-audio-on={audioOn ? 'true' : 'false'}
      data-speaking={speaking ? 'true' : 'false'}
      data-connection={connection ?? 'local'}
      aria-label={label}
      style={style}
      className={cn(
        'group/tile bg-tile relative isolate flex select-none items-center justify-center overflow-hidden',
        variant === 'floating' ? 'shadow-elevated rounded-xl' : 'rounded-lg',
        isPresentation && 'bg-[#141517]',
        className,
      )}
    >
      {stream && (
        <VideoElement
          stream={stream}
          mirrored={isLocal && !isPresentation}
          fit={isPresentation ? 'contain' : 'cover'}
          data-testid="tile-video"
          className={cn(
            'absolute inset-0 transition-opacity duration-300',
            showVideo ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}

      {!showVideo && (
        <div className="flex flex-col items-center gap-3">
          <Avatar
            name={name}
            size={small ? 'md' : variant === 'spotlight' ? 'xl' : 'lg'}
            speaking={speaking}
          />
          {connecting && !small && (
            <span className="flex items-center gap-1.5 text-xs text-white/70">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Connecting…
            </span>
          )}
        </div>
      )}

      {/* Active-speaker outline */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 rounded-[inherit] ring-inset transition-shadow duration-150',
          speaking && !isPresentation ? 'ring-accent ring-[3px]' : 'ring-0',
        )}
      />

      {handRaised && !isPresentation && (
        <span className="animate-pop text-ink absolute left-2 top-2 flex size-8 items-center justify-center rounded-full bg-white shadow">
          <Hand className="size-4" aria-label="Hand raised" />
        </span>
      )}

      {!isPresentation && (
        <AudioIndicator level={level} muted={!audioOn} className="absolute right-2 top-2" />
      )}

      <figcaption className="absolute bottom-2 left-3 right-2 flex items-center">
        <NameTag name={label} className={small ? 'text-xs' : undefined} />
      </figcaption>

      {onTogglePin && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover/tile:opacity-100 has-[:focus-visible]:opacity-100">
          <IconButton
            label={pinned ? `Unpin ${label}` : `Pin ${label}`}
            icon={pinned ? <PinOff /> : <Pin />}
            variant="overlay"
            size="md"
            onClick={onTogglePin}
          />
        </div>
      )}
    </figure>
  );
}
