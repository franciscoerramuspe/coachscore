import type { MetadataRoute } from 'next';
import { getAllCoaches, getAllSchools } from '@/lib/catalog-cache';
import { SITE_URL } from '@/lib/seo';

export const revalidate = 3600; // Refresh dynamic sitemap every hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${SITE_URL}/schools`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/pages/contact`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];

  if (!process.env.MONGODB_URL) {
    return staticEntries;
  }

  try {
    const [schools, coaches] = await Promise.all([
      getAllSchools(),
      getAllCoaches(),
    ]);

    const coachEntries: MetadataRoute.Sitemap = coaches.map((coach) => ({
      url: `${SITE_URL}/pages/coach/${encodeURIComponent(coach.coachId)}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    }));

    const schoolEntries: MetadataRoute.Sitemap = schools.map((school) => ({
      url: `${SITE_URL}/pages/school/${encodeURIComponent(school.schoolId)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

    return [...staticEntries, ...coachEntries, ...schoolEntries];
  } catch (err) {
    console.error('Failed to generate dynamic sitemap entries:', err);
    return staticEntries;
  }
}
