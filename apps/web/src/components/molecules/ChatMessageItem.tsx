import type { ChatMessageDTO } from '@meetly/shared';
import { formatClock } from '@/lib/format';

export interface ChatMessageItemProps {
  message: ChatMessageDTO;
  isSelf: boolean;
  /** Hide the sender header when grouped with the previous message. */
  grouped: boolean;
}

const URL_RE = /(https?:\/\/[^\s]+)/;

/** split() with a capture group puts URL matches at odd indices. */
function linkify(text: string) {
  return text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function ChatMessageItem({ message, isSelf, grouped }: ChatMessageItemProps) {
  return (
    <li className={grouped ? 'mt-1' : 'mt-5 first:mt-0'} data-testid="chat-message">
      {!grouped && (
        <div className="mb-1 flex items-baseline gap-2">
          <span className="text-ink text-[13px] font-semibold">
            {isSelf ? 'You' : message.senderName}
          </span>
          <time className="text-muted text-xs" dateTime={new Date(message.sentAt).toISOString()}>
            {formatClock(new Date(message.sentAt))}
          </time>
        </div>
      )}
      <p className="text-ink-2 whitespace-pre-wrap break-words text-sm leading-5">
        {linkify(message.text)}
      </p>
    </li>
  );
}
