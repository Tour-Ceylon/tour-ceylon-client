"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState, useEffect, useRef } from "react";
import { useAuth, useClerk, useSignIn } from "@clerk/nextjs";
import { useTrip } from "@/context/TripContext";
import { getAuthSyncErrorMessage, syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import { finalizeClientSignIn, getSafeRedirectTarget } from "@/lib/auth/clerk-flow";

function getClerkErrorText(error: unknown): string {
  const clerkError = error as { errors?: Array<{ longMessage?: string; message?: string }> };
  const first = clerkError.errors?.[0];
  return first?.longMessage || first?.message || "";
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

import { Suspense } from "react";
import { FormAlert } from "@/components/states";

function SignInContent() {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const { setBackendUserId } = useTrip();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasForcedRedirect = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const completeAuthentication = (destination: string) => {
    // Run backend user sync in the background without blocking navigation
    syncAuthenticatedUserWithRetry()
      .then((syncedUser) => {
        if (syncedUser?.id) setBackendUserId(syncedUser.id);
      })
      .catch(() => {});
    router.replace(destination);
  };

  const redirectTo = useMemo(() => {
    const requestedTarget =
      searchParams.get("redirectTo") ||
      searchParams.get("redirect_url") ||
      searchParams.get("redirectUrl") ||
      searchParams.get("after_sign_in_url");

    return getSafeRedirectTarget(requestedTarget);
  }, [searchParams]);

  // Redirect already signed-in users
  useEffect(() => {
    const hasActiveSession = Boolean(isSignedIn || clerk.session || clerk.user);
    if (isLoaded && hasActiveSession && !isRedirecting && !hasForcedRedirect.current) {
      hasForcedRedirect.current = true;
      setIsRedirecting(true);
      router.replace(redirectTo);
    }
  }, [clerk.session, clerk.user, isLoaded, isSignedIn, isRedirecting, redirectTo, router]);

  // Suppress rendering while navigating away (covers both just-signed-in and already-signed-in cases)
  if (isLoaded && (isSignedIn || Boolean(clerk.session) || Boolean(clerk.user))) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[color:var(--gold-deep)] border-t-transparent shadow-sm" />
          <div>
            <p className="text-sm font-semibold text-foreground">Taking you to your journey...</p>
            <p className="text-xs text-muted-foreground mt-0.5">Please wait while we finalize your session</p>
          </div>
        </div>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    if (!isLoaded || !signIn) {
      setErrorMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    setIsGoogleLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectCallbackUrl: `${window.location.origin}/sso-callback`,
        redirectUrl: redirectTo,
      });

      if (error) {
        const message = getClerkErrorText(error);
        const firstMessage = message.toLowerCase();
        if (firstMessage.includes("cancel") || firstMessage.includes("denied")) {
          setErrorMessage("Google authentication cancelled.");
        } else if (isBotProtectionChallengeMessage(firstMessage)) {
          setErrorMessage("Bot protection challenge failed. Refresh and try again, or use email sign-up.");
        } else {
          setErrorMessage(message || "Unable to sign in with Google. Please try again.");
        }
        setIsGoogleLoading(false);
      }
    } catch (error: unknown) {
      const message = getClerkErrorText(error);
      if (isBotProtectionChallengeMessage(message)) {
        setErrorMessage("Bot protection challenge failed. Refresh and try again, or use email sign-up.");
      } else {
        setErrorMessage(message || "Unable to sign in with Google. Please try again.");
      }
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!isLoaded) {
      setErrorMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signIn.password({
        emailAddress: email,
        password,
      });
      const firstCode = result.error?.code;

      if (firstCode === "form_identifier_not_found") {
        setErrorMessage("No account was found for this email address.");
        return;
      }

      if (firstCode === "form_password_incorrect") {
        setErrorMessage("The password you entered is incorrect.");
        return;
      }

      if (firstCode) {
        setErrorMessage("Unable to sign in. Please check your details and try again.");
        return;
      }

      if (signIn.status === "complete") {
        let finalizedDestination = redirectTo;
        await finalizeClientSignIn({
          fallbackTo: redirectTo,
          routerReplace: (to) => {
            finalizedDestination = getSafeRedirectTarget(to);
          },
          signIn,
        });
        await completeAuthentication(finalizedDestination);
        return;
      }

      setErrorMessage("Additional verification may be required. Please continue with the required sign-in steps.");
    } catch (error: unknown) {
      const clerkError = error as { errors?: Array<{ code?: string }> };
      const firstCode = clerkError?.errors?.[0]?.code;

      if (firstCode === "form_identifier_not_found") {
        setErrorMessage("No account was found for this email address.");
      } else if (firstCode === "form_password_incorrect") {
        setErrorMessage("The password you entered is incorrect.");
      } else {
        const syncErrorMessage = getAuthSyncErrorMessage(error);
        setErrorMessage(
          syncErrorMessage === "Unable to finalize your session right now. Please try again."
            ? "Unable to sign in. Please check your details and try again."
            : syncErrorMessage,
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestPasswordReset = async () => {
    if (!email) {
      setErrorMessage("Please enter your email address first so we can send a reset code.");
      return;
    }
    if (!signIn) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setResetNotice(null);
    try {
      const signInObj = signIn as any;
      if (signInObj.resetPasswordEmailCode?.sendCode) {
        await signInObj.create({ identifier: email });
        await signInObj.resetPasswordEmailCode.sendCode();
      } else {
        await signInObj.create({
          strategy: "reset_password_email_code",
          identifier: email,
        });
      }
      setResetCodeSent(true);
      setIsResetMode(true);
      setResetNotice("A verification code has been sent to your email.");
    } catch (err: unknown) {
      setErrorMessage(getClerkErrorText(err) || "Failed to send reset code. Please check your email.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setResetNotice(null);
    try {
      const signInObj = signIn as any;
      let result: any;
      if (signInObj.resetPasswordEmailCode?.verifyCode) {
        await signInObj.resetPasswordEmailCode.verifyCode({ code: resetCode });
        result = await signInObj.resetPasswordEmailCode.submitPassword({ password: newPassword });
      } else if (signInObj.attemptFirstFactor) {
        result = await signInObj.attemptFirstFactor({
          strategy: "reset_password_email_code",
          code: resetCode,
          password: newPassword,
        });
      }
      if (result?.status === "complete" || signIn.status === "complete") {
        let finalizedDestination = redirectTo;
        await finalizeClientSignIn({
          fallbackTo: redirectTo,
          routerReplace: (to) => {
            finalizedDestination = getSafeRedirectTarget(to);
          },
          signIn,
        });
        await completeAuthentication(finalizedDestination);
        return;
      }
      setResetNotice("Password updated successfully. Please sign in with your new password.");
      setIsResetMode(false);
      setResetCodeSent(false);
      setPassword("");
    } catch (err: unknown) {
      setErrorMessage(getClerkErrorText(err) || "Failed to reset password. Please verify the code.");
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
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-foreground sm:text-4xl">Welcome Back</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Sign in to continue planning your Sri Lanka journey with curated stays, activities, and local guides.
            </p>

            <div className="mt-8 space-y-5">
              {/* Google Sign-In Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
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

            {resetNotice && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                {resetNotice}
              </div>
            )}

            {isResetMode ? (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="resetCode" className="text-sm font-medium text-foreground">
                    Verification Code
                  </label>
                  <input
                    id="resetCode"
                    name="resetCode"
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="Enter 6-digit code"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="newPassword" className="text-sm font-medium text-foreground">
                    New Password
                  </label>
                  <input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="Enter new password"
                    disabled={isSubmitting}
                  />
                </div>

                <FormAlert message={errorMessage} />

                <button
                  type="submit"
                  disabled={isSubmitting || !isLoaded}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[color:var(--navy-medium)] disabled:cursor-not-allowed disabled:bg-muted-foreground/40"
                >
                  {isSubmitting ? "Resetting Password..." : "Set New Password"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetCodeSent(false);
                    setErrorMessage(null);
                  }}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-input bg-white px-4 text-sm font-semibold text-foreground transition hover:bg-primary/5"
                >
                  Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    aria-invalid={errorMessage ? "true" : "false"}
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="you@example.com"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="text-sm font-medium text-foreground">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleRequestPasswordReset}
                      className="text-xs font-semibold text-[color:var(--gold-deep-text)] hover:text-primary"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={errorMessage ? "true" : "false"}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-foreground outline-none transition focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30"
                    placeholder="Enter your password"
                    disabled={isSubmitting}
                  />
                </div>

                <FormAlert message={errorMessage} />

                <button
                  type="submit"
                  disabled={isSubmitting || !isLoaded}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[color:var(--navy-medium)] disabled:cursor-not-allowed disabled:bg-muted-foreground/40"
                >
                  {isSubmitting ? "Signing in..." : "Sign In"}
                </button>
              </form>
            )}

            <p className="mt-6 text-sm text-muted-foreground">
              New to Travel Ready Tours?{" "}
              <Link href="/sign-up" className="font-semibold text-[color:var(--gold-deep-text)] hover:text-primary">
                Create an account
              </Link>
            </p>
          </div>
        </section>

        <aside className="relative hidden w-full overflow-hidden bg-primary p-10 text-[color:var(--cream)] lg:block lg:w-1/2">
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-[color:var(--gold)]/20 blur-3xl" />
          <div className="absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-[color:var(--gold-light)]/20 blur-3xl" />
          <div className="relative z-10 flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--gold)]">Explore With Confidence</p>
              <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-snug">
                Every itinerary is designed for smooth, unforgettable travel days.
              </h2>
            </div>

            <div className="space-y-4 text-sm text-[color:var(--cream)]/90">
              <p>Flexible planning across beaches, highlands, wildlife, and heritage destinations.</p>
              <p>Local expertise and dependable coordination from arrival to departure.</p>
            </div>
          </div>
        </aside>
      </div>
      <div className="bg-primary px-6 py-8 text-[color:var(--cream)] lg:hidden">
        <p className="text-sm text-[color:var(--cream)]">
          Discover trusted stays, unforgettable activities, and local experts across Sri Lanka.
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignInContent />
    </Suspense>
  );
}