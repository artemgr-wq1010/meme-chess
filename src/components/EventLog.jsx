import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import { COLORS, PIECE_TYPES } from '../engine/index.js';

const PIECE_NOTATION = {
  [PIECE_TYPES.KING]: 'K',
  [PIECE_TYPES.QUEEN]: 'Q',
  [PIECE_TYPES.ROOK]: 'R',
  [PIECE_TYPES.BISHOP]: 'B',
  [PIECE_TYPES.KNIGHT]: 'N',
  [PIECE_TYPES.PAWN]: '',
};

function formatCompactEntry(entry) {
  if (!entry) return '';

  if (entry.kind === 'draw') {
    return '1/2–1/2 Пощада';
  }

  if (entry.kind === 'resign') {
    return 'Сдача';
  }

  if (entry.kind === 'timeout') {
    return 'Время вышло';
  }

  if (entry.kind === 'ability') {
    return entry.abilityName;
  }

  if (entry.pawnEscaped) {
    return `${entry.fromSquare} сбежала`;
  }

  const prefix = PIECE_NOTATION[entry.pieceType] ?? '';
  if (entry.wallSelfDestruct) {
    return `${prefix}${entry.toSquare}×ст`;
  }

  const captureMark = entry.captured ? 'x' : '';
  const promotion = entry.promotedTo
    ? `=${PIECE_NOTATION[entry.promotedTo] || 'Q'}`
    : '';
  const kingSuffix = entry.isKingCapture ? '#' : '';

  if (!prefix && entry.captured && entry.fromSquare) {
    return `${entry.fromSquare[0]}x${entry.toSquare}${promotion}${kingSuffix}`;
  }

  return `${prefix}${captureMark}${entry.toSquare}${promotion}${kingSuffix}`;
}

function EvaluationPill({ evaluation }) {
  if (!evaluation) return null;

  return (
    <span
      className={[
        'inline-flex shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[9px] font-extrabold leading-none',
        evaluation.tone === 'blunder'
          ? 'bg-[#e53935] text-white'
          : evaluation.tone === 'inaccuracy'
            ? 'bg-[#f7c631] text-[#1f1602]'
            : 'bg-[#26c2a3] text-[#081c18]',
      ].join(' ')}
    >
      {evaluation.symbol}
    </span>
  );
}

function buildMoveRows(entries) {
  const rows = [];
  let rowIndex = 1;

  for (const entry of entries) {
    if (
      entry.kind === 'draw' ||
      entry.kind === 'resign' ||
      entry.kind === 'timeout'
    ) {
      rows.push({
        number: rowIndex,
        fullWidth: entry,
      });
      rowIndex += 1;
      continue;
    }

    if (entry.color === COLORS.WHITE) {
      rows.push({
        number: rowIndex,
        white: entry,
        black: null,
      });
      rowIndex += 1;
    } else {
      const lastRow = rows[rows.length - 1];
      if (lastRow && !lastRow.fullWidth && lastRow.black === null) {
        lastRow.black = entry;
      } else {
        rows.push({
          number: rowIndex,
          white: null,
          black: entry,
        });
        rowIndex += 1;
      }
    }
  }

  return rows;
}

function MoveCell({ entry }) {
  if (!entry) {
    return <span className="text-[#4b5563]">—</span>;
  }

  const isAbility = entry.kind === 'ability';

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        title={formatCompactEntry(entry)}
        className={`truncate ${
          isAbility ? 'font-semibold text-[var(--accent)]' : 'text-[var(--text-main)]'
        }`}
      >
        {formatCompactEntry(entry)}
      </span>
      <EvaluationPill evaluation={entry.evaluation} />
    </span>
  );
}

