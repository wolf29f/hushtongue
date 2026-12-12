import { useLocale, useMessages } from "../locale.ts";

/** LocalePicker switches the interface to the other language, whose flag it shows. */
export function LocalePicker() {
  const { locale, setLocale } = useLocale();
  const messages = useMessages();
  const other = locale === "fr" ? "en" : "fr";

  return (
    <button
      type="button"
      onClick={() => setLocale(other)}
      aria-label={messages.locale.switch}
      title={messages.locale.switch}
      className="rounded border border-edge px-2 py-2 hover:bg-surface-hover"
    >
      {other === "fr" ? <FrenchFlag /> : <BritishFlag />}
    </button>
  );
}

// The flags are drawn rather than emojis, which Windows shows as letters

function FrenchFlag() {
  return (
    <svg viewBox="0 0 3 2" className="block h-4 w-6" aria-hidden="true">
      <rect width="1" height="2" fill="#002654" />
      <rect x="1" width="1" height="2" fill="#ffffff" />
      <rect x="2" width="1" height="2" fill="#ce1126" />
    </svg>
  );
}

function BritishFlag() {
  return (
    <svg
      viewBox="0 0 60 30"
      preserveAspectRatio="xMidYMid slice"
      className="block h-4 w-6"
      aria-hidden="true"
    >
      <clipPath id="british-flag-diagonals">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#ffffff" strokeWidth="6" />
      <path
        d="M0,0 L60,30 M60,0 L0,30"
        clipPath="url(#british-flag-diagonals)"
        stroke="#c8102e"
        strokeWidth="4"
      />
      <path d="M30,0 v30 M0,15 h60" stroke="#ffffff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}
