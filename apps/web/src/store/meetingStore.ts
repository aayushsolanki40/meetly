import type { ChatMessageDTO, ParticipantDTO, ReactionDTO } from '@meetly/shared';
import { create } from 'zustand';

export type Phase = 'lobby' | 'joining' | 'in-call' | 'left' | 'removed' | 'error';
export type Panel = 'chat' | 'people' | 'info' | null;
export type LayoutMode = 'auto' | 'tiled' | 'spotlight';

export interface RemotePeer {
  participant: ParticipantDTO;
  camera: MediaStream | null;
  screen: MediaStream | null;
  connection: RTCPeerConnectionState;
}

export interface MeetingState {
  code: string;
  phase: Phase;
  error: string | null;
  reconnecting: boolean;
  self: ParticipantDTO | null;
  peers: Record<string, RemotePeer>;
  messages: ChatMessageDTO[];
  unread: number;
  reactions: ReactionDTO[];
  panel: Panel;
  pinnedId: string | null;
  layout: LayoutMode;
  settingsOpen: boolean;

  reset(code: string): void;
  setPhase(phase: Phase, error?: string | null): void;
  setSelf(self: ParticipantDTO | null): void;
  patchSelf(patch: Partial<ParticipantDTO>): void;
  upsertParticipant(p: ParticipantDTO): void;
  removeParticipant(id: string): void;
  setPeerStreams(
    id: string,
    streams: { camera: MediaStream | null; screen: MediaStream | null },
  ): void;
  setPeerConnection(id: string, state: RTCPeerConnectionState): void;
  clearPeers(): void;
  addMessage(m: ChatMessageDTO, fromSelf?: boolean): void;
  setMessages(m: ChatMessageDTO[]): void;
  addReaction(r: ReactionDTO): void;
  removeReaction(id: string): void;
  setPanel(panel: Panel): void;
  togglePanel(panel: Exclude<Panel, null>): void;
  setPinned(id: string | null): void;
  setLayout(layout: LayoutMode): void;
  setReconnecting(value: boolean): void;
  setSettingsOpen(open: boolean): void;
}

const initial = {
  phase: 'lobby' as Phase,
  error: null,
  reconnecting: false,
  self: null,
  peers: {},
  messages: [],
  unread: 0,
  reactions: [],
  panel: null as Panel,
  pinnedId: null,
  layout: 'auto' as LayoutMode,
  settingsOpen: false,
};

export const useMeetingStore = create<MeetingState>((set, get) => ({
  code: '',
  ...initial,

  reset: (code) => set({ code, ...initial }),
  setPhase: (phase, error = null) => set({ phase, error }),
  setSelf: (self) => set({ self }),
  patchSelf: (patch) => {
    const self = get().self;
    if (self) set({ self: { ...self, ...patch } });
  },
  upsertParticipant: (participant) => {
    if (participant.id === get().self?.id) {
      set({ self: { ...get().self!, ...participant } });
      return;
    }
    const existing = get().peers[participant.id];
    set({
      peers: {
        ...get().peers,
        [participant.id]: existing
          ? { ...existing, participant }
          : { participant, camera: null, screen: null, connection: 'new' },
      },
    });
  },
  removeParticipant: (id) => {
    const { [id]: _removed, ...rest } = get().peers;
    set({ peers: rest, pinnedId: get().pinnedId?.startsWith(id) ? null : get().pinnedId });
  },
  setPeerStreams: (id, streams) => {
    const peer = get().peers[id];
    if (!peer) return;
    set({ peers: { ...get().peers, [id]: { ...peer, ...streams } } });
  },
  setPeerConnection: (id, connection) => {
    const peer = get().peers[id];
    if (!peer) return;
    set({ peers: { ...get().peers, [id]: { ...peer, connection } } });
  },
  clearPeers: () => set({ peers: {} }),
  addMessage: (message, fromSelf = false) =>
    set({
      messages: [...get().messages, message],
      unread: get().panel === 'chat' || fromSelf ? 0 : get().unread + 1,
    }),
  setMessages: (messages) => set({ messages }),
  addReaction: (reaction) => set({ reactions: [...get().reactions.slice(-30), reaction] }),
  removeReaction: (id) => set({ reactions: get().reactions.filter((r) => r.id !== id) }),
  setPanel: (panel) => set({ panel, unread: panel === 'chat' ? 0 : get().unread }),
  togglePanel: (panel) => get().setPanel(get().panel === panel ? null : panel),
  setPinned: (pinnedId) => set({ pinnedId }),
  setLayout: (layout) => set({ layout }),
  setReconnecting: (reconnecting) => set({ reconnecting }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
}));