function RowLogNotes({ row }) {
  const notes = [];
  if (row.white?.logNote) {
    notes.push({
      key: `w-${row.white.moveNumber}`,
      text: row.white.logNote,
      tone: row.white.decoyRevealed ? 'danger' : 'accent',
    });
  }
  if (row.black?.logNote) {
    notes.push({
      key: `b-${row.black.moveNumber}`,
      text: row.black.logNote,
      tone: row.black.decoyRevealed ? 'danger' : 'accent',
    });
  }
  if (notes.length === 0) {
    return null;
  }

  return (
    <div className="mt-0.5 flex flex-col gap-0.5 pl-7">
      {notes.map((note) => (
        <span
          key={note.key}
          className={`text-[10px] leading-snug ${
            note.tone === 'danger' ? 'text-[var(--text-cost-missing)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          {note.text}
        </span>
      ))}
    </div>
  );
}

export function EventLog({ entries = [], variant = 'embedded' }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const scrollRef = useRef(null);

  const rows = useMemo(() => buildMoveRows(entries), [entries]);
  const latestEntry = entries[entries.length - 1] ?? null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length, mobileOpen]);

  // Embedded 2-column Chess.com log inside the right desktop panel (flex-1 so panel matches board height)
  if (variant === 'embedded') {
    return (
      <div className="flex min-h-[140px] flex-1 flex-col overflow-hidden border-b border-[var(--border-main)]">
        <div className="flex shrink-0 items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <ScrollText className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>Ходы партии</span>
          </div>
          <span className="rounded bg-[var(--bg-sidebar)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {entries.length}
          </span>
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg-sidebar)] px-2 py-1.5 font-mono text-xs"
        >
          {rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="text-xs text-[var(--text-muted)]">
                1. Сделайте первый ход
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {rows.map((row) =>
                row.fullWidth ? (
                  <div
                    key={`fw-${row.fullWidth.moveNumber}`}
                    className="rounded bg-[var(--bg-card)] px-2 py-1 text-center text-[11px] text-[var(--text-main)]"
                  >
                    {formatCompactEntry(row.fullWidth)}
                  </div>
                ) : (
                  <div
                    key={`row-${row.number}`}
                    className="rounded px-2 py-1 odd:bg-[var(--bg-row-alt)]"
                  >
                    <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {row.number}.
                      </span>
                      <MoveCell entry={row.white} />
                      <MoveCell entry={row.black} />
                    </div>
                    <RowLogNotes row={row} />
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Mobile ultra-compact collapsible 2-column log
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]">
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
        aria-controls="mobile-event-log-body"
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-[var(--bg-card-hover)]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ScrollText className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
          <span className="shrink-0 text-xs font-semibold text-[var(--text-main)]">
            Ходы
          </span>
          <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
            ({entries.length})
          </span>
          {!mobileOpen && latestEntry && (
            <span className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {formatCompactEntry(latestEntry)}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!mobileOpen && latestEntry?.evaluation && (
            <EvaluationPill evaluation={latestEntry.evaluation} />
          )}
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-secondary)] transition-transform duration-150 ${
              mobileOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {mobileOpen && (
        <div
          id="mobile-event-log-body"
          ref={scrollRef}
          className="max-h-40 overflow-y-auto border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2 py-1.5 font-mono text-xs"
        >
          {rows.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">
              Ходы появятся здесь
            </p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {rows.map((row) =>
                row.fullWidth ? (
                  <div
                    key={`mfw-${row.fullWidth.moveNumber}`}
                    className="rounded bg-[var(--bg-card)] px-2 py-1 text-center text-[11px] text-[var(--text-main)]"
                  >
                    {formatCompactEntry(row.fullWidth)}
                  </div>
                ) : (
                  <div
                    key={`mrow-${row.number}`}
                    className="rounded px-2 py-1 odd:bg-[var(--bg-row-alt)]"
                  >
                    <div className="grid grid-cols-[26px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {row.number}.
                      </span>
                      <MoveCell entry={row.white} />
                      <MoveCell entry={row.black} />
                    </div>
                    <RowLogNotes row={row} />
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
