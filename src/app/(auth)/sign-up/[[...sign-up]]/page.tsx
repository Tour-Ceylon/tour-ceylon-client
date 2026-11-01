"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useAuth, useSignUp, useClerk } from "@clerk/nextjs";
import { useTrip } from "@/context/TripContext";
import { getAuthSyncErrorMessage, syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import { finalizeClientSignUp, getSafeRedirectTarget } from "@/lib/auth/clerk-flow";

function getFirstClerkErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const clerkError = error as { code?: string; errors?: Array<{ code?: string }> };
  return clerkError.code ?? clerkError.errors?.[0]?.code;
}

function getFirstClerkErrorDetails(error: unknown): { code?: string; longMessage?: string } {
  if (!error || typeof error !== "object") {
    return {};
  }

  const clerkError = error as {
    code?: string;
    longMessage?: string;
    errors?: Array<{ code?: string; longMessage?: string }>;
  };

  return {
    code: clerkError.code ?? clerkError.errors?.[0]?.code,
    longMessage: clerkError.longMessage ?? clerkError.errors?.[0]?.longMessage,
  };
}

function formatClerkErrorMessage(error: unknown, fallback: string): string {
  const { code, longMessage } = getFirstClerkErrorDetails(error);

  if (code && longMessage) {
    return `${longMessage} (code: ${code})`;
  }

  if (longMessage) {
    return longMessage;
  }

  if (code) {
    return `Request failed with Clerk code: ${code}`;
  }

  return fallback;
}

