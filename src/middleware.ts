import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Define protected routes that require authentication
const isProtectedRoute = createRouteMatcher([
  "/account(.*)",
  "/bookings(.*)",
  "/wishlist(.*)",
]);

export default clerkMiddleware((auth, req) => {
  // For now, we will not protect any routes by default.
  // The application will be public, and authentication will be triggered
  // on specific actions (e.g., checkout).
  // if (isProtectedRoute(req)) {
  //   auth.protect();
  // }
});

export const config = {
  matcher: [
    // Match all routes except Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always match API routes
    "/(api|trpc)(.*)",
  ],
};
