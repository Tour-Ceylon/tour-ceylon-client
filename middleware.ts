import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  '/',
  '/browse(.*)',
  '/packages(.*)',
  '/detail(.*)',
  '/stays(.*)',
  '/safari(.*)',
  '/experiences(.*)',
  '/transport(.*)',
  '/cart(.*)',
  '/sso-callback(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/about(.*)',
  '/contact(.*)',
  '/payment(.*)',
  '/pay(.*)',
  // FLOW-5 policy: guests can book, so these pages are public. Transfers are the exception:
  // sending a transfer booking needs sign-in, which /booking/transport asks for on submit.
  // At page level only /account and /saved need a signed-in user.
  '/booking(.*)',
  '/checkout(.*)',
  '/confirmation(.*)',
  '/requests(.*)',
  '/quote(.*)',
  '/api/webhooks(.*)',
  '/api/health(.*)',
  '/api/v1/(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  // Allow public routes without authentication
  if (isPublicRoute(req)) {
    return;
  }
  
  // Protect all other routes
  const { userId } = await auth();
  if (!userId) {
    // Redirect to sign-in if not authenticated
    const url = new URL('/sign-in', req.url);
    url.searchParams.set('redirect_url', req.url);
    return Response.redirect(url);
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
