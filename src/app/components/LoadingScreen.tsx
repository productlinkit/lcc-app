import { useEffect, useRef, useState } from "react";
import logoLcc from "../../imports/logo-lcc.png";
import { useT } from "../i18n";

/*
 * Boot splash — the first thing shown on every app load, while React mounts and
 * the initial route resolves. Holds for `duration`, fades out, then calls
 * `onDone`, which is what advances the app to onboarding (first run) or Home.
 *
 * Accessibility: the whole screen is a polite live region announcing "Loading…",
 * so a screen reader says something meaningful instead of reading the logo. The
 * progress bar is decorative (the wait is fixed, not a real measure of work), so
 * it is aria-hidden rather than a lying progressbar. All motion is disabled
 * under prefers-reduced-motion — see the .lcc-boot-* rules in styles/index.css.
 */

const DEFAULT_DURATION = 1800;
const FADE_MS = 320;

export function LoadingScreen({
  onDone,
  duration = DEFAULT_DURATION,
}: {
  onDone: () => void;
  duration?: number;
}) {
  const t = useT("onboarding");
  const [exiting, setExiting] = useState(false);

  // Read through a ref so an inline arrow from the parent doesn't restart the
  // timers on every render.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const fade = setTimeout(() => setExiting(true), duration);
    const done = setTimeout(() => onDoneRef.current(), duration + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [duration]);

  return (
    <div
      data-boot-splash
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-between overflow-hidden px-6 py-10"
      style={{
        background:
          "linear-gradient(160deg, #4460C9 0%, #344EAD 45%, #1B2C68 100%)",
        opacity: exiting ? 0 : 1,
        transition: `opacity ${FADE_MS}ms ease-out`,
      }}
    >
      {/* Decorative glow — matches the branded gradients used across the app. */}
      <div
        aria-hidden
        className="absolute -top-24 -right-20 w-72 h-72 rounded-full"
        style={{ background: "rgba(255,255,255,0.10)", filter: "blur(40px)" }}
      />
      <div
        aria-hidden
        className="absolute -bottom-28 -left-16 w-80 h-80 rounded-full"
        style={{ background: "rgba(245,197,66,0.12)", filter: "blur(50px)" }}
      />

      <div aria-hidden />

      {/* ── Brand mark ── */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative">
          {/* Pulsing halo behind the logo tile */}
          <span
            aria-hidden
            className="lcc-boot-ring absolute inset-0 rounded-[28%]"
            style={{ border: "1px solid rgba(255,255,255,0.45)" }}
          />
          <div
            className="lcc-boot-logo w-24 h-24 rounded-[28%] bg-white flex items-center justify-center shadow-2xl"
            style={{ boxShadow: "0 20px 45px rgba(0,0,0,0.28)" }}
          >
            <img
              src={logoLcc}
              alt=""
              aria-hidden
              className="w-16 h-16 object-contain"
            />
          </div>
        </div>

        <p className="mt-6 text-white text-lg font-semibold tracking-wide text-center">
          {t("appName")}
        </p>
        <p className="mt-1 text-white/70 text-sm text-center">{t("appSub")}</p>

        {/* ── Progress ── */}
        <div
          aria-hidden
          className="mt-8 h-1 w-48 rounded-full overflow-hidden"
          style={{ backgroundColor: "rgba(255,255,255,0.22)" }}
        >
          <div
            className="lcc-boot-bar h-full rounded-full"
            style={
              {
                backgroundColor: "#F5C542",
                "--lcc-boot-ms": `${duration}ms`,
              } as React.CSSProperties
            }
          />
        </div>
        <p className="mt-3 text-white/60 text-xs">{t("loading")}</p>
      </div>

      {/* ── Issuing authorities ──
          Named in text rather than with the ministry logos: those PNGs are
          ~3 MB each, which would leave the splash half-empty on a slow link. */}
      <div className="relative z-10 flex flex-col items-center gap-2.5">
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden>
          <path
            fill="#F5C542"
            d="M12 2.5l2.6 6.1 6.6.5-5 4.3 1.5 6.4-5.7-3.5-5.7 3.5 1.5-6.4-5-4.3 6.6-.5z"
          />
        </svg>
        <p className="text-white/50 text-[11px] text-center leading-relaxed max-w-xs">
          {t("issuedBy")}
        </p>
      </div>
    </div>
  );
}
