"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

function VerifyEmailContent() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const signUp = clerk.client?.signUp;
  const searchParams = useSearchParams();

  const [code, setCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectUrl = getSafeRedirectTarget(searchParams.get("redirectTo") || searchParams.get("redirect_url"));

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace(redirectUrl);
    }
  }, [isLoaded, isSignedIn, redirectUrl, router]);

  if (isLoaded && isSignedIn) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-slate-600">You are already signed in. Redirecting...</p>
      </div>
    );
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isLoaded) {
      setError("Authentication is still loading. Please try again in a moment.");
      return;
    }

    if (!signUp) {
      setError("Your sign-up session has expired. Please start sign-up again.");
      return;
    }

    setIsVerifying(true);
    setError(null);

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code,
      });

      if (completeSignUp.status === "complete" && completeSignUp.createdSessionId) {
        await clerk.setActive({ session: completeSignUp.createdSessionId });
        router.replace(redirectUrl);
      }
    } catch (err: any) {
      const message = err?.errors?.[0]?.message || "Verification failed. Please check your code and try again.";
      setError(message);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col lg:flex-row">
        <section className="flex w-full items-center px-6 py-10 sm:px-10 lg:w-1/2 lg:px-12">
          <div className="w-full max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700">Travel Ready Tours</p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-slate-900 sm:text-4xl">Verify Email</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              We've sent a verification code to your email. Enter it below to complete your sign-up.
            </p>

            {isLoaded && !signUp && !error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
              >
                Your sign-up session is no longer active. Please return to sign-up and request a new verification code.
              </div>
            )}

            <form onSubmit={handleVerify} className="mt-8 space-y-5">
              <div className="space-y-2">
                <label htmlFor="code" className="text-sm font-medium text-slate-700">
                  Verification Code
                </label>
                <input
                  id="code"
                  type="text"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="off"
                  required
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-cyan-600 focus:ring-2 focus:ring-cyan-200"
                  disabled={isVerifying}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying || !isLoaded || !signUp}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isVerifying ? "Verifying..." : "Verify Email"}
              </button>

              {isLoaded && !signUp && (
                <button
                  type="button"
                  onClick={() => router.push(`/sign-up?redirect_url=${encodeURIComponent(redirectUrl)}`)}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Go back to sign up
                </button>
              )}
            </form>
          </div>
        </section>

        <section className="hidden flex-col items-center justify-center bg-linear-to-br from-cyan-600 to-cyan-800 px-6 py-10 text-white sm:px-10 lg:flex lg:w-1/2 lg:px-12">
          <div className="max-w-md text-center">
            <h2 className="text-4xl font-bold">One Step Away</h2>
            <p className="mt-4 text-cyan-50">
              Verifying your email ensures we can reach you with booking confirmations and travel updates.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-100" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
