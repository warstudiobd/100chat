import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Button, Modal } from './ui';
import { TAGS, tagColor } from '../lib/tags';
import { api } from '../lib/api';
import { useHuddle } from '../App';
import type { Tag } from '../lib/types';

export function CreateRoomModal({ onClose }: { onClose: () => void }) {
  const { user, refreshRooms, pushToast } = useHuddle();
  const [name, setName] = useState('');
  const [tag, setTag] = useState('just-chat');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Give your room a name with at least 2 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await api.createRoom({
        name: trimmed,
        tag: tag as Tag['id'],
        description: description.trim(),
        userId: user.id,
      });
      await refreshRooms();
      onClose();
      window.history.pushState({}, '', `/room/${created.id}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
      pushToast('Room created. The floor is yours.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the room.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Start a room"
      subtitle="A small, live space with a clear mood. You'll be the host."
      width={560}
    >
      <div className="form-field">
        <label htmlFor="room-name">Room name</label>
        <input
          id="room-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError('');
          }}
          placeholder="e.g. Late Night Reset"
          maxLength={40}
          autoFocus
        />
        <span className={`field-hint ${name.trim().length > 0 && name.trim().length < 2 ? 'is-error' : ''}`}>
          {name.trim().length}/40 · keep it short and memorable
        </span>
      </div>

      <div className="form-field">
        <span className="field-label">Mood</span>
        <div className="tag-picker">
          {TAGS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tag-choice ${tag === item.id ? 'is-active' : ''}`}
              style={{ '--tag-color': tagColor(item.id) } as CSSProperties}
              onClick={() => setTag(item.id)}
            >
              <span className="tag-choice-dot" />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="room-description">Description <span className="optional">optional</span></label>
        <textarea
          id="room-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What's the plan? A playlist, a game, a check-in?"
          rows={3}
          maxLength={140}
        />
        <span className="field-hint">{description.length}/140</span>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="primary" onClick={submit} disabled={busy}>
          {busy ? 'Opening…' : 'Create room'} <ArrowUpRightPlaceholder />
        </Button>
      </div>
    </Modal>
  );
}

function ArrowUpRightPlaceholder() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}
