"use client";

import { useEffect, useState, useRef, useMemo, FormEvent } from "react";
import { useAuth, useSignIn, useSignUp, useClerk } from "@clerk/nextjs";
import { useAuthModal } from "./AuthModalProvider";
import { X, CheckCircle, Shield, ArrowRight } from "lucide-react";
import { getAuthSyncErrorMessage, syncAuthenticatedUserWithRetry } from "@/lib/auth/auth-completion";
import { finalizeClientSignIn, finalizeClientSignUp, getSafeRedirectTarget } from "@/lib/auth/clerk-flow";
import { useTrip } from "@/context/TripContext";
import { FormAlert } from "@/components/states";
import { Button } from "@/components/ui/button";

function getClerkErrorText(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const clerkError = error as {
    longMessage?: string;
    message?: string;
    errors?: Array<{ longMessage?: string; message?: string }>;
  };
  const first = clerkError.errors?.[0];
  return first?.longMessage || first?.message || clerkError.longMessage || clerkError.message || "";
}

function getFirstClerkErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const clerkError = error as {
    code?: string;
    error?: { code?: string };
    errors?: Array<{ code?: string }>;
  };
  return clerkError.code ?? clerkError.error?.code ?? clerkError.errors?.[0]?.code;
}

function isAlreadySignedInError(error: unknown): boolean {
  const code = (getFirstClerkErrorCode(error) || "").toLowerCase();
  if (code === "session_exists" || code === "identifier_already_signed_in") {
    return true;
  }
  const text = getClerkErrorText(error).toLowerCase();
  return text.includes("already signed in") || text.includes("session already exists");
}

function buildUsernameCandidate(email: string, firstName?: string, lastName?: string): string {
  const emailLocal = (email || "").split("@")[0] || "";
  const composed = `${firstName || ""}${lastName || ""}${emailLocal}`.toLowerCase();
  const sanitized = composed.replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "");
  const base = sanitized.length >= 3 ? sanitized : `user_${sanitized}`;
  const suffix = Date.now().toString(36).slice(-4);
  return `${base.slice(0, 20)}_${suffix}`;
}

