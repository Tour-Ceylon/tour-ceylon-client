type RouterReplace = (to: string) => Promise<unknown> | unknown;

type SessionTask = {
  key?: string;
};

type SessionLike = {
  currentTask?: SessionTask | null;
};

type DecorateUrl = (to: string) => string;

type SetActiveParams = {
  session: string;
  navigate?: (params: { session?: SessionLike | null; decorateUrl: DecorateUrl }) => Promise<void> | void;
};

type ClerkLike = {
  setActive: (params: SetActiveParams) => Promise<void>;
};

type FinalizeSignUpLike = {
  status?: string | null;
  createdSessionId?: string | null;
  finalize: (params: {
    navigate?: (params: { session?: SessionLike | null; decorateUrl: DecorateUrl }) => Promise<void> | void;
  }) => Promise<{ error: { code?: string; message?: string } | null }>;
};

type FinalizeSignInLike = {
  status?: string | null;
  createdSessionId?: string | null;
  finalize: (params: {
    navigate?: (params: { session?: SessionLike | null; decorateUrl: DecorateUrl }) => Promise<void> | void;
  }) => Promise<{ error: { code?: string; message?: string } | null }>;
};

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

function getLocalDestination(destination: string): string | null {
  if (!/^https?:\/\//i.test(destination)) {
    return destination;
  }

  if (typeof window === "undefined") {
    return null;
  }

  const parsedDestination = new URL(destination);
  if (parsedDestination.origin !== window.location.origin) {
    return null;
  }

  return `${parsedDestination.pathname}${parsedDestination.search}${parsedDestination.hash}`;
}

export function isChooseOrganizationDestination(destination: string | null | undefined): boolean {
  if (!destination) {
    return false;
  }

  const localDestination = getLocalDestination(destination) ?? destination;
  return (
    localDestination.includes("/tasks/choose-organization") ||
    localDestination.includes("#/tasks/choose-organization")
  );
}

export async function navigateToDestination(
  destination: string | null | undefined,
  fallbackTo: string,
  routerReplace: RouterReplace,
): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  if (!destination || isChooseOrganizationDestination(destination)) {
    await routerReplace(safeFallback);
    return;
  }

  const localDestination = getLocalDestination(destination);
  if (localDestination) {
    await routerReplace(localDestination);
    return;
  }

  if (/^https?:\/\//i.test(destination) && typeof window !== "undefined") {
    window.location.replace(destination);
    return;
  }

  await routerReplace(destination);
}

export async function activateClientSignUpSession({
  clerk,
  fallbackTo,
  routerReplace,
  sessionId,
  taskBasePath,
}: {
  clerk: ClerkLike;
  fallbackTo: string;
  routerReplace: RouterReplace;
  sessionId: string;
  taskBasePath: string;
}): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  await clerk.setActive({
    session: sessionId,
    navigate: async ({ session, decorateUrl }) => {
      const taskKey = session?.currentTask?.key;

      if (taskKey === "choose-organization") {
        await routerReplace(safeFallback);
        return;
      }

      if (taskKey) {
        await navigateToDestination(decorateUrl(`${taskBasePath}#/tasks/${taskKey}`), safeFallback, routerReplace);
        return;
      }

      await navigateToDestination(decorateUrl(safeFallback), safeFallback, routerReplace);
    },
  });
}

export async function finalizeClientSignUp({
  fallbackTo,
  routerReplace,
  signUp,
  taskBasePath,
}: {
  fallbackTo: string;
  routerReplace: RouterReplace;
  signUp: FinalizeSignUpLike;
  taskBasePath: string;
}): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  if (signUp.status !== "complete" || !signUp.createdSessionId) {
    throw new Error("Sign-up is not complete yet.");
  }

  const result = await signUp.finalize({
    navigate: async ({ session, decorateUrl }) => {
      const taskKey = session?.currentTask?.key;

      if (taskKey === "choose-organization") {
        await routerReplace(safeFallback);
        return;
      }

      if (taskKey) {
        await navigateToDestination(decorateUrl(`${taskBasePath}#/tasks/${taskKey}`), safeFallback, routerReplace);
        return;
      }

      await navigateToDestination(decorateUrl(safeFallback), safeFallback, routerReplace);
    },
  });

  if (result.error) {
    throw result.error;
  }
}

export async function finalizeClientSignIn({
  fallbackTo,
  routerReplace,
  signIn,
  taskBasePath,
}: {
  fallbackTo: string;
  routerReplace: RouterReplace;
  signIn: FinalizeSignInLike;
  taskBasePath: string;
}): Promise<void> {
  const safeFallback = getSafeRedirectTarget(fallbackTo);

  if (signIn.status !== "complete" || !signIn.createdSessionId) {
    throw new Error("Sign-in is not complete yet.");
  }

  const result = await signIn.finalize({
    navigate: async ({ session, decorateUrl }) => {
      const taskKey = session?.currentTask?.key;

      if (taskKey === "choose-organization") {
        await routerReplace(safeFallback);
        return;
      }

      if (taskKey) {
        await navigateToDestination(decorateUrl(`${taskBasePath}#/tasks/${taskKey}`), safeFallback, routerReplace);
        return;
      }

      await navigateToDestination(decorateUrl(safeFallback), safeFallback, routerReplace);
    },
  });

  if (result.error) {
    throw result.error;
  }
}