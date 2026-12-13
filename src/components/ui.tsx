import { Check, X } from 'lucide-react';
import { ReactNode, useEffect, useMemo } from 'react';
import { initials, mix, rgba } from '../lib/utils';
import type { Toast } from '../lib/types';

type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
type ButtonSize = 'md' | 'sm' | 'icon';

type ButtonProps = {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  ariaLabel?: string;
  title?: string;
};

export function Button({
  children,
  variant = 'ghost',
  size = 'md',
  className,
  onClick,
  disabled,
  type = 'button',
  ariaLabel,
  title,
}: ButtonProps) {
  const sizes: Record<ButtonSize, string> = {
    md: 'h-44 px-5 text-sm',
    sm: 'h-36 px-4 text-[13px]',
    icon: 'h-40 w-40',
  };
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-[#0A0C04] shadow-[0 10px 34px_rgba(200,255,77,0.18)] hover:bg-[#D8FF6B]',
    ghost:
      'bg-[var(--surface)] border border-[var(--line)] text-[var(--text)] hover:bg-[var(--surface-strong)] hover:border-[var(--line-strong)]',
    quiet: 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]',
    danger: 'bg-[rgba(255,77,109,0.14)] border border-[rgba(255,77,109,0.3)] text-[#FF8FA3] hover:bg-[rgba(255,77,109,0.2)]',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      className={`btn inline-flex items-center justify-center gap-2 rounded-12 font-semibold tracking-[-0.01em] transition duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${sizes[size]} ${variants[variant]} ${className ?? ''}`}
    >
      {children}
    </button>
  );
}

type IconButtonProps = {
  children: ReactNode;
  label: string;
  className?: string;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  size?: 'md' | 'sm';
};

export function IconButton({
  children,
  label,
  className,
  active,
  onClick,
  disabled,
  size = 'md',
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`icon-btn inline-flex items-center justify-center rounded-full transition duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
        size === 'md' ? 'h-40 w-40' : 'h-36 w-36'
      } ${active ? 'bg-[var(--accent)] text-[#0A0C04]' : 'text-[var(--text)] hover:bg-[var(--surface-strong)]'} ${className ?? ''}`}
    >
      {children}
    </button>
  );
}

type AvatarProps = {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ring?: boolean;
};

const avatarSizes: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-28 w-28 text-[10px]',
  sm: 'h-36 w-36 text-xs',
  md: 'h-44 w-44 text-sm',
  lg: 'h-56 w-56 text-base',
  xl: 'h-72 w-72 text-xl',
};

export function Avatar({ name, color, size = 'md', className, ring }: AvatarProps) {
  return (
    <div
      className={`avatar relative flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight text-[#0B0B10] ${avatarSizes[size]} ${
        ring ? 'ring-2 ring-white/20' : ''
      } ${className ?? ''}`}
      style={{
        background: `linear-gradient(145deg, ${rgba(color, 0.95)}, ${rgba(mix(color, '#0B0B10', 0.62), 0.9)})`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 10px 30px ${rgba(color, 0.16)}`,
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  );
}

type ChipProps = {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  icon?: ReactNode;
};

export function Chip({ children, active, onClick, className, icon }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`chip inline-flex h-36 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition ${
        active
          ? 'bg-white text-[#0A0B07]'
          : 'bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--text)]'
      } ${className ?? ''}`}
    >
      {icon}
      {children}
    </button>
  );
}

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  width?: number;
  className?: string;
};

export function Modal({ open, onClose, title, subtitle, children, width = 560, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal relative max-h-[92vh] w-[${width}px] max-w-full overflow-y-auto rounded-28 border border-[var(--line-strong)] bg-[linear-gradient(180deg,#12121B_0%,#0B0B11_100%)] shadow-[var(--shadow)] ${className ?? ''}`}
      >
        {(title || subtitle) && (
          <div className="border-b border-[var(--line)] px-6 pt-5 pb-4">
            {title && <h2 className="text-xl font-semibold tracking-[-0.02em]">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>}
          </div>
        )}
        {children}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-32 w-32 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface)] hover:text-[var(--text)]"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toast-stack pointer-events-none fixed bottom-5 right-5 z-[200] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast pointer-events-auto flex items-start gap-3 rounded-16 border px-4 py-3 shadow-[var(--shadow)] ${
            toast.tone === 'error'
              ? 'border-[rgba(255,77,109,0.3)] bg-[#221016] text-[#FFB3C0]'
              : toast.tone === 'success'
                ? 'border-[rgba(200,255,77,0.25)] bg-[#111A09] text-[#DCFF9E]'
                : 'border-[var(--line-strong)] bg-[#14141D] text-[var(--text)]'
          }`}
        >
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10">
            {toast.tone === 'error' ? <X size={11} /> : <Check size={11} />}
          </span>
          <p className="flex-1 text-[13px] leading-snug">{toast.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-[var(--muted)] transition hover:text-white"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Waveform({
  bars = 16,
  active = false,
  className,
  color = 'currentColor',
}: {
  bars?: number;
  active?: boolean;
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={`wave flex items-center gap-[2px] ${className ?? ''}`}
      style={{ color }}
      aria-hidden="true"
    >
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          className={active ? 'wave-bar wave-bar--live' : 'wave-bar'}
          style={{ animationDelay: `${(index % 5) * 90}ms` }}
        />
      ))}
    </span>
  );
}

export function VoiceMeter({
  level,
  bars = 12,
  muted = false,
  className,
  color = 'var(--accent)',
}: {
  level: number;
  bars?: number;
  muted?: boolean;
  className?: string;
  color?: string;
}) {
  const heights = useMemo(() => {
    if (muted || level < 0.02) return Array.from({ length: bars }, () => 6);
    return Array.from({ length: bars }, (_, index) => {
      const wave = Math.sin((index / bars) * Math.PI * 2 + level * 12) * 0.32;
      const base = 0.18 + level * 0.82;
      return Math.max(8, Math.min(100, (base + wave) * 100));
    });
  }, [bars, level, muted]);

  return (
    <span className={`voice-meter flex items-center gap-[2px] ${className ?? ''}`} style={{ color }} aria-hidden="true">
      {heights.map((height, index) => (
        <span
          key={index}
          className="voice-meter-bar"
          style={{ height: `${height}%`, animationDelay: `${index * 40}ms` }}
        />
      ))}
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {label}
        {hint && <span className="font-normal normal-case tracking-normal text-[var(--muted-2)]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[var(--accent)] ${className ?? ''}`}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state flex flex-col items-center rounded-24 border border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-20 bg-[var(--surface-strong)] text-[var(--muted)]">
        {icon}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--muted)]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function TagPill({ tag, color }: { tag: string; color?: string }) {
  return (
    <span className="tag-pill inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--muted)]">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color ?? 'var(--accent)' }} />
      {tag}
    </span>
  );
}

export function LiveBadge({ label = 'LIVE' }: { label?: string }) {
  return (
    <span className="live-badge inline-flex items-center gap-1.5 rounded-full bg-[rgba(255,77,109,0.16)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF8FA3]">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--live)]" />
      {label}
    </span>
  );
}

export function IconLabel({ icon, label, className }: { icon: ReactNode; label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ''}`}>
      <span className="text-[var(--muted)]">{icon}</span>
      {label}
    </span>
  );
}

