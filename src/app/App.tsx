import { useEffect, useRef, useState, type ReactNode } from "react";
import { SessionProvider, useSession } from "./api/session";
import { tabFromHash, navigateTo, newsIdFromHash } from "./routes";
import { Layout } from "./components/Layout";
import { HomePage } from "./components/HomePage";
import { HistoryPage } from "./components/HistoryPage";
import { WalletPage } from "./components/WalletPage";
import { AccountPage } from "./components/AccountPage";
import { AuthPage } from "./components/AuthPage";
import { ResidentCertificatePage } from "./components/ResidentCertificatePage";
import { BirthDeclarationPage } from "./components/BirthDeclarationPage";
import { DeathDeclarationPage } from "./components/DeathDeclarationPage";
import { MarriageCertificatePage } from "./components/MarriageCertificatePage";
import { DivorceCertificatePage } from "./components/DivorceCertificatePage";
import { FamilyBookPage } from "./components/FamilyBookPage";
import { ServicePage } from "./components/ServicePage";
import { HelpCenterPage } from "./components/HelpCenterPage";
import { NewsPage } from "./components/NewsPage";
import { NewsDetailPage } from "./components/NewsDetailPage";
import { LoadingScreen } from "./components/LoadingScreen";
import { SplashScreens, hasSeenOnboarding } from "./components/SplashScreens";

export type { Lang } from "./i18n";


// Tabs that require login. Service & Wallet are browsable without login (Wallet
// shows an empty state); applying for a service or using a wallet action sends
// the user to login first, then back to the intended destination.
const PROTECTED_TABS = new Set([
  "history",
  "account",
  "resident-certificate",
  "birth-declaration",
  "death-declaration",
  "marriage-certificate",
  "divorce-certificate",
  "family-book",
]);

/*
 * App start sequence: the boot splash always runs, then the three onboarding
 * splash screens on a first visit only (afterwards it goes straight to "app").
 */
type BootPhase = "loading" | "onboarding" | "app";

/*
 * Phone-width frame around the entire product — boot splash, onboarding, sign-in
 * and the app shell alike. The web build is a reference for the mobile app, so
 * a desktop browser shows the same single column a handset would, centred on a
 * neutral backdrop.
 *
 * `transform: translateZ(0)` is load-bearing, not a paint hint: a transformed
 * element becomes the containing block for its `position: fixed` descendants.
 * That keeps the bottom nav, the sticky Continue bars on the form pages, the
 * chat button and every full-screen overlay inside the column instead of
 * spanning the browser window — without touching those files.
 */
const FRAME_WIDTH = 480;

function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-screen w-full flex justify-center overflow-hidden bg-[#DCE0EA]">
      <div
        className="relative w-full h-full overflow-hidden bg-[#F0F2F8] shadow-2xl"
        style={{ maxWidth: FRAME_WIDTH, transform: "translateZ(0)" }}
      >
        {children}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}

function Shell() {
  // The session lives in the API layer, so a reload keeps the citizen signed in
  // and every request carries their token without the page knowing about it.
  const session = useSession();
  const isAuthenticated = session.isAuthenticated;

  const [bootPhase, setBootPhase] = useState<BootPhase>("loading");

  // The URL hash is the source of truth for navigation; state mirrors it.
  const [activeTab, setActiveTab] = useState(tabFromHash);
  // Full hash too, so a param-only change (e.g. #/news/1 → #/news/2, same tab)
  // still re-renders; keyed on the page below to remount the detail view.
  const [hash, setHash] = useState(() => window.location.hash);
  const [pendingTab, setPendingTab] = useState<string | null>(null);

  // hashchange can fire before a re-render publishes new auth state, so read it
  // through a ref to avoid gating on a stale closure value.
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;
  const pendingRef = useRef(pendingTab);
  pendingRef.current = pendingTab;

  // Send the user to login, remembering where they wanted to go.
  function requireAuth(intended: string) {
    setPendingTab(intended);
    navigateTo("auth");
  }

  // Apply whatever the URL currently says, enforcing auth gates.
  useEffect(() => {
    function applyHash() {
      const tab = tabFromHash();
      if (PROTECTED_TABS.has(tab) && !authRef.current) {
        setPendingTab(tab);
        navigateTo("auth");
        return;
      }
      setActiveTab(tab);
      setHash(window.location.hash);
    }
    applyHash(); // handles a deep link on first load
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [session.loading]);

  function handleTabChange(tab: string) {
    if (PROTECTED_TABS.has(tab) && !isAuthenticated) {
      requireAuth(tab);
    } else {
      navigateTo(tab);
    }
  }

  function handleAuthSuccess() {
    authRef.current = true; // let the hashchange below pass the auth gate
    const dest = pendingRef.current ?? "account";
    setPendingTab(null);
    navigateTo(dest);
  }

  const renderPage = () => {
    switch (activeTab) {
      case "home":
        return <HomePage onTabChange={handleTabChange} isAuthenticated={isAuthenticated} />;
      case "service":
        return <ServicePage onTabChange={handleTabChange} />;
      case "resident-certificate":
        return <ResidentCertificatePage onBack={() => navigateTo("home")} />;
      case "birth-declaration":
        return <BirthDeclarationPage onBack={() => navigateTo("home")} />;
      case "death-declaration":
        return <DeathDeclarationPage onBack={() => navigateTo("home")} />;
      case "marriage-certificate":
        return <MarriageCertificatePage onBack={() => navigateTo("home")} />;
      case "divorce-certificate":
        return <DivorceCertificatePage onBack={() => navigateTo("home")} />;
      case "family-book":
        return <FamilyBookPage onBack={() => navigateTo("home")} />;
      case "history":
        return <HistoryPage />;
      case "wallet":
        return (
          <WalletPage
            isAuthenticated={isAuthenticated}
            onRequireAuth={() => requireAuth("wallet")}
          />
        );
      case "account":
        return <AccountPage />;
      case "help":
        return (
          <HelpCenterPage
            onTabChange={handleTabChange}
            onBack={() => navigateTo("home")}
          />
        );
      case "news":
        return <NewsPage onBack={() => navigateTo("home")} />;
      case "news-detail":
        return (
          <NewsDetailPage
            key={hash}
            id={newsIdFromHash()}
            onBack={() => navigateTo("news")}
            onOpenTab={handleTabChange}
          />
        );
      default:
        return <HomePage onTabChange={handleTabChange} isAuthenticated={isAuthenticated} />;
    }
  };

  // Boot splash → onboarding (first visit only) → the app itself. Every phase
  // renders inside the same phone-width frame.
  let screen: ReactNode;
  // The stored token is exchanged for a profile while the splash is on screen.
  // Holding the splash until that settles means a reload never flashes the
  // signed-out shell, and the auth gate below never bounces a signed-in citizen
  // to the login screen — no second spinner needed.
  if (bootPhase === "loading" || session.loading) {
    screen = (
      <LoadingScreen
        onDone={() => setBootPhase(hasSeenOnboarding() ? "app" : "onboarding")}
      />
    );
  } else if (bootPhase === "onboarding") {
    screen = <SplashScreens onDone={() => setBootPhase("app")} />;
  } else if (activeTab === "auth") {
    // Auth takes the whole frame — no navbar.
    screen = (
      <AuthPage
        onSuccess={handleAuthSuccess}
        onBack={() => { setPendingTab(null); navigateTo("home"); }}
      />
    );
  } else {
    screen = (
      <Layout activeTab={activeTab} onTabChange={handleTabChange} isAuthenticated={isAuthenticated}>
        {renderPage()}
      </Layout>
    );
  }

  return <MobileFrame>{screen}</MobileFrame>;
}
