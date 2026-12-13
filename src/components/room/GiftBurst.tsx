import { useEffect, useState } from 'react';

const COLORS = ['#C8FF4D', '#8B6CFF', '#5EE7FF', '#FF7A9C', '#FFB86B', '#FFFFFF'];

type Particle = {
  id: number;
  left: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
  drift: number;
  spin: number;
  shape: 'rect' | 'circle';
};

function makeParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: Math.random() * 100,
    delay: Math.random() * 280,
    duration: 1500 + Math.random() * 900,
    size: 5 + Math.random() * 7,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    drift: (Math.random() - 0.5) * 220,
    spin: (Math.random() - 0.5) * 900,
    shape: Math.random() > 0.55 ? 'circle' : 'rect',
  }));
}

export function GiftBurst() {
  const [particles] = useState(() => makeParticles(90));
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="confetti-layer" aria-hidden="true">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className={`confetti-particle confetti-particle--${particle.shape}`}
          style={{
            left: `${particle.left}%`,
            background: particle.color,
            width: `${particle.size}px`,
            height: `${particle.shape === 'circle' ? particle.size : particle.size * 0.55}px`,
            animationDelay: `${particle.delay}ms`,
            animationDuration: `${particle.duration}ms`,
            '--drift': `${particle.drift}px`,
            '--spin': `${particle.spin}deg`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
