"use client";

import {
  createContext,
  FormEvent,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useSignIn, useSignUp } from "@clerk/nextjs";
import { ArrowRight, MailCheck, ShieldCheck } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTrip } from "@/context/TripContext";
import { getAuthSyncErrorMessage, syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import { getSafeRedirectTarget } from "@/lib/auth/clerk-flow";

type AuthMode = "sign-in" | "sign-up" | "manual-verify";
type SignUpStep = "form" | "verify-email";
type ManualVerifyStep = "email" | "send-otp" | "verify-otp";

export interface AuthModalOptions {
  mode?: AuthMode;
  redirectTo?: string;
}

interface AuthModalContextValue {
  openAuthModal: (options?: AuthModalOptions) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);
const AUTH_MODAL_EVENT = "tour:open-auth-modal";

function getFirstClerkErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const clerkError = error as { code?: string; errors?: Array<{ code?: string }> };
  return clerkError.code ?? clerkError.errors?.[0]?.code;
}

function getFirstClerkErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const clerkError = error as {
    message?: string;
    longMessage?: string;
    errors?: Array<{ message?: string; longMessage?: string }>;
  };

  return (
    clerkError.longMessage ??
    clerkError.message ??
    clerkError.errors?.[0]?.longMessage ??
    clerkError.errors?.[0]?.message ??
    fallback
  );
}

function getIncompleteSignUpMessage(signUp: {
  missingFields?: string[];
  unverifiedFields?: string[];
}): string {
  const missing = signUp.missingFields?.filter(Boolean) ?? [];
  const unverified = signUp.unverifiedFields?.filter(Boolean) ?? [];

  if (missing.length === 0 && unverified.length === 0) {
    return "Verification succeeded, but Clerk did not complete the sign-up session.";
  }

  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(`missing: ${missing.join(", ")}`);
  }
  if (unverified.length > 0) {
    parts.push(`unverified: ${unverified.join(", ")}`);
  }

  return `Verification succeeded, but sign-up is still incomplete (${parts.join("; ")}).`;
}

function isGoogleAuthCancelled(error: unknown): boolean {
  const code = getFirstClerkErrorCode(error) ?? "";
  const message = getFirstClerkErrorMessage(error, "").toLowerCase();
  return code.includes("oauth") && (message.includes("cancel") || message.includes("denied"));
}

function isBotProtectionChallengeError(error: unknown): boolean {
  const code = (getFirstClerkErrorCode(error) ?? "").toLowerCase();
  const message = getFirstClerkErrorMessage(error, "").toLowerCase();
  const fingerprint = `${code} ${message}`;

  return (
    fingerprint.includes("captcha") ||
    fingerprint.includes("turnstile") ||
    fingerprint.includes("cloudflare") ||
    fingerprint.includes("bot") ||
    fingerprint.includes("challenge")
  );
}

function getGoogleAuthFailureMessage(error: unknown, fallback: string): string {
  if (isGoogleAuthCancelled(error)) {
    return "Google authentication cancelled.";
  }

  if (isBotProtectionChallengeError(error)) {
    return "Bot protection challenge failed. Refresh and try again, or use email sign-up.";
  }

  return getFirstClerkErrorMessage(error, fallback);
}

function buildUsernameCandidate({
  email,
  firstName,
  lastName,
}: {
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}): string {
  const emailLocal = (email ?? "").split("@")[0] ?? "";
  const composed = `${firstName ?? ""}${lastName ?? ""}${emailLocal}`.toLowerCase();
  const sanitized = composed.replace(/[^a-z0-9_]/g, "");
  const base = sanitized.length >= 3 ? sanitized : `user${sanitized}`;
  const suffix = Date.now().toString(36).slice(-5);
  return `${base.slice(0, 20)}_${suffix}`;
}

function GoogleButton({
  disabled,
  label,
  onClick,
}: {
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg className="mr-3 h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
      {label}
    </button>
  );
}

