import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { normalizeMeetingCode } from '@meetly/shared';
import { Button, Spinner } from '@/components/atoms';
import {
  ChatPanel,
  ControlBar,
  InfoPanel,
  JoinCard,
  ParticipantsPanel,
  PreviewCard,
  ReactionsOverlay,
  RemoteAudio,
  SettingsDialog,
  VideoStage,
} from '@/components/organisms';
import { LandingTemplate, MeetingTemplate, MessageTemplate } from '@/components/templates';
import { MeetingClientContext } from '@/hooks/MeetingClientContext';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { api, ApiError } from '@/lib/api';
import { MeetingClient } from '@/lib/MeetingClient';
import { loadPreferences, savePreferences } from '@/lib/preferences';
import { useMediaStore } from '@/store/mediaStore';
import { useMeetingStore } from '@/store/meetingStore';
import { NotFoundPage } from './NotFoundPage';

type Lookup = { status: 'loading' } | { status: 'ok'; count: number } | { status: 'missing' };

const RETURN_HOME_SECONDS = 60;

export function MeetingPage() {
  const params = useParams();
  const code = useMemo(() => normalizeMeetingCode(params.code ?? ''), [params.code]);
  const navigate = useNavigate();

  // Canonicalise URLs like /abcdefghij → /abc-defg-hij.
  useEffect(() => {
    if (code && params.code !== code) navigate(`/${code}`, { replace: true });
  }, [code, params.code, navigate]);

  if (!code) return <NotFoundPage />;
  return <Meeting key={code} code={code} />;
}

function Meeting({ code }: { code: string }) {
  const navigate = useNavigate();
  const [lookup, setLookup] = useState<Lookup>({ status: 'loading' });
  const [client, setClient] = useState<MeetingClient | null>(null);
  const [displayName, setDisplayName] = useState(() => loadPreferences().displayName);
  const clientRef = useRef<MeetingClient | null>(null);
  const { phase, error, panel, settingsOpen, reconnecting } = useMeetingStore(
    useShallow((s) => ({
      phase: s.phase,
      error: s.error,
      panel: s.panel,
      settingsOpen: s.settingsOpen,
      reconnecting: s.reconnecting,
    })),
  );
  const { setPanel, setSettingsOpen, reset } = useMeetingStore.getState();

  // Reset meeting state, look the meeting up, start local media.
  useEffect(() => {
    reset(code);
    let cancelled = false;
    const refresh = () =>
      api
        .getMeeting(code)
        .then((m) => !cancelled && setLookup({ status: 'ok', count: m.participantCount }))
        .catch((err: unknown) => {
          if (!cancelled && err instanceof ApiError && err.status === 404)
            setLookup({ status: 'missing' });
        });
    void refresh();
    const poll = setInterval(() => {
      if (useMeetingStore.getState().phase === 'lobby') void refresh();
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [code, reset]);

  useEffect(() => {
    if (phase === 'lobby' && lookup.status === 'ok') void useMediaStore.getState().init();
  }, [phase, lookup.status]);

  // Full cleanup on unmount (navigating away).
  useEffect(
    () => () => {
      clientRef.current?.dispose();
      clientRef.current = null;
      useMediaStore.getState().release();
    },
    [],
  );

  // Release camera/mic once the call is over.
  useEffect(() => {
    if (phase === 'left' || phase === 'removed') {
      useMediaStore.getState().release();
      if (document.fullscreenElement) void document.exitFullscreen();
    }
  }, [phase]);

  const join = useCallback(
    async (name: string) => {
      savePreferences({ displayName: name });
      setDisplayName(name);
      clientRef.current?.dispose();
      const next = new MeetingClient(code);
      clientRef.current = next;
      setClient(next);
      await next.join(name);
    },
    [code],
  );

  const rejoin = () => {
    clientRef.current?.dispose();
    clientRef.current = null;
    setClient(null);
    reset(code);
  };

  const shortcuts = useMemo(
    () => ({
      d: () => void useMediaStore.getState().toggleAudio(),
      e: () => void useMediaStore.getState().toggleVideo(),
    }),
    [],
  );
  useKeyboardShortcuts(shortcuts, phase === 'lobby' || phase === 'in-call');

  if (lookup.status === 'missing') return <NotFoundPage />;

  if (phase === 'left' || phase === 'removed') {
    return (
      <LeftView removed={phase === 'removed'} onRejoin={rejoin} onHome={() => navigate('/')} />
    );
  }

  if (phase === 'in-call' && client) {
    return (
      <MeetingClientContext.Provider value={client}>
        <MeetingTemplate
          banner={
            reconnecting && (
              <div
                role="status"
                className="bg-warning/90 text-ink flex items-center justify-center gap-2 py-1.5 text-sm"
              >
                <WifiOff className="size-4" aria-hidden /> Connection lost. Reconnecting…
              </div>
            )
          }
          stage={<VideoStage />}
          overlay={<ReactionsOverlay />}
          panel={
            panel === 'chat' ? (
              <ChatPanel onClose={() => setPanel(null)} />
            ) : panel === 'people' ? (
              <ParticipantsPanel onClose={() => setPanel(null)} />
            ) : panel === 'info' ? (
              <InfoPanel onClose={() => setPanel(null)} />
            ) : null
          }
          controls={<ControlBar />}
        />
        <RemoteAudio />
        <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </MeetingClientContext.Provider>
    );
  }

  // Lobby / joining / join error
  return (
    <LandingTemplate>
      {lookup.status === 'loading' ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner className="text-primary size-10" />
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center gap-10 px-4 py-8 sm:px-8 lg:flex-row lg:gap-16">
          <PreviewCard displayName={displayName} />
          <JoinCard
            participantCount={lookup.status === 'ok' ? lookup.count : null}
            defaultName={displayName}
            joining={phase === 'joining'}
            error={phase === 'error' ? error : null}
            onNameChange={setDisplayName}
            onJoin={(name) => void join(name)}
          />
        </div>
      )}
    </LandingTemplate>
  );
}

function LeftView({
  removed,
  onRejoin,
  onHome,
}: {
  removed: boolean;
  onRejoin: () => void;
  onHome: () => void;
}) {
  const [seconds, setSeconds] = useState(RETURN_HOME_SECONDS);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (seconds <= 0) onHome();
  }, [seconds, onHome]);

  return (
    <MessageTemplate
      title={removed ? "You've been removed from the meeting" : 'You left the meeting'}
      description={
        <span className="inline-flex items-center gap-2">
          <span
            className="border-primary text-primary flex size-8 items-center justify-center rounded-full border-2 text-xs font-medium"
            aria-hidden
          >
            {seconds}
          </span>
          Returning to home screen
        </span>
      }
      actions={
        <>
          {!removed && (
            <Button variant="outline" onClick={onRejoin}>
              Rejoin
            </Button>
          )}
          <Button onClick={onHome}>Return to home screen</Button>
        </>
      }
    />
  );
}
