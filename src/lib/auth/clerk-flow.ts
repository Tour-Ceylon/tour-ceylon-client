type RouterReplace = (to: string) => Promise<unknown> | unknown;

export function getSafeRedirectTarget(rawTarget: string | null | undefined): string {
  if (!rawTarget) {
    return "/";
  }

  const trimmed = rawTarget.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("://")) {
    return "/";
  }

  return trimmed;
}

export async function finalizeClientSignUp({
  fallbackTo,
  routerReplace,
  signUp,
}: {
  fallbackTo: string;
  routerReplace: RouterReplace;
  signUp: any;
}): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  if (signUp.status !== "complete") {
    throw new Error("Sign-up is not complete yet.");
  }

  await signUp.finalize();
  await routerReplace(safeFallback);
}

export async function finalizeClientSignIn({
  fallbackTo,
  routerReplace,
  signIn,
}: {
  fallbackTo: string;
  routerReplace: RouterReplace;
  signIn: any;
}): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  if (signIn.status !== "complete") {
    throw new Error("Sign-in is not complete yet.");
  }

  await signIn.finalize();
  await routerReplace(safeFallback);
}