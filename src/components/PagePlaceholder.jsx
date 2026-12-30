import { Button } from './Button.jsx';

export function PagePlaceholder({
  sectionCode,
  title,
  description,
  children,
  primaryAction = { to: '/', label: 'На главную' },
  secondaryAction = null,
}) {
  return (
    <section className="flex flex-1 flex-col gap-8">
      <div className="border-b border-[#242424] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs tracking-widest text-[#737373] uppercase">
            {sectionCode}
          </span>
          <span className="border border-[#2e2e2e] bg-[#141414] px-2 py-0.5 font-mono text-[11px] tracking-wider text-[#a3a3a3] uppercase">
            Заглушка
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#a3a3a3] sm:text-base">
          {description}
        </p>
      </div>

      {children}

      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
        {primaryAction && (
          <Button to={primaryAction.to} variant="primary" className="w-full sm:w-auto">
            {primaryAction.label}
          </Button>
        )}
        {secondaryAction && (
          <Button to={secondaryAction.to} variant="secondary" className="w-full sm:w-auto">
            {secondaryAction.label}
          </Button>
        )}
      </div>
    </section>
  );
}
