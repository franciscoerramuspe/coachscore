import { ImageResponse } from 'next/og';
import { idParamSchema } from '@/lib/validation';
import { loadCoachDetail } from '@/lib/data-loaders';

export const alt = 'Coach Score — College Coach Scorecard';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function CoachOpenGraphImage({
  params,
}: {
  params: Promise<{ coachId: string }>;
}) {
  const { coachId } = await params;
  const parsed = idParamSchema.safeParse(coachId);

  let coachName = 'College Coach Scorecard';
  let schoolAndSport = 'Anonymous Student-Athlete Reviews';
  let avgText = '—';
  let reviewLabel = 'No reviews yet';

  if (parsed.success && process.env.MONGODB_URL) {
    try {
      const coach = await loadCoachDetail(parsed.data);
      if (coach) {
        coachName = `${coach.coachFirstName.trim()} ${coach.coachLastName.trim()}`;
        schoolAndSport = `${coach.schoolName} · ${coach.sportName}`;
        const count = coach.ratings.length;
        if (count > 0) {
          const avg =
            coach.ratings.reduce((sum, r) => sum + r.overallRating, 0) / count;
          avgText = avg.toFixed(1);
          reviewLabel = `${count} ${count === 1 ? 'anonymous review' : 'anonymous reviews'}`;
        } else {
          reviewLabel = 'Be the first to rate anonymously';
        }
      }
    } catch {
      // Fallback to branded default text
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
          padding: '60px 68px',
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
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '40px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
              maxWidth: '720px',
            }}
          >
            <div
              style={{
                fontSize: coachName.length > 22 ? '56px' : '68px',
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: '-0.02em',
                color: '#facc15',
              }}
            >
              {coachName}
            </div>
            <div
              style={{
                fontSize: '30px',
                fontWeight: 500,
                lineHeight: 1.3,
                color: '#e2e8f0',
              }}
            >
              {schoolAndSport}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '260px',
              padding: '32px 36px',
              borderRadius: '24px',
              border: '1px solid rgba(250, 204, 21, 0.35)',
              backgroundColor: 'rgba(9, 15, 41, 0.72)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '78px',
                  fontWeight: 800,
                  color: '#facc15',
                  lineHeight: 1,
                }}
              >
                {avgText}
              </span>
              {avgText !== '—' && (
                <span
                  style={{
                    fontSize: '28px',
                    color: 'rgba(191, 219, 254, 0.75)',
                  }}
                >
                  / 5
                </span>
              )}
            </div>
            <div
              style={{
                marginTop: '12px',
                fontSize: '19px',
                color: 'rgba(219, 234, 254, 0.85)',
                textAlign: 'center',
              }}
            >
              {reviewLabel}
            </div>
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
          <span>Read anonymous reviews & rate this coach</span>
          <span style={{ color: '#fde047', fontWeight: 700 }}>
            100% Anonymous
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
