import { useEffect, useState } from 'react';

export type ViewportLayoutMode = 'desktop' | 'mobile_portrait' | 'mobile_landscape';

function detectViewportLayout(): ViewportLayoutMode {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= 1100 && h >= 640) return 'desktop';
  if (w > h) return 'mobile_landscape';
  return 'mobile_portrait';
}

export function useViewportLayout(): ViewportLayoutMode {
  const [mode, setMode] = useState<ViewportLayoutMode>(detectViewportLayout);

  useEffect(() => {
    const update = () => setMode(detectViewportLayout());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return mode;
}
