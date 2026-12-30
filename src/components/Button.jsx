import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary:
    'bg-[#26c2a3] text-[#071b17] font-bold border border-[#34d9b8]/45 border-b-4 border-b-[#17826c] hover:bg-[#2ed4b3] active:translate-y-[2px] active:border-b-2 shadow-lg shadow-[#26c2a3]/20',
  secondary:
    'bg-[#262630] text-[#f3f4f6] font-bold border border-[#363645] border-b-4 border-b-[#16161c] hover:bg-[#2f2f3d] hover:border-[#474759] active:translate-y-[2px] active:border-b-2 shadow-md shadow-black/25',
  danger:
    'bg-[#dc2626] text-white font-bold border border-[#ef4444]/40 border-b-4 border-b-[#991b1b] hover:bg-[#ef4444] active:translate-y-[2px] active:border-b-2',
  ghost:
    'bg-transparent text-[#9ca3af] font-semibold border border-transparent hover:text-[#f3f4f6] hover:bg-[#262630]',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-lg',
  md: 'h-11 px-5 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-6 text-[15px] gap-2.5 rounded-xl',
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
    'font-display inline-flex items-center justify-center tracking-tight transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#16161a] disabled:opacity-45 disabled:pointer-events-none select-none cursor-pointer';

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
