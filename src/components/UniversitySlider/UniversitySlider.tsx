/* eslint-disable @next/next/no-img-element */
import React from 'react';
import styles from './UniversitySlider.module.css';

const universities = [
  { name: 'Stanford', logo: '/logos/stanford.png', width: 72, height: 72 },
  { name: 'Harvard', logo: '/logos/harvard.png', width: 76, height: 72 },
  { name: 'UVA', logo: '/logos/uva.png', width: 72, height: 72 },
  { name: 'UCLA', logo: '/logos/ucla.png', width: 72, height: 72 },
  { name: 'USC', logo: '/logos/usc.png', width: 51, height: 72 },
  { name: 'Miami', logo: '/logos/miami.png', width: 92, height: 69 },
  { name: 'Ohio State', logo: '/logos/osu.png', width: 73, height: 72 },
  { name: 'Auburn', logo: '/logos/auburn.png', width: 82, height: 72 },
  { name: 'USF', logo: '/logos/usf.png', width: 90, height: 72 },
  { name: 'Alabama', logo: '/logos/alabama.png', width: 92, height: 52 },
  { name: 'Berkeley', logo: '/logos/berkeley.png', width: 91, height: 72 },
  { name: 'Texas', logo: '/logos/texas.png', width: 92, height: 47 },
  { name: 'Florida', logo: '/logos/florida.png', width: 92, height: 61 },
  { name: 'Clemson', logo: '/logos/clemson.png', width: 92, height: 52 },
  { name: 'South Carolina', logo: '/logos/south-carolina.png', width: 72, height: 72 },
  { name: 'Georgia', logo: '/logos/georgia.png', width: 72, height: 72 },
  { name: 'Oklahoma', logo: '/logos/oklahoma.png', width: 53, height: 72 },
] as const;

const UniversitySlider: React.FC = () => {
  return (
    <div
      className={styles.sliderContainer}
      aria-label="Featured college athletic programs"
    >
      <div className={styles.slider}>
        {[...universities, ...universities].map((uni, index) => {
          const isDuplicate = index >= universities.length;
          return (
            <div
              key={`${uni.name}-${index}`}
              className={`${styles.slide} group`}
              title={uni.name}
              aria-hidden={isDuplicate || undefined}
            >
              <img
                src={uni.logo}
                alt={isDuplicate ? '' : `${uni.name} athletics logo`}
                width={uni.width}
                height={uni.height}
                decoding="async"
                loading={index < 10 ? 'eager' : 'lazy'}
                fetchPriority="low"
                className={`${styles.logoImg} object-contain transition-transform duration-300 group-hover:scale-110`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default UniversitySlider;