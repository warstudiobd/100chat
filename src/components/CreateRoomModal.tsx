import { useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Button, Modal } from './ui';
import { tagColor } from '../lib/tags';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { useHuddle } from '../App';
import type { CategoryConfig } from '../lib/admin';

export function CreateRoomModal({ onClose }: { onClose: () => void }) {
  const { user, refreshRooms, pushToast, config } = useHuddle();
  const categories = (config?.categories ?? []).filter((category) => category.id !== 'all');
  const selectedCategory = categories.find((category) => category.id === tag);
  const [name, setName] = useState('');
  const [tag, setTag] = useState(categories[0]?.id ?? 'just-chat');
  const [subcategory, setSubcategory] = useState('');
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
        tag,
        subcategory: subcategory || undefined,
        description: description.trim(),
        userId: user.id,
      });
      await refreshRooms();
      onClose();
      navigate(`/room/${created.id}`);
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
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tag-choice ${tag === item.id ? 'is-active' : ''}`}
              style={{ '--tag-color': tagColor(item.id) } as CSSProperties}
              onClick={() => {
                setTag(item.id);
                setSubcategory('');
              }}
            >
              <span className="tag-choice-dot" />
              {item.name}
            </button>
          ))}
        </div>
      </div>

      {(selectedCategory?.subcategories?.length ?? 0) > 0 && (
        <div className="form-field">
          <label htmlFor="room-subcategory">Subcategory</label>
          <select
            id="room-subcategory"
            value={subcategory}
            onChange={(event) => setSubcategory(event.target.value)}
          >
            <option value="">Any</option>
            {selectedCategory?.subcategories?.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </select>
        </div>
      )}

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
          {busy ? 'Opening…' : 'Create room'} <ArrowUpRight size={14} />
        </Button>
      </div>
    </Modal>
  );
}
