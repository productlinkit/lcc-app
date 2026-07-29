import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  FileText,
  ShieldCheck,
  Sparkles,
  Rocket,
} from "lucide-react";
import { GlassIcon } from "./GlassIcon";
import { LaoIdCard } from "./Hero";
import slideBg from "../../imports/hero-bg.jpg";
import { CATEGORIES } from "./ServicePage";
import { useLang, useT } from "../i18n";
import { LanguageToggle } from "./LanguageToggle";

/*
 * First-run splash / onboarding — three full-screen slides shown once, right
 * after the boot LoadingScreen, before the app itself.
 *
 * Shown only when `lcc_onboarding_seen` is absent, so a returning user goes
 * straight from the splash to Home. Skip and Get started both mark it seen.
 *
 * Navigation: buttons, dots, arrow keys and horizontal swipe all move between
 * slides. The gradient backdrops are stacked and cross-faded (a background-image
 * cannot be transitioned), and slide content re-enters with .lcc-slide-in.
 */

const ONBOARDING_KEY = "lcc_onboarding_seen";
const EXIT_MS = 320;
const SWIPE_THRESHOLD = 50; // px before a drag counts as a swipe

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  } catch {
    return false; // private mode / storage blocked — show it, it's harmless
  }
}

export function markOnboardingSeen() {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    /* ignore */
  }
}

type T = ReturnType<typeof useT<"onboarding">>;

/** Primary action colour — the CTA and the progress dots on every slide. */
const BRAND = "#344EAD";

interface Slide {
  /**
   * Tint for this slide's badge only. Each value is a dark shade: the vibrant
   * versions fail WCAG 1.4.3 as text (#0EA5E9 → 2.32:1), so the badge never
   * uses a bright accent directly.
   */
  badgeInk: string;
  /** Colour wash over the photo — translucent so the backdrop still reads. */
  gradient: string;
  /** Which part of the shared photo this slide frames. */
  bgPos: string;
  badge: string;
  badgeIcon: React.ElementType;
  title: string;
  desc: string;
  visual: React.ReactNode;
}

