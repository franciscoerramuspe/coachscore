import { ImageResponse } from 'next/og';

export const alt = 'Coach Score — Anonymous Reviews for College Coaches';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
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
            'linear-gradient(135deg, #090e26 0%, #101b46 52%, #192964 100%)',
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '999px',
                backgroundColor: '#facc15',
              }}
            />
            <span
              style={{
                fontSize: '26px',
                fontWeight: 700,
                letterSpacing: '-0.01em',
                color: '#facc15',
              }}
            >
              coach-score.com
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              padding: '10px 20px',
              borderRadius: '999px',
              border: '1px solid rgba(250, 204, 21, 0.35)',
              backgroundColor: 'rgba(250, 204, 21, 0.1)',
              fontSize: '20px',
              fontWeight: 600,
              color: '#fde047',
            }}
          >
            100% Anonymous
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
            maxWidth: '960px',
          }}
        >
          <div
            style={{
              fontSize: '84px',
              fontWeight: 800,
              lineHeight: 1.02,
              letterSpacing: '-0.03em',
              color: '#facc15',
            }}
          >
            Coach Score
          </div>
          <div
            style={{
              fontSize: '40px',
              fontWeight: 600,
              lineHeight: 1.25,
              color: '#f8fafc',
            }}
          >
            Anonymous reviews of college coaches by student-athletes.
          </div>
          <div
            style={{
              fontSize: '25px',
              lineHeight: 1.4,
              color: 'rgba(219, 234, 254, 0.85)',
            }}
          >
            Search 1,100+ NCAA schools · Compare sport knowledge, management &
            culture before you commit or transfer.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '32px',
            borderTop: '1px solid rgba(255, 255, 255, 0.14)',
            paddingTop: '24px',
            fontSize: '22px',
            color: 'rgba(191, 219, 254, 0.9)',
          }}
        >
          {['Sport Knowledge', 'Management Skills', 'Likability & Culture'].map(
            (label) => (
              <div
                key={label}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="#facc15"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
                <span>{label}</span>
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
