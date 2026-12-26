import { idParamSchema } from '@/lib/validation';
import { loadCoachDetail, type CoachDetailData } from '@/lib/data-loaders';
import CoachDetailClient from './CoachDetailClient';

export default async function CoachPage({
  params,
}: {
  params: Promise<{ coachId: string }>;
}) {
  const { coachId } = await params;
  const parsedId = idParamSchema.safeParse(coachId);

  if (!parsedId.success) {
    return (
      <CoachDetailClient
        coachId={coachId}
        initialCoach={null}
        initialLoaded={true}
      />
    );
  }

  let initialCoach: CoachDetailData | null = null;
  let initialLoaded = false;

  if (process.env.MONGODB_URL) {
    try {
      initialCoach = await loadCoachDetail(parsedId.data);
      initialLoaded = true;
    } catch (err) {
      console.error('SSR coach load failed, falling back to client:', err);
    }
  }

  return (
    <CoachDetailClient
      coachId={parsedId.data}
      initialCoach={initialCoach}
      initialLoaded={initialLoaded}
    />
  );
}