export function AuthModal() {
  const { isOpen, mode, closeAuthModal, openAuthModal } = useAuthModal();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn() as any;
  const { signUp } = useSignUp() as any;
  const clerk = useClerk();
  const { setActive } = clerk;
  const { setBackendUserId } = useTrip();

  // Mode states: 'sign-in' | 'sign-up' | 'verify'
  const [modalMode, setModalMode] = useState<'sign-in' | 'sign-up' | 'verify'>('sign-in');

  // Input states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync mode with context
  useEffect(() => {
    if (isOpen) {
      setModalMode(mode);
      setErrorMessage(null);
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setFirstName("");
      setLastName("");
      setVerificationCode("");
    }
  }, [isOpen, mode]);

  // Recover an active Clerk session that already exists in another tab or cookie
  // without forcing the user to reload or lose their in-progress cart/form state.
  const recoverExistingSession = async (allowReloadFallback = false): Promise<boolean> => {
    try {
      const clerkAny = clerk as any;
      let sessions: any[] = clerkAny?.client?.sessions || [];
      let active =
        sessions.find((s) => s?.status === "active") ||
        sessions[0] ||
        clerkAny?.session;

      if (!active && typeof clerkAny?.client?.fetch === "function") {
        const refreshed = await clerkAny.client.fetch();
        sessions = refreshed?.sessions || clerkAny?.client?.sessions || [];
        active = sessions.find((s) => s?.status === "active") || sessions[0];
      }

      if (active?.id && typeof setActive === "function") {
        await setActive({ session: active.id });
        closeAuthModal();
        return true;
      }

      if (clerkAny?.session || clerkAny?.user) {
        closeAuthModal();
        return true;
      }
    } catch {
      // Fall through to reload fallback below if requested
    }

    if (allowReloadFallback && typeof window !== "undefined") {
      // Cart and checkout details are persisted in localStorage/sessionStorage.
      window.location.reload();
      return true;
    }
    return false;
  };

  // If user is already signed in (including an active session from another tab), auto-activate & close modal
  useEffect(() => {
    if (!isOpen) return;
    const clerkAny = clerk as any;
    const hasSession = Boolean(
      isSignedIn ||
        clerkAny?.session ||
        clerkAny?.user ||
        clerkAny?.client?.sessions?.some((s: any) => s?.status === "active")
    );
    if (hasSession) {
      void recoverExistingSession(false);
    }
  }, [isSignedIn, isOpen, clerk]);

  if (!isOpen) return null;

  const handleGoogleAuth = async () => {
    if (!isAuthLoaded || (modalMode === 'sign-in' ? !signIn : !signUp)) {
      setErrorMessage("Authentication is loading. Please try again in a moment.");
      return;
    }

    setIsGoogleLoading(true);
    setErrorMessage(null);

    try {
      const currentPath = typeof window !== "undefined"
        ? (window.location.pathname + window.location.search) || "/"
        : "/";

      if (modalMode === 'sign-in') {
        const { error } = await signIn.sso({
          strategy: "oauth_google",
          redirectCallbackUrl: `${window.location.origin}/sso-callback`,
          redirectUrl: currentPath,
        });
        if (error) {
          if (isAlreadySignedInError(error)) {
            await recoverExistingSession(true);
            return;
          }
          setErrorMessage(getClerkErrorText(error) || "Google sign-in failed.");
          setIsGoogleLoading(false);
        }
      } else {
        const result = await signUp.sso({
          strategy: "oauth_google",
          redirectCallbackUrl: `${window.location.origin}/sso-callback`,
          redirectUrl: currentPath,
        });
        if (result.error) {
          if (isAlreadySignedInError(result.error)) {
            await recoverExistingSession(true);
            return;
          }
          setErrorMessage(getClerkErrorText(result.error) || "Google sign-up failed.");
          setIsGoogleLoading(false);
        }
      }
    } catch (error: unknown) {
      if (isAlreadySignedInError(error)) {
        await recoverExistingSession(true);
        return;
      }
      setErrorMessage(getClerkErrorText(error) || "Unable to proceed with Google right now.");
      setIsGoogleLoading(false);
    }
  };

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!signIn) return;

    setIsSubmitting(true);
    try {
      const result = await signIn.password({
        emailAddress: email,
        password,
      });

      const returnedError = (result as any)?.error;
      if (returnedError) {
        if (isAlreadySignedInError(returnedError)) {
          await recoverExistingSession(true);
          return;
        }
        const errCode = getFirstClerkErrorCode(returnedError);
        if (errCode === "form_identifier_not_found") {
          setErrorMessage("No account was found for this email address.");
        } else if (errCode === "form_password_incorrect") {
          setErrorMessage("The password you entered is incorrect.");
        } else {
          setErrorMessage(getClerkErrorText(returnedError) || "Failed to sign in. Check your details.");
        }
        return;
      }

      if (signIn.status === "complete" || (result as any)?.status === "complete") {
        await finalizeClientSignIn({
          fallbackTo: "/",
          routerReplace: () => { },
          signIn,
        });

        // Let AuthSync hook do the user-sync behind the scenes
        closeAuthModal();
      } else {
        setErrorMessage("Additional verification is required.");
      }
    } catch (error: unknown) {
      if (isAlreadySignedInError(error)) {
        await recoverExistingSession(true);
        return;
      }
      const clerkErrorCode = getFirstClerkErrorCode(error);
      if (clerkErrorCode === "form_identifier_not_found") {
        setErrorMessage("No account was found for this email address.");
      } else if (clerkErrorCode === "form_password_incorrect") {
        setErrorMessage("The password you entered is incorrect.");
      } else {
        setErrorMessage(getClerkErrorText(error) || "Failed to sign in. Check your details.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!signUp) return;

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const candidateUser = buildUsernameCandidate(email, firstName, lastName);
      const createResult = await (signUp as any).password({
        emailAddress: email,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        password,
        username: candidateUser,
      });

      const returnedError = (createResult as any)?.error;
      if (returnedError) {
        if (isAlreadySignedInError(returnedError)) {
          await recoverExistingSession(true);
          return;
        }
        const nextCode = getFirstClerkErrorCode(returnedError);
        if (nextCode === "form_identifier_exists") {
          setErrorMessage("An account with this email already exists.");
        } else {
          setErrorMessage(getClerkErrorText(returnedError) || "Failed to create account. Check your details.");
        }
        return;
      }

      const sendResult = await signUp.verifications.sendEmailCode();
      if ((sendResult as any)?.error) {
        setErrorMessage(getClerkErrorText((sendResult as any).error) || "Could not send verification email.");
        return;
      }
      setModalMode('verify');
    } catch (error: unknown) {
      if (isAlreadySignedInError(error)) {
        await recoverExistingSession(true);
        return;
      }
      const clerkErrorCode = getFirstClerkErrorCode(error);
      if (clerkErrorCode === "form_identifier_exists") {
        setErrorMessage("An account with this email already exists.");
      } else {
        setErrorMessage(getClerkErrorText(error) || "Failed to create account. Check your details.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerificationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!signUp) return;

    setIsSubmitting(true);
    try {
      let result = await (signUp.verifications as any).attemptEmailAddress?.({
        code: verificationCode,
      }) || await (signUp as any).attemptEmailAddressVerification({
        code: verificationCode,
      });

      if ((result as any)?.error) {
        if (isAlreadySignedInError((result as any).error)) {
          await recoverExistingSession(true);
          return;
        }
        setErrorMessage(getClerkErrorText((result as any).error) || "Invalid verification code.");
        return;
      }

      if (
        signUp.status !== "complete" &&
        (result as any)?.status !== "complete" &&
        (signUp as any).missingFields?.includes("username")
      ) {
        const candidateUser = buildUsernameCandidate(email, firstName, lastName);
        result = await (signUp as any).update({ username: candidateUser });
      }

      if (signUp.status === "complete" || (result as any)?.status === "complete") {
        await finalizeClientSignUp({
          fallbackTo: "/",
          routerReplace: () => { },
          signUp,
        });

        closeAuthModal();
      } else {
        setErrorMessage("Verification succeeded, but session is incomplete.");
      }
    } catch (error: unknown) {
      if (isAlreadySignedInError(error)) {
        await recoverExistingSession(true);
        return;
      }
      setErrorMessage(getClerkErrorText(error) || "Invalid verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-primary/60 backdrop-blur-sm transition-all duration-300">
      {/* Modal Card wrapper */}
      <div className="relative flex w-full max-w-4xl min-h-[580px] bg-white rounded-[var(--radius-card)] overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">

        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 z-20 flex items-center justify-center w-8 h-8 rounded-full bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Form Panel */}
        <div className="flex flex-col w-full lg:w-1/2 p-8 md:p-10 justify-between">

          {/* Logo / Branding */}
          <div className="mb-4">
            <span className="text-[10px] font-black tracking-widest text-[#051f36] uppercase">Travel Ready Tours</span>
            <p className="text-[10px] text-muted-foreground">Continue your journey without leaving this page.</p>
          </div>

          {/* Form Content */}
          <div className="flex-1 flex flex-col justify-center my-4">

            {/* Modal Pill Switcher */}
            {modalMode !== 'verify' && (
              <div className="flex items-center gap-1 p-1 bg-background rounded-full w-fit mb-6">
                <button
                  type="button"
                  onClick={() => { setModalMode('sign-in'); setErrorMessage(null); }}
                  className={`px-4 py-1.5 text-xs font-bold rounded-full transition-all ${modalMode === 'sign-in'
                    ? "bg-white text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-primary"
                    }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => { setModalMode('sign-up'); setErrorMessage(null); }}
                  className={`px-4 py-1.5 text-xs font-bold rounded-full transition-all ${modalMode === 'sign-up'
                    ? "bg-white text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-primary"
                    }`}
                >
                  Sign up
                </button>
              </div>
            )}

            {/* Error Message Alert */}
            <FormAlert message={errorMessage} className="mb-4" />

            {modalMode === 'sign-in' && (
              <div>
                <h2 className="text-2xl font-black text-foreground tracking-tight mb-1">Welcome back</h2>
                <p className="text-xs text-muted-foreground mb-6">
                  Sign in only when you need to continue with booking, checkout, or saved trip activity.
                </p>

                {/* Google SSO */}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleGoogleAuth}
                  disabled={isGoogleLoading || isSubmitting}
                  className="w-full h-11 gap-2 text-xs mb-4"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative flex items-center justify-center my-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border"></div></div>
                  <span className="relative bg-white px-3 text-[10px] text-muted-foreground uppercase font-black tracking-widest">or</span>
                </div>

                {/* Local Sign In form */}
                <form onSubmit={handleSignInSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Email address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 font-black text-xs uppercase tracking-widest mt-2"
                  >
                    {isSubmitting ? "Signing in..." : "Sign In"}
                  </Button>
                </form>

                <p className="mt-4 text-center text-xs text-muted-foreground font-semibold">
                  New to Travel Ready Tours?{" "}
                  <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setModalMode('sign-up')}>
                    Create an account
                  </Button>
                </p>
              </div>
            )}

            {modalMode === 'sign-up' && (
              <div>
                <h2 className="text-2xl font-black text-foreground tracking-tight mb-1">Create your account</h2>
                <p className="text-xs text-muted-foreground mb-6">
                  Save bookings, return to checkout faster, and keep your Sri Lanka plans in one place.
                </p>

                {/* Google SSO */}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleGoogleAuth}
                  disabled={isGoogleLoading || isSubmitting}
                  className="w-full h-11 gap-2 text-xs mb-4"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative flex items-center justify-center my-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border"></div></div>
                  <span className="relative bg-white px-3 text-[10px] text-muted-foreground uppercase font-black tracking-widest">or</span>
                </div>

                {/* Local Sign Up form */}
                <form onSubmit={handleSignUpSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">First name</label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="First name"
                        className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Last name</label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Last name"
                        className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Email address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Password</label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Confirm password</label>
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-foreground focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 font-black text-xs uppercase tracking-widest mt-2"
                  >
                    {isSubmitting ? "Creating account..." : "Create account"}
                  </Button>
                </form>

                <p className="mt-4 text-center text-xs text-muted-foreground font-semibold">
                  Already have an account?{" "}
                  <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setModalMode('sign-in')}>
                    Sign in instead
                  </Button>
                </p>
              </div>
            )}

            {modalMode === 'verify' && (
              <div>
                <h2 className="text-2xl font-black text-foreground tracking-tight mb-1">Verify your email</h2>
                <p className="text-xs text-muted-foreground mb-6">
                  We've sent a 6-digit verification code to <span className="font-bold text-primary">{email}</span>.
                </p>

                <form onSubmit={handleVerificationSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Verification code</label>
                    <input
                      type="text"
                      required
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      placeholder="e.g. 123456"
                      className="w-full h-11 bg-muted/50 border border-border focus:border-[#051f36]/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-center text-foreground tracking-[0.5em] focus:outline-none transition-all"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 font-black text-xs uppercase tracking-widest mt-2"
                  >
                    {isSubmitting ? "Verifying..." : "Verify email"}
                  </Button>
                </form>

                <Button
                  variant="link"
                  className="mt-4 h-auto p-0 text-xs block mx-auto"
                  onClick={() => setModalMode('sign-up')}
                >
                  Back to Sign Up
                </Button>
              </div>
            )}

          </div>

          {/* Footer note */}
          <div className="text-[10px] text-muted-foreground/70 text-center font-medium">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </div>
        </div>

        {/* Right Info Panel (Split Pane - Green) */}
        <div className="hidden lg:flex flex-col w-1/2 p-12 text-white justify-between relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0a2e26 0%, #031510 100%)" }}>

          {/* Subtle Background Art */}
          <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-[color:var(--gold)]/10 blur-3xl" />
          <div className="absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

          {/* Tag */}
          <div className="relative z-10">
            <span className="px-3 py-1 bg-white/10 rounded-full text-[9px] uppercase font-black tracking-widest text-[color:var(--gold-light)] border border-white/5">
              Explore with confidence
            </span>
          </div>

          {/* Primary Text */}
          <div className="relative z-10 my-auto">
            <h2 className="text-3xl font-black leading-tight tracking-tight mb-4 text-white">
              Keep planning while your account catches up.
            </h2>
            <p className="text-sm text-[color:var(--cream)]/80 font-medium leading-relaxed">
              The modal keeps the flow lightweight for checkout, bookings, and saved trips, without forcing a full page detour.
            </p>
          </div>

          {/* Secondary Details */}
          <div className="relative z-10 space-y-4">
            <div className="flex items-start gap-3 bg-white/5 rounded-2xl p-4 border border-white/5 backdrop-blur-sm">
              <Shield className="w-5 h-5 shrink-0 text-[color:var(--gold-light)] mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-[color:var(--gold)] uppercase tracking-wider mb-0.5">Secure and low-friction</h4>
                <p className="text-[11px] text-[color:var(--cream)]/70 font-medium">
                  Sign in only when an action needs your identity, then continue exactly where you left off.
                </p>
              </div>
            </div>

            <div>
              <span className="text-[9px] uppercase font-black text-[color:var(--gold-light)] tracking-widest block mb-2">Built for action moments</span>
              <div className="space-y-2 text-xs font-medium text-[color:var(--cream)]/70">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span>Checkout and payment confirmation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-center justify-between pb-1">
                  <span>Bookings, saved trips, and profile actions</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
