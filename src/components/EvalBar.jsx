function formatEvalLabel(evalAfter, evalNumeric) {
  if (evalAfter === 'M') {
    return 'M';
  }
  const num = typeof evalAfter === 'number' ? evalAfter : evalNumeric ?? 0;
  if (Math.abs(num) < 0.05) {
    return '0.0';
  }
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}`;
}

function getWhitePercentage(evalAfter, evalNumeric) {
  if (evalAfter === 'M') {
    return evalNumeric >= 0 ? 100 : 0;
  }
  const clamped = Math.max(-18, Math.min(18, evalNumeric ?? 0));
  const pct = 50 + 46 * Math.tanh(clamped / 6.5);
  return Math.max(4, Math.min(96, pct));
}

export function EvalBar({
  evalAfter = 0,
  evalNumeric = 0,
  orientation = 'vertical',
  isFlipped = false,
}) {
  const whitePct = getWhitePercentage(evalAfter, evalNumeric);
  const label = formatEvalLabel(evalAfter, evalNumeric);
  const whiteWinning = (evalNumeric ?? 0) >= 0;

  if (orientation === 'horizontal') {
    const labelOnLeft = isFlipped ? !whiteWinning : whiteWinning;

    return (
      <div
        role="meter"
        aria-label={`Оценка позиции: ${label}`}
        aria-valuemin={-20}
        aria-valuemax={20}
        aria-valuenow={evalNumeric}
        className={`relative flex h-6 w-full overflow-hidden rounded-md border border-[#2c2c35] bg-[#1e1e24] select-none ${
          isFlipped ? 'justify-end' : 'justify-start'
        }`}
      >
        <div
          style={{ width: `${whitePct}%` }}
          className="h-full bg-[#e5e9f0] transition-[width] duration-350 ease-out"
        />
        <span
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold leading-none ${
            labelOnLeft ? 'left-2' : 'right-2'
          } ${whiteWinning ? 'text-[#16161a]' : 'text-[#e5e9f0]'}`}
        >
          {label}
        </span>
      </div>
    );
  }

  // Vertical: white grows from bottom when unflipped, from top when flipped
  const whiteAtTop = isFlipped;
  const labelAtTop = whiteAtTop ? whiteWinning : !whiteWinning;

  return (
    <div
      role="meter"
      aria-label={`Оценка позиции: ${label}`}
      aria-valuemin={-20}
      aria-valuemax={20}
      aria-valuenow={evalNumeric}
      className={`relative flex h-full w-[26px] shrink-0 flex-col overflow-hidden rounded-md border border-[#2c2c35] bg-[#1c1c23] shadow-inner select-none ${
        whiteAtTop ? 'justify-start' : 'justify-end'
      }`}
    >
      {/* Midline tick */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px bg-[#26c2a3]/45"
      />

      {/* White advantage fill growing from whichever side White sits on */}
      <div
        style={{ height: `${whitePct}%` }}
        className="w-full bg-[#e5e9f0] transition-[height] duration-350 ease-out"
      />

      {/* Crisp score label pinned to the winning side */}
      <span
        className={`pointer-events-none absolute inset-x-0 z-20 text-center font-mono text-[9px] font-bold leading-none tracking-tighter ${
          labelAtTop ? 'top-1.5' : 'bottom-1.5'
        } ${whiteWinning ? 'text-[#16161a]' : 'text-[#e5e9f0]'}`}
      >
        {label}
      </span>
    </div>
  );
}
