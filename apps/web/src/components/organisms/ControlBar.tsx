import { useState } from 'react';
import {
  Expand,
  Hand,
  Info,
  LayoutGrid,
  MessageSquareText,
  Mic,
  MicOff,
  MonitorUp,
  MoreVertical,
  PhoneOff,
  Settings,
  Smile,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Badge, IconButton, Tooltip } from '@/components/atoms';
import { ControlButton, Menu, ReactionPicker } from '@/components/molecules';
import { useMeetingClient } from '@/hooks/MeetingClientContext';
import { useClock } from '@/hooks/useClock';
import { MOD_LABEL } from '@/hooks/useKeyboardShortcuts';
import { cn } from '@/lib/cn';
import { formatClock } from '@/lib/format';
import { useMediaStore } from '@/store/mediaStore';
import { useMeetingStore, type LayoutMode } from '@/store/meetingStore';
import { toast } from '@/store/toastStore';

const canShareScreen =
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

function PanelToggle({
  label,
  icon,
  active,
  onClick,
  badge,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  badge?: React.ReactNode;
}) {
  return (
    <Tooltip content={label}>
      <span className="relative inline-flex">
        <IconButton
          label={label}
          icon={icon}
          pressed={active}
          onClick={onClick}
          size="lg"
          variant={active ? 'active' : 'ghost'}
          className="max-sm:size-11"
        />
        {badge}
      </span>
    </Tooltip>
  );
}

export function ControlBar() {
  const client = useMeetingClient();
  const now = useClock(5000);
  const [showReactions, setShowReactions] = useState(false);
  const { code, self, panel, unread, peerCount, layout } = useMeetingStore(
    useShallow((s) => ({
      code: s.code,
      self: s.self,
      panel: s.panel,
      unread: s.unread,
      peerCount: Object.keys(s.peers).length,
      layout: s.layout,
    })),
  );
  const { togglePanel, setLayout, setSettingsOpen } = useMeetingStore.getState();
  const media = useMediaStore(
    useShallow((s) => ({
      audioEnabled: s.audioEnabled,
      videoEnabled: s.videoEnabled,
      videoStarting: s.videoStarting,
      screenTrack: s.screenTrack,
    })),
  );
  const { toggleAudio, toggleVideo, startScreenShare, stopScreenShare } = useMediaStore.getState();

  const presenting = !!media.screenTrack;
  const handRaised = !!self?.handRaised;

  const togglePresent = async () => {
    if (presenting) return stopScreenShare();
    const ok = await startScreenShare();
    if (!ok) toast('Screen sharing was cancelled');
  };

  const layoutItem = (mode: LayoutMode, label: string) => ({
    id: `layout-${mode}`,
    label,
    icon: <LayoutGrid />,
    checked: layout === mode,
    onSelect: () => setLayout(mode),
  });

  return (
    <footer
      className="relative flex h-20 shrink-0 items-center justify-between gap-2 px-4 text-white max-sm:h-[72px] max-sm:px-2"
      aria-label="Call controls"
    >
      {/* Left: clock + code */}
      <div className="hidden min-w-0 flex-1 items-center gap-3 text-base lg:flex">
        <span className="tabular-nums">{formatClock(now)}</span>
        <span className="h-4 w-px bg-white/30" aria-hidden />
        <span className="truncate font-medium" data-testid="meeting-code">
          {code}
        </span>
      </div>

      {/* Center: primary controls */}
      <div
        className="flex items-center gap-2 max-sm:gap-1.5 lg:flex-none"
        role="toolbar"
        aria-label="Media controls"
      >
        <ControlButton
          label={media.audioEnabled ? 'Turn off microphone' : 'Turn on microphone'}
          tooltip={`${media.audioEnabled ? 'Turn off microphone' : 'Turn on microphone'} (${MOD_LABEL} + D)`}
          icon={media.audioEnabled ? <Mic /> : <MicOff />}
          state={media.audioEnabled ? 'default' : 'off'}
          onClick={() => void toggleAudio()}
        />
        <ControlButton
          label={media.videoEnabled ? 'Turn off camera' : 'Turn on camera'}
          tooltip={`${media.videoEnabled ? 'Turn off camera' : 'Turn on camera'} (${MOD_LABEL} + E)`}
          icon={media.videoEnabled ? <Video /> : <VideoOff />}
          state={media.videoEnabled ? 'default' : 'off'}
          disabled={media.videoStarting}
          onClick={() => void toggleVideo()}
        />
        <ControlButton
          label={handRaised ? 'Lower hand' : 'Raise hand'}
          icon={<Hand />}
          state={handRaised ? 'active' : 'default'}
          pressed={handRaised}
          onClick={() => void client.toggleHand()}
        />
        <div className="relative max-sm:hidden">
          <ControlButton
            label="Send a reaction"
            icon={<Smile />}
            state={showReactions ? 'active' : 'default'}
            pressed={showReactions}
            onClick={() => setShowReactions((v) => !v)}
          />
          {showReactions && (
            <div className="absolute bottom-full left-1/2 mb-3 -translate-x-1/2">
              <ReactionPicker onPick={(emoji) => void client.sendReaction(emoji)} />
            </div>
          )}
        </div>
        {canShareScreen && (
          <ControlButton
            label={presenting ? 'Stop presenting' : 'Present now'}
            icon={<MonitorUp />}
            state={presenting ? 'active' : 'default'}
            pressed={presenting}
            onClick={() => void togglePresent()}
            className="max-sm:hidden"
          />
        )}
        <Menu
          placement="top"
          align="end"
          tone="dark"
          items={[
            layoutItem('auto', 'Auto layout'),
            layoutItem('tiled', 'Tiled layout'),
            layoutItem('spotlight', 'Spotlight layout'),
            {
              id: 'fullscreen',
              label: document.fullscreenElement ? 'Exit full screen' : 'Full screen',
              icon: <Expand />,
              onSelect: () =>
                void (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.()),
            },
            {
              id: 'settings',
              label: 'Settings',
              icon: <Settings />,
              onSelect: () => setSettingsOpen(true),
            },
          ]}
          trigger={(props) => (
            <Tooltip content="More options">
              <IconButton
                label="More options"
                icon={<MoreVertical />}
                size="lg"
                variant="control"
                className="max-sm:size-11"
                {...props}
              />
            </Tooltip>
          )}
        />
        <Tooltip content="Leave call">
          <button
            type="button"
            aria-label="Leave call"
            onClick={() => client.leave()}
            className="bg-danger hover:bg-danger-hover flex h-12 w-16 items-center justify-center rounded-full text-white transition-colors max-sm:h-11 max-sm:w-14"
          >
            <PhoneOff className="size-6" aria-hidden />
          </button>
        </Tooltip>
      </div>

      {/* Right: panels */}
      <div className={cn('flex flex-1 items-center justify-end gap-1 max-sm:flex-none')}>
        <span className="max-md:hidden">
          <PanelToggle
            label="Meeting details"
            icon={<Info />}
            active={panel === 'info'}
            onClick={() => togglePanel('info')}
          />
        </span>
        <PanelToggle
          label="People"
          icon={<Users />}
          active={panel === 'people'}
          onClick={() => togglePanel('people')}
          badge={
            <Badge
              count={peerCount + 1}
              label={`${peerCount + 1} participants`}
              className="bg-white/90"
            />
          }
        />
        <PanelToggle
          label="Chat with everyone"
          icon={<MessageSquareText />}
          active={panel === 'chat'}
          onClick={() => togglePanel('chat')}
          badge={<Badge count={unread} label={`${unread} unread messages`} />}
        />
      </div>
    </footer>
  );
}
