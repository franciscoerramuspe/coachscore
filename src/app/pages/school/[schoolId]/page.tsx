import { idParamSchema } from '@/lib/validation';
import {
  loadSchoolDirectory,
  type DirectoryCoach,
} from '@/lib/data-loaders';
import type { CachedSchool } from '@/lib/catalog-cache';
import SchoolDirectoryClient from './SchoolDirectoryClient';

export default async function SchoolPage({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;
  const parsedId = idParamSchema.safeParse(schoolId);

  if (!parsedId.success) {
    return (
      <SchoolDirectoryClient
        schoolId={schoolId}
        initialSchool={null}
        initialCoaches={[]}
        initialLoaded={true}
      />
    );
  }

  let initialSchool: CachedSchool | null = null;
  let initialCoaches: DirectoryCoach[] = [];
  let initialLoaded = false;

  if (process.env.MONGODB_URL) {
    try {
      const directory = await loadSchoolDirectory(parsedId.data);
      initialSchool = directory?.school ?? null;
      initialCoaches = directory?.coaches ?? [];
      initialLoaded = true;
    } catch (err) {
      console.error('SSR school directory load failed, falling back to client:', err);
    }
  }

  return (
    <SchoolDirectoryClient
      schoolId={parsedId.data}
      initialSchool={initialSchool}
      initialCoaches={initialCoaches}
      initialLoaded={initialLoaded}
    />
  );
}