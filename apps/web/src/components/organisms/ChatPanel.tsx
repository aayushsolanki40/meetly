import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import { LIMITS } from '@meetly/shared';
import { IconButton } from '@/components/atoms';
import { ChatMessageItem } from '@/components/molecules';
import { useMeetingClient } from '@/hooks/MeetingClientContext';
import { useMeetingStore } from '@/store/meetingStore';
import { SidePanel } from './SidePanel';

const GROUP_WINDOW_MS = 60_000;

export function ChatPanel({ onClose }: { onClose: () => void }) {
  const client = useMeetingClient();
  const messages = useMeetingStore((s) => s.messages);
  const selfId = useMeetingStore((s) => s.self?.id);
  const [text, setText] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    // Clear optimistically so rapid consecutive sends never drop a draft;
    // restore the text only if delivery fails and the box is still empty.
    setText('');
    inputRef.current?.focus();
    const ok = await client.sendChat(value);
    if (!ok) setText((current) => current || value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <SidePanel title="In-call messages" onClose={onClose}>
      <p className="bg-canvas text-muted mx-3 mb-2 rounded-lg px-4 py-3 text-center text-xs leading-5">
        Messages are visible only to people in this call and disappear when the meeting ends.
      </p>
      <ul
        ref={listRef}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-6 py-3"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <li className="text-muted mt-10 text-center text-sm">No messages yet. Say hello 👋</li>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const grouped =
            !!prev && prev.senderId === m.senderId && m.sentAt - prev.sentAt < GROUP_WINDOW_MS;
          return (
            <ChatMessageItem
              key={m.id}
              message={m}
              isSelf={m.senderId === selfId}
              grouped={grouped}
            />
          );
        })}
      </ul>
      <form onSubmit={submit} className="p-3">
        <div className="bg-canvas focus-within:ring-primary flex items-end gap-1 rounded-3xl py-1 pl-4 pr-1 focus-within:ring-1">
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={LIMITS.CHAT_MAX}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Send a message"
            aria-label="Send a message to everyone"
            className="placeholder:text-muted max-h-32 min-h-10 flex-1 resize-none bg-transparent py-2.5 text-sm outline-none [field-sizing:content]"
          />
          <IconButton
            type="submit"
            label="Send message"
            icon={<SendHorizontal />}
            disabled={!text.trim()}
            className="text-primary disabled:text-muted"
          />
        </div>
      </form>
    </SidePanel>
  );
}