function AuthModal({
  currentPath,
  isOpen,
  mode,
  onAuthenticated,
  onClose,
  onModeChange,
  redirectTo,
}: {
  currentPath: string;
  isOpen: boolean;
  mode: AuthMode;
  onAuthenticated: (destination?: string) => void;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
  redirectTo: string;
}) {
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const { setBackendUserId } = useTrip();

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInGoogleLoading, setSignInGoogleLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // Manual verification states
  const [manualVerifyEmail, setManualVerifyEmail] = useState("");
  const [manualVerifyCode, setManualVerifyCode] = useState("");
  const [manualVerifyStep, setManualVerifyStep] = useState<ManualVerifyStep>("email");
  const [manualVerifyLoading, setManualVerifyLoading] = useState(false);
  const [manualVerifyMessage, setManualVerifyMessage] = useState<string | null>(null);

  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpFirstName, setSignUpFirstName] = useState("");
  const [signUpLastName, setSignUpLastName] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [signUpStep, setSignUpStep] = useState<SignUpStep>("form");
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [signUpGoogleLoading, setSignUpGoogleLoading] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [completionLoading, setCompletionLoading] = useState(false);
  const [signUpMessage, setSignUpMessage] = useState<string | null>(null);
  const [isCaptchaReady, setIsCaptchaReady] = useState(false);
  const captchaHostRef = useRef<HTMLDivElement | null>(null);
  const autoCompletionTriggeredRef = useRef(false);

  const safeRedirectTo = getSafeRedirectTarget(redirectTo || currentPath);

  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const handleResendVerificationCode = async () => {
    if (!isLoaded || !signUp) return;
    setResendLoading(true);
    setResendMessage(null);
    try {
      await signUp.verifications.sendEmailCode();
      setResendMessage("New code sent. Check your inbox (and spam folder).");
    } catch (error: unknown) {
      setResendMessage(getFirstClerkErrorMessage(error, "Could not resend code. Please try again."));
    } finally {
      setResendLoading(false);
    }
  };

  const resetState = useCallback(() => {
    setSignInError(null);
    setSignInLoading(false);
    setSignInGoogleLoading(false);
    setSignUpLoading(false);
    setSignUpGoogleLoading(false);
    setVerificationLoading(false);
    setCompletionLoading(false);
    setSignUpMessage(null);
    setVerificationCode("");
    setSignUpStep("form");
    setResendLoading(false);
    setResendMessage(null);
    // Reset manual verification states
    setManualVerifyEmail("");
    setManualVerifyCode("");
    setManualVerifyStep("email");
    setManualVerifyLoading(false);
    setManualVerifyMessage(null);
  }, []);

  const ensureCaptchaElement = useCallback(() => {
    const existing = document.getElementById("clerk-captcha");
    if (existing) {
      return existing;
    }

    const host = captchaHostRef.current;
    if (!host) {
      return null;
    }

    const created = document.createElement("div");
    created.id = "clerk-captcha";
    host.appendChild(created);
    return created;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      setIsCaptchaReady(Boolean(ensureCaptchaElement()));
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [ensureCaptchaElement, isOpen, mode]);

  const completeAuthentication = useCallback(
    async (destination: string, modeForError: AuthMode) => {
      setCompletionLoading(true);
      if (modeForError === "sign-in") {
        setSignInError("Finalizing session...");
      } else {
        setSignUpMessage("Finalizing session...");
      }

      try {
        const syncedUser = await syncAuthenticatedUserWithRetry();
        setBackendUserId(syncedUser.id);
        onAuthenticated(destination);
      } catch (error: unknown) {
        const message = getAuthSyncErrorMessage(error);
        if (modeForError === "sign-in") {
          setSignInError(message);
        } else {
          setSignUpMessage(message);
        }
      } finally {
        setCompletionLoading(false);
      }
    },
    [onAuthenticated, setBackendUserId],
  );

  useEffect(() => {
    if (!isOpen) {
      autoCompletionTriggeredRef.current = false;
      return;
    }

    if (!isLoaded || !isSignedIn || autoCompletionTriggeredRef.current) {
      return;
    }

    autoCompletionTriggeredRef.current = true;
    void completeAuthentication(safeRedirectTo, mode);
  }, [completeAuthentication, isLoaded, isOpen, isSignedIn, mode, safeRedirectTo]);

  const handleDialogChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetState();
      onClose();
    }
  };

  const handleGoogleSignIn = async () => {
    if (!isLoaded || !signIn) {
      setSignInError("Authentication is loading. Please try again in a moment.");
      return;
    }

    setSignInGoogleLoading(true);
    setSignInError(null);

    try {
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectCallbackUrl: `${window.location.origin}/sso-callback`,
        redirectUrl: safeRedirectTo,
      });

      if (error) {
        setSignInError(getGoogleAuthFailureMessage(error, "Unable to sign in with Google. Please try again."));
        setSignInGoogleLoading(false);
      }
    } catch (error: unknown) {
      setSignInError(getGoogleAuthFailureMessage(error, "Unable to sign in with Google. Please try again."));
      setSignInGoogleLoading(false);
    }
  };

  const handleSignInSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSignInError(null);

    if (!isLoaded || !signIn) {
      setSignInError("Authentication is loading. Please try again in a moment.");
      return;
    }

    setSignInLoading(true);

    try {
      const result = await signIn.password({
        emailAddress: signInEmail,
        password: signInPassword,
      });
      const firstCode = getFirstClerkErrorCode(result);

      if (firstCode === "form_identifier_not_found") {
        setSignInError("No account was found for this email address.");
        return;
      }

      if (firstCode === "form_password_incorrect") {
        setSignInError("The password you entered is incorrect.");
        return;
      }

      if (firstCode) {
        setSignInError("Unable to sign in. Please check your details and try again.");
        return;
      }

      if (signIn.status === "complete") {
        await signIn.finalize();
        await completeAuthentication(safeRedirectTo, "sign-in");
        return;
      }

      setSignInError("Additional verification may be required. Please continue with the required sign-in steps.");
    } catch (error: unknown) {
      const firstCode = getFirstClerkErrorCode(error);
      if (firstCode === "form_identifier_not_found") {
        setSignInError("No account was found for this email address.");
      } else if (firstCode === "form_password_incorrect") {
        setSignInError("The password you entered is incorrect.");
      } else {
        setSignInError(getFirstClerkErrorMessage(error, "Unable to sign in. Please check your details and try again."));
      }
    } finally {
      setSignInLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (!isLoaded || !signUp) {
      setSignUpMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    if (!ensureCaptchaElement()) {
      setSignUpMessage("Bot protection is still loading. Please wait a moment and try again.");
      return;
    }

    setIsCaptchaReady(true);
    setSignUpGoogleLoading(true);
    setSignUpMessage(null);

    try {
      const result = await signUp.sso({
        strategy: "oauth_google",
        redirectCallbackUrl: `${window.location.origin}/sso-callback`,
        redirectUrl: safeRedirectTo,
      });

      if (result.error) {
        setSignUpMessage(getGoogleAuthFailureMessage(result.error, "Unable to continue with Google right now. Please try again."));
        setSignUpGoogleLoading(false);
      }
    } catch (error: unknown) {
      setSignUpMessage(getGoogleAuthFailureMessage(error, "Unable to sign up with Google. Please try again."));
      setSignUpGoogleLoading(false);
    }
  };

  const handleSignUpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSignUpMessage(null);

    if (!isLoaded || !signUp) {
      setSignUpMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    if (!ensureCaptchaElement()) {
      setSignUpMessage("Bot protection is still loading. Please wait a moment and try again.");
      return;
    }

    if (signUpPassword !== confirmPassword) {
      setSignUpMessage("Passwords do not match. Please re-enter and try again.");
      return;
    }

    setIsCaptchaReady(true);
    setSignUpLoading(true);

    try {
      const createResult = await signUp.password({
        emailAddress: signUpEmail,
        firstName: signUpFirstName.trim() || undefined,
        lastName: signUpLastName.trim() || undefined,
        password: signUpPassword,
      });
      const createCode = getFirstClerkErrorCode(createResult);

      if (createCode === "form_identifier_exists") {
        setSignUpMessage("An account with this email already exists. Please sign in instead.");
        return;
      }

      if (createCode === "form_password_pwned") {
        setSignUpMessage("This password is too weak or compromised. Please choose a stronger password.");
        return;
      }

      if (createCode === "form_password_length_too_short") {
        setSignUpMessage("Your password is too short. Please use a longer password.");
        return;
      }

      if (createCode === "captcha_invalid") {
        setSignUpMessage("Captcha validation failed. Please try again.");
        return;
      }

      if (createCode) {
        setSignUpMessage("Unable to sign up. Please review your details and try again.");
        return;
      }

      await signUp.verifications.sendEmailCode();
      setSignUpStep("verify-email");
      return;
    } catch (error: unknown) {
      const firstCode = getFirstClerkErrorCode(error);
      if (firstCode === "form_identifier_exists") {
        setSignUpMessage("An account with this email already exists. Please sign in instead.");
      } else if (firstCode === "form_password_pwned") {
        setSignUpMessage("This password is too weak or compromised. Please choose a stronger password.");
      } else if (firstCode === "form_password_length_too_short") {
        setSignUpMessage("Your password is too short. Please use a longer password.");
      } else if (firstCode === "captcha_invalid") {
        setSignUpMessage("Captcha validation failed. Please try again.");
      } else {
        setSignUpMessage(getFirstClerkErrorMessage(error, "Unable to sign up. Please review your details and try again."));
      }
    } finally {
      setSignUpLoading(false);
    }
  };

  const handleVerificationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isLoaded || !signUp) {
      setSignUpMessage("Your sign-up session has expired. Please start sign-up again.");
      return;
    }

    setVerificationLoading(true);
    setSignUpMessage(null);

    try {
      const verificationResult = await signUp.verifications.verifyEmailCode({
        code: verificationCode,
      });

      const verificationCodeError = getFirstClerkErrorCode(verificationResult);
      if (verificationCodeError) {
        if (
          verificationCodeError === "form_code_incorrect" ||
          verificationCodeError === "form_code_expired"
        ) {
          setSignUpMessage("Invalid or expired code.");
        } else {
          setSignUpMessage(getFirstClerkErrorMessage(verificationResult, "Verification failed. Please check your code and try again."));
        }
        return;
      }

      if (signUp.status !== "complete") {
        const needsUsername = signUp.missingFields?.includes("username") ?? false;
        await signUp.update({
          ...(needsUsername
            ? {
                username: buildUsernameCandidate({
                  email: signUp.emailAddress,
                  firstName: signUp.firstName,
                  lastName: signUp.lastName,
                }),
              }
            : {}),
        });
        const updateError = getFirstClerkErrorCode(signUp);
        if (updateError) {
          setSignUpMessage(getFirstClerkErrorMessage(signUp, "Unable to complete sign-up after verification."));
          return;
        }
      }

      if (signUp.status === "complete") {
        await signUp.finalize();
        await completeAuthentication(safeRedirectTo, "sign-up");
        return;
      }

      setSignUpMessage(`${getIncompleteSignUpMessage(signUp)} Please try signing in instead if this persists.`);
    } catch (error: unknown) {
      setSignUpMessage(getFirstClerkErrorMessage(error, "Verification failed. Please check your code and try again."));
    } finally {
      setVerificationLoading(false);
    }
  };

  // Manual verification handlers — uses Clerk's email_code strategy for a real session
  const handleManualVerifyEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualVerifyLoading(true);
    setManualVerifyMessage(null);

    try {
      if (!isLoaded || !signIn) {
        setManualVerifyMessage("Authentication is loading. Please try again.");
        return;
      }
      await signIn.create({ identifier: manualVerifyEmail });
      await signIn.emailCode.sendCode();
      setManualVerifyStep("verify-otp");
      setManualVerifyMessage("Verification code sent to your email.");
    } catch (error: unknown) {
      const code = getFirstClerkErrorCode(error);
      if (code === "form_identifier_not_found") {
        setManualVerifyMessage("No account found with this email address.");
      } else {
        setManualVerifyMessage(getFirstClerkErrorMessage(error, "Unable to send verification code. Please try again."));
      }
    } finally {
      setManualVerifyLoading(false);
    }
  };

  const handleManualSendOTP = async () => {
    setManualVerifyLoading(true);
    setManualVerifyMessage(null);

    try {
      if (!isLoaded || !signIn) {
        setManualVerifyMessage("Authentication is loading. Please try again.");
        return;
      }
      await signIn.emailCode.sendCode();
      setManualVerifyMessage("New verification code sent to your email.");
    } catch (error: unknown) {
      setManualVerifyMessage(getFirstClerkErrorMessage(error, "Unable to resend code. Please try again."));
    } finally {
      setManualVerifyLoading(false);
    }
  };

  const handleManualVerifyCodeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualVerifyLoading(true);
    setManualVerifyMessage(null);

    try {
      if (!isLoaded || !signIn) {
        setManualVerifyMessage("Authentication is loading. Please try again.");
        return;
      }
      await signIn.emailCode.verifyCode({ code: manualVerifyCode });
      if (signIn.status === "complete") {
        await signIn.finalize();
        await completeAuthentication(safeRedirectTo, "sign-in");
      } else {
        setManualVerifyMessage("Verification succeeded but session could not start. Please try signing in with your password.");
      }
    } catch (error: unknown) {
      const code = getFirstClerkErrorCode(error);
      if (code === "form_code_incorrect" || code === "form_code_expired") {
        setManualVerifyMessage("Invalid or expired code. Please try again.");
      } else {
        setManualVerifyMessage(getFirstClerkErrorMessage(error, "Verification failed. Please try again."));
      }
    } finally {
      setManualVerifyLoading(false);
    }
  };

  const isBusy =
    signInLoading ||
    signInGoogleLoading ||
    signUpLoading ||
    signUpGoogleLoading ||
    verificationLoading ||
    completionLoading ||
    manualVerifyLoading ||
    resendLoading;

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] overflow-hidden rounded-[28px] border-0 p-0 shadow-[0_35px_120px_rgba(15,23,42,0.25)] sm:max-w-4xl [&>button]:top-5 [&>button]:right-5 [&>button]:rounded-full [&>button]:bg-white/80 [&>button]:p-1">
        <DialogTitle className="sr-only">Authentication</DialogTitle>
        <DialogDescription className="sr-only">
          Sign in or create an account without leaving your current page.
        </DialogDescription>

        <div className="grid bg-white md:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
          <section className="relative px-6 py-6 sm:px-8 sm:py-8 md:px-10 md:py-10">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">Travel Ready Tours</p>
                <p className="mt-2 text-sm text-muted-foreground">Continue your journey without leaving this page.</p>
              </div>
              <div className="inline-flex rounded-2xl bg-secondary p-1">
                <button
                  type="button"
                  onClick={() => {
                    resetState();
                    onModeChange("sign-in");
                  }}
                  className={`rounded-xl px-4 py-2 text-sm transition ${
                    mode === "sign-in" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetState();
                    onModeChange("sign-up");
                  }}
                  className={`rounded-xl px-4 py-2 text-sm transition ${
                    mode === "sign-up" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Sign up
                </button>
              </div>
            </div>

            {mode === "sign-in" ? (
              <div>
                <h2 className="text-3xl font-semibold tracking-tight text-foreground">Welcome back</h2>
                <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  Sign in only when you need to continue with booking, checkout, or saved trip activity.
                </p>

                <div className="mt-8 space-y-5">
                  <GoogleButton
                    disabled={isBusy || !isLoaded}
                    label={signInGoogleLoading ? "Redirecting to Google..." : "Continue with Google"}
                    onClick={handleGoogleSignIn}
                  />

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">or</span>
                    </div>
                  </div>

                  <form onSubmit={handleSignInSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="modal-sign-in-email" className="text-sm font-medium text-foreground">
                        Email address
                      </label>
                      <input
                        id="modal-sign-in-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={signInEmail}
                        onChange={(event) => setSignInEmail(event.target.value)}
                        disabled={isBusy}
                        placeholder="you@example.com"
                        className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="modal-sign-in-password" className="text-sm font-medium text-foreground">
                        Password
                      </label>
                      <input
                        id="modal-sign-in-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={signInPassword}
                        onChange={(event) => setSignInPassword(event.target.value)}
                        disabled={isBusy}
                        placeholder="Enter your password"
                        className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </div>

                    {signInError ? (
                      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {signInError}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={isBusy || !isLoaded}
                      className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {signInLoading ? "Signing in..." : "Sign in"}
                    </button>
                  </form>
                </div>

                <div className="mt-6 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    New to Travel Ready Tours? {" "}
                    <button
                      type="button"
                      onClick={() => {
                        resetState();
                        onModeChange("sign-up");
                      }}
                      className="font-semibold text-primary hover:text-primary/80"
                    >
                      Create an account
                    </button>
                  </p>
                  
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border/40" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-xs text-muted-foreground/70">or</span>
                    </div>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => {
                      resetState();
                      onModeChange("manual-verify");
                    }}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-white px-4 text-sm font-medium text-foreground transition hover:bg-secondary"
                  >
                    <MailCheck className="mr-2 h-4 w-4" />
                    Sign in with email code
                  </button>
                </div>
              </div>
            ) : mode === "manual-verify" ? (
              <div>
                {manualVerifyStep === "email" ? (
                  <>
                    <h2 className="text-3xl font-semibold tracking-tight text-foreground">Sign in with email</h2>
                    <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                      Enter your email address and we will send you a one-time code to sign in.
                    </p>

                    <form onSubmit={handleManualVerifyEmailSubmit} className="mt-8 space-y-4">
                      <div className="space-y-2">
                        <label htmlFor="modal-manual-verify-email" className="text-sm font-medium text-foreground">
                          Email address
                        </label>
                        <input
                          id="modal-manual-verify-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={manualVerifyEmail}
                          onChange={(event) => setManualVerifyEmail(event.target.value)}
                          disabled={isBusy}
                          placeholder="you@example.com"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>

                      {manualVerifyMessage ? (
                        <div className={`rounded-2xl border px-4 py-3 text-sm ${
                          manualVerifyMessage.includes("✓") 
                            ? "border-green-200 bg-green-50 text-green-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}>
                          {manualVerifyMessage}
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {manualVerifyLoading ? "Checking..." : "Verify Email"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          resetState();
                          onModeChange("sign-in");
                        }}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-secondary"
                      >
                        Back to sign in
                      </button>
                    </form>
                  </>
                ) : manualVerifyStep === "send-otp" ? (
                  <>
                    <h2 className="text-3xl font-semibold tracking-tight text-foreground">Resend code</h2>
                    <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                      Send a new verification code to <span className="font-medium text-foreground">{manualVerifyEmail}</span>.
                    </p>

                    <div className="mt-8 space-y-4">
                      {manualVerifyMessage ? (
                        <div className={`rounded-2xl border px-4 py-3 text-sm ${
                          manualVerifyMessage.includes("sent")
                            ? "border-green-200 bg-green-50 text-green-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}>
                          {manualVerifyMessage}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        onClick={handleManualSendOTP}
                        disabled={isBusy}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {manualVerifyLoading ? "Sending..." : "Send Verification Code"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setManualVerifyStep("email");
                          setManualVerifyMessage(null);
                        }}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-secondary"
                      >
                        Back to email
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                      <MailCheck className="h-4 w-4" /> Code sent
                    </div>
                    <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">Enter your code</h2>
                    <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                      We sent a verification code to <span className="font-medium text-foreground">{manualVerifyEmail}</span>. 
                      Enter it below to sign in.
                    </p>

                    <form onSubmit={handleManualVerifyCodeSubmit} className="mt-8 space-y-4">
                      <div className="space-y-2">
                        <label htmlFor="modal-manual-verify-code" className="text-sm font-medium text-foreground">
                          Verification code
                        </label>
                        <input
                          id="modal-manual-verify-code"
                          type="text"
                          autoComplete="one-time-code"
                          required
                          value={manualVerifyCode}
                          onChange={(event) => setManualVerifyCode(event.target.value)}
                          disabled={isBusy}
                          placeholder="000000"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>

                      {manualVerifyMessage ? (
                        <div className={`rounded-2xl border px-4 py-3 text-sm ${
                          manualVerifyMessage.includes("sent")
                            ? "border-green-200 bg-green-50 text-green-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}>
                          {manualVerifyMessage}
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {manualVerifyLoading ? "Verifying..." : "Verify Code"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setManualVerifyStep("send-otp");
                          setManualVerifyCode("");
                          setManualVerifyMessage(null);
                        }}
                        className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-secondary"
                      >
                        Back to send code
                      </button>
                    </form>
                  </>
                )}
              </div>
            ) : signUpStep === "verify-email" ? (
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                  <MailCheck className="h-4 w-4" /> Verification required
                </div>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">Verify your email</h2>
                <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  We sent a verification code to <span className="font-medium text-foreground">{signUpEmail}</span>. Enter it below to finish creating your account.
                </p>

                <form onSubmit={handleVerificationSubmit} className="mt-8 space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="modal-verify-code" className="text-sm font-medium text-foreground">
                      Verification code
                    </label>
                    <input
                      id="modal-verify-code"
                      type="text"
                      autoComplete="one-time-code"
                      required
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value)}
                      disabled={isBusy}
                      placeholder="000000"
                      className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </div>

                  {signUpMessage ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {signUpMessage}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isBusy || !isLoaded || !signUp}
                    className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {verificationLoading ? "Verifying..." : "Verify email"}
                  </button>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-muted-foreground">Didn&apos;t receive it?</span>
                    <button
                      type="button"
                      disabled={isBusy || !isLoaded || !signUp}
                      onClick={handleResendVerificationCode}
                      className="text-sm font-semibold text-primary hover:text-primary/80 disabled:opacity-50"
                    >
                      {resendLoading ? "Sending..." : "Resend code"}
                    </button>
                  </div>

                  {resendMessage ? (
                    <div className={`rounded-2xl border px-4 py-3 text-sm ${resendMessage.startsWith("New") ? "border-green-200 bg-green-50 text-green-700" : "border-red-200 bg-red-50 text-red-700"}`}>
                      {resendMessage}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setVerificationCode("");
                      setSignUpMessage(null);
                      setResendMessage(null);
                      setSignUpStep("form");
                    }}
                    className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-secondary"
                  >
                    Back to sign up
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <h2 className="text-3xl font-semibold tracking-tight text-foreground">Create your account</h2>
                <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  Save bookings, return to checkout faster, and keep your Sri Lanka plans in one place.
                </p>

                <div className="mt-8 space-y-5">
                  <GoogleButton
                    disabled={isBusy || !isLoaded}
                    label={signUpGoogleLoading ? "Redirecting to Google..." : "Continue with Google"}
                    onClick={handleGoogleSignUp}
                  />

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">or</span>
                    </div>
                  </div>

                  <form onSubmit={handleSignUpSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label htmlFor="modal-sign-up-first-name" className="text-sm font-medium text-foreground">
                          First name
                        </label>
                        <input
                          id="modal-sign-up-first-name"
                          type="text"
                          autoComplete="given-name"
                          required
                          value={signUpFirstName}
                          onChange={(event) => setSignUpFirstName(event.target.value)}
                          disabled={isBusy}
                          placeholder="First name"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="modal-sign-up-last-name" className="text-sm font-medium text-foreground">
                          Last name
                        </label>
                        <input
                          id="modal-sign-up-last-name"
                          type="text"
                          autoComplete="family-name"
                          value={signUpLastName}
                          onChange={(event) => setSignUpLastName(event.target.value)}
                          disabled={isBusy}
                          placeholder="Last name"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="modal-sign-up-email" className="text-sm font-medium text-foreground">
                        Email address
                      </label>
                      <input
                        id="modal-sign-up-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={signUpEmail}
                        onChange={(event) => setSignUpEmail(event.target.value)}
                        disabled={isBusy}
                        placeholder="you@example.com"
                        className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label htmlFor="modal-sign-up-password" className="text-sm font-medium text-foreground">
                          Password
                        </label>
                        <input
                          id="modal-sign-up-password"
                          type="password"
                          autoComplete="new-password"
                          required
                          value={signUpPassword}
                          onChange={(event) => setSignUpPassword(event.target.value)}
                          disabled={isBusy}
                          placeholder="Create password"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="modal-sign-up-confirm-password" className="text-sm font-medium text-foreground">
                          Confirm password
                        </label>
                        <input
                          id="modal-sign-up-confirm-password"
                          type="password"
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          disabled={isBusy}
                          placeholder="Confirm password"
                          className="h-12 w-full rounded-2xl border border-border bg-muted/55 px-4 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </div>
                    </div>

                    {signUpMessage ? (
                      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {signUpMessage}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={isBusy || !isLoaded || !isCaptchaReady}
                      className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {signUpLoading ? "Creating account..." : "Create account"}
                    </button>
                  </form>
                </div>

                <div ref={captchaHostRef} aria-hidden>
                  <div id="clerk-captcha" />
                </div>

                <p className="mt-6 text-sm text-muted-foreground">
                  Already have an account? {" "}
                  <button
                    type="button"
                    onClick={() => {
                      resetState();
                      onModeChange("sign-in");
                    }}
                    className="font-semibold text-primary hover:text-primary/80"
                  >
                    Sign in instead
                  </button>
                </p>
              </div>
            )}
          </section>

          <aside className="relative hidden overflow-hidden bg-[linear-gradient(160deg,#0f766e_0%,#115e59_42%,#1e293b_100%)] px-8 py-10 text-white md:flex md:flex-col md:justify-between">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(204,251,241,0.32),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.18),transparent_30%)]" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-cyan-50">
                Explore with confidence
              </div>
              <h3 className="mt-6 text-4xl font-semibold leading-tight text-white">
                Keep planning while your account catches up.
              </h3>
              <p className="mt-4 max-w-sm text-sm leading-6 text-cyan-50/90">
                The modal keeps the flow lightweight for checkout, bookings, and saved trips, without forcing a full page detour.
              </p>
            </div>

            <div className="relative space-y-4">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-2xl bg-white/15 p-2">
                    <ShieldCheck className="h-5 w-5 text-cyan-50" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Secure and low-friction</p>
                    <p className="mt-1 text-sm leading-6 text-cyan-50/85">
                      Sign in only when an action needs your identity, then continue exactly where you left off.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/15 bg-slate-950/20 p-5">
                <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/75">Built for action moments</p>
                <ul className="mt-4 space-y-3 text-sm text-white/90">
                  <li className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span>Checkout and payment confirmation</span>
                    <ArrowRight className="h-4 w-4 text-cyan-100" />
                  </li>
                  <li className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span>Bookings, saved trips, and profile actions</span>
                    <ArrowRight className="h-4 w-4 text-cyan-100" />
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [redirectTo, setRedirectTo] = useState("/");

  const currentPath = useMemo(() => {
    const queryString = typeof window === "undefined" ? "" : window.location.search.replace(/^\?/, "");
    return queryString ? `${pathname}?${queryString}` : pathname;
  }, [pathname]);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const openAuthModal = useCallback(
    (options?: AuthModalOptions) => {
      setMode(options?.mode ?? "sign-in");
      setRedirectTo(getSafeRedirectTarget(options?.redirectTo ?? currentPath));
      setIsOpen(true);
    },
    [currentPath],
  );

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const detail = (event as CustomEvent<AuthModalOptions>).detail;
      openAuthModal(detail);
    };

    window.addEventListener(AUTH_MODAL_EVENT, handleOpen as EventListener);
    return () => {
      window.removeEventListener(AUTH_MODAL_EVENT, handleOpen as EventListener);
    };
  }, [openAuthModal]);

  const handleAuthenticated = useCallback(
    (destination?: string) => {
      setIsOpen(false);

      const safeDestination = getSafeRedirectTarget(destination ?? currentPath);
      if (safeDestination !== currentPath) {
        router.replace(safeDestination);
      }
    },
    [currentPath, router],
  );

  return (
    <AuthModalContext.Provider value={{ closeAuthModal, openAuthModal }}>
      {children}
      <AuthModal
        currentPath={currentPath}
        isOpen={isOpen}
        mode={mode}
        onAuthenticated={handleAuthenticated}
        onClose={closeAuthModal}
        onModeChange={setMode}
        redirectTo={redirectTo}
      />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error("useAuthModal must be used within AuthModalProvider");
  }
  return context;
}

export function dispatchOpenAuthModal(options?: AuthModalOptions) {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new CustomEvent<AuthModalOptions>(AUTH_MODAL_EVENT, { detail: options }));
}