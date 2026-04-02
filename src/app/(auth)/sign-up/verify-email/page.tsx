"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChangeEvent, FormEvent, Suspense, useMemo, useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";

function getSafeRedirectTarget(rawTarget: string | null): string {
  if (!rawTarget) {
    return "/";
  }

  const trimmed = rawTarget.trim();

  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("://")) {
    return "/";
  }

  return trimmed;
}

type MessageState = {
  text: string;
  isError: boolean;
};

function VerifyEmailContent() {
  const { isLoaded } = useAuth();
  const { client, setActive } = useClerk();
  const signUp = client?.signUp;
  const router = useRouter();
  const searchParams = useSearchParams();

  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<MessageState | null>(null);

  const redirectTo = useMemo(() => {
    const requestedTarget =
      searchParams.get("redirect_url") ||
      searchParams.get("redirectUrl") ||
      searchParams.get("after_sign_up_url");

    return getSafeRedirectTarget(requestedTarget);
  }, [searchParams]);

  const isMissingSignUpState = isLoaded && !signUp;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    if (!isLoaded) {
      setMessage({
        text: "Authentication is loading. Please try again in a moment.",
        isError: true,
      });
      return;
    }

    if (!signUp) {
      setMessage({
        text: "Your sign-up session is missing or expired. Please start again.",
        isError: true,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({ code });

      if (result.status === "complete" && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        router.replace(redirectTo);
        return;
      }

      setMessage({
        text: "Verification is not complete yet. Please check your code and try again.",
        isError: true,
      });
    } catch (error: unknown) {
      const clerkError = error as { errors?: Array<{ code?: string }> };
      const firstCode = clerkError?.errors?.[0]?.code;

      if (firstCode === "form_code_incorrect") {
        setMessage({ text: "The verification code is incorrect. Please try again.", isError: true });
      } else if (firstCode === "form_code_expired") {
        setMessage({
          text: "This verification code has expired. Return to sign-up to request a new code.",
          isError: true,
        });
      } else if (firstCode === "sign_up_not_found") {
        setMessage({
          text: "Your sign-up session has expired. Please start again from sign-up.",
          isError: true,
        });
      } else {
        setMessage({ text: "Unable to verify email. Please try again.", isError: true });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col lg:flex-row">
        <section className="flex w-full items-center px-6 py-10 sm:px-10 lg:w-1/2 lg:px-12">
          <div className="w-full max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700">Travel Ready Tours</p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-slate-900 sm:text-4xl">Verify Your Email</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Enter the verification code sent to your email to complete account setup.
            </p>

            {isMissingSignUpState ? (
              <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <p className="font-medium">Your sign-up session is missing or has expired.</p>
                <p className="mt-2">Please return to sign-up and request a new verification code.</p>
                <Link href="/sign-up" className="mt-3 inline-block font-semibold text-cyan-700 hover:text-cyan-800">
                  Go back to sign-up
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <div className="space-y-2">
                  <label htmlFor="code" className="text-sm font-medium text-slate-700">
                    Verification code
                  </label>
                  <input
                    id="code"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    aria-invalid={message?.isError ? "true" : "false"}
                    value={code}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => setCode(event.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-cyan-600 focus:ring-2 focus:ring-cyan-200"
                    placeholder="Enter verification code"
                    disabled={isSubmitting}
                  />
                </div>

                {message ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className={
                      message.isError
                        ? "rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                        : "rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
                    }
                  >
                    {message.text}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isSubmitting || !isLoaded}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {isSubmitting ? "Verifying..." : "Verify Email"}
                </button>
              </form>
            )}

            <p className="mt-6 text-sm text-slate-600">
              Need to restart?{" "}
              <Link href="/sign-up" className="font-semibold text-cyan-700 hover:text-cyan-800">
                Create a new account
              </Link>
            </p>
          </div>
        </section>

        <aside className="relative hidden w-full overflow-hidden bg-slate-900 p-10 text-slate-100 lg:block lg:w-1/2">
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
          <div className="absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="relative z-10 flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-cyan-200">Secure Access</p>
              <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-snug">
                One quick verification step keeps your travel plans secure and ready.
              </h2>
            </div>

            <div className="space-y-4 text-sm text-slate-200/90">
              <p>Your itinerary, bookings, and preferences stay protected in your account.</p>
              <p>Complete verification to unlock full planning tools for your trip.</p>
            </div>
          </div>
        </aside>
      </div>
      <div className="bg-slate-900 px-6 py-8 text-slate-100 lg:hidden">
        <p className="text-sm text-slate-200">
          Complete email verification to secure your account and continue planning your trip.
        </p>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
          Loading...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