/* ─── Slide 1 — the service catalogue ─── */
function ServicesVisual({ lang }: { lang: "en" | "lo" }) {
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-5">
      {CATEGORIES.slice(0, 6).map((cat) => (
        <div key={cat.id} className="flex flex-col items-center gap-2 text-center">
          <GlassIcon icon={cat.icon} color={cat.color} size={58} />
          <span className="text-[11px] leading-tight text-white/80 line-clamp-2">
            {lang === "lo" ? cat.labelLo : cat.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ─── Slide 2 — application tracking ─── */
function TrackingVisual({ t }: { t: T }) {
  const steps = [
    { label: t("trackStepSubmitted"), time: "15 Apr, 09:24", done: true },
    { label: t("trackStepUnderReview"), time: "16 Apr, 11:05", done: true },
    { label: t("trackStepApproved"), time: "18 Apr, 10:12", done: true, last: true },
  ];
  return (
    <div className="w-full max-w-[19rem] bg-white rounded-3xl p-5 shadow-2xl">
      <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: "#EEF2FF" }}
        >
          <FileText className="w-5 h-5" style={{ color: "#344EAD" }} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-800 truncate">
            {t("trackDocTitle")}
          </p>
          <p className="text-[11px] text-gray-400">RC-2026-004821</p>
        </div>
      </div>

      <div className="pt-4 space-y-0">
        {steps.map((s, i) => (
          <div key={s.label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: s.last ? "#16A34A" : "#344EAD" }}
              >
                <Check className="w-3.5 h-3.5 text-white" />
              </span>
              {i < steps.length - 1 && (
                <span className="w-0.5 flex-1 my-1" style={{ backgroundColor: "#C7D0EA" }} />
              )}
            </div>
            <div className={i < steps.length - 1 ? "pb-4" : ""}>
              <p className="text-sm font-medium text-gray-800 leading-tight">{s.label}</p>
              <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {s.time}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Slide 3 — the stored document / digital ID ─── */
function DocumentVisual({ t }: { t: T }) {
  return (
    // No narrower than on Home: the card is 16:9, so trimming its width trims
    // the height its content needs and the nationality line gets clipped.
    <div className="relative w-full">
      {/* Card behind, peeking out — suggests a stack of stored documents. */}
      <div
        aria-hidden
        className="absolute inset-x-4 -top-4 h-24 rounded-3xl"
        style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
      />
      {/* The real card from Home in its signed-in state, so what the slide
          promises is exactly what the user meets after signing in. */}
      <div className="relative">
        <LaoIdCard authenticated interactive={false} name={t("idHolderValue")} />
      </div>

      <p className="text-center text-white/80 text-[11px] mt-4">{t("idScan")}</p>
    </div>
  );
}

function buildSlides(t: T, lang: "en" | "lo"): Slide[] {
  return [
    {
      badgeInk: "#344EAD", // 7.36:1 on white
      gradient:
        "linear-gradient(160deg, rgba(68,96,201,0.86) 0%, rgba(52,78,173,0.90) 50%, rgba(27,44,104,0.95) 100%)",
      bgPos: "50% 42%",
      badge: t("slide1Badge"),
      badgeIcon: Sparkles,
      title: t("slide1Title"),
      desc: t("slide1Desc"),
      visual: <ServicesVisual lang={lang} />,
    },
    {
      badgeInk: "#075985", // 7.2:1 on white
      gradient:
        "linear-gradient(160deg, rgba(47,127,212,0.86) 0%, rgba(42,91,184,0.90) 50%, rgba(27,44,104,0.95) 100%)",
      bgPos: "22% 55%",
      badge: t("slide2Badge"),
      badgeIcon: Clock,
      title: t("slide2Title"),
      desc: t("slide2Desc"),
      visual: <TrackingVisual t={t} />,
    },
    {
      badgeInk: "#166534", // 7.14:1 on white
      gradient:
        "linear-gradient(160deg, rgba(46,143,122,0.86) 0%, rgba(42,91,184,0.90) 55%, rgba(27,44,104,0.95) 100%)",
      bgPos: "78% 48%",
      badge: t("slide3Badge"),
      badgeIcon: ShieldCheck,
      title: t("slide3Title"),
      desc: t("slide3Desc"),
      visual: <DocumentVisual t={t} />,
    },
  ];
}

export function SplashScreens({ onDone }: { onDone: () => void }) {
  const t = useT("onboarding");
  const { lang } = useLang();
  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slides = buildSlides(t, lang);
  const current = slides[index];
  const BadgeIcon = current.badgeIcon;
  const isLast = index === slides.length - 1;

  const finish = () => {
    markOnboardingSeen();
    setExiting(true);
    setTimeout(onDone, EXIT_MS);
  };

  const goTo = (i: number) => setIndex(Math.max(0, Math.min(slides.length - 1, i)));
  const next = () => (isLast ? finish() : goTo(index + 1));
  const prev = () => goTo(index - 1);

  // Arrow keys move between slides — the same affordance as the dots.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") goTo(index + 1);
      if (e.key === "ArrowLeft") goTo(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    goTo(dx < 0 ? index + 1 : index - 1);
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col overflow-hidden"
      style={{ opacity: exiting ? 0 : 1, transition: `opacity ${EXIT_MS}ms ease-out` }}
      onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
      onTouchEnd={handleTouchEnd}
    >
      {/*
       * Cross-fading backdrops: one shared photo under each slide's colour wash.
       * Reusing the hero photo costs no extra bytes — it is already in the
       * bundle — and a different framing per slide keeps them from looking like
       * the same screen three times.
       */}
      {slides.map((s, i) => (
        <div
          key={i}
          aria-hidden
          className="absolute inset-0 transition-opacity duration-500"
          style={{ opacity: i === index ? 1 : 0 }}
        >
          <img
            src={slideBg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: s.bgPos }}
          />
          <div className="absolute inset-0" style={{ background: s.gradient }} />
        </div>
      ))}

      {/* ── Top bar: language + skip ── */}
      <div className="relative z-10 w-full max-w-3xl mx-auto flex items-center justify-between px-5 pt-5 flex-shrink-0">
        <LanguageToggle />
        <button
          onClick={finish}
          className="px-3 py-1.5 rounded-full text-xs font-medium text-white/80 hover:text-white hover:bg-white/15 transition-colors focus-ring-on-dark"
        >
          {t("skip")}
        </button>
      </div>

      {/* ── Illustration ── */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-5 py-6">
        <div key={index} className="lcc-slide-in w-full max-w-sm flex justify-center">
          {current.visual}
        </div>
      </div>

      {/* ── Copy + controls ──
          A bottom sheet on phones; on desktop it detaches into a centred card so
          the gradient stays visible instead of a full-width empty band. */}
      <div className="relative z-10 bg-white rounded-t-[2rem] shadow-2xl flex-shrink-0 sm:max-w-lg sm:w-full sm:mx-auto sm:mb-8 sm:rounded-[2rem]">
        <div className="w-full max-w-md mx-auto px-6 pt-7 pb-8">
          <div key={index} className="lcc-slide-in">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: `${current.badgeInk}1A`, color: current.badgeInk }}
            >
              <BadgeIcon className="w-3 h-3" />
              {current.badge}
            </span>
            <h1 className="mt-4 text-gray-900 text-xl font-semibold leading-snug">
              {current.title}
            </h1>
            <p className="mt-2.5 text-gray-500 text-sm leading-relaxed">{current.desc}</p>
          </div>

          {/* Dots + navigation */}
          <div className="mt-7 grid items-center" style={{ gridTemplateColumns: "1fr auto 1fr" }}>
            <div className="flex justify-start">
              {index > 0 ? (
                <button
                  onClick={prev}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {t("back")}
                </button>
              ) : (
                <div />
              )}
            </div>

            {/* Each dot is a 24x24 hit area (WCAG 2.5.8) with a small pill drawn
                inside — the visual stays 6px tall. */}
            <div className="flex items-center px-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  aria-label={t("slideOf", { current: i + 1, total: slides.length })}
                  aria-current={i === index ? "true" : undefined}
                  className="w-6 h-6 flex items-center justify-center"
                >
                  <span
                    className="rounded-full transition-all duration-200"
                    style={{
                      width: i === index ? "20px" : "6px",
                      height: "6px",
                      backgroundColor: i === index ? BRAND : "#D1D5DB",
                    }}
                  />
                </button>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                onClick={next}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90 shadow-md"
                style={{ backgroundColor: BRAND }}
              >
                {isLast ? t("getStarted") : t("next")}
                {isLast ? <Rocket className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
