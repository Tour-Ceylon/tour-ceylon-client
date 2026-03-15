"use client";

import { useAuthSync } from '@/hooks/useAuthSync';

/**
 * Auth synchronization component
 * 
 * This component uses the useAuthSync hook to automatically sync
 * authenticated users with the backend database. It should be included
 * in the root layout to ensure it runs on every page.
 */
export function AuthSync() {
  const { backendUser, isLoading, error } = useAuthSync();

  // This component doesn't render anything visible
  // It just runs the sync logic in the background
  
  // Optional: Log sync status for debugging
  if (error) {
    console.error('🚨 AuthSync Error:', error);
  }
  
  if (isLoading) {
    console.log('🔄 AuthSync: Syncing user with backend...');
  }
  
  if (backendUser) {
    console.log('✅ AuthSync: User synced successfully:', backendUser.email);
  }

  return null; // This component renders nothing
}