export function SoundToggle({ enabled, onToggle, compact = false }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={enabled ? 'Выключить звук' : 'Включить звук'}
      title={enabled ? 'Звук включён' : 'Звук выключен'}
      className={[
        'inline-flex cursor-pointer items-center justify-center gap-2 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
        compact ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-xs',
        enabled
          ? 'border-[#3a3a3a] bg-[#0a0a0a] text-white hover:border-white'
          : 'border-[#242424] bg-[#0a0a0a] text-[#737373] hover:border-[#3a3a3a] hover:text-[#a3a3a3]',
      ].join(' ')}
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0"
      >
        <path
          d="M3.5 7.5H6.8L10.8 4V16L6.8 12.5H3.5V7.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {enabled ? (
          <>
            <path
              d="M13.5 7.2C14.4 8 14.9 9 14.9 10C14.9 11 14.4 12 13.5 12.8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M15.6 5.2C17 6.5 17.8 8.2 17.8 10C17.8 11.8 17 13.5 15.6 14.8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            d="M13.5 7.5L17.5 12.5M17.5 7.5L13.5 12.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        )}
      </svg>
      {!compact && (
        <span className="font-mono text-[11px] uppercase">
          {enabled ? 'Звук' : 'Без звука'}
        </span>
      )}
    </button>
  );
}
