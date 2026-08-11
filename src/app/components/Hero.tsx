import { useState } from "react";
import { ShieldCheck, BadgeCheck, QrCode, X, Eye, EyeOff } from "lucide-react";
// 1600px JPEG of the original 3840x1965 PNG (9.7 MB → 445 KB). It sits behind an
// ~80% navy scrim, so the recompression is not visible.
import heroBg from "../../imports/hero-bg.jpg";
// 160px copies of the ministry marks — the originals are 2160x2160 PNGs (~3.5 MB
// each), far past what a 28px logo needs.
import mohaLogo from "../../imports/moha-sm.png";
import mopsLogo from "../../imports/mops-sm.png";
import citizenPhoto from "../../imports/user-photo.png";
import idCardBg from "../../imports/bg-id.jpg";
import { DialogShell } from "./DialogShell";
import { useT, useLang } from "../i18n";

/**
 * The number printed on the specimen card — the signed-out hero and the
 * onboarding preview. It is never shown to a signed-in citizen, who sees the
 * UIN the API issued them instead.
 */
const SPECIMEN_UIN = "1-2540-08842-15";

/** Mask a value, keeping only the first and last real character visible.
 *  Separators in `keep` (spaces, dashes) stay so the shape is recognisable.
 *  e.g. "Bounmy Sisavath" → "B••••• •••••••h" */
function maskValue(value: string, keep = " ") {
  const chars = [...value];
  let first = -1;
  let last = -1;
  chars.forEach((c, i) => {
    if (!keep.includes(c)) {
      if (first === -1) first = i;
      last = i;
    }
  });
  return chars
    .map((c, i) => (keep.includes(c) || i === first || i === last ? c : "•"))
    .join("");
}

interface HeroProps {
  greeting: string;
  name?: string;
  authenticated?: boolean;
  /** Card details from /me/digital-id; absent while it loads or when signed out. */
  uin?: string;
  photoUrl?: string;
  verifyPayload?: string;
  onSignIn?: () => void;
  children?: React.ReactNode;
}

