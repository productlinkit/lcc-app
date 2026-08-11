import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Check,
  CheckCircle,
  MailCheck,
  MessageSquare,
  AlertCircle,
  Info,
} from "lucide-react";
import emblem from "../../imports/moha-sm.png";
import heroBg from "../../imports/hero-bg.jpg";
import { useT, useLang } from "../i18n";
import { navigateTo } from "../routes";
import { LanguageToggle } from "./LanguageToggle";
import { ApiError } from "../api/client";
import { auth } from "../api/endpoints";
import { useMutation } from "../api/hooks";
import { useSession } from "../api/session";
import type { Lang, OTPChallenge, RegisterResult } from "../api/types";

/*
 * Sign in / Register — one photo-backed screen with a white sheet over it.
 *
 * Sign-in takes a phone number or an email with a password, behind a bot check
 * and confirmed by OTP; Google is the one alternative. There is deliberately no
 * biometric or PIN entry: those are device capabilities a web build cannot
 * honour, so showing them here would promise something the native app still has
 * to implement itself.
 *
 * The four screens (login, register, OTP, password reset) share AuthShell so the
 * photo, brand block and trust footer never shift between them.
 */

interface AuthPageProps {
  onSuccess: () => void;
  onBack: () => void;
}

type AuthStep = "form" | "otp" | "reset";
type AuthMode = "login" | "register";
/** Which one-time-code flow the OTP screen is currently serving. */
type OtpPurpose = "login" | "register";

/*
 * Wording that only exists on this screen (the OTP-by-SMS entry point, the
 * password-reset step and the resend confirmation). The shared i18n dictionary
 * is owned elsewhere, so these few strings stay bilingual here.
 */
const COPY = {
  otpSignIn: { en: "Sign in with an SMS code", lo: "ເຂົ້າສູ່ລະບົບດ້ວຍລະຫັດ SMS" },
  otpResent: {
    en: "A new code is on its way.",
    lo: "ລະຫັດໃໝ່ກຳລັງສົ່ງໄປຫາທ່ານ.",
  },
  resetTitle: { en: "Reset your password", lo: "ຕັ້ງລະຫັດຜ່ານໃໝ່" },
  resetSub: {
    en: "Enter the code we sent and choose a new password.",
    lo: "ປ້ອນລະຫັດທີ່ພວກເຮົາສົ່ງໃຫ້ ແລະ ຕັ້ງລະຫັດຜ່ານໃໝ່.",
  },
  newPassword: { en: "New password", lo: "ລະຫັດຜ່ານໃໝ່" },
  confirmNewPassword: { en: "Confirm new password", lo: "ຢືນຢັນລະຫັດຜ່ານໃໝ່" },
  savePassword: { en: "Save new password", lo: "ບັນທຶກລະຫັດຜ່ານໃໝ່" },
  resetDone: {
    en: "Password updated — sign in with your new password.",
    lo: "ປ່ຽນລະຫັດຜ່ານແລ້ວ — ເຂົ້າສູ່ລະບົບດ້ວຍລະຫັດຜ່ານໃໝ່.",
  },
  phoneNeeded: {
    en: "Enter your phone number first.",
    lo: "ກະລຸນາປ້ອນເບີໂທລະສັບຂອງທ່ານກ່ອນ.",
  },
} as const;

/** The API takes a bare phone number; the field accepts spaces and dashes. */
function normalizePhone(value: string) {
  return value.replace(/[\s()-]/g, "").trim();
}

// Register answers with { citizen_id, challenge } while request-otp and
// forgot-password answer with the challenge itself. This normalises both to the
// challenge before reading phone / dev_code.
function asChallenge(response: OTPChallenge | RegisterResult): OTPChallenge {
  const nested = (response as { challenge?: OTPChallenge }).challenge;
  return nested ?? (response as OTPChallenge);
}

const BRAND = "#344EAD";

/*
 * Wordmark under the emblem. Both scripts are always shown, exactly as in the
 * design, so these three lines are not translated — switching language would
 * otherwise leave the same name printed twice.
 */
const WORDMARK = "LAOS";
const WORDMARK_EN = "LAO CITIZEN CENTER";
const WORDMARK_LO = "ສູນພົນລະເມືອງລາວ";

function generateMath() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  return { a, b, answer: a + b };
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 flex-shrink-0" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

const inputBase =
  "w-full px-3.5 py-3 rounded-xl border bg-white text-gray-800 text-sm outline-none transition-all focus:border-[#344EAD] focus:ring-2 focus:ring-[#344EAD]/15 placeholder:text-gray-400";
const errClass = "border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-400/15";
const normalClass = "border-gray-200 hover:border-gray-300";

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-gray-700 mb-1.5">{children}</label>;
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-red-500 text-xs mt-1.5">{msg}</p>;
}

