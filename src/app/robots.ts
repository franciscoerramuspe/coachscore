import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/schools',
          '/pages/school/',
          '/pages/coach/',
          '/pages/contact',
        ],
        disallow: [
          '/api/',
          '/sign-in',
          '/sign-up',
          '/pages/search',
          '/pages/rate',
          '/pages/add-coach',
          '/pages/my-reviews',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
