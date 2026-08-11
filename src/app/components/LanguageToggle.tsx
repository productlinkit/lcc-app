import { useLang, useT } from "../i18n";
import { me } from "../api/endpoints";
import { useSession } from "../api/session";

/*
 * The EN / ລາວ switch used on every branded surface — the app header and the
 * sign-in screen. It lives here rather than in Layout so both places stay
 * identical by construction instead of by copy.
 *
 * The accessible name is the visible "EN" / "ລາວ" label; the flag is decorative
 * and the title carries the fuller "Switch to …" wording.
 */

function UkFlag() {
  return (
    <svg viewBox="0 0 60 60" className="w-full h-full">
      <clipPath id="uk-clip">
        <circle cx="30" cy="30" r="30" />
      </clipPath>
      <g clipPath="url(#uk-clip)">
        <rect width="60" height="60" fill="#012169" />
        {/* White diagonals */}
        <path d="M0,0 L60,60 M60,0 L0,60" stroke="#fff" strokeWidth="12" />
        {/* Red diagonals (St Patrick) */}
        <path
          d="M0,0 L60,60 M60,0 L0,60"
          stroke="#C8102E"
          strokeWidth="5"
          strokeDasharray="60"
        />
        {/* White cross */}
        <path d="M30,0 V60 M0,30 H60" stroke="#fff" strokeWidth="14" />
        {/* Red cross */}
        <path d="M30,0 V60 M0,30 H60" stroke="#C8102E" strokeWidth="8" />
      </g>
    </svg>
  );
}

function LaoFlag() {
  return (
    <svg viewBox="0 0 60 60" className="w-full h-full">
      <clipPath id="lao-clip">
        <circle cx="30" cy="30" r="30" />
      </clipPath>
      <g clipPath="url(#lao-clip)">
        <rect width="60" height="15" fill="#CE1126" />
        <rect y="15" width="60" height="30" fill="#002868" />
        <rect y="45" width="60" height="15" fill="#CE1126" />
        <circle cx="30" cy="30" r="9" fill="#fff" />
      </g>
    </svg>
  );
}

export function LanguageToggle() {
  const { lang, toggle } = useLang();
  const t = useT("layout");
  const { isAuthenticated } = useSession();

  /*
   * The switch is local first — the UI must never wait on the network to change
   * language. For a signed-in citizen it is also recorded on their account, so
   * the choice follows them to another device and the API sends notification
   * mail in the language they actually read. A failed write is dropped: the app
   * is already in the right language, and the Account screen can set it again.
   */
  function switchLanguage() {
    const next = lang === "en" ? "lo" : "en";
    toggle();
    if (isAuthenticated) void me.updateProfile({ preferred_lang: next }).catch(() => undefined);
  }

  return (
    <button
      onClick={switchLanguage}
      className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 transition-all duration-200"
      title={lang === "en" ? t("switchToLao") : t("switchToEnglish")}
    >
      <span
        className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-white/40 flex-shrink-0"
        aria-hidden
      >
        {lang === "en" ? <UkFlag /> : <LaoFlag />}
      </span>
      <span className="text-white text-xs font-medium">
        {lang === "en" ? "EN" : "ລາວ"}
      </span>
    </button>
  );
}