function isBotProtectionChallengeMessage(message: string): boolean {
  const value = message.toLowerCase();
  return (
    value.includes("captcha") ||
    value.includes("turnstile") ||
    value.includes("cloudflare") ||
    value.includes("bot") ||
    value.includes("challenge")
  );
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

import { Suspense } from "react";
import { FormAlert } from "@/components/states";

function SignUpContent() {
  const { isLoaded, isSignedIn } = useAuth();
  const { signUp } = useSignUp();
  const { setActive } = useClerk();
  const { setBackendUserId } = useTrip();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isCaptchaReady, setIsCaptchaReady] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const captchaHostRef = useRef<HTMLDivElement | null>(null);

  const completeAuthentication = async (destination: string) => {
    setMessage("Finalizing session...");
    const syncedUser = await syncAuthenticatedUserWithRetry();
    setBackendUserId(syncedUser.id);
    router.replace(destination);
  };

  const redirectTo = useMemo(() => {
    const requestedTarget =
      searchParams.get("redirectTo") ||
      searchParams.get("redirect_url") ||
      searchParams.get("redirectUrl") ||
      searchParams.get("after_sign_up_url");

    return getSafeRedirectTarget(requestedTarget);
  }, [searchParams]);

  // Redirect already signed-in users
  useEffect(() => {
    if (isLoaded && isSignedIn && !isRedirecting) {
      setIsRedirecting(true);
      router.replace(redirectTo);
    }
  }, [isLoaded, isSignedIn, isRedirecting, redirectTo, router]);

  // Suppress rendering while navigating away
  if (isLoaded && isSignedIn) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  const ensureCaptchaElement = () => {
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
  };

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setIsCaptchaReady(Boolean(ensureCaptchaElement()));
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleGoogleSignUp = async () => {
    if (!isLoaded || !signUp) {
      setMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    if (!ensureCaptchaElement()) {
      setMessage("Bot protection is still loading. Please wait a moment and try again.");
      return;
    }

    setIsCaptchaReady(true);
    setIsGoogleLoading(true);
    setMessage(null);

    try {
      const result = await signUp.sso({
        strategy: "oauth_google",
        redirectCallbackUrl: `${window.location.origin}/sso-callback`,
        redirectUrl: redirectTo,
      });

      if (result.error) {
        const rawErrorMessage = formatClerkErrorMessage(result.error, "");
        const firstMessage = rawErrorMessage.toLowerCase();
        if (firstMessage.includes("cancel") || firstMessage.includes("denied")) {
          setMessage("Google authentication cancelled.");
        } else if (isBotProtectionChallengeMessage(firstMessage)) {
          setMessage("Bot protection challenge failed. Refresh and try again, or use email sign-up.");
        } else {
          setMessage(formatClerkErrorMessage(result.error, "Unable to continue with Google right now. Please try again."));
        }
        setIsGoogleLoading(false);
      }
    } catch (error: unknown) {
      const clerkError = error as { errors?: Array<{ longMessage?: string; message?: string }> };
      const first = clerkError.errors?.[0];
      const firstMessage = (first?.longMessage || first?.message || "").toLowerCase();
      if (isBotProtectionChallengeMessage(firstMessage)) {
        setMessage("Bot protection challenge failed. Refresh and try again, or use email sign-up.");
      } else {
        setMessage(first?.longMessage || first?.message || "Unable to sign up with Google. Please try again.");
      }
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    if (!isLoaded) {
      setMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    if (!signUp) {
      setMessage("Sign-up is not ready yet. Please try again in a moment.");
      return;
    }

    if (!ensureCaptchaElement()) {
      setMessage("Bot protection is still loading. Please wait a moment and try again.");
      return;
    }

    setIsCaptchaReady(true);

    if (password !== confirmPassword) {
      setMessage("Passwords do not match. Please re-enter and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      console.info("[auth][sign-up] starting email sign-up create", {
        flow: "email_password",
        email,
      });
      const createResult = await signUp.password({
        emailAddress: email,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        password,
      });
      console.info("[auth][sign-up] email sign-up create completed", {
        flow: "email_password",
        status: signUp.status,
      });
      const createCode = getFirstClerkErrorCode(createResult);

      if (createCode === "form_identifier_exists") {
        setMessage("An account with this email already exists. Please sign in instead.");
        return;
      }

      if (createCode === "form_password_pwned") {
        setMessage("This password is too weak or compromised. Please choose a stronger password.");
        return;
      }

      if (createCode === "form_password_length_too_short") {
        setMessage("Your password is too short. Please use a longer password.");
        return;
      }

      if (createCode === "captcha_invalid") {
        setMessage("Captcha validation failed. Please try again.");
        return;
      }

      if (createCode) {
        setMessage("Unable to sign up. Please review your details and try again.");
        return;
      }

      const verificationResult = await signUp.verifications.sendEmailCode();
      const verificationCode = getFirstClerkErrorCode(verificationResult);

      if (verificationCode === "captcha_invalid") {
        setMessage("Captcha validation failed. Please try again.");
        return;
      }

      if (verificationCode) {
        if (signUp.status === "complete") {
          let finalizedDestination = redirectTo;
          await finalizeClientSignUp({
            fallbackTo: redirectTo,
            routerReplace: (to) => {
              finalizedDestination = getSafeRedirectTarget(to);
            },
            signUp,
          });
          await completeAuthentication(finalizedDestination);
          return;
        }

        setMessage("We could not send a verification code right now. Please try again.");
        return;
      }

      const nextStep = `/sign-up/verify-email?redirect_url=${encodeURIComponent(redirectTo)}`;
      router.replace(nextStep);
      return;

    } catch (error: unknown) {
      console.error("[auth][sign-up] email sign-up create failed", error);
      const firstCode = getFirstClerkErrorCode(error);

      if (firstCode === "form_identifier_exists") {
        setMessage("An account with this email already exists. Please sign in instead.");
      } else if (firstCode === "form_password_pwned") {
        setMessage("This password is too weak or compromised. Please choose a stronger password.");
      } else if (firstCode === "form_password_length_too_short") {
        setMessage("Your password is too short. Please use a longer password.");
      } else if (firstCode === "captcha_invalid") {
        setMessage("Captcha validation failed. Please try again.");
      } else {
        const syncErrorMessage = getAuthSyncErrorMessage(error);
        setMessage(
          syncErrorMessage === "Unable to finalize your session right now. Please try again."
            ? formatClerkErrorMessage(error, "Unable to sign up. Please review your details and try again.")
            : syncErrorMessage,
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col lg:flex-row">
        <section className="flex w-full items-center px-6 py-10 sm:px-10 lg:w-1/2 lg:px-12">
          <div className="w-full max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--gold-deep-text)]">Travel Ready Tours</p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-foreground sm:text-4xl">Create Your Account</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Start planning your Sri Lanka getaway with personalized tours, trusted stays, and seamless travel support.
            </p>

            <div className="mt-8 space-y-5">
              {/* Google Sign-Up Button */}
              <button
                type="button"
                onClick={handleGoogleSignUp}
                disabled={isGoogleLoading || isSubmitting || !isLoaded}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-input bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground/60"
              >
                {isGoogleLoading ? (
                  "Redirecting to Google..."
                ) : (
                  <>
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
                    Continue with Google
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-input" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-background px-3 text-muted-foreground">or</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="firstName" className="text-sm font-medium text-foreground">
                    First name
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    autoComplete="given-name"
                    required
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="First name"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="lastName" className="text-sm font-medium text-foreground">
                    Last name
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="Last name"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium text-foreground">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={message ? "true" : "false"}
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                  placeholder="you@example.com"
                  disabled={isSubmitting}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={message ? "true" : "false"}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                  placeholder="Create a password"
                  disabled={isSubmitting}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="confirmPassword" className="text-sm font-medium text-foreground">
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={message ? "true" : "false"}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                  placeholder="Re-enter your password"
                  disabled={isSubmitting}
                />
              </div>

              <FormAlert message={message} />

              <div ref={captchaHostRef}>
                <div id="clerk-captcha" />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !isLoaded || !isCaptchaReady}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[color:var(--navy-medium)] disabled:cursor-not-allowed disabled:bg-muted-foreground/40"
              >
                {isSubmitting ? "Creating account..." : "Create Account"}
              </button>
            </form>

            <p className="mt-6 text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/sign-in" className="font-semibold text-[color:var(--gold-deep-text)] hover:text-primary">
                Sign in here
              </Link>
            </p>
          </div>
        </section>

        <aside className="relative hidden w-full overflow-hidden bg-primary p-10 text-[color:var(--cream)] lg:block lg:w-1/2">
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-[color:var(--gold)]/20 blur-3xl" />
          <div className="absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-[color:var(--gold-light)]/20 blur-3xl" />
          <div className="relative z-10 flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--gold)]">Start Your Journey</p>
              <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-snug">
                Build your ideal itinerary with local insight and dependable travel planning.
              </h2>
            </div>

            <div className="space-y-4 text-sm text-[color:var(--cream)]/90">
              <p>From coastlines to cultural cities, every route is tailored to your travel style.</p>
              <p>Manage bookings, preferences, and trip progress from one secure account.</p>
            </div>
          </div>
        </aside>
      </div>
      <div className="bg-primary px-6 py-8 text-[color:var(--cream)] lg:hidden">
        <p className="text-sm text-[color:var(--cream)]">
          Create an account to unlock curated Sri Lanka tours, stays, and trusted local guidance.
        </p>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignUpContent />
    </Suspense>
  );
}
