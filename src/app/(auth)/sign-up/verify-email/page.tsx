"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useSignUp } from "@clerk/nextjs";
import { useTrip } from "@/context/TripContext";
import { getAuthSyncErrorMessage, syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import { finalizeClientSignUp, getSafeRedirectTarget } from "@/lib/auth/clerk-flow";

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

function VerifyEmailContent() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signUp } = useSignUp();
  const { setBackendUserId } = useTrip();

  const [code, setCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completeAuthentication = async (destination: string) => {
    setError("Finalizing session...");
    const syncedUser = await syncAuthenticatedUserWithRetry();
    setBackendUserId(syncedUser.id);
    router.replace(destination);
  };

  const redirectUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return "/";
    }

    const params = new URLSearchParams(window.location.search);
    return getSafeRedirectTarget(params.get("redirectTo") || params.get("redirect_url"));
  }, []);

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
      const completeSignUp = await signUp.verifications.verifyEmailCode({
        code,
      });
      if (completeSignUp.error) {
        if (
          completeSignUp.error.code === "form_code_incorrect" ||
          completeSignUp.error.code === "form_code_expired"
        ) {
          setError("Invalid or expired code.");
        } else {
          setError(completeSignUp.error.message || "Verification failed. Please check your code and try again.");
        }
        return;
      }

      if (signUp.status !== "complete") {
        const needsUsername = signUp.missingFields?.includes("username") ?? false;
        if (needsUsername) {
          const updatePayload: Record<string, unknown> = {
            legalAccepted: true,
            username: buildUsernameCandidate({
              email: signUp.emailAddress,
              firstName: signUp.firstName,
              lastName: signUp.lastName,
            }),
          };
          const updateResult = await signUp.update(updatePayload as any);

          if (updateResult.error) {
            setError(updateResult.error.message || "Unable to complete sign-up after verification. Please try again.");
            return;
          }
        }
      }

      if (signUp.status === "complete") {
        let finalizedDestination = redirectUrl;
        await finalizeClientSignUp({
          fallbackTo: redirectUrl,
          routerReplace: (to) => {
            finalizedDestination = getSafeRedirectTarget(to);
          },
          signUp,
          taskBasePath: "/sign-up",
        });
        await completeAuthentication(finalizedDestination);
        return;
      }

      setError("Verification succeeded, but Clerk did not complete the sign-up session. Please return to sign up and try again.");
    } catch (err: any) {
      const firstCode = err?.errors?.[0]?.code;
      if (firstCode === "form_code_incorrect" || firstCode === "form_code_expired") {
        setError("Invalid or expired code.");
      } else {
        const syncErrorMessage = getAuthSyncErrorMessage(err);
        setError(
          syncErrorMessage === "Unable to finalize your session right now. Please try again."
            ? err?.errors?.[0]?.message || "Verification failed. Please check your code and try again."
            : syncErrorMessage,
        );
      }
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
  return <VerifyEmailContent />;
}
