import { useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/nextjs';

interface BackendUser {
  id: string;
  clerk_id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  country: string | null;
}

interface UseAuthSyncResult {
  backendUser: BackendUser | null;
  isLoading: boolean;
  error: string | null;
  syncUser: () => Promise<void>;
}

/**
 * Custom hook to sync authenticated Clerk user with backend database
 * 
 * This hook automatically:
 * 1. Detects when user is authenticated via Clerk
 * 2. Gets the Clerk JWT token
 * 3. Calls backend /api/v1/auth/me endpoint
 * 4. Creates user in database if doesn't exist
 * 5. Returns user profile from backend
 */
export function useAuthSync(): UseAuthSyncResult {
  const { isSignedIn, getToken } = useAuth();
  const { user: clerkUser, isLoaded } = useUser();
  
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncUser = async () => {
    if (!isSignedIn || !clerkUser) {
      console.log('🔄 DEBUG: User not signed in or Clerk user not loaded');
      setBackendUser(null);
      return;
    }

    console.log('🚀 DEBUG: Starting user sync with backend...');
    setIsLoading(true);
    setError(null);

    try {
      // Get Clerk JWT token
      console.log('🎫 DEBUG: Getting Clerk JWT token...');
      const token = await getToken();
      
      if (!token) {
        throw new Error('Failed to get authentication token');
      }

      console.log('🌐 DEBUG: Calling backend /api/v1/auth/me endpoint...');
      
      // Call backend API to create/get user
      const response = await fetch('http://localhost:8000/api/v1/auth/me', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log(`📡 DEBUG: Backend response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ DEBUG: Backend API error:', errorText);
        throw new Error(`Backend API error: ${response.status} - ${errorText}`);
      }

      const userData = await response.json();
      console.log('✅ DEBUG: Successfully synced user with backend:', userData);
      
      setBackendUser(userData);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('💥 DEBUG: Error syncing user with backend:', errorMessage);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-sync when user authentication state changes
  useEffect(() => {
    console.log('🔄 DEBUG: Auth state changed - isLoaded:', isLoaded, 'isSignedIn:', isSignedIn);
    
    if (!isLoaded) {
      console.log('⏳ DEBUG: Clerk still loading...');
      return;
    }

    if (isSignedIn && clerkUser) {
      console.log('👤 DEBUG: User signed in, triggering sync...');
      syncUser();
    } else {
      console.log('👋 DEBUG: User signed out, clearing backend user');
      setBackendUser(null);
      setError(null);
    }
  }, [isLoaded, isSignedIn, clerkUser?.id]);

  return {
    backendUser,
    isLoading,
    error,
    syncUser,
  };
}