import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary:
    'ui-accent-glow bg-[var(--accent)] text-[var(--accent-text)] font-bold border border-[var(--accent-hover)]/50 border-b-4 border-b-[var(--accent-shadow)] hover:bg-[var(--accent-hover)] active:translate-y-[2px] active:border-b-2',
  secondary:
    'bg-[var(--bg-elevated)] text-[var(--text-main)] font-semibold border border-[var(--border-strong)] border-b-4 border-b-[var(--secondary-shadow)] hover:bg-[var(--bg-elevated-hover)] active:translate-y-[2px] active:border-b-2',
  danger:
    'bg-[#c43c35] text-white font-bold border border-[#d9534f]/50 border-b-4 border-b-[#8a2520] hover:bg-[#d4463f] active:translate-y-[2px] active:border-b-2',
  ghost:
    'bg-transparent text-[var(--text-secondary)] font-semibold border border-transparent hover:text-[var(--text-main)] hover:bg-[var(--bg-card-hover)]',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-md',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-lg',
};

export function Button({
  children,
  to,
  state,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const baseClasses =
    'font-display inline-flex items-center justify-center tracking-tight transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-main)] disabled:opacity-45 disabled:pointer-events-none select-none cursor-pointer';

  const combined = `${baseClasses} ${VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] ?? SIZE_CLASSES.md} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} state={state} className={combined} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={combined} {...props}>
      {children}
    </button>
  );
}
