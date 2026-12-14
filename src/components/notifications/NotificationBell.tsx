"use client";

import { useState, useEffect, useRef } from "react";
import { Bell, RotateCcw, Check } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { formatDistanceToNow } from "date-fns";

import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "@/lib/api/services";
import type { ClientNotification, ClientNotificationListResponse } from "@/lib/api/types";
import { BookingConfirmationPreviewModal } from "./BookingConfirmationPreviewModal";

interface NotificationBellProps {
  className?: string;
}

export function NotificationBell({ className = "" }: NotificationBellProps) {
  const { isSignedIn, isLoaded } = useUser();
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<ClientNotification | null>(null);
  const lastFetchedRef = useRef<number>(0);

  // Fetch notifications
  const fetchNotifications = async (force = false) => {
    if (!isSignedIn) return;
    const now = Date.now();
    if (!force && now - lastFetchedRef.current < 20000) return;
    lastFetchedRef.current = now;
    
    try {
      setIsLoading(true);
      setError(null);
      setIsAuthError(false);
      const response: ClientNotificationListResponse = await getMyNotifications(20, 0);
      setNotifications(response.items);
      setUnreadCount(response.unreadCount);
    } catch (err: any) {
      // The notifications API is only partly implemented on the backend: the
      // list route is a stub and /read + /read-all do not exist, so a 404 here
      // means "not deployed yet", not "something is broken for this user".
      // Degrade silently in that case - an empty bell with no error chrome -
      // and keep it to a console warning. This fetch runs on every page (the
      // bell lives in the header), so a visible failure would follow the user
      // around the whole site for a backend gap they can do nothing about.
      const status = err?.status;
      const message = String(err?.message ?? "");
      const endpointMissing =
        status === 404 || status === 405 || /not found/i.test(message);

      if (endpointMissing) {
        console.warn(
          "[notifications] endpoint unavailable (%s) - treating as empty:",
          status ?? "no status",
          message
        );
        setNotifications([]);
        setUnreadCount(0);
        setError(null);
        setIsAuthError(false);
        return;
      }

      const isTransientNetworkError =
        status === 502 ||
        status === 503 ||
        status === 504 ||
        err instanceof TypeError ||
        /timed out|failed to fetch|networkerror|load failed|aborted/i.test(message);
      if (isTransientNetworkError) {
        console.warn("[notifications] transient network/upstream issue — will retry on next poll:", message);
        setError("Notifications are temporarily unavailable. Please try again shortly.");
        setIsAuthError(false);
        return;
      }

      console.error("Failed to fetch notifications:", err);

      // Check if this is a Clerk token issue
      const isClerkTokenError =
        message.includes("unable to obtain Clerk token") ||
        message.includes("token provider is not configured") ||
        message.includes("session could not be verified") ||
        message.includes("Session expired") ||
        status === 401;

      if (isClerkTokenError) {
        console.warn("Unable to fetch Clerk token for notifications - user may need to sign in again");
        setError("Could not load travel updates. Please refresh or sign in again.");
        setIsAuthError(true);
      } else {
        setError("Could not load travel updates. Please try again.");
        setIsAuthError(false);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Poll for notifications every 45 seconds
  useEffect(() => {
    if (!isSignedIn || !isLoaded) return;

    // Initial fetch
    fetchNotifications();

    // Set up polling
    const interval = setInterval(fetchNotifications, 45000);

    return () => clearInterval(interval);
  }, [isSignedIn, isLoaded]);

  // Mark notification as read
  const handleNotificationClick = async (notification: ClientNotification) => {
    try {
      if (!notification.isRead) {
        await markNotificationRead(notification.id);
        // Update local state
        setNotifications(prev =>
          prev.map(n => n.id === notification.id ? { ...n, isRead: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }

      // Open confirmation preview for booking_confirmed notifications
      if (notification.type === "booking_confirmed") {
        setSelectedNotification(notification);
      }
      
      setIsOpen(false);
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all notifications as read:", err);
    }
  };

  // Don't render for non-signed-in users
  if (!isLoaded || !isSignedIn) {
    return null;
  }

  return (
    <>
      <div className="relative">
        <button
          onClick={() => {
            const wasOpen = isOpen;
            setIsOpen(!isOpen);
            // Retry fetching notifications when opening dropdown
            if (!wasOpen && isSignedIn && (error || notifications.length === 0)) {
              fetchNotifications();
            }
          }}
          className={`nav-util-btn relative hidden sm:flex ${className}`}
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="hidden lg:inline">Notifications</span>
          {unreadCount > 0 && !isAuthError && (
            <span className="nav-badge">{unreadCount}</span>
          )}
        </button>

        {/* Notification Dropdown */}
        {isOpen && (
          <div className="absolute right-0 mt-2 w-80 bg-white border border-border rounded-[var(--radius-card)] shadow-lg z-50">
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Travel Updates</h3>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    Mark all read
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {isLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-muted rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="p-4 text-center">
                  <p className="text-sm text-muted-foreground mb-3">{error}</p>
                  <button
                    onClick={() => fetchNotifications(true)}
                    className="text-xs text-primary hover:underline flex items-center gap-1 mx-auto"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center">
                  <Bell className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No travel updates yet</p>
                </div>
              ) : (
                <div className="py-2">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className="w-full px-4 py-3 text-left hover:bg-muted/50 transition-colors border-l-2 border-transparent hover:border-primary"
                    >
                      <div className="flex items-start gap-3">
                        {!notification.isRead && (
                          <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {notification.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {notification.message}
                          </p>
                          {notification.reference && (
                            <p className="text-xs text-primary mt-1 font-mono">
                              {notification.reference}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Confirmation Preview Modal */}
      <BookingConfirmationPreviewModal
        notification={selectedNotification}
        isOpen={!!selectedNotification}
        onClose={() => setSelectedNotification(null)}
      />
    </>
  );
}