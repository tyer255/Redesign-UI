import { useCallback, useEffect, useState } from 'react';
import {
  attemptInitialLandscapeLock,
  enterImmersiveLandscape,
  evaluateOrientationState,
  exitImmersiveFullscreen,
  isDocumentFullscreen,
  type FullscreenLockResult,
  type OrientationEvaluation,
} from '../game/orientation';

export interface LandscapeManagerState extends OrientationEvaluation {
  isFullscreen: boolean;
  lastLockResult: FullscreenLockResult | null;
  lockHint: string | null;
  requestBattleImmersive: () => Promise<FullscreenLockResult>;
  toggleFullscreen: () => Promise<void>;
  exitFullscreenSafe: () => Promise<boolean>;
}

function readViewportEvaluation(): OrientationEvaluation {
  if (typeof window === 'undefined') {
    return evaluateOrientationState(1280, 720);
  }
  const w = window.visualViewport?.width || window.innerWidth;
  const h = window.visualViewport?.height || window.innerHeight;
  return evaluateOrientationState(w, h);
}

export function useLandscapeManager(onViewportResize?: () => void): LandscapeManagerState {
  const [orient, setOrient] = useState<OrientationEvaluation>(readViewportEvaluation);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isDocumentFullscreen());
  const [lastLockResult, setLastLockResult] = useState<FullscreenLockResult | null>(null);
  const [lockHint, setLockHint] = useState<string | null>(null);

  useEffect(() => {
    // Best-effort silent lock on app open (succeeds in Android installed PWA / supported browsers)
    void attemptInitialLandscapeLock();

    const sync = () => {
      setOrient(readViewportEvaluation());
      setIsFullscreen(isDocumentFullscreen());
      onViewportResize?.();
    };

    const mql = window.matchMedia('(orientation: landscape)');
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    window.visualViewport?.addEventListener('resize', sync);
    screen.orientation?.addEventListener?.('change', sync);
    mql.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      screen.orientation?.removeEventListener?.('change', sync);
      mql.removeEventListener?.('change', sync);
    };
  }, [onViewportResize]);

  // Clear hint once landscape is reached
  useEffect(() => {
    if (orient.isLandscape && lockHint) {
      setLockHint(null);
    }
  }, [orient.isLandscape, lockHint]);

  const requestBattleImmersive = useCallback(async (): Promise<FullscreenLockResult> => {
    const res = await enterImmersiveLandscape();
    setLastLockResult(res);
    setIsFullscreen(isDocumentFullscreen() || res.fullscreenGranted);
    const nextEval = readViewportEvaluation();
    setOrient(nextEval);
    if (!res.orientationLocked && nextEval.isPortrait) {
      setLockHint('Your browser requires rotating the phone physically to landscape mode.');
    } else {
      setLockHint(null);
    }
    onViewportResize?.();
    return res;
  }, [onViewportResize]);

  const toggleFullscreen = useCallback(async () => {
    if (isDocumentFullscreen()) {
      await exitImmersiveFullscreen();
      setIsFullscreen(false);
    } else {
      const res = await enterImmersiveLandscape();
      setLastLockResult(res);
      setIsFullscreen(isDocumentFullscreen() || res.fullscreenGranted);
    }
    onViewportResize?.();
  }, [onViewportResize]);

  const exitFullscreenSafe = useCallback(async () => {
    const exited = await exitImmersiveFullscreen();
    setIsFullscreen(isDocumentFullscreen());
    onViewportResize?.();
    return exited;
  }, [onViewportResize]);

  return {
    ...orient,
    isFullscreen,
    lastLockResult,
    lockHint,
    requestBattleImmersive,
    toggleFullscreen,
    exitFullscreenSafe,
  };
}
