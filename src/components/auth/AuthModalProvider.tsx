"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth, useClerk } from '@clerk/nextjs';
import { AuthModal } from './AuthModal';

interface AuthModalState {
  isOpen: boolean;
  mode: 'sign-in' | 'sign-up';
}

interface AuthModalContextType {
  isOpen: boolean;
  mode: 'sign-in' | 'sign-up';
  openAuthModal: (config?: { mode?: 'sign-in' | 'sign-up' }) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const [state, setState] = useState<AuthModalState>({
    isOpen: false,
    mode: 'sign-in'
  });

  // Automatically adopt an active Clerk session created in another browser tab
  // (or on the companion portal) when the user returns to this tab, so the navbar
  // never shows stale "Sign in / Sign up" buttons while Clerk already has a session.
  useEffect(() => {
    if (!isLoaded || isSignedIn) return;

    const syncSessionFromClient = async () => {
      try {
        const clerkAny = clerk as any;
        let sessions: any[] = clerkAny?.client?.sessions || [];
        let active = sessions.find((s) => s?.status === 'active');

        if (!active && typeof clerkAny?.client?.fetch === 'function') {
          const refreshed = await clerkAny.client.fetch();
          sessions = refreshed?.sessions || clerkAny?.client?.sessions || [];
          active = sessions.find((s) => s?.status === 'active');
        }

        if (active?.id && typeof clerkAny?.setActive === 'function') {
          await clerkAny.setActive({ session: active.id });
        }
      } catch {
        // Ignore transient network errors while tab is refocusing
      }
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void syncSessionFromClient();
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [isLoaded, isSignedIn, clerk]);

  const openAuthModal = (config?: { mode?: 'sign-in' | 'sign-up' }) => {
    setState({
      isOpen: true,
      mode: config?.mode || 'sign-in'
    });
  };

  const closeAuthModal = () => {
    setState(prev => ({
      ...prev,
      isOpen: false
    }));
  };

  return (
    <AuthModalContext.Provider 
      value={{
        isOpen: state.isOpen,
        mode: state.mode,
        openAuthModal,
        closeAuthModal
      }}
    >
      {children}
      {state.isOpen && <AuthModal />}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (context === undefined) {
    throw new Error('useAuthModal must be used within an AuthModalProvider');
  }
  return context;
}

// Optional dispatch helper
export function dispatchOpenAuthModal(_config?: { mode?: 'sign-in' | 'sign-up' }) {
  // Use the useAuthModal hook within React components
}
