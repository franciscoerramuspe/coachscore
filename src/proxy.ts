import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isProtectedRoute = createRouteMatcher([
  '/pages/search(.*)',
  '/pages/rate(.*)',
  '/pages/my-reviews(.*)',
  '/pages/add-coach(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    '/pages/search/:path*',
    '/pages/rate/:path*',
    '/pages/my-reviews/:path*',
    '/pages/add-coach/:path*',
    '/sign-in/:path*',
    '/sign-up/:path*',
    '/api/coaches',
    '/api/coaches/:coachId((?!all$|search$)[^/]+)',
    '/api/reviews/:path*',
    '/api/sports',
  ],
};
