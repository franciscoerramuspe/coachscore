import { ImageResponse } from 'next/og';
import { idParamSchema } from '@/lib/validation';
import { loadSchoolDirectory } from '@/lib/data-loaders';

export const alt = 'Coach Score — College Athletics Coaches & Reviews';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function SchoolOpenGraphImage({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;
  const parsed = idParamSchema.safeParse(schoolId);

  let schoolName = 'College Athletics Directory';
  let subtitle = 'Anonymous student-athlete reviews of college coaches';

  if (parsed.success && process.env.MONGODB_URL) {
    try {
      const directory = await loadSchoolDirectory(parsed.data);
      if (directory?.school) {
        schoolName = directory.school.name;
        const count = directory.coaches.length;
        const sportsCount = new Set(
          directory.coaches.map((c) => c.sportName)
        ).size;
        if (count > 0) {
          subtitle = `${count} ${count === 1 ? 'coach' : 'coaches'} across ${sportsCount} ${sportsCount === 1 ? 'sport' : 'sports'} · Read anonymous ratings & reviews`;
        } else {
          subtitle =
            'Browse coaches or add your coach anonymously on Coach Score';
        }
      }
    } catch {
      // Fallback to default copy
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background:
            'linear-gradient(135deg, #090e26 0%, #101b46 55%, #192964 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontSize: '28px',
              fontWeight: 800,
              color: '#facc15',
            }}
          >
            Coach Score
          </span>
          <span
            style={{
              fontSize: '21px',
              color: 'rgba(191, 219, 254, 0.85)',
            }}
          >
            coach-score.com
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
            maxWidth: '1000px',
          }}
        >
          <div
            style={{
              fontSize: schoolName.length > 34 ? '52px' : '66px',
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.02em',
              color: '#facc15',
            }}
          >
            {schoolName}
          </div>
          <div
            style={{
              fontSize: '32px',
              fontWeight: 600,
              color: '#f8fafc',
            }}
          >
            College Coaches &amp; Anonymous Reviews
          </div>
          <div
            style={{
              fontSize: '24px',
              color: 'rgba(219, 234, 254, 0.85)',
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255, 255, 255, 0.14)',
            paddingTop: '22px',
            fontSize: '21px',
            color: 'rgba(191, 219, 254, 0.85)',
          }}
        >
          <span>Sport Knowledge · Management · Team Culture</span>
          <span style={{ color: '#fde047', fontWeight: 700 }}>
            100% Anonymous
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