/** Whatever the API said went wrong, in the card's own visual language. */
function ApiNotice({ msg, tone = "error" }: { msg?: string; tone?: "error" | "info" | "success" }) {
  if (!msg) return null;
  const styles =
    tone === "error"
      ? { wrap: "bg-red-50 border-red-200 text-red-600", Icon: AlertCircle }
      : tone === "success"
      ? { wrap: "bg-green-50 border-green-200 text-green-700", Icon: CheckCircle }
      : { wrap: "bg-[#EEF2FF] border-[#C7D2FE] text-[#344EAD]", Icon: Info };
  const { Icon } = styles;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 p-3 rounded-xl border text-xs leading-relaxed ${styles.wrap}`}
    >
      <Icon className="w-4 h-4 flex-shrink-0 mt-px" aria-hidden />
      <span>{msg}</span>
    </div>
  );
}

/** Primary action — solid brand blue, full width. */
function CtaButton({
  children,
  loading,
  type = "submit",
  onClick,
}: {
  children: React.ReactNode;
  loading?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      aria-busy={loading || undefined}
      className="w-full py-3.5 rounded-xl text-white text-sm font-semibold shadow-md flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.99] disabled:opacity-70"
      style={{ backgroundColor: BRAND }}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ─── Shared shell: photo, brand block, white sheet ─── */
function AuthShell({
  onBack,
  children,
}: {
  onBack: () => void;
  children: React.ReactNode;
}) {
  const t = useT("auth");

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#101C48]">
      {/*
       * The photo occupies the top band only and dissolves into the navy below,
       * as in the design. Stretching this wide landscape over the full height of
       * a phone frame would crop it to a narrow vertical slice — the stupa alone,
       * with the river and the sunset gone.
       */}
      <img
        src={heroBg}
        alt=""
        aria-hidden
        className="absolute inset-x-0 top-0 w-full h-[58%] object-cover"
        // Focal point left of centre: the stupa then sits right-of-centre with
        // the river and the sunset beside it, as composed in the design.
        style={{ objectPosition: "36% center" }}
      />
      {/* Scrims — a light wash up top so the wordmark holds on the bright sky,
          then a fade into the navy that carries the card and trust footer. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(14,28,75,0.42) 0%, rgba(14,28,75,0.12) 26%, rgba(14,28,75,0.30) 45%, rgba(16,28,72,0.92) 58%, #101C48 66%)",
        }}
      />

      <div className="relative h-full overflow-y-auto flex flex-col px-5 pb-5">
        {/* Back + language. The design has no back control — a phone app opens
            here — but on the web this screen is reachable from Home, so it needs
            a way back out. */}
        <div className="flex-shrink-0 flex items-center justify-between pt-4">
          <button
            onClick={onBack}
            aria-label={t("backToHome")}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white transition-colors hover:bg-white/25 focus-ring-on-dark"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <LanguageToggle />
        </div>

        {/* Emblem + wordmark */}
        <div className="flex-shrink-0 flex flex-col items-center text-center pt-4 pb-6">
          <img src={emblem} alt="" aria-hidden className="w-16 h-16 object-contain" />
          <h1
            className="mt-2 text-white text-[2rem] font-bold leading-none tracking-[0.06em]"
            style={{ textShadow: "0 2px 12px rgba(10,20,55,0.45)" }}
          >
            {WORDMARK}
          </h1>
          <p className="mt-1.5 text-white text-[11px] font-bold tracking-[0.18em] uppercase">
            {WORDMARK_EN}
          </p>
          <p className="mt-1 text-white/75 text-sm leading-tight">{WORDMARK_LO}</p>
        </div>

        {/* Floating card */}
        <div className="flex-shrink-0 bg-white rounded-2xl shadow-2xl px-5 py-4">{children}</div>

        {/* Trust footer — on the photo, below the card */}
        <div className="mt-auto pt-6 text-center">
          <p className="text-white text-sm font-semibold tracking-wide">{t("trustLine")}</p>
          <p className="text-white/70 text-[11px] mt-1 leading-relaxed">{t("trustSub")}</p>
        </div>
      </div>
    </div>
  );
}

export function AuthPage({ onSuccess, onBack }: AuthPageProps) {
  const t = useT("auth");
  const tc = useT("common");
  const { lang } = useLang();
  const { signIn } = useSession();
  const c = (key: keyof typeof COPY) => (COPY[key] as Record<Lang, string>)[lang as Lang];

  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<AuthStep>("form");

  /* Login */
  const [loginId, setLoginId] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [math, setMath] = useState(generateMath);
  const [mathInput, setMathInput] = useState("");
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({});

  /* Register */
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});

  /* OTP */
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = useState("");
  const [otpResent, setOtpResent] = useState(false);
  const [resending, setResending] = useState(false);
  // Bumped on every resend so the countdown effect restarts from 60.
  const [resendNonce, setResendNonce] = useState(0);
  const [countdown, setCountdown] = useState(60);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>("login");

  /* The live conversation with the API */
  // The phone the challenge was issued for, exactly as the API normalised it.
  const [pendingPhone, setPendingPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");

  /* Reset password */
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [resetError, setResetError] = useState("");

  const loginRequest = useMutation((body: { phone: string; password: string }) => auth.login(body));
  const registerRequest = useMutation(
    (body: { phone: string; name: string; password: string; email?: string }) => auth.register(body),
  );
  const otpRequest = useMutation((body: { phone: string; purpose: string }) => auth.requestOTP(body));
  const otpVerify = useMutation((body: { phone: string; code: string; purpose: string }) =>
    auth.verifyOTP(body),
  );
  const forgotRequest = useMutation((p: string) => auth.forgotPassword({ phone: p }));
  const resetRequest = useMutation((body: { phone: string; code: string; new_password: string }) =>
    auth.resetPassword(body),
  );

  const submitting =
    loginRequest.pending || registerRequest.pending || otpRequest.pending || forgotRequest.pending;

  useEffect(() => {
    if (step !== "otp" && step !== "reset") return;
    setCountdown(60);
    const id = setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) {
          clearInterval(id);
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [step, resendNonce]);

  const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const isPhone = (v: string) => /^\+?\d{7,15}$/.test(v.replace(/\s/g, ""));

  /*
   * The sign-in field takes either form, so it is validated by shape: anything
   * containing "@" is judged as an email, anything else as a phone number. That
   * way a typo is caught here rather than after the OTP round-trip.
   */
  function loginIdError(v: string): string {
    const value = v.trim();
    if (!value) return t("errLoginIdRequired");
    if (value.includes("@")) return isEmail(value) ? "" : t("errEmailInvalid");
    return isPhone(value) ? "" : t("errPhoneInvalid");
  }

  /*
   * Where the code went. Once a challenge is open the API's own subject wins,
   * so the line cannot disagree with what was actually sent; before that it
   * masks whatever the citizen typed — "123 •••• 45" for a phone, first two
   * characters and the domain for an email.
   */
  function maskContact(value: string): string {
    const v = value.trim();
    if (!v) return "";
    if (v.includes("@")) return v.replace(/(.{1,2}).*(@.+)/, "$1••••$2");
    const digits = v.replace(/\D/g, "");
    if (digits.length < 5) return v;
    return `${digits.slice(0, 3)} •••• ${digits.slice(-2)}`;
  }

  const maskedContact = maskContact(pendingPhone || (mode === "login" ? loginId : phone));

  function validateLogin() {
    const errs: Record<string, string> = {};
    const idErr = loginIdError(loginId);
    if (idErr) errs.loginId = idErr;
    if (!loginPass) errs.loginPass = t("errPasswordRequired");
    if (!mathInput.trim()) {
      errs.math = t("errSecurityRequired");
    } else if (parseInt(mathInput) !== math.answer) {
      errs.math = t("errSecurityIncorrect");
      setMath(generateMath());
      setMathInput("");
    }
    return errs;
  }

  function validateRegister() {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = t("errFullNameRequired");
    if (!phone.trim()) errs.phone = t("errPhoneRequired");
    else if (!/^\+?\d{7,15}$/.test(phone.replace(/\s/g, ""))) errs.phone = t("errPhoneInvalid");
    if (regEmail && !isEmail(regEmail)) errs.regEmail = t("errEmailInvalid");
    if (!password) errs.password = t("errPasswordRequired");
    else if (password.length < 8) errs.password = t("errPasswordMin");
    if (!confirmPassword) errs.confirmPassword = t("errConfirmRequired");
    else if (password !== confirmPassword) errs.confirmPassword = t("errPasswordMismatch");
    if (!agreed) errs.agreed = t("errMustAgree");
    return errs;
  }

  // On-blur validation, so users get recovery guidance before they submit.
  function validateRegField(field: string) {
    setRegErrors((prev) => {
      const next = { ...prev };
      const apply = (key: string, msg: string) => {
        if (msg) next[key] = msg;
        else delete next[key];
      };
      switch (field) {
        case "fullName":
          apply("fullName", !fullName.trim() ? t("errFullNameRequired") : "");
          break;
        case "phone":
          apply(
            "phone",
            !phone.trim()
              ? t("errPhoneRequired")
              : !/^\+?\d{7,15}$/.test(phone.replace(/\s/g, ""))
              ? t("errPhoneInvalid")
              : ""
          );
          break;
        case "regEmail":
          apply("regEmail", regEmail && !isEmail(regEmail) ? t("errEmailInvalid") : "");
          break;
        case "password":
          apply("password", !password ? "" : password.length < 8 ? t("errPasswordMin") : "");
          break;
        case "confirmPassword":
          apply(
            "confirmPassword",
            !confirmPassword ? "" : password !== confirmPassword ? t("errPasswordMismatch") : ""
          );
          break;
      }
      return next;
    });
  }

  function validateLoginField(field: string) {
    setLoginErrors((prev) => {
      const next = { ...prev };
      if (field === "loginId") {
        const msg = loginIdError(loginId);
        if (msg) next.loginId = msg;
        else delete next.loginId;
      }
      if (field === "loginPass") {
        if (!loginPass) next.loginPass = t("errPasswordRequired");
        else delete next.loginPass;
      }
      return next;
    });
  }

  // 1–4 strength score, reused by the meter and its text label.
  const passStrength =
    password.length >= 12 && /[A-Z]/.test(password) && /\d/.test(password)
      ? 4
      : password.length >= 10 && /\d/.test(password)
      ? 3
      : password.length >= 8
      ? 2
      : 1;
  const strengthLabels = ["", t("strengthWeak"), t("strengthFair"), t("strengthGood"), t("strengthStrong")];
  // Meter bars stay vibrant; the text label uses darker shades so it clears
  // 4.5:1 on white (WCAG 1.4.3) — #EF4444/#F59E0B/#16A34A only reach 2.1–3.8:1.
  const strengthColors = ["", "#EF4444", "#EF4444", "#F59E0B", "#16A34A"];
  const strengthTextColors = ["", "#DC2626", "#DC2626", "#B45309", "#15803D"];

  /**
   * Take an issued challenge to the OTP or reset screen. The code itself is only
   * ever delivered to the citizen, so the boxes always start empty.
   */
  function openChallenge(realPhone: string, next: AuthStep, purpose?: OtpPurpose) {
    setPendingPhone(realPhone);
    setOtp(["", "", "", "", "", ""]);
    setOtpError("");
    setFormError("");
    setOtpResent(false);
    if (purpose) setOtpPurpose(purpose);
    setStep(next);
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateLogin();
    if (Object.keys(errs).length) {
      setLoginErrors(errs);
      return;
    }
    setLoginErrors({});
    setFormError("");
    setNotice("");
    try {
      const session = await loginRequest.run({
        phone: normalizePhone(loginId),
        password: loginPass,
      });
      await signIn(session);
      onSuccess();
    } catch (err) {
      // A wrong answer must not be reusable, so the bot check rolls either way.
      setMath(generateMath());
      setMathInput("");
      setFormError((err as Error).message);
    }
  }

  /** Sign in with a one-time code instead of a password. */
  async function handleOtpLogin() {
    const id = normalizePhone(loginId);
    if (!id) {
      setLoginErrors((x) => ({ ...x, loginId: t("errLoginIdRequired") }));
      setFormError(c("phoneNeeded"));
      return;
    }
    setFormError("");
    setNotice("");
    try {
      asChallenge(await otpRequest.run({ phone: id, purpose: "login" }));
      openChallenge(id, "otp", "login");
    } catch (err) {
      setFormError((err as Error).message);
    }
  }

  /** Start the reset flow: the API sends a code, the next screen spends it. */
  async function handleForgotPassword() {
    const id = normalizePhone(loginId);
    if (!id) {
      setLoginErrors((x) => ({ ...x, loginId: t("errLoginIdRequired") }));
      setFormError(c("phoneNeeded"));
      return;
    }
    setFormError("");
    setNotice("");
    try {
      asChallenge(await forgotRequest.run(id));
      setNewPassword("");
      setConfirmNewPassword("");
      setResetError("");
      openChallenge(id, "reset");
    } catch (err) {
      setFormError((err as Error).message);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateRegister();
    if (Object.keys(errs).length) {
      setRegErrors(errs);
      return;
    }
    setRegErrors({});
    setFormError("");
    setNotice("");
    const id = normalizePhone(phone);
    try {
      asChallenge(
        await registerRequest.run({
          phone: id,
          name: fullName.trim(),
          password,
          email: regEmail.trim() || undefined,
        }),
      );
      openChallenge(id, "otp", "register");
    } catch (err) {
      // 422 answers name the offending field; show them where the user typed.
      // The API's field names differ slightly from this form's own keys.
      if (err instanceof ApiError && err.fields.length) {
        const map: Record<string, string> = {};
        for (const f of err.fields) {
          const key = f.field === "name" ? "fullName" : f.field === "email" ? "regEmail" : f.field;
          map[key] = f.message;
        }
        setRegErrors((x) => ({ ...x, ...map }));
      }
      setFormError((err as Error).message);
    }
  }

  function handleOtpChange(i: number, val: string) {
    if (!/^\d*$/.test(val)) return;
    const next = [...otp];
    next[i] = val.slice(-1);
    setOtp(next);
    setOtpError("");
    if (val && i < 5) otpRefs.current[i + 1]?.focus();
  }

  function handleOtpKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus();
  }

  function handleOtpPaste(e: React.ClipboardEvent) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(""));
      otpRefs.current[5]?.focus();
    }
  }

  async function handleOtpVerify() {
    const code = otp.join("");
    if (code.length < 6) {
      setOtpError(t("errOtpIncomplete"));
      return;
    }
    setOtpError("");
    try {
      const session = await otpVerify.run({ phone: pendingPhone, code, purpose: otpPurpose });
      await signIn(session);
      onSuccess();
    } catch (err) {
      setOtpError((err as Error).message);
    }
  }

  /**
   * Ask the API for a fresh code — the reset flow has its own endpoint. The new
   * code goes to the citizen, so the boxes stay empty and the countdown
   * restarts.
   */
  async function handleResendOtp() {
    if (countdown > 0 || resending) return; // still cooling down
    setOtpError("");
    setOtp(["", "", "", "", "", ""]);
    setResending(true);
    try {
      if (step === "reset") await forgotRequest.run(pendingPhone);
      else await otpRequest.run({ phone: pendingPhone, purpose: otpPurpose });
      setOtpResent(true);
      setResendNonce((n) => n + 1);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch (err) {
      setOtpError((err as Error).message);
    } finally {
      setResending(false);
    }
  }

  /** Spend the reset code on a new password, then hand the user back to login. */
  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) {
      setResetError(t("errOtpIncomplete"));
      return;
    }
    if (newPassword.length < 8) {
      setResetError(t("errPasswordMin"));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError(t("errPasswordMismatch"));
      return;
    }
    setResetError("");
    try {
      await resetRequest.run({ phone: pendingPhone, code, new_password: newPassword });
      setStep("form");
      setMode("login");
      setLoginId(pendingPhone);
      setLoginPass("");
      setOtp(["", "", "", "", "", ""]);
      setNewPassword("");
      setConfirmNewPassword("");
      setNotice(c("resetDone"));
    } catch (err) {
      setResetError((err as Error).message);
    }
  }

  /** Leaving OTP or reset drops the challenge rather than half-keeping it. */
  function backToForm() {
    setStep("form");
    setOtpError("");
    setOtpResent(false);
    setFormError("");
  }

  /* ─── OTP ─── */
  if (step === "otp") {
    return (
      <AuthShell onBack={backToForm}>
        <div className="text-center">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3"
            style={{ backgroundColor: "#EEF2FF" }}
          >
            <MailCheck className="w-7 h-7" style={{ color: "#344EAD" }} aria-hidden />
          </div>
          <h2 className="text-gray-900 text-xl font-bold">{t("otpVerification")}</h2>
          <p className="text-gray-500 text-sm mt-1.5">
            {t("otpSentTo")}
            <br />
            <span className="font-semibold text-gray-700">{maskedContact}</span>
          </p>
        </div>

        {otpResent && (
          <div className="mt-4">
            <ApiNotice tone="success" msg={c("otpResent")} />
          </div>
        )}

        <div className="flex gap-2 justify-center mt-6" onPaste={handleOtpPaste}>
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                otpRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              aria-label={`${t("otpVerification")} ${i + 1}`}
              onChange={(e) => handleOtpChange(i, e.target.value)}
              onKeyDown={(e) => handleOtpKeyDown(i, e)}
              style={{ height: "52px", width: "44px" }}
              className={`text-center rounded-xl border-2 text-xl font-bold outline-none transition-all flex-shrink-0 ${
                otpError
                  ? "border-red-400 bg-red-50 text-red-600"
                  : digit
                  ? "border-[#344EAD] bg-[#EEF2FF] text-[#344EAD]"
                  : "border-gray-200 bg-gray-50 text-gray-800"
              } focus:border-[#344EAD] focus:bg-white focus:ring-2 focus:ring-[#344EAD]/15`}
            />
          ))}
        </div>
        {otpError && (
          <p role="alert" className="text-red-500 text-xs text-center mt-2">
            {otpError}
          </p>
        )}

        <div className="mt-5">
          <CtaButton type="button" onClick={handleOtpVerify} loading={otpVerify.pending}>
            {otpVerify.pending ? tc("loading") : t("verifyCode")}
          </CtaButton>
        </div>

        <div className="mt-4 text-center">
          {countdown > 0 ? (
            <p className="text-gray-400 text-sm">{t("resendIn", { seconds: countdown })}</p>
          ) : (
            <button
              onClick={handleResendOtp}
              disabled={resending}
              className="flex items-center gap-1.5 mx-auto text-sm font-semibold disabled:opacity-60"
              style={{ color: "#344EAD" }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden />
              {t("resendOtp")}
            </button>
          )}
        </div>
      </AuthShell>
    );
  }

  /* ─── Reset password ─── */
  if (step === "reset") {
    return (
      <AuthShell onBack={backToForm}>
        <div className="text-center">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3"
            style={{ backgroundColor: "#EEF2FF" }}
          >
            <MailCheck className="w-7 h-7" style={{ color: "#344EAD" }} aria-hidden />
          </div>
          <h2 className="text-gray-900 text-xl font-bold">{c("resetTitle")}</h2>
          <p className="text-gray-500 text-sm mt-1.5">
            {c("resetSub")}
            <br />
            <span className="font-semibold text-gray-700">{maskedContact}</span>
          </p>
        </div>

        {otpResent && (
          <div className="mt-4">
            <ApiNotice tone="success" msg={c("otpResent")} />
          </div>
        )}

        <form className="mt-5 space-y-4" onSubmit={handleResetSubmit} noValidate>
          <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
            {otp.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  otpRefs.current[i] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                aria-label={`${t("otpVerification")} ${i + 1}`}
                onChange={(e) => handleOtpChange(i, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(i, e)}
                style={{ height: "52px", width: "44px" }}
                className={`text-center rounded-xl border-2 text-xl font-bold outline-none transition-all flex-shrink-0 ${
                  digit
                    ? "border-[#344EAD] bg-[#EEF2FF] text-[#344EAD]"
                    : "border-gray-200 bg-gray-50 text-gray-800"
                } focus:border-[#344EAD] focus:bg-white focus:ring-2 focus:ring-[#344EAD]/15`}
              />
            ))}
          </div>

          <div>
            <FieldLabel>{c("newPassword")}</FieldLabel>
            <div className="relative">
              <input
                type={showNewPass ? "text" : "password"}
                autoComplete="new-password"
                placeholder={t("registerPasswordPlaceholder")}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setResetError("");
                }}
                className={`${inputBase} pr-11 ${normalClass}`}
              />
              <button
                type="button"
                onClick={() => setShowNewPass((s) => !s)}
                aria-label={showNewPass ? t("hidePassword") : t("showPassword")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <FieldLabel>{c("confirmNewPassword")}</FieldLabel>
            <input
              type={showNewPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("confirmPasswordPlaceholder")}
              value={confirmNewPassword}
              onChange={(e) => {
                setConfirmNewPassword(e.target.value);
                setResetError("");
              }}
              className={`${inputBase} ${normalClass}`}
            />
          </div>

          <ApiNotice msg={resetError} />

          <CtaButton loading={resetRequest.pending}>{c("savePassword")}</CtaButton>
        </form>

        <div className="mt-4 text-center">
          {countdown > 0 ? (
            <p className="text-gray-400 text-sm">{t("resendIn", { seconds: countdown })}</p>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              className="flex items-center gap-1.5 mx-auto text-sm font-semibold disabled:opacity-60"
              style={{ color: "#344EAD" }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden />
              {t("resendOtp")}
            </button>
          )}
        </div>
      </AuthShell>
    );
  }

  /* ─── Sign in ─── */
  if (mode === "login") {
    return (
      <AuthShell onBack={onBack}>
        <h2 className="text-gray-900 text-lg font-bold">{t("welcomeBack")}</h2>
        <p className="text-gray-500 text-xs mt-0.5">{t("welcomeBackSub")}</p>

        {(formError || notice) && (
          <div className="mt-3">
            <ApiNotice tone={formError ? "error" : "success"} msg={formError || notice} />
          </div>
        )}

        <form className="mt-3.5 space-y-3" onSubmit={handleLoginSubmit} noValidate>
          <div>
            <FieldLabel>{t("loginIdLabel")}</FieldLabel>
            <input
              type="text"
              autoComplete="username"
              placeholder={t("loginIdPlaceholder")}
              value={loginId}
              onChange={(e) => {
                setLoginId(e.target.value);
                setLoginErrors((x) => ({ ...x, loginId: "" }));
              }}
              onBlur={() => validateLoginField("loginId")}
              className={`${inputBase} ${loginErrors.loginId ? errClass : normalClass}`}
            />
            <FieldError msg={loginErrors.loginId} />
          </div>

          <div>
            <FieldLabel>{t("passwordLabel")}</FieldLabel>
            <div className="relative">
              <input
                type={showLoginPass ? "text" : "password"}
                autoComplete="current-password"
                placeholder={t("passwordPlaceholder")}
                value={loginPass}
                onChange={(e) => {
                  setLoginPass(e.target.value);
                  setLoginErrors((x) => ({ ...x, loginPass: "" }));
                }}
                onBlur={() => validateLoginField("loginPass")}
                className={`${inputBase} pr-11 ${loginErrors.loginPass ? errClass : normalClass}`}
              />
              <button
                type="button"
                onClick={() => setShowLoginPass((s) => !s)}
                aria-label={showLoginPass ? t("hidePassword") : t("showPassword")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <FieldError msg={loginErrors.loginPass} />
          </div>

          {/* Bot check — a wrong answer regenerates the sum so the same one
              cannot be replayed. */}
          <div>
            <FieldLabel>{t("securityCheckLabel")}</FieldLabel>
            <div className="flex items-center gap-2">
              <span
                className="px-3.5 py-3 rounded-xl text-sm font-bold flex-shrink-0 select-none"
                style={{ backgroundColor: "#EEF2FF", color: "#344EAD" }}
              >
                {math.a} + {math.b} = ?
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                aria-label={t("securityCheckLabel")}
                placeholder={t("answerPlaceholder")}
                // The two-digit cap was only enforced in the change handler;
                // stating it on the element matches the OTP boxes and lets the
                // field advertise its own length.
                maxLength={2}
                value={mathInput}
                onChange={(e) => {
                  setMathInput(e.target.value.replace(/\D/g, "").slice(0, 2));
                  setLoginErrors((x) => ({ ...x, math: "" }));
                }}
                className={`${inputBase} min-w-0 text-center ${
                  loginErrors.math ? errClass : normalClass
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  setMath(generateMath());
                  setMathInput("");
                }}
                aria-label={t("newQuestion")}
                className="w-11 h-11 flex-shrink-0 rounded-xl border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <FieldError msg={loginErrors.math} />
          </div>

          <CtaButton loading={submitting}>{t("signIn")}</CtaButton>
        </form>

        {/* Alternatives */}
        <p className="text-center text-gray-400 text-[11px] my-3.5">{t("orContinueWith")}</p>

        {/* One-time code sign-in — no password needed */}
        <button
          type="button"
          onClick={handleOtpLogin}
          disabled={otpRequest.pending}
          className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl border border-gray-200 bg-gray-50/60 transition-colors hover:bg-gray-100 text-sm font-semibold text-gray-700 active:scale-[0.99] disabled:opacity-60"
        >
          <MessageSquare className="w-5 h-5 flex-shrink-0 text-gray-500" aria-hidden />
          {c("otpSignIn")}
        </button>

        {/*
         * Google is in the design but there is no federated-identity endpoint on
         * the API yet (the only alternative sign-in it exposes is eID). The
         * button stays so the layout matches, and does nothing rather than
         * faking a session.
         */}
        <button
          type="button"
          disabled
          className="mt-2.5 w-full flex items-center justify-center gap-2.5 py-3 rounded-xl border border-gray-200 bg-gray-50/60 text-sm font-semibold text-gray-700 disabled:opacity-60"
        >
          <GoogleIcon />
          {t("continueWithGoogle")}
        </button>

        <div className="flex items-center justify-between mt-3.5">
          <button
            type="button"
            onClick={handleForgotPassword}
            disabled={forgotRequest.pending}
            className="text-xs font-semibold disabled:opacity-60"
            style={{ color: "#344EAD" }}
          >
            {t("forgotPassword")}
          </button>
          <button
            type="button"
            onClick={() => navigateTo("help")}
            className="text-xs font-semibold"
            style={{ color: "#344EAD" }}
          >
            {t("needHelp")}
          </button>
        </div>

        <p className="text-center text-xs text-gray-400 mt-3.5">
          {t("noAccount")}{" "}
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setLoginErrors({});
              setFormError("");
              setNotice("");
            }}
            className="text-xs font-bold"
            style={{ color: "#344EAD" }}
          >
            {t("register")}
          </button>
        </p>
      </AuthShell>
    );
  }

  /* ─── Register ─── */
  return (
    <AuthShell onBack={onBack}>
      <h2 className="text-gray-900 text-lg font-bold">{t("createAccount")}</h2>
      <p className="text-gray-500 text-xs mt-0.5">{t("createAccountSub")}</p>

      {formError && (
        <div className="mt-3">
          <ApiNotice msg={formError} />
        </div>
      )}

      <form className="mt-5 space-y-4" onSubmit={handleRegisterSubmit} noValidate>
        <div>
          <FieldLabel>{t("fullNameLabel")}</FieldLabel>
          <input
            type="text"
            autoComplete="name"
            placeholder={t("fullNamePlaceholder")}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setRegErrors((x) => ({ ...x, fullName: "" }));
            }}
            onBlur={() => validateRegField("fullName")}
            className={`${inputBase} ${regErrors.fullName ? errClass : normalClass}`}
          />
          <FieldError msg={regErrors.fullName} />
        </div>

        <div>
          <FieldLabel>{t("phoneLabel")}</FieldLabel>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setRegErrors((x) => ({ ...x, phone: "" }));
            }}
            onBlur={() => validateRegField("phone")}
            className={`${inputBase} ${regErrors.phone ? errClass : normalClass}`}
          />
          <FieldError msg={regErrors.phone} />
        </div>

        <div>
          <FieldLabel>
            {t("emailLabel")}{" "}
            <span className="font-normal text-gray-400">{t("optional")}</span>
          </FieldLabel>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            value={regEmail}
            onChange={(e) => {
              setRegEmail(e.target.value);
              setRegErrors((x) => ({ ...x, regEmail: "" }));
            }}
            onBlur={() => validateRegField("regEmail")}
            className={`${inputBase} ${regErrors.regEmail ? errClass : normalClass}`}
          />
          <FieldError msg={regErrors.regEmail} />
        </div>

        <div>
          <FieldLabel>{t("passwordLabel")}</FieldLabel>
          <div className="relative">
            <input
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("registerPasswordPlaceholder")}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setRegErrors((x) => ({ ...x, password: "" }));
              }}
              onBlur={() => validateRegField("password")}
              className={`${inputBase} pr-11 ${regErrors.password ? errClass : normalClass}`}
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              aria-label={showPass ? t("hidePassword") : t("showPassword")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <FieldError msg={regErrors.password} />
          {password && !regErrors.password && (
            <div className="flex items-center gap-2 mt-2">
              <div className="flex-1 flex gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className="h-1 flex-1 rounded-full transition-colors"
                    style={{
                      backgroundColor: i <= passStrength ? strengthColors[passStrength] : "#E5E7EB",
                    }}
                  />
                ))}
              </div>
              <span
                className="text-[11px] font-semibold flex-shrink-0"
                style={{ color: strengthTextColors[passStrength] }}
              >
                {strengthLabels[passStrength]}
              </span>
            </div>
          )}
        </div>

        <div>
          <FieldLabel>{t("confirmPasswordLabel")}</FieldLabel>
          <div className="relative">
            <input
              type={showConfirmPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("confirmPasswordPlaceholder")}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setRegErrors((x) => ({ ...x, confirmPassword: "" }));
              }}
              onBlur={() => validateRegField("confirmPassword")}
              className={`${inputBase} pr-11 ${regErrors.confirmPassword ? errClass : normalClass}`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPass((s) => !s)}
              aria-label={showConfirmPass ? t("hidePassword") : t("showPassword")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <FieldError msg={regErrors.confirmPassword} />
          {confirmPassword && password === confirmPassword && !regErrors.confirmPassword && (
            <p className="flex items-center gap-1 text-xs mt-1.5" style={{ color: "#15803D" }}>
              <Check className="w-3.5 h-3.5" aria-hidden />
              {t("passwordMatch")}
            </p>
          )}
        </div>

        {/* Terms */}
        <div>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                setRegErrors((x) => ({ ...x, agreed: "" }));
              }}
              className="mt-0.5 w-4 h-4 flex-shrink-0 rounded accent-[#344EAD]"
            />
            <span className="text-xs text-gray-500 leading-relaxed">
              {t("agreePrefix")}{" "}
              <span className="font-semibold" style={{ color: "#344EAD" }}>
                {t("termsOfService")}
              </span>{" "}
              {t("and")}{" "}
              <span className="font-semibold" style={{ color: "#344EAD" }}>
                {t("privacyPolicy")}
              </span>{" "}
              {t("agreeSuffix")}
            </span>
          </label>
          <FieldError msg={regErrors.agreed} />
        </div>

        <CtaButton loading={registerRequest.pending}>{t("createAccount")}</CtaButton>
      </form>

      <p className="text-center text-gray-400 text-[11px] my-3.5">{t("orContinueWith")}</p>
      <button
        type="button"
        disabled
        className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl border border-gray-200 bg-gray-50/60 text-sm font-semibold text-gray-700 disabled:opacity-60"
      >
        <GoogleIcon />
        {t("continueWithGoogle")}
      </button>

      <p className="text-center text-xs text-gray-400 mt-3.5">
        {t("haveAccount")}{" "}
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setRegErrors({});
            setFormError("");
          }}
          className="text-xs font-bold"
          style={{ color: "#344EAD" }}
        >
          {t("login")}
        </button>
      </p>
    </AuthShell>
  );
}
