import { MessageSquareQuote } from 'lucide-react';

export function BotSpeechBubble({ botProfile, phrase, phraseKey }) {
  if (!botProfile || !phrase) {
    return null;
  }

  return (
    <div
      key={phraseKey}
      role="status"
      aria-live="polite"
      style={{
        borderColor: `${botProfile.accent}55`,
      }}
      className="animate-bot-phrase flex w-full items-center gap-2.5 rounded-lg border bg-[#1c1c24]/95 px-3 py-2 shadow-lg shadow-black/35"
    >
      <span
        aria-hidden="true"
        style={{
          backgroundColor: `${botProfile.accent}22`,
          color: botProfile.accent,
        }}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
      >
        <MessageSquareQuote className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>

      <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-[#e5e7eb]">
        <span
          style={{ color: botProfile.accent }}
          className="font-display mr-1.5 font-extrabold"
        >
          {botProfile.name}:
        </span>
        {phrase}
      </p>
    </div>
  );
}
