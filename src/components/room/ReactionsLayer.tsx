type ReactionsLayerProps = {
  reactions: Array<{ id: string; emoji: string; key: string }>;
};

export function ReactionsLayer({ reactions }: ReactionsLayerProps) {
  if (reactions.length === 0) return null;
  return (
    <div className="reaction-layer" aria-hidden="true">
      {reactions.map((reaction) => (
        <span
          key={reaction.key}
          className="floating-reaction"
          style={{ left: `${38 + Math.random() * 24}%` }}
        >
          {reaction.emoji}
        </span>
      ))}
    </div>
  );
}
