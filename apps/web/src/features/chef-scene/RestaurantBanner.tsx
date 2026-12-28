import { useMotion } from '../../experience/MotionProvider';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMotionPreference } from '../home-experience/useMotionPreference';
import { SceneBoundary } from './SceneBoundary';

const ChefScene = lazy(() => import('./ChefScene'));

export function RestaurantBanner({
  title,
  label,
  japanese,
  counter,
}: {
  title: string;
  label: string;
  japanese: string;
  counter: boolean;
}) {
  const { background, lite } = useMotion();
  const reduced = useMotionPreference() || !background;
  const { t, i18n } = useTranslation();
  const [paused, setPaused] = useState(false);
  return (
    <div className="restaurant-banner" data-paused={paused || reduced} lang={i18n.language}>
      <div className="banner-inner">
        <div className="embers" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="banner-copy" key={japanese}>
          <p className="eyebrow">
            <span lang="ja">{japanese}</span>
            {label !== japanese && label}
          </p>
          <h1>{title}</h1>
        </div>
        <div className="banner-scene" inert aria-hidden="true">
          {lite ? (
            <img className="ambient-photo" alt="" src="/images/counter.jpg" />
          ) : (
            <SceneBoundary>
              <Suspense fallback={null}>
                <ChefScene ambient paused={paused || reduced} view={counter ? 'counter' : 'room'} />
              </Suspense>
            </SceneBoundary>
          )}
        </div>
        {!reduced && (
          <button
            type="button"
            className="banner-motion"
            onClick={() => setPaused(!paused)}
            aria-label={t(paused ? 'Bật chuyển động nền' : 'Tạm dừng chuyển động nền')}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M4 2L14 8 4 14Z' : 'M3 2h3v12H3zM10 2h3v12h-3z'} />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
