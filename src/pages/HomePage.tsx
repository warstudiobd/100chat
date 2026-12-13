import { useState } from 'react';
import { ArrowDown, ArrowUpRight, Plus, Radio, Search } from 'lucide-react';
import { Avatar, LiveBadge } from '../components/ui';
import { RoomCard } from '../components/RoomCard';
import { TAGS, tagColor, tagLabel, tagMeta } from '../lib/tags';
import { rgba } from '../lib/utils';
import { navigate } from '../lib/router';
import { useHuddle } from '../App';
import type { Room } from '../lib/types';

type HomePageProps = {
  onCreate: () => void;
};

function FeaturedRoom({ room, inRoom, onOpen }: { room: Room; inRoom: boolean; onOpen: () => void }) {
  const color = tagColor(room.tag);
  const Icon = tagMeta(room.tag).icon;
  const host = room.members.find((member) => member.isHost) ?? room.members[0];
  const listeners = room.listenerCount ?? room.members.length;

  return (
    <div className="featured-card">
      <div className="featured-orb" style={{ background: `radial-gradient(circle, ${color}55, transparent 65%)` }} />
      <div className="featured-cover">
        <div className="featured-top">
          <LiveBadge />
          <span className="cover-tag">{tagLabel(room.tag)}</span>
        </div>
        <div className="featured-stage">
          <div className="stage-ring stage-ring--one" />
          <div className="stage-ring stage-ring--two" />
          <div className="stage-avatar">
            <Avatar name={host?.name ?? 'Host'} color={host?.color ?? color} size="lg" />
          </div>
          {room.members.slice(0, 3).map((member, index) => (
            <span
              key={member.userId}
              className={`stage-chip stage-chip--${index + 1}`}
              style={{ borderColor: rgba(member.color, 0.55) }}
            >
              <Avatar name={member.name} color={member.color} size="xs" />
            </span>
          ))}
          <span className="stage-icon" style={{ color: rgba(color, 0.9) }}>
            <Icon size={22} />
          </span>
        </div>
        <div className="featured-wave">
          <span className="wave-bars" style={{ color: rgba(color, 0.85) }}>
            {Array.from({ length: 26 }, (_, index) => (
              <span
                key={index}
                style={{
                  height: `${10 + ((index * 11) % 52)}px`,
                  animationDelay: `${(index % 7) * 90}ms`,
                }}
              />
            ))}
          </span>
          <span className="featured-listeners"><span className="live-dot" /> {listeners} listening</span>
        </div>
      </div>
      <div className="featured-body">
        <div className="featured-host">
          <Avatar name={host?.name ?? 'Host'} color={host?.color ?? color} size="xs" />
          Hosted by {host?.name ?? 'someone lovely'}
        </div>
        <h2>{room.name}</h2>
        <p>{room.description}</p>
        <div className="featured-footer">
          <div className="avatar-stack">
            {room.members.slice(0, 5).map((member) => (
              <Avatar key={member.userId} name={member.name} color={member.color} size="xs" />
            ))}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpen}>
            {inRoom ? 'Open room' : 'Enter room'} <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

function RoomSkeleton() {
  return (
    <div className="room-card room-skeleton" aria-hidden="true">
      <div className="room-card-cover skeleton-cover" />
      <div className="room-card-body">
        <div className="skeleton-line skeleton-line--short" />
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-line--medium" />
        <div className="skeleton-line skeleton-line--short" />
      </div>
    </div>
  );
}

export function HomePage({ onCreate }: HomePageProps) {
  const { rooms, roomsLoading, room, config } = useHuddle();
  const [tab, setTab] = useState('all');
  const [subcategory, setSubcategory] = useState('');
  const [query, setQuery] = useState('');

  const categories = config?.categories ?? [];
  const tabs = config?.tabs ?? [];
  const activeCategory = tab === 'all' ? null : categories.find((category) => category.id === tab) ?? null;
  const subcategories = activeCategory?.subcategories ?? [];

  const totalListeners = rooms.reduce((sum, item) => sum + (item.listenerCount ?? item.members.length), 0);
  const featured = rooms.find((item) => item.id === 'room-lofi') ?? rooms[0];

  const filtered = rooms
    .filter((item) => tab === 'all' || item.tag === tab)
    .filter((item) => !subcategory || item.subcategory === subcategory)
    .filter((item) => {
      if (!query.trim()) return true;
      const haystack = `${item.name} ${item.description} ${tagLabel(item.tag)}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => (b.listenerCount ?? b.members.length) - (a.listenerCount ?? b.members.length));

  const chooseTab = (next: string) => {
    setTab(next);
    setSubcategory('');
  };

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="pulse-dot" />
            {rooms.length} rooms live · {totalListeners} listeners tonight
          </div>
          <h1>
            <span className="hero-line">Find your people.</span>
            <span className="hero-line hero-line--accent">Start the room.</span>
          </h1>
          <p className="hero-sub">
            lol is a live voice room for friends, communities, and strangers with good intentions.
            Jump into a themed room or start one of your own — no feeds, no algorithms.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Explore live rooms <ArrowDown size={16} />
            </button>
            <button type="button" className="btn btn-ghost" onClick={onCreate}>
              <Plus size={16} /> Create a room
            </button>
          </div>
          <div className="hero-proof">
            <div className="avatar-stack">
              {rooms.slice(0, 5).map((item) => (
                <Avatar key={item.id} name={item.members[0]?.name ?? 'Listener'} color={item.hostColor ?? tagColor(item.tag)} size="xs" />
              ))}
            </div>
            <p>
              <strong>{totalListeners}</strong> listeners across <strong>{rooms.length}</strong> rooms right now
            </p>
          </div>
        </div>
        <div className="hero-visual">
          {featured ? <FeaturedRoom room={featured} inRoom={room?.id === featured.id} onOpen={() => navigate(`/room/${featured.id}`)} /> : (
            <div className="hero-placeholder">
              <div className="hero-placeholder-ring" />
              <p>Rooms are gathering…</p>
            </div>
          )}
        </div>
      </section>

      <section className="rooms-section" id="rooms">
        <div className="section-head">
          <div>
            <span className="eyebrow eyebrow--quiet">Live right now</span>
            <h2>Rooms worth joining</h2>
          </div>
          <label className="search-field">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search rooms or topics" />
          </label>
        </div>
        <div className="tag-row">
          <button
            type="button"
            className={`chip ${tab === 'all' ? 'chip--active' : ''}`}
            onClick={() => chooseTab('all')}
          >
            All rooms
          </button>
          {tabs.length
            ? tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${tab === item.id ? 'chip--active' : ''}`}
                  onClick={() => chooseTab(item.id)}
                >
                  {item.label}
                </button>
              ))
            : TAGS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${tab === item.id ? 'chip--active' : ''}`}
                  onClick={() => chooseTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
        </div>
        {subcategories.length > 0 && (
          <div className="subcategory-row">
            <span className="subcategory-label">{activeCategory?.name}</span>
            <button
              type="button"
              className={`chip chip--small ${subcategory === '' ? 'chip--active' : ''}`}
              onClick={() => setSubcategory('')}
            >
              All
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                className={`chip chip--small ${subcategory === sub.id ? 'chip--active' : ''}`}
                onClick={() => setSubcategory(sub.id)}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}

        {roomsLoading ? (
          <div className="room-grid room-grid--skeleton">
            {[0, 1, 2, 3].map((index) => <RoomSkeleton key={index} />)}
          </div>
        ) : filtered.length ? (
          <div className="room-grid">
            {filtered.map((item) => (
              <RoomCard
                key={item.id}
                room={item}
                inRoom={room?.id === item.id}
                onOpen={() => navigate(`/room/${item.id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><Search size={18} /></div>
            <h3>No rooms match that yet</h3>
            <p>Try a different topic, or start the first room in this corner of the internet.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
              <Plus size={14} /> Create a room
            </button>
          </div>
        )}
      </section>

      <section className="how-section">
        <div className="how-head">
          <span className="eyebrow eyebrow--quiet">How it works</span>
          <h2>Conversation first. Everything else follows.</h2>
        </div>
        <div className="how-grid">
          {[
            { icon: Search, title: 'Find your room', copy: 'Browse live rooms by mood — music, games, study, language, or just good company.' },
            { icon: Plus, title: 'Set the tone', copy: 'Join with your mic, camera, or neither. You are always in control of what you share.' },
            { icon: ArrowDown, title: 'Talk it out', copy: 'Real-time audio, room chat, reactions, and virtual gifts. The room fades away when the conversation does.' },
            { icon: Radio, title: 'Push to talk', copy: 'Hold the PTT button — or keep Space held — to speak without staying live. Let go and the room goes quiet again.' },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <article key={step.title} className="how-card">
                <span className="how-number">0{index + 1}</span>
                <span className="how-icon"><Icon size={20} /></span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          <span className="footer-mark" />
          <span>lol</span>
        </div>
        <p>Voice rooms for real conversation. Built on the open web.</p>
        <p className="footer-meta">{new Date().getFullYear()} · lol</p>
      </footer>
    </div>
  );
}
