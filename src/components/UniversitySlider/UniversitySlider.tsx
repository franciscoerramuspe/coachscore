'use client';

import React from 'react';
import Image from 'next/image';
import styles from './UniversitySlider.module.css';

const universities = [
  { name: 'Stanford', logo: '/logos/stanford.png' },
  { name: 'Harvard', logo: '/logos/harvard.png' },
  { name: 'UVA', logo: '/logos/uva.png' },
  { name: 'UCLA', logo: '/logos/ucla.png' },
  { name: 'USC', logo: '/logos/usc.png' },
  { name: 'Miami', logo: '/logos/miami.png' },
  { name: 'Ohio State', logo: '/logos/osu.png' },
  { name: 'Auburn', logo: '/logos/auburn.png' },
  { name: 'USF', logo: '/logos/usf.png' },
  { name: 'Alabama', logo: '/logos/alabama.png' },
  { name: 'Berkeley', logo: '/logos/berkeley.png' },
  { name: 'Texas', logo: '/logos/texas.png' },
  { name: 'Florida', logo: '/logos/florida.png' },
  { name: 'Clemson', logo: '/logos/clemson.png' },
  { name: 'South Carolina', logo: '/logos/south-carolina.png' },
  { name: 'Georgia', logo: '/logos/georgia.png' },
  { name: 'Oklahoma', logo: '/logos/oklahoma.png' },
];

const UniversitySlider: React.FC = () => {
  return (
    <div
      className={styles.sliderContainer}
      aria-label="Featured college athletic programs"
    >
      <div className={styles.slider}>
        {[...universities, ...universities].map((uni, index) => (
          <div
            key={`${uni.name}-${index}`}
            className={`${styles.slide} group`}
            title={uni.name}
          >
            <Image
              src={uni.logo}
              alt={`${uni.name} athletics logo`}
              width={88}
              height={88}
              loading="eager"
              className={`${styles.logoImg} object-contain transition-transform duration-300 group-hover:scale-110`}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default UniversitySlider;