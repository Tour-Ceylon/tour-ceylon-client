"use client";

import React, { createContext, useContext, useState, ReactNode } from 'react';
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
  const [state, setState] = useState<AuthModalState>({
    isOpen: false,
    mode: 'sign-in'
  });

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
