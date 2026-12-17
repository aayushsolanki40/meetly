import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useElementSize } from '@/hooks/useElementSize';
import { computeGrid } from '@/lib/layout';
import { cn } from '@/lib/cn';
import { useMediaStore } from '@/store/mediaStore';
import { useMeetingStore } from '@/store/meetingStore';
import { PresentingNotice } from './PresentingNotice';
import { VideoTile, type VideoTileProps } from './VideoTile';

type TileModel = Omit<VideoTileProps, 'variant' | 'className' | 'style'> & {
  key: string;
  kind: 'camera' | 'screen' | 'self-screen';
};

const GAP = 8;

/** Lays out participant tiles: grid, 1:1 with floating self-view, or spotlight + filmstrip. */
export function VideoStage() {
  const { self, peers, pinnedId, layout, setPinned } = useMeetingStore(
    useShallow((s) => ({
      self: s.self,
      peers: s.peers,
      pinnedId: s.pinnedId,
      layout: s.layout,
      setPinned: s.setPinned,
    })),
  );
  const { previewStream, audioTrack, audioEnabled, videoTrack, screenTrack, stopScreenShare } =
    useMediaStore(
      useShallow((s) => ({
        previewStream: s.previewStream,
        audioTrack: s.audioTrack,
        audioEnabled: s.audioEnabled,
        videoTrack: s.videoTrack,
        screenTrack: s.screenTrack,
        stopScreenShare: s.stopScreenShare,
      })),
    );
  const [ref, size] = useElementSize<HTMLDivElement>();

  const togglePin = (key: string) => setPinned(pinnedId === key ? null : key);

  const { cameraTiles, screenTiles } = useMemo(() => {
    const cams: TileModel[] = [];
    const screens: TileModel[] = [];
    if (self) {
      cams.push({
        key: self.id,
        kind: 'camera',
        participantId: self.id,
        name: self.name,
        stream: previewStream,
        audioTrack,
        audioOn: audioEnabled,
        videoOn: !!videoTrack,
        isLocal: true,
        handRaised: self.handRaised,
      });
      if (screenTrack) {
        screens.push({
          key: `${self.id}:screen`,
          kind: 'self-screen',
          participantId: self.id,
          name: self.name,
          stream: null,
          audioOn: false,
          videoOn: true,
          isLocal: true,
          isPresentation: true,
        });
      }
    }
    const sorted = Object.values(peers).sort(
      (a, b) => a.participant.joinedAt - b.participant.joinedAt,
    );
    for (const peer of sorted) {
      const p = peer.participant;
      cams.push({
        key: p.id,
        kind: 'camera',
        participantId: p.id,
        name: p.name,
        stream: peer.camera,
        audioTrack: peer.camera?.getAudioTracks()[0] ?? null,
        audioOn: p.media.audio,
        videoOn: p.media.video,
        handRaised: p.handRaised,
        connection: peer.connection,
      });
      if (p.media.screen && peer.screen) {
        screens.unshift({
          key: `${p.id}:screen`,
          kind: 'screen',
          participantId: p.id,
          name: p.name,
          stream: peer.screen,
          audioOn: false,
          videoOn: true,
          isPresentation: true,
          connection: peer.connection,
        });
      }
    }
    return { cameraTiles: cams, screenTiles: screens };
  }, [self, peers, previewStream, audioTrack, audioEnabled, videoTrack, screenTrack]);

  const all = [...screenTiles, ...cameraTiles];
  const pinned = pinnedId ? all.find((t) => t.key === pinnedId) : undefined;
  const remoteScreen = screenTiles.find((t) => t.kind === 'screen');
  const spotlight =
    pinned ??
    (layout !== 'tiled' ? (remoteScreen ?? screenTiles[0]) : undefined) ??
    (layout === 'spotlight' ? (cameraTiles.find((t) => !t.isLocal) ?? cameraTiles[0]) : undefined);

  const renderTile = (
    t: TileModel,
    variant: VideoTileProps['variant'],
    className?: string,
    style?: React.CSSProperties,
  ) => {
    const { key, kind, ...tileProps } = t;
    return kind === 'self-screen' ? (
      <PresentingNotice key={key} onStop={stopScreenShare} className={className} />
    ) : (
      <VideoTile
        key={key}
        {...tileProps}
        variant={variant}
        className={className}
        style={style}
        pinned={pinnedId === t.key}
        onTogglePin={all.length > 1 ? () => togglePin(t.key) : undefined}
      />
    );
  };

  // ── Spotlight + filmstrip ────────────────────────────────────────────────
  if (spotlight) {
    const rest = all.filter((t) => t.key !== spotlight.key);
    return (
      <div ref={ref} className="flex h-full min-h-0 gap-2" data-layout="spotlight">
        {renderTile(spotlight, 'spotlight', 'min-w-0 flex-1 h-full')}
        {rest.length > 0 && (
          <aside
            aria-label="Other participants"
            className="scrollbar-thin hidden w-56 shrink-0 flex-col gap-2 overflow-y-auto md:flex lg:w-64"
          >
            {rest.map((t) => renderTile(t, 'filmstrip', 'aspect-video w-full shrink-0'))}
          </aside>
        )}
      </div>
    );
  }

  // ── 1:1 call — remote fills the stage, self floats ───────────────────────
  if (layout === 'auto' && cameraTiles.length === 2 && screenTiles.length === 0) {
    const [local, remote] = cameraTiles[0]!.isLocal
      ? [cameraTiles[0]!, cameraTiles[1]!]
      : [cameraTiles[1]!, cameraTiles[0]!];
    return (
      <div ref={ref} className="relative h-full min-h-0" data-layout="one-on-one">
        {renderTile(remote, 'spotlight', 'size-full')}
        {renderTile(
          local,
          'floating',
          'absolute right-3 bottom-3 aspect-video w-40 sm:w-56 lg:w-64 ring-1 ring-white/10',
        )}
      </div>
    );
  }

  // ── Responsive grid ──────────────────────────────────────────────────────
  const grid = computeGrid(all.length, size.width, size.height, GAP);
  return (
    <div
      ref={ref}
      data-layout="grid"
      className={cn('flex h-full min-h-0 flex-wrap content-center items-center justify-center')}
      style={{ gap: GAP }}
    >
      {size.width > 0 &&
        all.map((t) =>
          renderTile(t, 'grid', undefined, { width: grid.tileWidth, height: grid.tileHeight }),
        )}
    </div>
  );
}
