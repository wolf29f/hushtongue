import { useEffect, useId, useRef, useState } from "react";
import { type Locale, locales, useLocale, useMessages } from "../locale.ts";

/**
 * LocalePicker shows the flag of the language shown, and opens the list of the languages to
 * pick another one. A native select can't show the flags.
 */
export function LocalePicker() {
  const { locale, setLocale } = useLocale();
  const messages = useMessages();
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);

  // A click outside or Escape closes the list
  useEffect(() => {
    if (!open) {
      return;
    }
    function closeOnClickOutside(e: MouseEvent) {
      if (!picker.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", closeOnClickOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnClickOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function pick(picked: Locale) {
    setLocale(picked);
    setOpen(false);
  }

  return (
    <div ref={picker} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={messages.locale.label}
        aria-expanded={open}
        title={messages.locale.label}
        className="flex items-center gap-1 rounded border border-edge px-2 py-2 hover:bg-surface-hover"
      >
        <Flag locale={locale} />
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </button>
      {open && (
        <ul className="app-locale-options absolute right-0 z-20 mt-1 flex min-w-36 flex-col rounded border border-edge bg-surface py-1 shadow-lg">
          {locales.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => pick(option.id)}
                aria-current={option.id === locale}
                className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-hover aria-current:font-medium"
              >
                <Flag locale={option.id} />
                {option.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// The flags are drawn rather than emojis, which Windows shows as letters
function Flag({ locale }: { locale: Locale }) {
  return locale === "fr" ? <FrenchFlag /> : <BritishFlag />;
}

function FrenchFlag() {
  return (
    <svg viewBox="0 0 3 2" className="block h-4 w-6 shrink-0" aria-hidden="true">
      <rect width="1" height="2" fill="#002654" />
      <rect x="1" width="1" height="2" fill="#ffffff" />
      <rect x="2" width="1" height="2" fill="#ce1126" />
    </svg>
  );
}

function BritishFlag() {
  // Both flags of the shown language, the button's and the list's, need their own clip
  const diagonals = useId();

  return (
    <svg
      viewBox="0 0 60 30"
      preserveAspectRatio="xMidYMid slice"
      className="block h-4 w-6 shrink-0"
      aria-hidden="true"
    >
      <clipPath id={diagonals}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#ffffff" strokeWidth="6" />
      <path
        d="M0,0 L60,30 M60,0 L0,30"
        clipPath={`url(#${diagonals})`}
        stroke="#c8102e"
        strokeWidth="4"
      />
      <path d="M30,0 v30 M0,15 h60" stroke="#ffffff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}
