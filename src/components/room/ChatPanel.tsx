import { Smile } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../ui';
import { formatClock } from '../../lib/utils';
import type { ChatMessage } from '../../lib/types';

const QUICK_EMOJIS = ['👏', '👍', '❤️', '😂', '🎉', '😮', '🙌', '💜'];

type ChatPanelProps = {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  senderName: string;
  senderId: string;
};

export function ChatPanel({ messages, onSend, senderName, senderId }: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !nearBottomRef.current) return;
    node.scrollTop = node.scrollHeight;
  }, [messages.length]);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft('');
    nearBottomRef.current = true;
  };

  return (
    <section className="chat-panel">
      <div className="chat-head">
        <div>
          <h2>Room chat</h2>
          <p>{messages.length} messages · everyone can read</p>
        </div>
        <span className="chat-live"><span className="live-dot" /> Live</span>
      </div>
      <div
        ref={scrollRef}
        className="chat-scroll"
        onScroll={() => {
          const node = scrollRef.current;
          if (!node) return;
          nearBottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
        }}
      >
        {messages.length === 0 ? (
          <div className="chat-empty">
            <span className="chat-empty-icon"><Smile size={18} /></span>
            <p>No messages yet. Break the ice — a simple hello works.</p>
          </div>
        ) : (
          messages.map((message) => {
            if (message.type === 'system') {
              return (
                <div key={message.id} className="chat-system">
                  <span>{message.text}</span>
                </div>
              );
            }
            if (message.type === 'gift') {
              return (
                <div key={message.id} className="chat-gift">
                  <span className="chat-gift-emoji">{message.emoji}</span>
                  <div>
                    <p>
                      <strong>{message.from?.name ?? 'Someone'}</strong> sent a {message.giftName ?? 'gift'}
                    </p>
                    <span>{message.cost ?? 0} coins · everyone saw it</span>
                  </div>
                </div>
              );
            }
            const own = message.userId === senderId;
            return (
              <div key={message.id} className={`chat-message ${own ? 'is-own' : ''}`}>
                {!own && <Avatar name={message.name ?? 'Listener'} color={message.color ?? '#9A9AAE'} size="xs" />}
                <div className="chat-bubble">
                  <div className="chat-meta">
                    {own ? 'You' : message.name}
                    <span>{formatClock(message.ts)}</span>
                  </div>
                  <p>{message.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form
        className="chat-composer"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <button
          type="button"
          className="composer-icon"
          aria-label="Add emoji"
          onClick={() => setPickerOpen((open) => !open)}
        >
          <Smile size={17} />
        </button>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`Message ${senderName}…`}
          aria-label="Message"
          maxLength={500}
        />
        <button type="submit" className="composer-send" aria-label="Send message" disabled={!draft.trim()}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m4 20 16-16" />
            <path d="M15 5h5v5" />
          </svg>
        </button>
        {pickerOpen && (
          <div className="emoji-popover">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setDraft((current) => `${current}${emoji}`);
                  setPickerOpen(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </form>
    </section>
  );
}
