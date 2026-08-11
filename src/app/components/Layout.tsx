import React, { useEffect, useRef, useState } from "react";
import {
  Home,
  History,
  Wallet,
  User,
  Bell,
  LayoutGrid,
  FileCheck2,
  CreditCard,
  Clock,
  Megaphone,
  LogIn,
  Loader2,
  AlertCircle,
  BellOff,
} from "lucide-react";
import logoLcc from "../../imports/logo-lcc.png";
import { CustomerServiceChat } from "./CustomerServiceChat";
import { Footer } from "./Footer";
import { LanguageToggle } from "./LanguageToggle";
import { glassTile } from "../glass";
import { tabHref } from "../routes";
import { useT, useLang } from "../i18n";
import { me } from "../api/endpoints";
import { useQuery } from "../api/hooks";
import { text, type Notification } from "../api/types";

interface LayoutProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isAuthenticated?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { id: "home", icon: Home },
  { id: "service", icon: LayoutGrid },
  { id: "history", icon: History },
  { id: "wallet", icon: Wallet },
  { id: "account", icon: User },
];

const BOTTOM_NAV = NAV_ITEMS;

const MAIN_TABS = new Set([
  "home",
  "service",
  "history",
  "wallet",
  "account",
]);

/*
 * How a notification's category is dressed and where tapping it lands. The API
 * gives each notice a category string; the icon, tint and destination tab are a
 * front-end concern, so they are mapped here rather than sent over the wire.
 * Anything unrecognised falls back to the announcement styling.
 */
const NOTIF_STYLE: Record<string, { icon: typeof Bell; color: string; bg: string; tab: string }> = {
  application: { icon: Clock, color: "#F59E0B", bg: "#FEF3C7", tab: "history" },
  case: { icon: Clock, color: "#F59E0B", bg: "#FEF3C7", tab: "history" },
  certificate: { icon: FileCheck2, color: "#16A34A", bg: "#DCFCE7", tab: "account" },
  document: { icon: FileCheck2, color: "#16A34A", bg: "#DCFCE7", tab: "account" },
  payment: { icon: CreditCard, color: "#344EAD", bg: "#EEF2FF", tab: "wallet" },
  wallet: { icon: CreditCard, color: "#344EAD", bg: "#EEF2FF", tab: "wallet" },
  announcement: { icon: Megaphone, color: "#6366F1", bg: "#E0E7FF", tab: "service" },
};

const NOTIF_FALLBACK = NOTIF_STYLE.announcement;

/** "3 minutes ago" in the reader's language, from an ISO timestamp. */
function relativeTime(iso: string | undefined, lang: string, justNow: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.round((then - Date.now()) / 1000);
  if (Math.abs(seconds) < 60) return justNow;

  const locale = lang === "lo" ? "lo-LA" : "en-GB";
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return justNow;
}

