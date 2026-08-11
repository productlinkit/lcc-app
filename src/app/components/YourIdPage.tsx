import { useState } from "react";
import {
  Shield,
  Download,
  Share2,
  RefreshCw,
  CheckCircle,
  MapPin,
  Calendar,
  Hash,
  User,
  AlertCircle,
} from "lucide-react";
import { useT, useLang } from "../i18n";
import { me } from "../api/endpoints";
import { useQuery } from "../api/hooks";
import { useSession } from "../api/session";
import { text, type Lang } from "../api/types";

/*
 * A card with no photo on file shows the holder's initial, not a portrait.
 * The previous fallback was a stock headshot of someone else, which does not
 * become a placeholder just because it loaded second — it stays on the citizen's
 * identity card for as long as the registry has no photo of them.
 */
function PhotoPlaceholder({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div
      className="w-full h-full flex items-center justify-center text-white text-3xl font-bold"
      style={{ background: "linear-gradient(135deg, #6366F1 0%, #344EAD 100%)" }}
      aria-hidden
    >
      {initial}
    </div>
  );
}

/* Labels this screen needs that the shared dictionary does not carry — the
 * dictionary's issuer/issue-date strings have the demo values baked into them,
 * and the card now shows what the registry actually holds. */
const COPY = {
  issuedBy: { en: "Issued by", lo: "ອອກໂດຍ" },
  issueDate: { en: "Issue date", lo: "ວັນທີອອກບັດ" },
  cardNo: { en: "Card no.", lo: "ເລກບັດ" },
  placeOfBirth: { en: "Place of Birth", lo: "ສະຖານທີ່ເກີດ" },
  address: { en: "Address", lo: "ທີ່ຢູ່" },
  male: { en: "Male", lo: "ຊາຍ" },
  female: { en: "Female", lo: "ຍິງ" },
  loadError: {
    en: "We could not load your digital ID.",
    lo: "ພວກເຮົາບໍ່ສາມາດໂຫຼດບັດປະຈຳຕົວດິຈິຕອລຂອງທ່ານໄດ້.",
  },
  retry: { en: "Try again", lo: "ລອງໃໝ່" },
  empty: {
    en: "No digital ID has been issued for your account yet.",
    lo: "ຍັງບໍ່ມີບັດປະຈຳຕົວດິຈິຕອລອອກໃຫ້ບັນຊີຂອງທ່ານເທື່ອ.",
  },
} as const;

/** "1987-07-19" → "19 Jul 1987", in the reader's language. */
function formatDate(value: string | undefined, lang: Lang): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(lang === "lo" ? "lo-LA" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function QRCodePlaceholder() {
  return (
    <svg viewBox="0 0 80 80" className="w-full h-full">
      {/* Outer border */}
      <rect x="2" y="2" width="76" height="76" rx="4" fill="white" />
      {/* Top-left finder pattern */}
      <rect x="8" y="8" width="20" height="20" rx="2" fill="#1A2D6B" />
      <rect x="12" y="12" width="12" height="12" rx="1" fill="white" />
      <rect x="14" y="14" width="8" height="8" rx="1" fill="#1A2D6B" />
      {/* Top-right finder pattern */}
      <rect x="52" y="8" width="20" height="20" rx="2" fill="#1A2D6B" />
      <rect x="56" y="12" width="12" height="12" rx="1" fill="white" />
      <rect x="58" y="14" width="8" height="8" rx="1" fill="#1A2D6B" />
      {/* Bottom-left finder pattern */}
      <rect x="8" y="52" width="20" height="20" rx="2" fill="#1A2D6B" />
      <rect x="12" y="56" width="12" height="12" rx="1" fill="white" />
      <rect x="14" y="58" width="8" height="8" rx="1" fill="#1A2D6B" />
      {/* Data dots */}
      {[
        [34, 8], [38, 8], [42, 8], [46, 8],
        [34, 12], [42, 12], [46, 12],
        [34, 16], [38, 16], [46, 16],
        [34, 20], [42, 20],
        [34, 24], [38, 24], [42, 24], [46, 24],
        [8, 32], [12, 32], [20, 32], [28, 32], [36, 32], [44, 32], [52, 32], [60, 32], [68, 32],
        [8, 36], [16, 36], [24, 36], [32, 36], [40, 36], [48, 36], [56, 36], [64, 36],
        [8, 40], [12, 40], [24, 40], [28, 40], [36, 40], [52, 40], [60, 40],
        [8, 44], [20, 44], [32, 44], [44, 44], [56, 44], [68, 44],
        [36, 52], [44, 52], [52, 52], [60, 52], [68, 52],
        [36, 56], [40, 56], [52, 56], [64, 56],
        [36, 60], [44, 60], [56, 60], [60, 60], [68, 60],
        [36, 64], [48, 64], [52, 64], [64, 64],
        [36, 68], [40, 68], [44, 68], [56, 68], [60, 68], [68, 68],
      ].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="4" height="4" fill="#1A2D6B" />
      ))}
    </svg>
  );
}