export function Hero({
  greeting,
  name,
  authenticated,
  uin,
  photoUrl,
  verifyPayload,
  onSignIn,
  children,
}: HeroProps) {
  const t = useT("hero");

  return (
    // Photo backdrop + navy scrim, as before — but the content on top is now a
    // single phone-width column instead of a two-column marketing banner.
    <div className="relative w-full overflow-hidden">
      <img
        src={heroBg}
        alt=""
        aria-hidden
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(18,31,80,0.72) 0%, rgba(18,31,80,0.82) 60%, rgba(18,31,80,0.90) 100%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md mx-auto px-5 pt-5 pb-6">
        {/* Greeting + the two issuing ministries */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p
              className={
                name
                  ? "text-white/75 text-sm leading-tight"
                  : "text-white text-xl font-semibold leading-tight"
              }
            >
              {greeting}
            </p>
            {name && (
              <p className="text-white text-2xl font-bold leading-tight truncate mt-0.5">
                {name}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <img
              src={mohaLogo}
              alt="Ministry of Home Affairs"
              className="h-7 w-7 object-contain"
            />
            <span aria-hidden className="w-px h-5 bg-white/25" />
            <img
              src={mopsLogo}
              alt="Ministry of Public Security"
              className="h-7 w-7 object-contain"
            />
          </div>
        </div>

        {/* The card is the point of this screen — full width, directly reachable. */}
        <div className="mt-4">
          <LaoIdCard
            authenticated={Boolean(authenticated)}
            name={name}
            uin={uin}
            photoUrl={photoUrl}
            verifyPayload={verifyPayload}
            onSignIn={onSignIn}
          />
        </div>

        {/* Search */}
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

/**
 * The LaoID card. Exported because the onboarding slides show the real thing
 * rather than a mock-up of it — one card, one place to change it.
 */
export function LaoIdCard({
  authenticated,
  name,
  uin: issuedUin,
  photoUrl,
  verifyPayload,
  onSignIn,
  interactive = true,
}: {
  authenticated: boolean;
  name?: string;
  /** The citizen's real UIN, from /me/digital-id. Absent → the specimen number. */
  uin?: string;
  /** The photo printed on the issued card; absent → the stock portrait. */
  photoUrl?: string;
  /** What a verifier scans — the card's QR payload, URL or public code. */
  verifyPayload?: string;
  onSignIn?: () => void;
  /**
   * False renders the card as a picture of itself: the QR still shows but is
   * inert, so the onboarding preview cannot open the verification dialog.
   */
  interactive?: boolean;
}) {
  const t = useT("hero");
  const { lang } = useLang();
  const [showQr, setShowQr] = useState(false);
  // Signed-out cards are fully masked with no controls. Signed in, the name shows
  // outright and only the UIN keeps a show/hide toggle (hidden by default).
  const [showUin, setShowUin] = useState(false);

  // Logged-in shows the real user; logged-out shows a dummy specimen card.
  const displayName = authenticated
    ? name || "—"
    : lang === "lo"
      ? "ບຸນມີ ສີສະຫວັດ"
      : "Bounmy Sisavath";
  /*
   * The signed-out card and the onboarding preview are specimens, so they carry
   * a specimen number. A signed-in citizen sees the UIN the API issued them —
   * printing the specimen there would put a stranger's number on their own ID.
   */
  const uin = issuedUin || SPECIMEN_UIN;
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <div className="w-full">
      {/* ID card — 16:9, the proportions of a real card. Everything inside is
          sized off the fixed height: header strip on top, then one body row of
          photo | identity | QR, then the nationality line. */}
      <div className="relative aspect-[16/9] rounded-3xl p-4 shadow-2xl overflow-hidden bg-white border border-white/70 flex flex-col">
        {/* security-pattern background — stretched to fill the card while keeping the ornate border; light scrim for legibility */}
        <img
          src={idCardBg}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 w-full h-full object-fill"
        />
        <div className="pointer-events-none absolute inset-0 bg-white/35" />

        {/* header */}
        <div className="relative flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "#344EAD" }}>
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div className="leading-none min-w-0">
              <p className="text-gray-900 text-sm font-bold truncate">
                {t("idCardBrand")}
              </p>
              <p className="text-gray-500 text-[10px] mt-0.5 truncate">
                {t("idCardSub")}
              </p>
            </div>
          </div>
          {/* verified badge */}
          <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
            <BadgeCheck className="w-3 h-3" /> {t("idVerified")}
          </span>
        </div>

        {/* Portrait strip | identity | QR — the photo spans the full body height
            so the left edge reads as a card photo, not a floating thumbnail. */}
        <div className="relative flex-1 min-h-0 flex items-stretch gap-2.5 mt-2">
          {/*
           * The stock portrait belongs to the specimen card only. A signed-in
           * citizen whose registry record carries no photo gets their initial
           * instead — someone else's face does not become a placeholder just
           * because it is standing in.
           */}
          {authenticated && (photoUrl || !issuedUin) ? (
            <img
              src={photoUrl || citizenPhoto}
              alt={displayName}
              className="h-full w-auto aspect-[3/4] rounded-lg object-cover flex-shrink-0 border border-gray-200"
            />
          ) : (
            <div
              className="h-full w-auto aspect-[3/4] rounded-lg flex items-center justify-center text-white text-2xl font-bold flex-shrink-0"
              style={{
                background: "linear-gradient(135deg, #6366F1 0%, #344EAD 100%)",
              }}>
              {initial}
            </div>
          )}

          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <p className="text-gray-500 text-[10px] uppercase tracking-wide leading-none">
              {t("idName")}
            </p>
            <p className="text-gray-900 font-semibold text-sm leading-tight truncate mt-1">
              {authenticated ? displayName : maskValue(displayName, " ")}
            </p>

            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-gray-500 text-[10px] uppercase tracking-wide flex-shrink-0">
                {t("idUin")}
              </span>
              <p className="text-gray-700 text-[11px] font-mono tracking-wider truncate">
                {authenticated && showUin ? uin : maskValue(uin, " -")}
              </p>
              {authenticated && interactive && (
                <button
                  onClick={() => setShowUin((v) => !v)}
                  aria-label={showUin ? t("idHide") : t("idShow")}
                  className="flex-shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                  {showUin ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <p className="text-[10px] leading-none mt-2 truncate">
              <span className="text-gray-500 uppercase tracking-wide">
                {t("idNationality")}
              </span>{" "}
              <span className="font-semibold text-gray-800">
                {t("idNationalityValue")}
              </span>
            </p>
          </div>

          {interactive ? (
            <button
              onClick={() => setShowQr(true)}
              aria-label={t("idTapVerify")}
              className="w-11 h-11 self-center rounded-xl flex items-center justify-center shadow-md hover:opacity-90 transition-opacity flex-shrink-0"
              style={{ backgroundColor: "#344EAD" }}>
              <QrCode className="w-7 h-7 text-white" />
            </button>
          ) : (
            <div
              aria-hidden
              className="w-11 h-11 self-center rounded-xl flex items-center justify-center shadow-md flex-shrink-0"
              style={{ backgroundColor: "#344EAD" }}>
              <QrCode className="w-7 h-7 text-white" />
            </div>
          )}
        </div>
      </div>

      {/* sign-in hint (logged out) */}
      {!authenticated && (
        <button
          onClick={onSignIn}
          className="mt-3 w-full text-center text-white/80 hover:text-white text-sm font-medium underline underline-offset-2">
          {t("idSignIn")}
        </button>
      )}

      {/* QR verification modal */}
      {interactive && showQr && (
        <DialogShell
          onClose={() => setShowQr(false)}
          overlayClassName="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-6"
          dialogClassName="bg-white rounded-3xl p-6 w-full max-w-xs text-center shadow-2xl"
          label={t("idVerifyTitle")}>
          <button
            onClick={() => setShowQr(false)}
            aria-label={t("idVerifyClose")}
            className="ml-auto flex w-8 h-8 rounded-full bg-gray-100 items-center justify-center text-gray-500 hover:text-gray-700">
            <X className="w-4 h-4" />
          </button>
          <div className="w-48 h-48 mx-auto rounded-2xl border border-gray-200 flex items-center justify-center">
            <QrCode className="w-40 h-40 text-gray-900" />
          </div>
          <p className="text-gray-900 font-semibold mt-4">
            {t("idVerifyTitle")}
          </p>
          <p className="text-gray-500 text-sm mt-1.5 leading-relaxed">
            {t("idVerifyDesc")}
          </p>
          {/* What a verifier actually reads. Printed as text because the card's
              payload is a URL or code, not an image the API renders for us. */}
          {verifyPayload && (
            <p className="mt-3 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 text-[11px] font-mono break-all">
              {verifyPayload}
            </p>
          )}
        </DialogShell>
      )}
    </div>
  );
}