/** Header notification bell, reading the citizen's live inbox (WCAG-labelled). */
function NotificationMenu({
  isAuthenticated,
  onTabChange,
}: {
  isAuthenticated: boolean;
  onTabChange: (tab: string) => void;
}) {
  const t = useT("layout");
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  /*
   * The badge needs a count on every page, so the cheap unread-count endpoint
   * runs whenever someone is signed in. The list itself is only worth fetching
   * once the menu is actually opened.
   */
  const counter = useQuery((signal) => me.unreadCount(signal), [isAuthenticated], {
    enabled: isAuthenticated,
  });
  const inbox = useQuery((signal) => me.notifications({ per_page: 8 }, signal), [isAuthenticated, open], {
    enabled: isAuthenticated && open,
  });

  const items: Notification[] = inbox.data?.data ?? [];
  const unreadCount = counter.data?.unread ?? 0;

  /*
   * Opening a notice marks it read and navigates. The badge is refreshed rather
   * than decremented locally so it stays true to the server even when the same
   * notice was already read on another device.
   */
  async function openNotification(item: Notification) {
    setOpen(false);
    const tab = NOTIF_STYLE[item.category]?.tab ?? NOTIF_FALLBACK.tab;
    onTabChange(tab);
    if (!item.read_at) {
      await me.readNotification(item.id).catch(() => undefined);
      counter.refetch();
    }
  }

  async function markAllRead() {
    await me.readAllNotifications().catch(() => undefined);
    counter.refetch();
    inbox.refetch();
  }

  // Close on outside click and Escape.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={t("notifOpen")}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all duration-200 focus-ring-on-dark"
      >
        <Bell className="w-4 h-4 text-white" />
        {(!isAuthenticated || unreadCount > 0) && (
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full border border-white/50"
            style={{ backgroundColor: "#F59E0B" }}
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("notifications")}
          className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[60] lcc-dialog-in"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-semibold text-gray-800">{t("notifications")}</p>
            {isAuthenticated && unreadCount > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={markAllRead}
                  className="text-[11px] font-semibold"
                  style={{ color: "#344EAD" }}
                >
                  {t("notifMarkAllRead")}
                </button>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: "#EEF2FF", color: "#344EAD" }}
                >
                  {unreadCount}
                </span>
              </div>
            )}
          </div>

          {!isAuthenticated ? (
            <div className="p-5 text-center">
              <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3" style={{ backgroundColor: "#EEF2FF" }}>
                <LogIn className="w-6 h-6" style={{ color: "#344EAD" }} />
              </div>
              <p className="text-sm font-semibold text-gray-800">{t("notifSignInTitle")}</p>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{t("notifSignInDesc")}</p>
              <button
                onClick={() => { setOpen(false); onTabChange("account"); }}
                className="mt-4 w-full py-2.5 rounded-xl text-white text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ backgroundColor: "#344EAD" }}
              >
                {t("notifSignIn")}
              </button>
            </div>
          ) : (
            <>
              {inbox.loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-hidden />
                </div>
              ) : inbox.error ? (
                <div className="p-5 text-center">
                  <AlertCircle className="w-6 h-6 mx-auto text-red-400" aria-hidden />
                  <p className="text-xs text-gray-500 mt-2 leading-relaxed">{inbox.error.message}</p>
                  <button
                    onClick={() => inbox.refetch()}
                    className="mt-3 text-xs font-semibold"
                    style={{ color: "#344EAD" }}
                  >
                    {t("notifViewAll")}
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="p-5 text-center">
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                    style={{ backgroundColor: "#EEF2FF" }}
                  >
                    <BellOff className="w-6 h-6" style={{ color: "#344EAD" }} aria-hidden />
                  </div>
                  <p className="text-sm font-semibold text-gray-800">{t("notifEmpty")}</p>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{t("notifEmptyDesc")}</p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
                  {items.map((it) => {
                    const style = NOTIF_STYLE[it.category] ?? NOTIF_FALLBACK;
                    const Icon = style.icon;
                    const unread = !it.read_at;
                    return (
                      <button
                        key={it.id}
                        role="menuitem"
                        onClick={() => openNotification(it)}
                        className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: style.bg }}>
                          <Icon className="w-4.5 h-4.5" style={{ color: style.color, width: 18, height: 18 }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 leading-snug">{text(it.title, lang)}</p>
                          <p className="text-xs text-gray-500 mt-0.5 leading-snug">{text(it.body, lang)}</p>
                          <p className="text-[11px] text-gray-400 mt-1">
                            {relativeTime(it.sent_at, lang, t("notifJustNow"))}
                          </p>
                        </div>
                        {unread && (
                          <span className="mt-1.5 w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: "#344EAD" }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                onClick={() => { setOpen(false); onTabChange("history"); }}
                className="w-full py-3 text-sm font-semibold border-t border-gray-100 transition-colors hover:bg-gray-50"
                style={{ color: "#344EAD" }}
              >
                {t("notifViewAll")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function Layout({ activeTab, onTabChange, isAuthenticated = false, children }: LayoutProps) {
  const t = useT("layout");
  const isSubPage = !MAIN_TABS.has(activeTab);
  const mainRef = useRef<HTMLElement>(null);

  // Each page should start at the top — the scroll container otherwise keeps the
  // previous page's offset, landing the user mid-page after navigating.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0 });
  }, [activeTab]);

  return (
    <div className="flex flex-col h-screen w-full bg-[#F0F2F8] overflow-hidden">

      {/* ── Top Navbar ── */}
      <header
        className="flex-shrink-0 w-full z-50 shadow-md"
        style={{ backgroundColor: "#344EAD" }}
      >
        <div className="max-w-screen-xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-3">

          {/* Left: Logo + Name */}
          <a
            className="flex items-center gap-3 flex-shrink-0 focus-ring-on-dark"
            href={tabHref("home")}
          >
            <img
              src={logoLcc}
              alt="Lao Citizen Center"
              className="h-10 w-10 object-contain rounded-lg bg-white p-0.5"
            />
            <div className="hidden sm:block text-left">
              <p className="text-white text-sm font-semibold leading-tight tracking-wide">
                {t("brand")}
              </p>
              <p className="text-white/75 text-xs leading-tight">
                {t("brandSub")}
              </p>
            </div>
          </a>

          {/* Desktop Nav Links (centered) */}
          <nav className="hidden lg:flex items-center gap-1 flex-1 justify-center">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={tabHref(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center px-4 py-2 rounded-xl text-sm transition-all duration-200 focus-ring-on-dark ${
                    isActive
                      ? "bg-white/20 text-white font-semibold"
                      : "text-white/80 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {t(item.id as "home")}
                </a>
              );
            })}
          </nav>

          {/* Right: Language + Notification */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Language toggle */}
            <LanguageToggle />

            {/* Notification */}
            <NotificationMenu isAuthenticated={isAuthenticated} onTabChange={onTabChange} />
          </div>
        </div>
      </header>

      {/* ── Page Content ── */}
      {/* pb/scroll-pb must clear the fixed mobile bottom nav (~85px tall), so a
          control scrolled into view on focus never lands behind it (WCAG 2.4.11). */}
      <main
        ref={mainRef}
        className={`flex-1 overflow-y-auto ${
          isSubPage ? "" : "pb-24 scroll-pb-24 lg:pb-0 lg:scroll-pb-0"
        }`}
      >
        {children}
        <Footer onTabChange={onTabChange} />
      </main>

      {/* ── Customer Service Floating Chat (main tabs only) ── */}
      {!isSubPage && <CustomerServiceChat />}

      {/* ── Mobile Bottom Nav (main tabs only) ── */}
      <nav className={`lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-lg z-50 transition-transform duration-300 ${isSubPage ? "translate-y-full" : "translate-y-0"}`}>
        <div className="flex items-end justify-around px-2 py-2">
          {BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <a
                key={item.id}
                href={tabHref(item.id)}
                aria-current={isActive ? "page" : undefined}
                aria-label={t(item.id as "home")}
                className="flex flex-col items-center gap-1 px-3 py-1"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center backdrop-blur-md transition-all duration-200"
                  style={isActive ? glassTile("#344EAD") : { border: "1px solid transparent" }}
                >
                  <Icon
                    className="w-5 h-5"
                    style={isActive ? { color: "#344EAD" } : { color: "#6B7280" }}
                  />
                </div>
                <span
                  className="text-xs"
                  style={
                    isActive
                      ? { color: "#344EAD", fontWeight: 600 }
                      : { color: "#6B7280" }
                  }
                >
                  {t(item.id as "home")}
                </span>
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