export function YourIdPage() {
  const [isFlipped, setIsFlipped] = useState(false);
  const t = useT("yourId");
  const { lang } = useLang();
  const { profile } = useSession();
  const c = (key: keyof typeof COPY) => (COPY[key] as Record<Lang, string>)[lang as Lang];

  const { data: card, loading, error, refetch } = useQuery((signal) => me.digitalID(signal), []);

  // The registry record already sits in the session, so ethnicity, religion and
  // the place names cost nothing extra here.
  const registry = profile?.registry;
  const place = profile?.place;

  const header = (
    <div
      className="relative px-4 pt-6 pb-6 lg:px-8"
      style={{
        background: "linear-gradient(135deg, #1A2D6B 0%, #344EAD 100%)",
      }}
    >
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <div className="relative z-10">
        <p className="text-white/70 text-sm mb-1">{t("headerEyebrow")}</p>
        <h1 className="text-2xl text-white">{t("headerTitle")}</h1>
        <p className="text-white/60 text-xs mt-1">
          {t("country")}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-full">
        {header}
        <div className="px-4 lg:px-8 py-6 max-w-2xl mx-auto lg:mx-0 space-y-5">
          <div className="rounded-3xl bg-gray-200 animate-pulse" style={{ minHeight: "220px" }} />
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-gray-100 animate-pulse" />
            ))}
          </div>
          <div className="h-80 rounded-2xl bg-gray-100 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-full">
        {header}
        <div className="px-4 lg:px-8 py-6 max-w-2xl mx-auto lg:mx-0">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <p className="text-gray-700 text-sm">{error ? error.message || c("loadError") : c("empty")}</p>
            {error && (
              <button
                onClick={refetch}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-sm font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: "#344EAD" }}
              >
                <RefreshCw className="w-4 h-4" />
                {c("retry")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const fullName = text(card.name, lang) || "—";
  const gender =
    card.gender === "male" ? c("male") : card.gender === "female" ? c("female") : card.gender || "—";
  const provinceName = text(place?.province, lang);
  // Whatever the card carries for the verifier: an explicit payload, the public
  // verification code, or — failing both — the UIN the card is filed under.
  const qrPayload = card.qr_payload || card.verify_url || card.verify_code || card.uin;

  return (
    <div className="min-h-full">
      {header}

      <div className="px-4 lg:px-8 py-6 max-w-2xl mx-auto lg:mx-0 space-y-5">
        {/* ID Card */}
        <div
          className="relative rounded-3xl overflow-hidden shadow-2xl cursor-pointer select-none"
          style={{ minHeight: "220px" }}
          onClick={() => setIsFlipped(!isFlipped)}
        >
          {!isFlipped ? (
            /* Front */
            <div
              className="p-6 h-full"
              style={{
                background:
                  "linear-gradient(135deg, #1A2D6B 0%, #344EAD 60%, #4B67C8 100%)",
                minHeight: "220px",
              }}
            >
              {/* Pattern */}
              <div
                className="absolute inset-0 opacity-10"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                }}
              />

              <div className="relative z-10 flex gap-5 h-full">
                {/* Photo */}
                <div className="flex-shrink-0">
                  <div className="w-20 h-24 rounded-2xl overflow-hidden border-2 border-white/30 shadow-lg">
                    {card.photo_url ? (
                      <img
                        src={card.photo_url}
                        alt={fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <PhotoPlaceholder name={fullName} />
                    )}
                  </div>
                  {card.status === "valid" && (
                    <div className="mt-2 flex justify-center">
                      <div className="flex items-center gap-1 bg-green-500/20 border border-green-400/30 rounded-full px-2 py-0.5">
                        <CheckCircle className="w-3 h-3 text-green-400" />
                        <span className="text-green-300 text-xs">{t("verified")}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  {/* Header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🇱🇦</span>
                      <div>
                        <p className="text-white/60 text-xs">{t("countryShort")}</p>
                        <p className="text-white text-xs font-medium">
                          {t("cardType")}
                        </p>
                      </div>
                    </div>
                    <Shield className="w-6 h-6 text-white/40" />
                  </div>

                  <h2 className="text-white mb-3">{fullName}</h2>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Hash className="w-3 h-3 text-white/40" />
                      <span className="text-white/60 text-xs">{t("idNumber")}</span>
                      <span className="text-white text-xs font-mono">
                        {card.uin}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3 h-3 text-white/40" />
                      <span className="text-white/60 text-xs">{t("dob")}</span>
                      <span className="text-white text-xs">
                        {formatDate(card.date_of_birth, lang)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3 h-3 text-white/40" />
                      <span className="text-white/60 text-xs">{t("province")}</span>
                      <span className="text-white text-xs">
                        {provinceName || card.place_of_birth || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <p className="text-white/40 text-xs">{t("validUntil")}</p>
                      <p className="text-white/80 text-xs font-medium">
                        {formatDate(card.expires_at, lang)}
                      </p>
                    </div>
                    <p className="text-white/30 text-xs">{t("tapToFlip")}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Back */
            <div
              className="p-6 flex flex-col justify-between"
              style={{
                background:
                  "linear-gradient(135deg, #1A2D6B 0%, #344EAD 60%, #4B67C8 100%)",
                minHeight: "220px",
              }}
            >
              <div
                className="absolute inset-0 opacity-10"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                }}
              />

              <div className="relative z-10 flex gap-6 items-center h-full">
                <div className="flex-1">
                  <p className="text-white/60 text-xs mb-2">{t("scanToVerify")}</p>
                  <p className="text-white text-sm font-medium mb-3">
                    {t("digitalVerificationQR")}
                  </p>
                  <div className="text-white/50 text-xs space-y-1">
                    <p>{c("issuedBy")}: {card.issued_by || "—"}</p>
                    <p>{c("issueDate")}: {formatDate(card.issued_at, lang)}</p>
                    <p>{c("cardNo")}: {card.card_no || "—"}</p>
                  </div>
                </div>
                <div className="w-28 h-28 bg-white rounded-2xl p-2 shadow-xl flex-shrink-0">
                  <QRCodePlaceholder />
                </div>
              </div>

              <div className="relative z-10 mt-4">
                <div className="h-8 bg-black/20 rounded-lg flex items-center px-3">
                  <p className="text-white/30 text-xs font-mono tracking-widest truncate">
                    {qrPayload}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: Download, label: t("actionDownload") },
            { icon: Share2, label: t("actionShare") },
            { icon: RefreshCw, label: t("actionRenew") },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                className="bg-white rounded-2xl p-4 flex flex-col items-center gap-2 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: "#EEF2FF" }}
                >
                  <Icon className="w-5 h-5" style={{ color: "#344EAD" }} />
                </div>
                <span className="text-xs text-gray-600">{action.label}</span>
              </button>
            );
          })}
        </div>

        {/* Personal Details */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div
            className="px-5 py-4 border-b border-gray-100 flex items-center gap-2"
          >
            <User className="w-4 h-4" style={{ color: "#344EAD" }} />
            <h3 className="text-gray-800 text-sm">{t("personalInformation")}</h3>
          </div>

          {[
            { label: t("fullName"), value: fullName },
            { label: t("gender"), value: gender },
            { label: t("dateOfBirth"), value: formatDate(card.date_of_birth, lang) },
            { label: t("nationality"), value: card.nationality || "—" },
            { label: c("placeOfBirth"), value: card.place_of_birth || "—" },
            { label: c("address"), value: card.address || "—" },
            { label: t("ethnicity"), value: registry?.ethnicity || "—" },
            { label: t("religion"), value: registry?.religion || "—" },
            { label: t("provinceLabel"), value: text(place?.province, lang) || "—" },
            { label: t("district"), value: text(place?.district, lang) || "—" },
            { label: t("village"), value: text(place?.village, lang) || "—" },
          ].map((item, i, arr) => (
            <div
              key={item.label}
              className={`flex items-center justify-between gap-4 px-5 py-3.5 ${
                i < arr.length - 1 ? "border-b border-gray-50" : ""
              }`}
            >
              <span className="text-gray-400 text-sm flex-shrink-0">{item.label}</span>
              <span className="text-gray-700 text-sm font-medium text-right">
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* Status Card */}
        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={{ backgroundColor: "#EEF2FF" }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: "#344EAD" }}
          >
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <p
              className="text-sm font-medium"
              style={{ color: "#344EAD" }}
            >
              {t("statusTitle")}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {t("statusNote")}
            </p>
          </div>
          <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
        </div>

        <div className="h-4" />
      </div>
    </div>
  );
}
